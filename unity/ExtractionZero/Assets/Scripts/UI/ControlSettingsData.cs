using System;
using ExtractionZero.Player;
using UnityEngine;

namespace ExtractionZero.UI
{
    [Serializable]
    public sealed class HudButtonLayout
    {
        public string id;
        public float x = 0.5f;
        public float y = 0.5f;
        public float scale = 1f;
        public float opacity = 0.85f;
    }

    /// <summary>
    /// Runtime control settings shared by HUD, gyro, and camera. Persisted through LocalSaveManager.
    /// </summary>
    [Serializable]
    public sealed class ControlSettingsData
    {
        public float generalSensitivity = 1f;
        public float adsSensitivity = 0.7f;
        public float fpMultiplier = 1f;
        public float tpMultiplier = 1f;
        public float joystickDeadzone = 0.12f;
        public float joystickSize = 1f;
        public bool floatingJoystick = true;
        public GyroAimMode gyroMode = GyroAimMode.Always;
        public float gyroSensitivityX = 1.35f;
        public float gyroSensitivityY = 1.35f;
        public bool gyroInvertX;
        public bool gyroInvertY;
        public int qualityPreset = 1;
        public bool showFps = false;
        public bool defaultFirstPerson;
        public float masterVolume = 0.85f;
        public float sfxVolume = 0.9f;
        public float ambientVolume = 0.7f;
        public HudButtonLayout[] hudLayout = CreateDefaultLayout();

        public static ControlSettingsData Current { get; private set; }

        public static ControlSettingsData CreateDefault()
        {
            return new ControlSettingsData { hudLayout = CreateDefaultLayout() };
        }

        public static HudButtonLayout[] CreateDefaultLayout()
        {
            return new[]
            {
                Btn("fire", 0.86f, 0.72f, 1.15f, 0.86f),
                Btn("ads", 0.72f, 0.62f, 1f, 0.82f),
                Btn("reload", 0.86f, 0.52f, 0.95f, 0.8f),
                Btn("crouch", 0.70f, 0.80f, 0.95f, 0.8f),
                Btn("prone", 0.58f, 0.86f, 0.90f, 0.78f),
                Btn("jump", 0.86f, 0.86f, 1.05f, 0.86f),
                Btn("leanL", 0.58f, 0.58f, 0.90f, 0.78f),
                Btn("leanR", 0.68f, 0.48f, 0.90f, 0.78f),
                Btn("toggleCam", 0.12f, 0.16f, 0.90f, 0.80f),
                Btn("inspect", 0.24f, 0.16f, 0.85f, 0.76f),
                Btn("sprint", 0.22f, 0.78f, 0.95f, 0.80f),
                Btn("fireMode", 0.36f, 0.16f, 0.85f, 0.76f),
                Btn("settings", 0.92f, 0.10f, 0.85f, 0.82f)
            };
        }

        static HudButtonLayout Btn(string id, float x, float y, float scale, float opacity)
        {
            return new HudButtonLayout { id = id, x = x, y = y, scale = scale, opacity = opacity };
        }

        public static void SetCurrent(ControlSettingsData data)
        {
            Current = data ?? CreateDefault();
            if (Current.hudLayout == null || Current.hudLayout.Length == 0)
            {
                Current.hudLayout = CreateDefaultLayout();
            }
        }

        public HudButtonLayout FindButton(string id)
        {
            if (hudLayout == null) return null;
            for (int i = 0; i < hudLayout.Length; i++)
            {
                if (hudLayout[i] != null && hudLayout[i].id == id) return hudLayout[i];
            }
            return null;
        }
    }
}
