using ExtractionZero.Data;
using ExtractionZero.Player;
using UnityEngine;

namespace ExtractionZero.Integration
{
    public enum WeaponRuntimeState
    {
        Idle,
        Firing,
        TacticalReload,
        EmptyReload,
        Inspecting,
        Switching,
        Sprinting
    }

    public enum FireMode
    {
        Semi,
        Auto
    }

    /// <summary>
    /// EXTRACTION ZERO M4A1 state machine driven by shared/data/weapons.json.
    /// Does not replace Phase 1 movement or the 3P-to-1P ADS/Inspect camera.
    /// </summary>
    public sealed class WeaponStateMachine : MonoBehaviour
    {
        [SerializeField] PlayerMovementController movement;
        [SerializeField] CameraPerspectiveController cameraController;

        WeaponRuntimeState _state = WeaponRuntimeState.Idle;
        FireMode _fireMode = FireMode.Auto;
        float _stateTimer;
        float _cooldown;
        int _magazine = 30;
        int _chambered = 1;
        int _reserve = 90;
        float _durability = 100f;
        bool _semiLatch;
        WeaponDefinition _weapon;
        AmmoDefinition _ammo;

        public WeaponRuntimeState State => _state;
        public FireMode Mode => _fireMode;
        public int Magazine => _magazine;
        public int Chambered => _chambered;
        public int Reserve => _reserve;
        public float Durability => _durability;
        public WeaponDefinition Weapon => _weapon;
        public AmmoDefinition Ammo => _ammo;
        public bool IsInspecting => _state == WeaponRuntimeState.Inspecting;
        public event System.Action ShotFired;
        public event System.Action DryFired;
        public event System.Action<bool> ReloadStarted;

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
            if (cameraController != null && _weapon != null)
            {
                cameraController.ConfigureWeaponFeel(_weapon.adsFov, _weapon.recoilRecoveryRate);
            }
        }

        void OnDestroy()
        {
            if (movement != null) movement.WeaponHookFired -= OnWeaponHook;
        }

        void Update()
        {
            float dt = Mathf.Min(0.25f, Time.deltaTime);
            _cooldown = Mathf.Max(0f, _cooldown - dt);
            if (_stateTimer > 0f)
            {
                _stateTimer -= dt;
                if (_stateTimer <= 0f) FinishTimedState();
            }

            bool sprinting = movement != null && movement.IsSprinting;
            bool ads = movement != null && movement.AdsHeld;
            bool fireHeld = movement != null && movement.FireHeld;

            if (sprinting)
            {
                InterruptInspect();
                if (_state == WeaponRuntimeState.Idle || _state == WeaponRuntimeState.Firing || _state == WeaponRuntimeState.Sprinting)
                {
                    _state = WeaponRuntimeState.Sprinting;
                }
                _semiLatch = false;
                return;
            }
            if (_state == WeaponRuntimeState.Sprinting) _state = WeaponRuntimeState.Idle;

            if (_state == WeaponRuntimeState.Inspecting && (fireHeld || ads))
            {
                InterruptInspect();
            }

            if (_state == WeaponRuntimeState.TacticalReload ||
                _state == WeaponRuntimeState.EmptyReload ||
                _state == WeaponRuntimeState.Switching ||
                _state == WeaponRuntimeState.Inspecting)
            {
                return;
            }

            bool wantsShot = _fireMode == FireMode.Auto ? fireHeld : fireHeld && !_semiLatch;
            if (!fireHeld) _semiLatch = false;
            if (!wantsShot)
            {
                if (_state == WeaponRuntimeState.Firing) _state = WeaponRuntimeState.Idle;
                return;
            }
            if (_fireMode == FireMode.Semi) _semiLatch = true;
            TryFire();
        }

        public void ToggleFireMode()
        {
            _fireMode = _fireMode == FireMode.Auto ? FireMode.Semi : FireMode.Auto;
        }

        public float CurrentSpread(bool ads, bool moving, PlayerStance stance)
        {
            float spread = ads ? WeaponOrDefault().adsSpreadDeg : WeaponOrDefault().hipSpreadDeg;
            if (moving) spread *= ads ? 1.18f : 1.45f;
            if (stance == PlayerStance.Crouch) spread *= 0.78f;
            if (stance == PlayerStance.Prone) spread *= 0.62f;
            return spread;
        }

