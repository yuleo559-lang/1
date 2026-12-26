using UnityEngine;

namespace ExtractionZero.Integration
{
    /// <summary>
    /// iPad 10 / A14 runtime budget. Texture import guidance: ASTC 6x6 for albedo,
    /// ASTC 8x8 for masks, max 1024 for gameplay textures.
    /// </summary>
    public sealed class IosPerformanceConfig : MonoBehaviour
    {
        public int targetFrameRate = 60;
        public float nearAiTick = 0.05f;
        public float midAiTick = 0.15f;
        public float farAiTick = 0.4f;
        public float midDistance = 28f;
        public float farDistance = 55f;
        public int poolPrewarm = 8;

        void Awake()
        {
            Application.targetFrameRate = targetFrameRate;
            QualitySettings.vSyncCount = 0;
        }
    }

    /// <summary>
    /// Distance-tiered AI tick scheduler. Pattern adapted from FPS Sample distance /
    /// LOD thinking and rewritten for this URP project. Not a copy of FPS Sample ECS.
    /// </summary>
    public sealed class AiDistanceTickScheduler : MonoBehaviour
    {
        [SerializeField] Transform player;
        [SerializeField] IosPerformanceConfig config;
        float _accum;

        public void Bind(Transform playerTransform, IosPerformanceConfig performance)
        {
            player = playerTransform;
            config = performance;
        }

        public bool ShouldTick(Vector3 agentPosition, float deltaTime)
        {
            if (player == null || config == null) return true;
            float distance = Vector3.Distance(player.position, agentPosition);
            float interval = config.nearAiTick;
            if (distance > config.farDistance) interval = config.farAiTick;
            else if (distance > config.midDistance) interval = config.midAiTick;
            _accum += deltaTime;
            if (_accum < interval) return false;
            _accum = 0f;
            return true;
        }
    }
}
