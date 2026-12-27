using ExtractionZero.AI;
using ExtractionZero.Data;
using ExtractionZero.Environment;
using ExtractionZero.Extraction;
using ExtractionZero.Inventory;
using ExtractionZero.Performance;
using UnityEngine;

namespace ExtractionZero.Combat
{
    /// <summary>
    /// Runtime glue for CombatSlice.unity. Finds the M4A1 adapter and hostile AI
    /// instances, applies shared weapon stats, and deploys a map-difficulty squad
    /// from the 16-enemy roster.
    /// </summary>
    public sealed class EZCombatSliceBootstrap : MonoBehaviour
    {
        [SerializeField] EZWeaponAdapter weaponAdapter;
        [SerializeField] EZAIEnemyController[] enemies;
        [SerializeField] Transform player;

        static readonly Vector3[] DeploySpots =
        {
            new Vector3(-1.85f, 0f, 12.7f),
            new Vector3(3.55f, 0f, 12.55f),
            new Vector3(-7.4f, 0f, 10.8f),
            new Vector3(7.6f, 0f, 10.4f),
            new Vector3(-9.4f, 0f, 16.2f),
            new Vector3(9.6f, 0f, 15.6f),
            new Vector3(-3.2f, 0f, 18.4f),
            new Vector3(4.1f, 0f, 18.1f)
        };

        void Start()
        {
            SharedGameDataLoader.EnsureLoaded();
            if (weaponAdapter == null) weaponAdapter = FindFirstObjectByType<EZWeaponAdapter>();
            weaponAdapter?.ApplySharedStats();
            if (player == null)
            {
                GameObject tagged = GameObject.FindGameObjectWithTag("Player");
                if (tagged != null) player = tagged.transform;
                else if (Camera.main != null) player = Camera.main.transform;
            }
            if (GetComponent<EZAiTickScheduler>() == null)
            {
                var ticks = gameObject.AddComponent<EZAiTickScheduler>();
                ticks.player = player;
            }
            if (GetComponent<EZInventoryDirector>() == null)
            {
                gameObject.AddComponent<EZInventoryDirector>();
            }
            if (GetComponent<EZRaidSettlement>() == null)
            {
                gameObject.AddComponent<EZRaidSettlement>();
            }
            if (GetComponent<EZExtractionDirector>() == null)
            {
                var extract = gameObject.AddComponent<EZExtractionDirector>();
                extract.player = player;
            }
            if (GetComponent<EZEnvironmentDirector>() == null)
            {
                var env = gameObject.AddComponent<EZEnvironmentDirector>();
                env.player = player;
            }
            if (GetComponent<EZQualityPresetRuntime>() == null) gameObject.AddComponent<EZQualityPresetRuntime>();
            if (GetComponent<EZLodOcclusionSetup>() == null) gameObject.AddComponent<EZLodOcclusionSetup>();
            if (GetComponent<EZGpuInstancingSetup>() == null) gameObject.AddComponent<EZGpuInstancingSetup>();
            if (GetComponent<EZIpad10Profile>() == null) gameObject.AddComponent<EZIpad10Profile>();
            if (GetComponent<EZObjectPool>() == null) gameObject.AddComponent<EZObjectPool>().prewarm = 16;
            DeploySquad();
            GetComponent<EZRaidSettlement>()?.BeginRaid();
        }

        void Update()
        {
            if (player == null) return;
            if (Input.GetMouseButtonDown(0) || Input.GetKeyDown(KeyCode.LeftShift))
            {
                float loudness = Input.GetMouseButtonDown(0) ? 1.15f : 0.62f;
                EZAIEnemyController[] live = FindObjectsByType<EZAIEnemyController>(FindObjectsSortMode.None);
                for (int i = 0; i < live.Length; i++) live[i].HearNoise(player.position, loudness);
            }
        }

        void DeploySquad()
        {
            AiEnemyCatalog catalog = SharedGameDataLoader.Enemies;
            string difficulty = string.IsNullOrEmpty(catalog.mapDifficulty) ? "normal" : catalog.mapDifficulty;
            string[] ids = difficulty == "easy" ? catalog.deployments?.easy
                : difficulty == "hard" ? catalog.deployments?.hard
                : difficulty == "elite" ? catalog.deployments?.elite
                : catalog.deployments?.normal;
            int want = difficulty == "easy" ? catalog.activeDeployCount.easy
                : difficulty == "hard" ? catalog.activeDeployCount.hard
                : difficulty == "elite" ? catalog.activeDeployCount.elite
                : catalog.activeDeployCount.normal;

            enemies = FindObjectsByType<EZAIEnemyController>(FindObjectsSortMode.None);
            if (enemies.Length == 0) return;
            EZAIEnemyController template = enemies[0];
            var list = new System.Collections.Generic.List<EZAIEnemyController>(enemies);
            while (list.Count < want && list.Count < DeploySpots.Length)
            {
                EZAIEnemyController clone = Instantiate(template, DeploySpots[list.Count], Quaternion.identity);
                clone.name = "EZ_HostileSoldierAI_" + list.Count;
                list.Add(clone);
            }
            enemies = list.ToArray();
            for (int i = 0; i < enemies.Length; i++)
            {
                if (i < DeploySpots.Length) enemies[i].transform.position = DeploySpots[i];
                string id = ids != null && i < ids.Length ? ids[i] : "scav_rifleman";
                enemies[i].ApplyDefinition(id);
            }
        }
    }
}
