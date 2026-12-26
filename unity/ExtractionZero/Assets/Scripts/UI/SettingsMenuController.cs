using ExtractionZero.Player;
using ExtractionZero.SaveSystem;
using UnityEngine;
using UnityEngine.UI;

namespace ExtractionZero.UI
{
    /// <summary>
    /// In-game settings: sensitivity, gyro, quality, FPS, and HUD layout editor entry.
    /// </summary>
    public sealed class SettingsMenuController : MonoBehaviour
    {
        [SerializeField] GameObject panel;
        [SerializeField] CameraPerspectiveController cameraController;
        [SerializeField] GyroscopeAimController gyro;
        [SerializeField] GraphicsQualityManager graphics;
        [SerializeField] CustomHudLayoutManager layout;
        [SerializeField] Text gyroStatus;
        [SerializeField] Slider generalSlider;
        [SerializeField] Slider adsSlider;
        [SerializeField] Slider fpSlider;
        [SerializeField] Slider tpSlider;

        bool _open;

        public void Bind(
            GameObject settingsPanel,
            CameraPerspectiveController camera,
            GyroscopeAimController gyroAim,
            GraphicsQualityManager quality,
            CustomHudLayoutManager hudLayout,
            Text status,
            Slider general,
            Slider ads,
            Slider fp,
            Slider tp)
        {
            panel = settingsPanel;
            cameraController = camera;
            gyro = gyroAim;
            graphics = quality;
            layout = hudLayout;
            gyroStatus = status;
            generalSlider = general;
            adsSlider = ads;
            fpSlider = fp;
            tpSlider = tp;
            WireSliders();
            if (panel != null) panel.SetActive(false);
        }

        void WireSliders()
        {
            ControlSettingsData s = ControlSettingsData.Current ?? ControlSettingsData.CreateDefault();
            BindSlider(generalSlider, s.generalSensitivity, v => s.generalSensitivity = v);
            BindSlider(adsSlider, s.adsSensitivity, v => s.adsSensitivity = v);
            BindSlider(fpSlider, s.fpMultiplier, v => s.fpMultiplier = v);
            BindSlider(tpSlider, s.tpMultiplier, v => s.tpMultiplier = v);
        }

        static void BindSlider(Slider slider, float value, System.Action<float> setter)
        {
            if (slider == null) return;
            slider.minValue = 0.2f;
            slider.maxValue = 3f;
            slider.SetValueWithoutNotify(value);
            slider.onValueChanged.AddListener(v => setter(v));
        }

        void Update()
        {
            if (Input.GetKeyDown(KeyCode.Escape)) Toggle();
            if (_open && gyroStatus != null && gyro != null) gyroStatus.text = gyro.Status;
            ApplyCameraSensitivity();
        }

        public void Toggle()
        {
            _open = !_open;
            if (panel != null) panel.SetActive(_open);
            Cursor.lockState = _open ? CursorLockMode.None : CursorLockMode.Locked;
            Cursor.visible = _open;
            if (!_open) LocalSaveManager.Instance?.SaveSettings(ControlSettingsData.Current);
        }

        public void SetGyroMode(int mode)
        {
            if (ControlSettingsData.Current == null) return;
            ControlSettingsData.Current.gyroMode = (GyroAimMode)Mathf.Clamp(mode, 0, 2);
        }

        public void SetQuality(int preset)
        {
            graphics?.Apply((GraphicsPreset)Mathf.Clamp(preset, 0, 2));
        }

        public void OpenLayoutEditor()
        {
            if (panel != null) panel.SetActive(false);
            _open = false;
            layout?.OpenEditor();
        }

        void ApplyCameraSensitivity()
        {
            if (cameraController == null || ControlSettingsData.Current == null) return;
            ControlSettingsData s = ControlSettingsData.Current;
            cameraController.SetSensitivity(s.generalSensitivity, s.adsSensitivity, s.fpMultiplier, s.tpMultiplier);
        }
    }
}
