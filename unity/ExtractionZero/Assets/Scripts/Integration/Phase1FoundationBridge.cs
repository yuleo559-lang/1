using ExtractionZero.Player;
using ExtractionZero.UI;
using UnityEngine;

namespace ExtractionZero.Integration
{
    /// <summary>
    /// Bridges existing Phase 1 controllers to the integrated foundation without
    /// replacing movement, gyro, touch HUD, layout editor, or graphics presets.
    /// </summary>
    public sealed class Phase1FoundationBridge : MonoBehaviour
    {
        [SerializeField] PlayerMovementController movement;
        [SerializeField] CameraPerspectiveController cameraController;
        [SerializeField] GyroscopeAimController gyroscope;
        [SerializeField] MobileTouchInputManager touch;
        [SerializeField] CustomHudLayoutManager layout;
        [SerializeField] GraphicsQualityManager graphics;
        [SerializeField] WeaponStateMachine weapons;

        public bool Phase1SystemsIntact =>
            movement != null &&
            cameraController != null &&
            gyroscope != null &&
            touch != null &&
            layout != null &&
            graphics != null;

        public void Bind(
            PlayerMovementController playerMovement,
            CameraPerspectiveController camera,
            GyroscopeAimController gyro,
            MobileTouchInputManager touchInput,
            CustomHudLayoutManager hudLayout,
            GraphicsQualityManager quality,
            WeaponStateMachine weaponMachine)
        {
            movement = playerMovement;
            cameraController = camera;
            gyroscope = gyro;
            touch = touchInput;
            layout = hudLayout;
            graphics = quality;
            weapons = weaponMachine;
            weapons?.Bind(movement, cameraController);
        }
    }
}
