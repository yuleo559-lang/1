using ExtractionZero.UI;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace ExtractionZero.Performance
{
    /// <summary>
    /// Applies Low/Medium/High so render scale, shadows, lights, LOD, and AI tick actually change.
    /// iPad 10 / A14 targets: Medium 30 FPS budget, High 60 FPS when thermals allow.
    /// </summary>
    public sealed class EZQualityPresetRuntime : MonoBehaviour
    {
        public GraphicsPreset current = GraphicsPreset.Medium;
        public float renderScale = 0.9f;
        public float shadowDistance = 48f;
        public int shadowMapSize = 1024;
        public int pixelLightCount = 2;
        public float lodBias = 1f;
        public float drawDistance = 210f;
        public float aiTickScale = 0.8f;
        public bool postProcessing = true;

        public void Apply(GraphicsPreset preset)
        {
            current = preset;
            if (preset == GraphicsPreset.Low)
            {
                renderScale = 0.75f;
                shadowDistance = 28f;
                shadowMapSize = 512;
                pixelLightCount = 1;
                lodBias = 0.6f;
                drawDistance = 140f;
                aiTickScale = 0.55f;
                postProcessing = false;
                Application.targetFrameRate = 30;
            }
            else if (preset == GraphicsPreset.High)
            {
                renderScale = 1f;
                shadowDistance = 70f;
                shadowMapSize = 2048;
                pixelLightCount = 4;
                lodBias = 1.4f;
                drawDistance = 280f;
                aiTickScale = 1f;
                postProcessing = true;
                Application.targetFrameRate = 60;
            }
            else
            {
                renderScale = 0.9f;
                shadowDistance = 48f;
                shadowMapSize = 1024;
                pixelLightCount = 2;
                lodBias = 1f;
                drawDistance = 210f;
                aiTickScale = 0.8f;
                postProcessing = true;
                Application.targetFrameRate = 30;
            }

            QualitySettings.pixelLightCount = pixelLightCount;
            QualitySettings.lodBias = lodBias;
            QualitySettings.shadowDistance = shadowDistance;
            QualitySettings.vSyncCount = 0;
            var urp = GraphicsSettings.currentRenderPipeline as UniversalRenderPipelineAsset;
            if (urp != null)
            {
                urp.renderScale = renderScale;
                urp.shadowDistance = shadowDistance;
            }
            if (Camera.main != null) Camera.main.farClipPlane = drawDistance;
            foreach (Light light in FindObjectsByType<Light>(FindObjectsSortMode.None))
            {
                if (light.type == LightType.Point || light.type == LightType.Spot)
                {
                    light.enabled = pixelLightCount > 1 || light.name.Contains("InteriorLampA");
                }
            }
        }
    }
}
