using ExtractionZero.AI;
using ExtractionZero.Data;
using Nexora.FPSDemo;
using UnityEngine;
using UnityEngine.AI;

namespace ExtractionZero.Combat
{
    /// <summary>
    /// Tactical hostile soldier AI for the combat slice. Patrols randomized waypoints,
    /// hears gunshots, takes cover, peeks to fire, searches last-known position,
    /// applies armor/helmet mitigation, and drops a searchable corpse.
    /// Implements Unity-FPS-Foundation <see cref="IDamageReceiver"/> so Gun impact
    /// logic can apply ballistic damage through the foundation pipeline.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class EZAIEnemyController : MonoBehaviour, IDamageReceiver, IHealthController
    {
        public enum AiState
        {
            PATROL,
            SUSPICIOUS,
            ALERT_SEARCH,
            COMBAT_COVER,
            FLANK_PUSH,
            INJURED,
            DEAD
        }

        [SerializeField] Transform player;
        [SerializeField] Transform[] patrolPoints;
        [SerializeField] Transform coverPoint;
        [SerializeField] Transform peekPoint;
        [SerializeField] Transform muzzle;
        [SerializeField] Animator animator;
        [SerializeField] NavMeshAgent agent;
        [SerializeField] float maxHealth = 100f;
        [SerializeField] float sightRange = 42f;
        [SerializeField] float fireInterval = 0.18f;
        [SerializeField] float damage = 12f;
        [SerializeField] float respawnDelay = 8f;
        [SerializeField] LayerMask sightMask = ~0;
        [SerializeField] string enemyId = "scav_rifleman";
        [SerializeField] bool allowRespawn;

        float health;
        float armorHp;
        float helmetHp;
        float fireTimer;
        float reactionLeft;
        float searchTimer;
        float tickAccum;
        int patrolIndex;
        AiState state = AiState.PATROL;
        Vector3 spawnPosition;
        Quaternion spawnRotation;
        Vector3 lastKnown;
        bool hasLastKnown;
        AiEnemyDefinition definition;
        Vector3[] generatedPatrol;

        public ICharacter Character => null;
        public float CurrentHealth => health;
        public float MaxHealth
        {
            get => maxHealth;
            set => maxHealth = Mathf.Max(1f, value);
        }
        public bool IsDead => state == AiState.DEAD;
        public AiState State => state;
        public string EnemyId => enemyId;

        public event HealthRestoredDelegate HealthRestored;
        public event DamageReceivedDelegate DamageReceived;
        public event DeathDelegate Death;
        public event UnityEngine.Events.UnityAction Respawned;

        void Awake()
        {
            spawnPosition = transform.position;
            spawnRotation = transform.rotation;
            if (agent == null) agent = GetComponent<NavMeshAgent>();
            if (animator == null) animator = GetComponentInChildren<Animator>();
            if (player == null)
            {
                GameObject tagged = GameObject.FindGameObjectWithTag("Player");
                if (tagged != null) player = tagged.transform;
            }
            ApplyDefinition(enemyId);
        }

        public void ApplyDefinition(string id)
        {
            SharedGameDataLoader.EnsureLoaded();
            enemyId = id;
            definition = FindEnemy(id);
            if (definition != null)
            {
                maxHealth = definition.hp;
                sightRange = definition.visionRangeM;
                fireInterval = Mathf.Lerp(0.42f, 0.14f, definition.burstAccuracy);
                damage = 9f + definition.armorTier;
            }
            health = maxHealth;
            armorHp = 12f + (definition != null ? definition.armorTier : 2) * 10f;
            helmetHp = (definition != null ? definition.helmetTier : 1) * 8f;
            generatedPatrol = BuildPatrol(spawnPosition, Mathf.Abs(id.GetHashCode()));
        }

        public void HearNoise(Vector3 source, float loudness)
        {
            if (state == AiState.DEAD) return;
            float radius = definition != null ? definition.hearingRadiusM : 28f;
            if (!EZAiPerception.Heard(transform.position, source, radius, loudness)) return;
            lastKnown = source;
            hasLastKnown = true;
            if (state == AiState.PATROL) state = AiState.SUSPICIOUS;
        }

        void Update()
        {
            if (state == AiState.DEAD)
            {
                if (!allowRespawn) return;
                fireTimer -= Time.deltaTime;
                if (fireTimer <= 0f) Respawn();
                return;
            }

            float dist = player != null ? Vector3.Distance(transform.position, player.position) : 999f;
            float hz = TickHz(dist);
            tickAccum += Time.deltaTime;
            if (tickAccum < 1f / hz && dist > 18f) return;
            float dt = tickAccum;
            tickAccum = 0f;

            bool seesPlayer = player != null && EZAiPerception.CanSee(
                transform,
                player,
                sightRange,
                definition != null ? definition.visionFovDeg : 80f,
                sightMask);

            if (seesPlayer)
            {
                lastKnown = player.position;
                hasLastKnown = true;
                if (reactionLeft <= 0f && state == AiState.PATROL)
                {
                    reactionLeft = definition != null ? definition.reactionSec : 0.4f;
                }
            }
            if (reactionLeft > 0f) reactionLeft -= dt;
            AdvanceState(seesPlayer, dt);
            Act(seesPlayer, dt);
        }

        void AdvanceState(bool seesPlayer, float dt)
        {
            if (health < maxHealth * 0.35f && health > 0f && (seesPlayer || hasLastKnown))
            {
                state = AiState.INJURED;
            }

            switch (state)
            {
                case AiState.PATROL:
                    if (seesPlayer && reactionLeft <= 0f) state = AiState.SUSPICIOUS;
                    break;
                case AiState.SUSPICIOUS:
                    if (seesPlayer && reactionLeft <= 0f)
                    {
                        float coverPref = definition != null ? definition.coverPreference : 0.6f;
                        state = coverPref > 0.45f ? AiState.COMBAT_COVER : AiState.FLANK_PUSH;
                    }
                    else if (!seesPlayer && hasLastKnown)
                    {
                        searchTimer = 6f;
                        state = AiState.ALERT_SEARCH;
                    }
                    break;
                case AiState.ALERT_SEARCH:
                    searchTimer -= dt;
                    if (seesPlayer) state = AiState.COMBAT_COVER;
                    else if (searchTimer <= 0f)
                    {
                        hasLastKnown = false;
                        state = AiState.PATROL;
                    }
                    break;
                case AiState.COMBAT_COVER:
                    if (!seesPlayer && hasLastKnown)
                    {
                        searchTimer = 6f;
                        state = AiState.ALERT_SEARCH;
                    }
                    else if (seesPlayer && definition != null && definition.aggression > 0.7f && Random.value < dt * 0.25f)
                    {
                        state = AiState.FLANK_PUSH;
                    }
                    break;
                case AiState.FLANK_PUSH:
                    if (!seesPlayer)
                    {
                        searchTimer = 5f;
                        state = AiState.ALERT_SEARCH;
                    }
                    break;
                case AiState.INJURED:
                    if (!seesPlayer && hasLastKnown)
                    {
                        searchTimer = 4.5f;
                        state = AiState.ALERT_SEARCH;
                    }
                    break;
            }
        }

        void Act(bool seesPlayer, float dt)
        {
            Vector3 dest = spawnPosition;
            switch (state)
            {
                case AiState.PATROL:
                    dest = CurrentPatrolPoint();
                    if (Vector3.Distance(Flat(transform.position), Flat(dest)) < 0.55f)
                    {
                        patrolIndex++;
                    }
                    break;
                case AiState.SUSPICIOUS:
                    dest = hasLastKnown ? lastKnown : spawnPosition;
                    break;
                case AiState.ALERT_SEARCH:
                    dest = hasLastKnown ? lastKnown : spawnPosition;
                    break;
                case AiState.COMBAT_COVER:
                case AiState.INJURED:
                    if (player != null)
                    {
                        Vector3 cover = EZAiCoverQuery.Pick(transform.position, player.position, definition != null ? definition.coverPreference : 0.6f, sightMask);
                        dest = Vector3.Distance(transform.position, cover) < 0.8f && seesPlayer
                            ? EZAiCoverQuery.Peek(cover, player.position)
                            : cover;
                    }
                    break;
                case AiState.FLANK_PUSH:
                    if (player != null)
                    {
                        Vector3 cover = EZAiCoverQuery.Pick(transform.position, player.position, 0.7f, sightMask);
                        dest = EZAiCoverQuery.Flank(cover, player.position, patrolIndex % 2 == 0 ? 1f : -1f);
                    }
                    break;
            }

            MoveTo(dest);
            if (player != null && (state == AiState.COMBAT_COVER || state == AiState.FLANK_PUSH || state == AiState.INJURED || state == AiState.SUSPICIOUS))
            {
                Vector3 look = player.position - transform.position;
                look.y = 0f;
                if (look.sqrMagnitude > 0.001f)
                {
                    transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(look), dt * 6f);
                }
            }

            fireTimer -= dt;
            if (seesPlayer && fireTimer <= 0f && player != null &&
                (state == AiState.COMBAT_COVER || state == AiState.FLANK_PUSH || state == AiState.INJURED))
            {
                float dist = Vector3.Distance(transform.position, player.position);
                fireTimer = dist > 28f ? 0.55f : dist > 14f ? 0.28f : fireInterval;
                FireAtPlayer();
            }
        }

