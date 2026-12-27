using UnityEngine;

namespace ExtractionZero.Performance
{
    /// <summary>Enables GPU instancing on repeated outpost materials (crates, hesco, foliage cards).</summary>
    public sealed class EZGpuInstancingSetup : MonoBehaviour
    {
        void Start()
        {
            Renderer[] renderers = FindObjectsByType<Renderer>(FindObjectsSortMode.None);
            for (int i = 0; i < renderers.Length; i++)
            {
                Material[] mats = renderers[i].sharedMaterials;
                for (int m = 0; m < mats.Length; m++)
                {
                    if (mats[m] != null) mats[m].enableInstancing = true;
                }
            }
        }
    }
}
