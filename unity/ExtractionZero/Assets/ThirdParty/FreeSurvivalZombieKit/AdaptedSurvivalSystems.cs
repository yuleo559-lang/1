using ExtractionZero.Integration;
using UnityEngine;

namespace ExtractionZero.ThirdParty.FreeSurvivalZombieKitAdapted
{
    /// <summary>
    /// CLEAN REWRITE, not a copy of FreeSurvivalZombieKit source.
    /// The upstream repo has no LICENSE file, so original scripts and models were not imported.
    /// This adapter recreates the useful survival ideas: vitals, day/night, and simple AI states.
    /// </summary>
    public sealed class AdaptedSurvivalSystems : MonoBehaviour
    {
        public float health = 1f;
        public float hunger = 1f;
        public float thirst = 1f;
        [Range(0f, 24f)] public float timeOfDay = 10f;
        public float dayLengthSeconds = 480f;

        public bool IsNight => timeOfDay < 6f || timeOfDay > 19f;

        void Update()
        {
            float dt = Time.deltaTime;
            timeOfDay = Mathf.Repeat(timeOfDay + dt * (24f / Mathf.Max(30f, dayLengthSeconds)), 24f);
            hunger = Mathf.Max(0f, hunger - dt * 0.004f);
            thirst = Mathf.Max(0f, thirst - dt * 0.006f);
            if (hunger <= 0f || thirst <= 0f) health = Mathf.Max(0f, health - dt * 0.02f);
            RenderSettings.ambientIntensity = IsNight ? 0.35f : 1f;
        }
    }

    public enum AdaptedAiState
    {
        Idle,
        Investigate,
        Chase
    }

    public sealed class AdaptedZombieBrain : MonoBehaviour
    {
        public AdaptedAiState state = AdaptedAiState.Idle;
        public Transform target;
        AiDistanceTickScheduler scheduler;

        public void Bind(Transform player, AiDistanceTickScheduler tickScheduler)
        {
            target = player;
            scheduler = tickScheduler;
        }

        void Update()
        {
            if (scheduler != null && target != null && !scheduler.ShouldTick(transform.position, Time.deltaTime)) return;
            if (target == null) return;
            float distance = Vector3.Distance(transform.position, target.position);
            state = distance < 18f ? AdaptedAiState.Chase : distance < 32f ? AdaptedAiState.Investigate : AdaptedAiState.Idle;
        }
    }
}
