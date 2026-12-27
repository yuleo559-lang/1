using Nexora.FPSDemo;
using UnityEngine;
using UnityEngine.AI;

namespace ExtractionZero.Combat
{
    /// <summary>
    /// Hostile soldier AI for the combat slice. Patrols cover, peeks, detects the
    /// player by sightline, fires, receives head/body hits, and dies at 0 HP.
    /// Implements Unity-FPS-Foundation <see cref="IDamageReceiver"/> so Gun impact
    /// logic can apply ballistic damage through the foundation pipeline.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class EZAIEnemyController : MonoBehaviour, IDamageReceiver, IHealthController
    {
        public enum AiState
        {
            Patrol,
            Cover,
            Peek,
            Engage,
            Dead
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

        float health;
        float fireTimer;
        float respawnTimer;
        int patrolIndex;
        AiState state = AiState.Patrol;
        Vector3 spawnPosition;
        Quaternion spawnRotation;

        public ICharacter Character => null;
        public float CurrentHealth => health;
        public float MaxHealth
        {
            get => maxHealth;
            set => maxHealth = Mathf.Max(1f, value);
        }
        public bool IsDead => state == AiState.Dead;
        public AiState State => state;

        public event HealthRestoredDelegate HealthRestored;
        public event DamageReceivedDelegate DamageReceived;
        public event DeathDelegate Death;
        public event UnityEngine.Events.UnityAction Respawned;

        void Awake()
        {
            health = maxHealth;
            spawnPosition = transform.position;
            spawnRotation = transform.rotation;
            if (agent == null) agent = GetComponent<NavMeshAgent>();
            if (animator == null) animator = GetComponentInChildren<Animator>();
            if (player == null)
            {
                GameObject tagged = GameObject.FindGameObjectWithTag("Player");
                if (tagged != null) player = tagged.transform;
            }
        }

        void Update()
        {
            if (state == AiState.Dead)
            {
                respawnTimer -= Time.deltaTime;
                if (respawnTimer <= 0f) Respawn();
                return;
            }

            bool seesPlayer = CanSeePlayer();
            if (seesPlayer) state = AiState.Engage;
            else if (state == AiState.Engage) state = coverPoint != null ? AiState.Cover : AiState.Patrol;

            switch (state)
            {
                case AiState.Patrol:
                    TickPatrol();
                    break;
                case AiState.Cover:
                    TickCover();
                    break;
                case AiState.Peek:
                    TickPeek();
                    break;
                case AiState.Engage:
                    TickEngage();
                    break;
            }
        }

        bool CanSeePlayer()
        {
            if (player == null) return false;
            Vector3 origin = transform.position + Vector3.up * 1.55f;
            Vector3 target = player.position + Vector3.up * 1.45f;
            Vector3 delta = target - origin;
            float dist = delta.magnitude;
            if (dist > sightRange) return false;
            if (Vector3.Dot(transform.forward, delta.normalized) < 0.15f && dist > 6f) return false;
            if (Physics.Raycast(origin, delta.normalized, out RaycastHit hit, dist, sightMask, QueryTriggerInteraction.Ignore))
            {
                return hit.transform == player || hit.transform.IsChildOf(player);
            }
            return true;
        }

        void TickPatrol()
        {
            if (agent == null || patrolPoints == null || patrolPoints.Length == 0) return;
            Transform point = patrolPoints[patrolIndex % patrolPoints.Length];
            if (point == null) return;
            agent.isStopped = false;
            agent.SetDestination(point.position);
            if (!agent.pathPending && agent.remainingDistance < 0.45f)
            {
                patrolIndex++;
                if (coverPoint != null) state = AiState.Cover;
            }
            SetAnimSpeed(agent.velocity.magnitude);
        }

        void TickCover()
        {
            if (agent == null || coverPoint == null)
            {
                state = AiState.Patrol;
                return;
            }
            agent.isStopped = false;
            agent.SetDestination(coverPoint.position);
            if (!agent.pathPending && agent.remainingDistance < 0.4f)
            {
                state = AiState.Peek;
            }
            SetAnimSpeed(agent.velocity.magnitude);
        }

        void TickPeek()
        {
            Transform target = peekPoint != null ? peekPoint : coverPoint;
            if (agent != null && target != null)
            {
                agent.SetDestination(target.position);
            }
            if (CanSeePlayer()) state = AiState.Engage;
            SetAnimSpeed(agent != null ? agent.velocity.magnitude : 0f);
        }

        void TickEngage()
        {
            if (player == null) return;
            Vector3 look = player.position - transform.position;
            look.y = 0f;
            if (look.sqrMagnitude > 0.001f)
            {
                transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(look), Time.deltaTime * 6f);
            }
            if (agent != null) agent.isStopped = true;
            SetAnimSpeed(0f);
            fireTimer -= Time.deltaTime;
            if (fireTimer <= 0f)
            {
                fireTimer = fireInterval;
                FireAtPlayer();
            }
        }

        void FireAtPlayer()
        {
            Vector3 origin = muzzle != null ? muzzle.position : transform.position + Vector3.up * 1.4f + transform.forward * 0.4f;
            Vector3 target = player.position + Vector3.up * 1.4f;
            Vector3 dir = (target - origin).normalized;
            dir += Random.insideUnitSphere * 0.03f;
            if (Physics.Raycast(origin, dir, out RaycastHit hit, sightRange, sightMask, QueryTriggerInteraction.Ignore))
            {
                hit.collider.SendMessage("ApplyCombatDamage", damage, SendMessageOptions.DontRequireReceiver);
            }
            Debug.DrawRay(origin, dir * 18f, Color.red, 0.08f);
        }

        public DamageOutcomeType ReceiveDamage(float amount, in DamageContext context = default)
        {
            if (state == AiState.Dead) return DamageOutcomeType.Missed;
            bool head = context.ImpactPoint.y > transform.position.y + 1.5f;
            float applied = head ? amount * 1.75f : amount;
            health = Mathf.Max(0f, health - applied);
            DamageReceived?.Invoke(applied, context);
            if (health <= 0f)
            {
                Die(context);
                return DamageOutcomeType.Fatal;
            }
            return head ? DamageOutcomeType.Headshot : DamageOutcomeType.Normal;
        }

        public void ApplyHit(float amount, bool headshot)
        {
            var context = new DamageContext(null, DamageType.Ballistic, transform.position + Vector3.up * (headshot ? 1.7f : 1.1f), Vector3.zero);
            ReceiveDamage(headshot ? amount * 1.75f : amount, context);
        }

        void Die(in DamageContext context)
        {
            state = AiState.Dead;
            respawnTimer = respawnDelay;
            if (agent != null)
            {
                agent.isStopped = true;
                agent.enabled = false;
            }
            if (animator != null) animator.SetTrigger("Death");
            Death?.Invoke(context);
        }

        public void Respawn()
        {
            health = maxHealth;
            state = AiState.Patrol;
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
            if (state == AiState.Dead || healAmount <= 0f) return 0f;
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
    }
}