        void MoveTo(Vector3 dest)
        {
            if (agent != null && agent.enabled && agent.isOnNavMesh)
            {
                agent.isStopped = false;
                agent.SetDestination(dest);
                SetAnimSpeed(agent.velocity.magnitude);
                return;
            }
            Vector3 next = Vector3.MoveTowards(transform.position, dest, 1.8f * Time.deltaTime);
            transform.position = next;
            SetAnimSpeed(1.4f);
        }

        Vector3 CurrentPatrolPoint()
        {
            if (patrolPoints != null && patrolPoints.Length > 0)
            {
                Transform point = patrolPoints[patrolIndex % patrolPoints.Length];
                if (point != null) return point.position;
            }
            if (generatedPatrol != null && generatedPatrol.Length > 0)
            {
                return generatedPatrol[patrolIndex % generatedPatrol.Length];
            }
            return spawnPosition;
        }

        void FireAtPlayer()
        {
            Vector3 origin = muzzle != null ? muzzle.position : transform.position + Vector3.up * 1.4f + transform.forward * 0.4f;
            Vector3 target = player.position + Vector3.up * 1.4f;
            Vector3 dir = (target - origin).normalized;
            float miss = definition != null ? (1f - definition.burstAccuracy) * 0.08f : 0.04f;
            dir += Random.insideUnitSphere * miss;
            if (Physics.Raycast(origin, dir, out RaycastHit hit, sightRange, sightMask, QueryTriggerInteraction.Ignore))
            {
                hit.collider.SendMessage("ApplyCombatDamage", damage, SendMessageOptions.DontRequireReceiver);
            }
            Debug.DrawRay(origin, dir * 18f, Color.red, 0.08f);
        }

