using ExtractionZero.Data;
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
    /// Magazine, reload, and inspect timings come from shared/data/weapons.json.
    /// </summary>
    public sealed class WeaponStateMachine : MonoBehaviour
    {
        [SerializeField] PlayerMovementController movement;
        [SerializeField] CameraPerspectiveController cameraController;

        WeaponRuntimeState _state = WeaponRuntimeState.Idle;
        float _stateTimer;
        int _magazine = 30;
        int _reserve = 90;
        WeaponDefinition _weapon;

        public WeaponRuntimeState State => _state;
        public int Magazine => _magazine;
        public int Reserve => _reserve;
        public WeaponDefinition Weapon => _weapon;

        void Awake()
        {
            ApplyWeaponData();
        }

        public void Bind(PlayerMovementController playerMovement, CameraPerspectiveController camera)
        {
            if (movement != null) movement.WeaponHookFired -= OnWeaponHook;
            movement = playerMovement;
            cameraController = camera;
            if (movement != null) movement.WeaponHookFired += OnWeaponHook;
            ApplyWeaponData();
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
                int capacity = MagCapacity();
                int need = capacity - _magazine;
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
                float inspect = _weapon != null ? _weapon.inspectDurationSec : 2.05f;
                Enter(WeaponRuntimeState.Inspect, inspect);
            }
        }

        void BeginReload(bool tactical)
        {
            int capacity = MagCapacity();
            if (_reserve <= 0 || _magazine >= capacity) return;
            float duration = tactical
                ? (_weapon != null ? _weapon.tacticalReloadSec : 2.15f)
                : (_weapon != null ? _weapon.emptyReloadSec : 2.85f);
            Enter(WeaponRuntimeState.Reload, duration);
        }

        void Enter(WeaponRuntimeState state, float duration)
        {
            _state = state;
            _stateTimer = duration;
        }

        void ApplyWeaponData()
        {
            SharedGameDataLoader.EnsureLoaded();
            _weapon = SharedGameDataLoader.GetWeapon("m4a1");
            _magazine = MagCapacity();
        }

        int MagCapacity()
        {
            return _weapon != null && _weapon.magCapacity > 0 ? _weapon.magCapacity : 30;
        }
    }
}
