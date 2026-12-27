using UnityEngine;

namespace ExtractionZero.Performance
{
    /// <summary>
    /// Marks static environment meshes for occlusion culling and builds a 3-level LODGroup
    /// so distant outpost props drop triangle cost on A14.
    /// </summary>
    public sealed class EZLodOcclusionSetup : MonoBehaviour
    {
        void Start()
        {
            Renderer[] renderers = FindObjectsByType<Renderer>(FindObjectsSortMode.None);
            for (int i = 0; i < renderers.Length; i++)
            {
                Renderer renderer = renderers[i];
                if (renderer == null) continue;
                GameObject go = renderer.gameObject;
                if (go.isStatic || go.name.StartsWith("EZ_"))
                {
                    go.isStatic = true;
                }
                if (go.GetComponent<LODGroup>() != null) continue;
                if (!go.name.StartsWith("EZ_") && !go.isStatic) continue;
                LODGroup lod = go.AddComponent<LODGroup>();
                lod.SetLODs(new[]
                {
                    new LOD(0.45f, new[] { renderer }),
                    new LOD(0.18f, new[] { renderer }),
                    new LOD(0.04f, new[] { renderer })
                });
                lod.RecalculateBounds();
                renderer.allowOcclusionWhenDynamic = false;
            }
        }
    }
}