        public DamageOutcomeType ReceiveDamage(float amount, in DamageContext context = default)
        {
            if (state == AiState.DEAD) return DamageOutcomeType.Missed;
            bool head = context.ImpactPoint.y > transform.position.y + 1.5f;
            float applied = head ? amount * 1.75f : amount;
            if (head && helmetHp > 0f)
            {
                float blocked = Mathf.Min(helmetHp, applied * 0.45f);
                helmetHp = Mathf.Max(0f, helmetHp - applied * 0.35f);
                applied = Mathf.Max(applied * 0.35f, applied - blocked);
            }
            else if (!head && armorHp > 0f)
            {
                float blocked = Mathf.Min(armorHp, applied * 0.5f);
                armorHp = Mathf.Max(0f, armorHp - applied * 0.28f);
                applied = Mathf.Max(applied * 0.28f, applied - blocked);
            }
            health = Mathf.Max(0f, health - applied);
            DamageReceived?.Invoke(applied, context);
            hasLastKnown = true;
            if (player != null) lastKnown = player.position;
            if (health <= 0f)
            {
                Die(context);
                return DamageOutcomeType.Fatal;
            }
            if (health < maxHealth * 0.35f) state = AiState.INJURED;
            else if (state == AiState.PATROL) state = AiState.SUSPICIOUS;
            return head ? DamageOutcomeType.Headshot : DamageOutcomeType.Normal;
        }

