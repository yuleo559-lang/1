using ExtractionZero.Data;
using UnityEngine;

namespace ExtractionZero.AI
{
    /// <summary>
    /// Distance-tiered AI tick rates so a full squad stays smooth on iPad 10 / A14.
    /// </summary>
    public sealed class EZAiTickScheduler : MonoBehaviour
    {
        public Transform player;
        float accum;

        public bool ShouldTick(Vector3 position, float dt)
        {
            SharedGameDataLoader.EnsureLoaded();
            float dist = player != null ? Vector3.Distance(player.position, position) : 0f;
            float hz = 8f;
            DistanceTickTier[] tiers = SharedGameDataLoader.Enemies?.distanceTickTiers;
            if (tiers != null)
            {
                for (int i = 0; i < tiers.Length; i++)
                {
                    if (tiers[i] != null && dist <= tiers[i].maxDistanceM)
                    {
                        hz = Mathf.Max(1f, tiers[i].tickHz);
                        break;
                    }
                }
            }
            accum += dt;
            float step = 1f / hz;
            if (accum < step && dist > 18f) return false;
            accum = 0f;
            return true;
        }
    }
}
