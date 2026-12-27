using Nexora.FPSDemo.ProceduralMotion;
using Nexora.InventorySystem;
using UnityEngine;

namespace ExtractionZero.Combat
{
    /// <summary>
    /// EXTRACTION ZERO M4A1 item. Inherits the real Unity-FPS-Foundation
    /// <see cref="ItemDefinition"/> and stores the Motion_AR preset plus
    /// AutomaticRifle_02 Get/Hide/Idle/Reload/Shot clips used by the handheld.
    /// </summary>
    [CreateAssetMenu(menuName = "Extraction Zero/Weapons/M4A1 Item Definition", fileName = "EZ_M4A1_ItemDefinition")]
    public sealed class EZWeaponItemDefinition : ItemDefinition
    {
        [SerializeField] CharacterMotionDataPreset motionPreset;
        [SerializeField] AnimationClip getClip;
        [SerializeField] AnimationClip hideClip;
        [SerializeField] AnimationClip idleClip;
        [SerializeField] AnimationClip reloadClip;
        [SerializeField] AnimationClip shotClip;
        [SerializeField] string sharedWeaponId = "m4a1";

        public CharacterMotionDataPreset MotionPreset => motionPreset;
        public AnimationClip GetClip => getClip;
        public AnimationClip HideClip => hideClip;
        public AnimationClip IdleClip => idleClip;
        public AnimationClip ReloadClip => reloadClip;
        public AnimationClip ShotClip => shotClip;
        public string SharedWeaponId => sharedWeaponId;
    }
}