        public void ApplyHit(float amount, bool headshot)
        {
            var context = new DamageContext(null, DamageType.Ballistic, transform.position + Vector3.up * (headshot ? 1.7f : 1.1f), Vector3.zero);
            ReceiveDamage(headshot ? amount * 1.75f : amount, context);
        }

        void Die(in DamageContext context)
        {
            state = AiState.DEAD;
            fireTimer = respawnDelay;
            if (agent != null)
            {
                agent.isStopped = true;
                agent.enabled = false;
            }
            if (animator != null) animator.SetTrigger("Death");
            string table = definition != null ? definition.lootDropTableId : "ai_scav";
            EZAiLootDrop.Spawn(transform.position, enemyId + "_" + GetInstanceID(), table);
            Death?.Invoke(context);
        }

        public void Respawn()
        {
            health = maxHealth;
            state = AiState.PATROL;
            transform.SetPositionAndRotation(spawnPosition, spawnRotation);
            if (agent != null)
            {
                agent.enabled = true;
                agent.isStopped = false;
                agent.Warp(spawnPosition);
            }
            HealthRestored?.Invoke(maxHealth);
            Respawned?.Invoke();
        }

        public float Heal(float healAmount)
        {
            if (state == AiState.DEAD || healAmount <= 0f) return 0f;
            float before = health;
            health = Mathf.Min(maxHealth, health + healAmount);
            float applied = health - before;
            if (applied > 0f) HealthRestored?.Invoke(applied);
            return applied;
        }

        public float TakeDamage(float damageAmount)
        {
            return TakeDamage(damageAmount, DamageContext.Empty);
        }

        public float TakeDamage(float damageAmount, in DamageContext context)
        {
            float before = health;
            ReceiveDamage(damageAmount, context);
            return before - health;
        }

        void SetAnimSpeed(float speed)
        {
            if (animator != null) animator.SetFloat("Speed", speed);
        }

        static Vector3 Flat(Vector3 v)
        {
            v.y = 0f;
            return v;
        }

        static float TickHz(float dist)
        {
            SharedGameDataLoader.EnsureLoaded();
            DistanceTickTier[] tiers = SharedGameDataLoader.Enemies?.distanceTickTiers;
            if (tiers != null)
            {
                for (int i = 0; i < tiers.Length; i++)
                {
                    if (tiers[i] != null && dist <= tiers[i].maxDistanceM) return Mathf.Max(1f, tiers[i].tickHz);
                }
            }
            return dist < 28f ? 24f : dist < 55f ? 12f : 4f;
        }

        static Vector3[] BuildPatrol(Vector3 home, int seed)
        {
            var points = new Vector3[4];
            float radius = 2.2f + (seed % 3) * 0.6f;
            for (int i = 0; i < 4; i++)
            {
                float ang = (i / 4f) * Mathf.PI * 2f + seed * 0.01f;
                points[i] = home + new Vector3(Mathf.Cos(ang) * radius, 0f, Mathf.Sin(ang) * radius * 0.8f);
            }
            return points;
        }

        static AiEnemyDefinition FindEnemy(string id)
        {
            AiEnemyCatalog catalog = SharedGameDataLoader.Enemies;
            if (catalog?.enemies == null) return null;
            for (int i = 0; i < catalog.enemies.Length; i++)
            {
                if (catalog.enemies[i] != null && catalog.enemies[i].id == id) return catalog.enemies[i];
            }
            return catalog.enemies.Length > 0 ? catalog.enemies[0] : null;
        }
    }
}