        void OnWeaponHook(WeaponActionHook hook, int slot)
        {
            if (hook == WeaponActionHook.Fire)
            {
                if (movement != null) movement.FireHeld = true;
                TryFire();
            }
            else if (hook == WeaponActionHook.Reload || hook == WeaponActionHook.TacticalReload)
            {
                BeginReload();
            }
            else if (hook == WeaponActionHook.Inspect)
            {
                BeginInspect();
            }
            else if (hook == WeaponActionHook.Switch)
            {
                InterruptInspect();
                Enter(WeaponRuntimeState.Switching, 0.28f);
            }
        }

        void TryFire()
        {
            if (_state == WeaponRuntimeState.TacticalReload ||
                _state == WeaponRuntimeState.EmptyReload ||
                _state == WeaponRuntimeState.Switching ||
                _state == WeaponRuntimeState.Sprinting)
            {
                return;
            }
            if (_cooldown > 0f) return;
            if (_chambered <= 0)
            {
                _cooldown = 0.12f;
                DryFired?.Invoke();
                if (_reserve > 0 || _magazine > 0) BeginReload();
                return;
            }

            _chambered = 0;
            if (_magazine > 0)
            {
                _magazine -= 1;
                _chambered = 1;
            }
            _durability = Mathf.Max(0f, _durability - WeaponOrDefault().durabilityLossPerShot);
            _cooldown = 60f / Mathf.Max(1f, WeaponOrDefault().fireRateRpm);
            _state = WeaponRuntimeState.Firing;
            ShotFired?.Invoke();
        }

        void BeginReload()
        {
            if (_state == WeaponRuntimeState.TacticalReload || _state == WeaponRuntimeState.EmptyReload || _state == WeaponRuntimeState.Switching)
            {
                return;
            }
            if (_reserve <= 0) return;
            if (_magazine >= MagCapacity() && _chambered > 0) return;
            InterruptInspect();
            bool empty = _magazine <= 0 && _chambered <= 0;
            float duration = empty ? WeaponOrDefault().emptyReloadSec : WeaponOrDefault().tacticalReloadSec;
            Enter(empty ? WeaponRuntimeState.EmptyReload : WeaponRuntimeState.TacticalReload, duration);
            ReloadStarted?.Invoke(empty);
        }

        void BeginInspect()
        {
            if (_state == WeaponRuntimeState.TacticalReload || _state == WeaponRuntimeState.EmptyReload || _state == WeaponRuntimeState.Switching)
            {
                return;
            }
            Enter(WeaponRuntimeState.Inspecting, WeaponOrDefault().inspectDurationSec);
        }

        void InterruptInspect()
        {
            if (_state == WeaponRuntimeState.Inspecting)
            {
                _state = WeaponRuntimeState.Idle;
                _stateTimer = 0f;
            }
        }

        void FinishTimedState()
        {
            if (_state == WeaponRuntimeState.TacticalReload)
            {
                int need = MagCapacity() - _magazine;
                int take = Mathf.Min(need, _reserve);
                _magazine += take;
                _reserve -= take;
            }
            else if (_state == WeaponRuntimeState.EmptyReload)
            {
                int need = MagCapacity() - _magazine;
                int take = Mathf.Min(need, _reserve);
                _magazine += take;
                _reserve -= take;
                if (_chambered <= 0 && _magazine > 0)
                {
                    _magazine -= 1;
                    _chambered = 1;
                }
            }
            _state = WeaponRuntimeState.Idle;
            _stateTimer = 0f;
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
            _ammo = SharedGameDataLoader.GetAmmo(_weapon.defaultAmmoId);
            _magazine = MagCapacity();
            _chambered = _weapon.chamberCapacity > 0 ? 1 : 0;
            _durability = _weapon.durabilityMax;
            _fireMode = FireMode.Auto;
        }

        int MagCapacity()
        {
            return WeaponOrDefault().magCapacity > 0 ? WeaponOrDefault().magCapacity : 30;
        }

        WeaponDefinition WeaponOrDefault()
        {
            return _weapon ?? SharedGameDataLoader.GetWeapon("m4a1");
        }
    }
}
