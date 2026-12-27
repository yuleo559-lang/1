using UnityEngine;

namespace ExtractionZero.Performance
{
    /// <summary>
    /// iPad 10 (A14) target profile. Medium is the 30 FPS thermal-safe default.
    /// High is the 60 FPS ceiling and must be confirmed on a physical device.
    /// </summary>
    public sealed class EZIpad10Profile : MonoBehaviour
    {
        public int mediumTargetFps = 30;
        public int highTargetFps = 60;
        public string astcAlbedo = "ASTC_6x6";
        public string astcMask = "ASTC_8x8";
        public string astcFallback = "ASTC_8x8";
        public int maxTextureSize = 1024;

        void Awake()
        {
            Application.targetFrameRate = mediumTargetFps;
            QualitySettings.vSyncCount = 0;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;
        }
    }
}
