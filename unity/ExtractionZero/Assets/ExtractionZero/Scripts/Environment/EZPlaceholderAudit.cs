using UnityEngine;

namespace ExtractionZero.Environment
{
    /// <summary>Removes leftover primitive placeholders that are not part of authored dressing.</summary>
    public sealed class EZPlaceholderAudit : MonoBehaviour
    {
        public void Run(EZEnvironmentDirector director)
        {
            int removed = 0;
            GameObject[] all = FindObjectsByType<GameObject>(FindObjectsSortMode.None);
            for (int i = 0; i < all.Length; i++)
            {
                GameObject go = all[i];
                if (go == null) continue;
                string n = go.name;
                bool placeholder = n == "Cube" || n == "Sphere" || n == "Capsule" || n == "Placeholder" || n.StartsWith("Primitive");
                if (!placeholder) continue;
                if (n.StartsWith("EZ_")) continue;
                Destroy(go);
                removed++;
            }
            if (director != null) director.placeholderRemoved = removed;
        }
    }
}
