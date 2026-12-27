using ExtractionZero.UI;
using UnityEngine;
using UnityEngine.UI;

namespace ExtractionZero.Combat
{
    /// <summary>
    /// Production tactical HUD: HP, armor, stamina, ammo, fire mode, weapon,
    /// minimap toggle, interact prompt, extraction countdown. FPS stays off unless enabled.
    /// </summary>
    public sealed class EZTacticalHud : MonoBehaviour
    {
        public Text hpLabel;
        public Text armorLabel;
        public Text staminaLabel;
        public Text ammoLabel;
        public Text fireModeLabel;
        public Text weaponLabel;
        public Text interactLabel;
        public Text extractLabel;
        public GameObject minimapRoot;
        public Text fpsLabel;
        public float hp = 100f;
        public float armor = 50f;
        public float stamina = 1f;
        public int magazine = 30;
        public int reserve = 120;
        public string fireMode = "AUTO";
        public string weaponName = "M4A1";
        public string interactPrompt = "";
        public string extractCountdown = "";
        public bool minimapVisible = true;

        void Update()
        {
            if (hpLabel != null) hpLabel.text = $"HP {hp:0}";
            if (armorLabel != null) armorLabel.text = $"ARM {armor:0}";
            if (staminaLabel != null) staminaLabel.text = $"STA {stamina * 100f:0}";
            if (ammoLabel != null) ammoLabel.text = $"{magazine} / {reserve}";
            if (fireModeLabel != null) fireModeLabel.text = fireMode;
            if (weaponLabel != null) weaponLabel.text = weaponName;
            if (interactLabel != null)
            {
                interactLabel.enabled = !string.IsNullOrEmpty(interactPrompt);
                interactLabel.text = interactPrompt;
            }
            if (extractLabel != null)
            {
                extractLabel.enabled = !string.IsNullOrEmpty(extractCountdown);
                extractLabel.text = extractCountdown;
            }
            if (minimapRoot != null) minimapRoot.SetActive(minimapVisible);
            bool showFps = ControlSettingsData.Current != null && ControlSettingsData.Current.showFps;
            if (fpsLabel != null) fpsLabel.enabled = showFps;
        }

        public void ToggleMinimap()
        {
            minimapVisible = !minimapVisible;
        }
    }
}
