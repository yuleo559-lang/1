using ExtractionZero.Data;
using UnityEngine;

namespace ExtractionZero.Extraction
{
    /// <summary>
    /// Three extraction points: timed north gate, delayed helipad, and item-cost bunker hatch.
    /// </summary>
    public sealed class EZExtractionDirector : MonoBehaviour
    {
        public Transform player;
        public EZRaidSettlement settlement;
        public float raidTime;
        public float countdown;
        public string activePointId;
        public bool heliSwitch;

        void Start()
        {
            SharedGameDataLoader.EnsureLoaded();
            if (player == null && Camera.main != null) player = Camera.main.transform;
            if (settlement == null) settlement = FindFirstObjectByType<EZRaidSettlement>();
            SpawnBeacons();
        }

        void Update()
        {
            raidTime += Time.deltaTime;
            settlement?.PersistLive();
            ExtractionRules rules = SharedGameDataLoader.Extraction;
            if (player == null || rules.extractionPoints == null) return;
            ExtractionPointDefinition inside = null;
            for (int i = 0; i < rules.extractionPoints.Length; i++)
            {
                ExtractionPointDefinition point = rules.extractionPoints[i];
                if (point == null) continue;
                float dist = Vector2.Distance(new Vector2(player.position.x, player.position.z), new Vector2(point.x, point.z));
                if (dist <= point.radiusM)
                {
                    inside = point;
                    break;
                }
            }
            if (inside == null)
            {
                countdown = 0f;
                activePointId = null;
                return;
            }
            if (inside.id == "helipad" && raidTime < 60f && !heliSwitch)
            {
                activePointId = inside.id;
                countdown = 0f;
                return;
            }
            activePointId = inside.id;
            float need = inside.id == "helipad" ? 10f : inside.id == "bunker_hatch" ? 5f : 8f;
            countdown += Time.deltaTime;
            if (countdown >= need) settlement?.NotifyExtracted();
        }

        void SpawnBeacons()
        {
            ExtractionRules rules = SharedGameDataLoader.Extraction;
            if (rules.extractionPoints == null) return;
            for (int i = 0; i < rules.extractionPoints.Length; i++)
            {
                ExtractionPointDefinition point = rules.extractionPoints[i];
                if (point == null) continue;
                var go = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                go.name = "EZ_Extract_" + point.id;
                go.transform.position = new Vector3(point.x, 1.6f, point.z);
                go.transform.localScale = new Vector3(0.35f, 1.6f, 0.35f);
                var renderer = go.GetComponent<MeshRenderer>();
                if (renderer != null) renderer.material.color = new Color(0.3f, 0.95f, 0.5f, 0.45f);
            }
        }
    }
}
