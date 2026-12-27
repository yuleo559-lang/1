using UnityEngine;

namespace ExtractionZero.AI
{
    /// <summary>
    /// Vision cone + distance + physics LOS, plus hearing radius checks.
    /// Occlusion uses the combat slice colliders (building, Hesco, sandbags).
    /// </summary>
    public static class EZAiPerception
    {
        public static bool CanSee(
            Transform observer,
            Transform target,
            float range,
            float fovDeg,
            LayerMask mask)
        {
            if (observer == null || target == null) return false;
            Vector3 origin = observer.position + Vector3.up * 1.55f;
            Vector3 dest = target.position + Vector3.up * 1.45f;
            Vector3 delta = dest - origin;
            float dist = delta.magnitude;
            if (dist > range) return false;
            Vector3 flat = delta;
            flat.y = 0f;
            if (flat.sqrMagnitude > 0.001f && dist > 4.5f)
            {
                float angle = Vector3.Angle(observer.forward, flat);
                if (angle > fovDeg * 0.5f) return false;
            }
            if (Physics.Raycast(origin, delta.normalized, out RaycastHit hit, dist, mask, QueryTriggerInteraction.Ignore))
            {
                return hit.transform == target || hit.transform.IsChildOf(target);
            }
            return true;
        }

        public static bool Heard(Vector3 listener, Vector3 source, float radius, float loudness = 1f)
        {
            return Vector3.Distance(listener, source) <= radius * Mathf.Max(0.1f, loudness);
        }
    }
}
