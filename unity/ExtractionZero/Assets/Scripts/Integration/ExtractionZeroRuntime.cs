using ExtractionZero.Data;
using ExtractionZero.Extraction;
using ExtractionZero.Player;
using ExtractionZero.ThirdParty.FreeSurvivalZombieKitAdapted;
using ExtractionZero.UI;
using ExtractionZero.Weapons;
using UnityEngine;

namespace ExtractionZero.Integration
{
    /// <summary>
    /// Scene runtime that attaches the integration layer beside existing Phase 1 systems.
    /// </summary>
    public sealed class ExtractionZeroRuntime : MonoBehaviour
    {
        void Start()
        {
            SharedGameDataLoader.EnsureLoaded();
            PlayerMovementController movement = FindFirstObjectByType<PlayerMovementController>();
            CameraPerspectiveController camera = FindFirstObjectByType<CameraPerspectiveController>();
            GyroscopeAimController gyro = FindFirstObjectByType<GyroscopeAimController>();
            MobileTouchInputManager touch = FindFirstObjectByType<MobileTouchInputManager>();
            CustomHudLayoutManager layout = FindFirstObjectByType<CustomHudLayoutManager>();
            GraphicsQualityManager graphics = FindFirstObjectByType<GraphicsQualityManager>();

            WeaponStateMachine weapons = gameObject.GetComponent<WeaponStateMachine>() ?? gameObject.AddComponent<WeaponStateMachine>();
            Phase1FoundationBridge bridge = gameObject.GetComponent<Phase1FoundationBridge>() ?? gameObject.AddComponent<Phase1FoundationBridge>();
            IosPerformanceConfig perf = gameObject.GetComponent<IosPerformanceConfig>() ?? gameObject.AddComponent<IosPerformanceConfig>();
            AiDistanceTickScheduler ticks = gameObject.GetComponent<AiDistanceTickScheduler>() ?? gameObject.AddComponent<AiDistanceTickScheduler>();
            RaidSessionController raid = gameObject.GetComponent<RaidSessionController>() ?? gameObject.AddComponent<RaidSessionController>();
            WeaponInspectHooks inspect = gameObject.GetComponent<WeaponInspectHooks>() ?? gameObject.AddComponent<WeaponInspectHooks>();
            AdaptedSurvivalSystems survival = gameObject.GetComponent<AdaptedSurvivalSystems>() ?? gameObject.AddComponent<AdaptedSurvivalSystems>();
            M4A1CombatRuntime combat = gameObject.GetComponent<M4A1CombatRuntime>() ?? gameObject.AddComponent<M4A1CombatRuntime>();

            bridge.Bind(movement, camera, gyro, touch, layout, graphics, weapons);
            inspect.Bind(weapons);
            combat.Bind(weapons, movement, camera);
            if (movement != null) ticks.Bind(movement.transform, perf);
            if (raid.backpack.items.Count == 0)
            {
                raid.backpack.TryAdd(new GridItem { id = "m4a1", displayName = "M4A1", kind = ItemKind.Weapon, width = 4, height = 2, tier = 3 });
            }
        }
    }
}
