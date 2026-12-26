using ExtractionZero.Player;
using UnityEngine;

namespace ExtractionZero.Integration
{
    public enum WeaponRuntimeState
    {
        Idle,
        Fire,
        Reload,
        Inspect
    }

    /// <summary>
    /// EXTRACTION ZERO weapon state machine.
    /// Pattern source: Unity FPS Sample ability states (Idle/Fire/Reload) and
    /// Unity-FPS-Foundation gun trigger/reload/aim behaviours. This adapter does not
    /// replace Phase 1 movement or the 3P-to-1P ADS/Inspect camera.
    /// </summary>
    public sealed class WeaponStateMachine : MonoBehaviour
    {
        [SerializeField] PlayerMovementController movement;
        [SerializeField] CameraPerspectiveController cameraController;

        WeaponRuntimeState _state = WeaponRuntimeState.Idle;
        float _stateTimer;
        int _magazine = 30;
        int _reserve = 90;

        public WeaponRuntimeState State => _state;
        public int Magazine => _magazine;
        public int Reserve => _reserve;

        public void Bind(PlayerMovementController playerMovement, CameraPerspectiveController camera)
        {
            if (movement != null) movement.WeaponHookFired -= OnWeaponHook;
            movement = playerMovement;
            cameraController = camera;
            if (movement != null) movement.WeaponHookFired += OnWeaponHook;
        }

        void OnDestroy()
        {
            if (movement != null) movement.WeaponHookFired -= OnWeaponHook;
        }

        void Update()
        {
            if (_stateTimer <= 0f) return;
            _stateTimer -= Time.deltaTime;
            if (_stateTimer > 0f) return;

            if (_state == WeaponRuntimeState.Reload)
            {
                int need = 30 - _magazine;
                int take = Mathf.Min(need, _reserve);
                _magazine += take;
                _reserve -= take;
            }
            _state = WeaponRuntimeState.Idle;
        }

        void OnWeaponHook(WeaponActionHook hook, int slot)
        {
            if (hook == WeaponActionHook.Fire)
            {
                if (_magazine <= 0)
                {
                    BeginReload(false);
                    return;
                }
                _magazine -= 1;
                Enter(WeaponRuntimeState.Fire, 0.12f);
            }
            else if (hook == WeaponActionHook.Reload || hook == WeaponActionHook.TacticalReload)
            {
                BeginReload(hook == WeaponActionHook.TacticalReload);
            }
            else if (hook == WeaponActionHook.Inspect)
            {
                Enter(WeaponRuntimeState.Inspect, 2.05f);
            }
        }

        void BeginReload(bool tactical)
        {
            if (_reserve <= 0 || _magazine >= 30) return;
            Enter(WeaponRuntimeState.Reload, tactical ? 1.15f : 1.6f);
        }

        void Enter(WeaponRuntimeState state, float duration)
        {
            _state = state;
            _stateTimer = duration;
        }
    }
}
