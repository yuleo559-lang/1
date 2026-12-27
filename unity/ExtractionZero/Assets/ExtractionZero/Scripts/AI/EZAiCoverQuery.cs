using UnityEngine;

namespace ExtractionZero.AI
{
    /// <summary>
    /// Picks nearby Hesco / sandbag / building-corner cover relative to a threat.
    /// </summary>
    public static class EZAiCoverQuery
    {
        public static readonly Vector3[] CoverPoints =
        {
            new Vector3(-6.4f, 0f, 11.2f),
            new Vector3(-4.7f, 0f, 11.4f),
            new Vector3(4.8f, 0f, 11.3f),
            new Vector3(6.5f, 0f, 11.1f),
            new Vector3(-7.6f, 0f, 14.6f),
            new Vector3(7.7f, 0f, 14.4f),
            new Vector3(-2.2f, 0f, 16.8f),
            new Vector3(2.4f, 0f, 16.6f),
            new Vector3(-1.1f, 0f, 13.6f),
            new Vector3(8.4f, 0f, 8.6f),
            new Vector3(-5.2f, 0f, 8.6f),
            new Vector3(5.2f, 0f, 8.6f),
            new Vector3(-2.4f, 0f, 10.2f),
            new Vector3(2.4f, 0f, 10.2f)
        };

        public static Vector3 Pick(Vector3 from, Vector3 threat, float preference, LayerMask mask)
        {
            Vector3 best = from;
            float bestScore = float.NegativeInfinity;
            Vector3 threatEye = threat + Vector3.up * 1.45f;
            for (int i = 0; i < CoverPoints.Length; i++)
            {
                Vector3 cover = CoverPoints[i];
                float distSelf = Vector3.Distance(from, cover);
                if (distSelf > 18f) continue;
                Vector3 coverEye = cover + Vector3.up * 1.05f;
                bool blocked = Physics.Linecast(coverEye, threatEye, mask, QueryTriggerInteraction.Ignore);
                float distThreat = Vector3.Distance(threat, cover);
                float score = (blocked ? 8f : 1.5f) * preference + (distThreat > 6f ? 2f : 0f) - distSelf * 0.35f;
                if (distThreat < 3.5f) score -= 4f;
                if (score > bestScore)
                {
                    bestScore = score;
                    best = cover;
                }
            }
            return best;
        }

        public static Vector3 Peek(Vector3 cover, Vector3 threat)
        {
            Vector3 toThreat = threat - cover;
            toThreat.y = 0f;
            if (toThreat.sqrMagnitude < 0.001f) toThreat = Vector3.forward;
            return cover + toThreat.normalized * 1.15f;
        }

        public static Vector3 Flank(Vector3 cover, Vector3 threat, float side)
        {
            Vector3 toThreat = threat - cover;
            toThreat.y = 0f;
            if (toThreat.sqrMagnitude < 0.001f) toThreat = Vector3.forward;
            toThreat.Normalize();
            Vector3 lateral = new Vector3(-toThreat.z, 0f, toThreat.x) * (side * 3.4f);
            return cover + lateral + toThreat * 1.6f;
        }
    }
}
