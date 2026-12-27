using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.UI;

namespace ExtractionZero.UI
{
    public enum GraphicsPreset
    {
        Low = 0,
        Medium = 1,
        High = 2
    }

    /// <summary>
    /// iPad 10 / A14 baseline: Low 30 FPS, Medium/High 60 FPS, URP shadow + render scale.
    /// </summary>
    public sealed class GraphicsQualityManager : MonoBehaviour
    {
        [SerializeField] Text fpsLabel;
        float _accum;
        int _frames;
        float _fps;
        float _frameMs;

        public GraphicsPreset Current { get; private set; } = GraphicsPreset.Medium;

        public void BindFpsLabel(Text label)
        {
            fpsLabel = label;
        }

        void Start()
        {
            int preset = ControlSettingsData.Current != null ? ControlSettingsData.Current.qualityPreset : 1;
            Apply((GraphicsPreset)Mathf.Clamp(preset, 0, 2));
        }

        void Update()
        {
            _frames++;
            _accum += Time.unscaledDeltaTime;
            _frameMs = Time.unscaledDeltaTime * 1000f;
            if (_accum >= 0.35f)
            {
                _fps = _frames / _accum;
                _frames = 0;
                _accum = 0f;
            }

            bool show = ControlSettingsData.Current == null || ControlSettingsData.Current.showFps;
            if (fpsLabel != null)
            {
                fpsLabel.enabled = show;
                if (show) fpsLabel.text = $"FPS {_fps:0}  {_frameMs:0.0} ms";
            }
        }

        public void Apply(GraphicsPreset preset)
        {
            Current = preset;
            if (ControlSettingsData.Current != null) ControlSettingsData.Current.qualityPreset = (int)preset;

            int qualityIndex = Mathf.Clamp((int)preset, 0, QualitySettings.names.Length - 1);
            QualitySettings.SetQualityLevel(qualityIndex, true);

            var urp = GraphicsSettings.currentRenderPipeline as UniversalRenderPipelineAsset;
            if (urp != null)
            {
                if (preset == GraphicsPreset.Low)
                {
                    urp.renderScale = 0.75f;
                    urp.shadowDistance = 28f;
                    urp.msaaSampleCount = 1;
                    QualitySettings.shadowResolution = ShadowResolution.Low;
                    Application.targetFrameRate = 30;
                }
                else if (preset == GraphicsPreset.High)
                {
                    urp.renderScale = 1f;
                    urp.shadowDistance = 70f;
                    urp.msaaSampleCount = 2;
                    QualitySettings.shadowResolution = ShadowResolution.High;
                    Application.targetFrameRate = 60;
                }
                else
                {
                    urp.renderScale = 0.9f;
                    urp.shadowDistance = 48f;
                    urp.msaaSampleCount = 1;
                    QualitySettings.shadowResolution = ShadowResolution.Medium;
                    Application.targetFrameRate = 60;
                }
            }
            else
            {
                Application.targetFrameRate = preset == GraphicsPreset.Low ? 30 : 60;
            }

            QualitySettings.vSyncCount = 0;
            var runtime = GetComponent<ExtractionZero.Performance.EZQualityPresetRuntime>() ?? gameObject.AddComponent<ExtractionZero.Performance.EZQualityPresetRuntime>();
            runtime.Apply(preset);
        }
    }
}
