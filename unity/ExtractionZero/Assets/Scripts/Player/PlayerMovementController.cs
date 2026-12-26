using UnityEngine;

namespace ExtractionZero.Player
{
    public enum PlayerStance
    {
        Stand,
        Crouch,
        Prone
    }

    public enum WeaponActionHook
    {
        None,
        Switch,
        Reload,
        TacticalReload,
        Inspect,
        Fire
    }

    /// <summary>
    /// Phase 1 locomotion: walk, sprint, crouch, prone, jump, vault, slide, lean.
    /// Weapon hooks are live events so Phase 2 can bind without rewriting movement.
    /// </summary>
    [RequireComponent(typeof(CharacterController))]
    public sealed class PlayerMovementController : MonoBehaviour
    {
        [Header("Speeds")]
        [SerializeField] float walkSpeed = 3.4f;
        [SerializeField] float sprintSpeed = 6.2f;
        [SerializeField] float crouchSpeed = 1.7f;
        [SerializeField] float proneSpeed = 0.85f;
        [SerializeField] float slideSpeed = 7.4f;
        [SerializeField] float adsSpeedMultiplier = 0.62f;

        [Header("Stance")]
        [SerializeField] float standHeight = 1.82f;
        [SerializeField] float crouchHeight = 1.18f;
        [SerializeField] float proneHeight = 0.52f;
        [SerializeField] float heightLerp = 12f;
        [SerializeField] float jumpSpeed = 5.4f;
        [SerializeField] float gravity = -18f;

        [Header("Vault / Slide / Lean")]
        [SerializeField] float vaultMinHeight = 0.35f;
        [SerializeField] float vaultMaxHeight = 1.28f;
        [SerializeField] float vaultDuration = 0.42f;
        [SerializeField] float slideDuration = 0.62f;
        [SerializeField] float leanAngle = 18f;
        [SerializeField] float leanOffset = 0.38f;
        [SerializeField] LayerMask vaultMask = ~0;
        [SerializeField] LayerMask obstructionMask = ~0;

        CharacterController _controller;
        PlayerStance _stance = PlayerStance.Stand;
        Vector3 _velocity;
        float _stamina = 1f;
        float _slideTimer;
        float _vaultTimer;
        float _lean;
        float _targetLean;
        Vector3 _vaultStart;
        Vector3 _vaultEnd;
        bool _vaulting;
        bool _sliding;
        int _weaponSlot = 1;

        public PlayerStance Stance => _stance;
        public float Stamina => _stamina;
        public float Lean => _lean;
        public float LeanOffset => _lean * leanOffset;
        public float LeanAngle => _lean * leanAngle;
        public bool IsGrounded => _controller != null && _controller.isGrounded;
        public bool IsSprinting { get; private set; }
        public bool IsSliding => _sliding;
        public bool IsVaulting => _vaulting;
        public bool AdsHeld { get; set; }
        public bool FireHeld { get; set; }
        public Vector2 MoveInput { get; set; }
        public bool SprintHeld { get; set; }
        public bool JumpPressed { get; set; }
        public bool CrouchPressed { get; set; }
        public bool PronePressed { get; set; }
        public bool LeanLeftHeld { get; set; }
        public bool LeanRightHeld { get; set; }
        public WeaponActionHook LastWeaponHook { get; private set; }
        public int WeaponSlot => _weaponSlot;
        public float CurrentSpeed { get; private set; }
        public float Height => _controller != null ? _controller.height : standHeight;

        public event System.Action<WeaponActionHook, int> WeaponHookFired;

        void Awake()
        {
            _controller = GetComponent<CharacterController>();
            _controller.height = standHeight;
            _controller.center = new Vector3(0f, standHeight * 0.5f, 0f);
            _controller.radius = 0.34f;
            _controller.stepOffset = 0.4f;
            _controller.slopeLimit = 50f;
        }

        public void RequestWeaponSwitch(int slot)
        {
            _weaponSlot = Mathf.Clamp(slot, 1, 3);
            FireHook(WeaponActionHook.Switch);
        }

        public void RequestReload(bool tactical)
        {
            FireHook(tactical ? WeaponActionHook.TacticalReload : WeaponActionHook.Reload);
        }

        public void RequestInspect()
        {
            FireHook(WeaponActionHook.Inspect);
        }

        public void RequestFire()
        {
            FireHook(WeaponActionHook.Fire);
        }

        void FireHook(WeaponActionHook hook)
        {
            LastWeaponHook = hook;
            WeaponHookFired?.Invoke(hook, _weaponSlot);
        }

        void Update()
        {
            float dt = Time.deltaTime;
            LastWeaponHook = WeaponActionHook.None;

            if (_vaulting)
            {
                TickVault(dt);
                ConsumeButtons();
                return;
            }

            HandleStanceToggles();
            UpdateLean(dt);
            UpdateHeight(dt);
            TickMotor(dt);
            ConsumeButtons();
        }

        void HandleStanceToggles()
        {
            if (PronePressed)
            {
                _stance = _stance == PlayerStance.Prone ? PlayerStance.Stand : PlayerStance.Prone;
                _sliding = false;
            }
            else if (CrouchPressed)
            {
                bool canSlide = SprintHeld && _stance == PlayerStance.Stand && IsGrounded && _stamina > 0.12f && MoveInput.sqrMagnitude > 0.2f;
                if (canSlide)
                {
                    _sliding = true;
                    _slideTimer = slideDuration;
                    _stance = PlayerStance.Crouch;
                    _stamina = Mathf.Max(0f, _stamina - 0.18f);
                }
                else
                {
                    _stance = _stance == PlayerStance.Crouch ? PlayerStance.Stand : PlayerStance.Crouch;
                    _sliding = false;
                }
            }
        }

        void UpdateLean(float dt)
        {
            _targetLean = 0f;
            if (LeanLeftHeld) _targetLean -= 1f;
            if (LeanRightHeld) _targetLean += 1f;
            if (Mathf.Abs(_targetLean) > 0.01f)
            {
                Vector3 origin = transform.position + Vector3.up * Mathf.Max(0.4f, Height * 0.82f);
                Vector3 dir = transform.right * _targetLean;
                if (Physics.SphereCast(origin, 0.16f, dir, out _, 0.55f, obstructionMask, QueryTriggerInteraction.Ignore))
                {
                    _targetLean *= 0.25f;
                }
            }
            _lean = Mathf.Lerp(_lean, _targetLean, 1f - Mathf.Exp(-10f * dt));
        }

        void UpdateHeight(float dt)
        {
            float target = _stance == PlayerStance.Prone ? proneHeight : _stance == PlayerStance.Crouch ? crouchHeight : standHeight;
            if (_sliding) target = crouchHeight * 0.82f;

            Vector3 top = transform.position + Vector3.up * (target + 0.08f);
            if (Physics.SphereCast(transform.position + Vector3.up * 0.2f, 0.2f, Vector3.up, out RaycastHit hit, target, obstructionMask, QueryTriggerInteraction.Ignore))
            {
                target = Mathf.Max(proneHeight, hit.distance + 0.12f);
                if (target < crouchHeight + 0.05f && _stance == PlayerStance.Stand)
                {
                    _stance = PlayerStance.Crouch;
                }
            }

            float next = Mathf.Lerp(_controller.height, target, 1f - Mathf.Exp(-heightLerp * dt));
            _controller.height = next;
            _controller.center = new Vector3(0f, next * 0.5f, 0f);
        }

        void TickMotor(float dt)
        {
            Vector3 wish = transform.right * MoveInput.x + transform.forward * MoveInput.y;
            if (wish.sqrMagnitude > 1f) wish.Normalize();

            IsSprinting = SprintHeld && _stance == PlayerStance.Stand && !_sliding && !AdsHeld && wish.sqrMagnitude > 0.2f && _stamina > 0.02f && IsGrounded;
            if (IsSprinting) _stamina = Mathf.Max(0f, _stamina - dt * 0.28f);
            else _stamina = Mathf.Min(1f, _stamina + dt * 0.18f);

            float speed = walkSpeed;
            if (_stance == PlayerStance.Crouch) speed = crouchSpeed;
            if (_stance == PlayerStance.Prone) speed = proneSpeed;
            if (IsSprinting) speed = sprintSpeed;
            if (AdsHeld) speed *= adsSpeedMultiplier;

            Vector3 planar;
            if (_sliding)
            {
                _slideTimer -= dt;
                float slide = slideSpeed * Mathf.Max(0f, _slideTimer / slideDuration);
                planar = transform.forward * slide;
                if (_slideTimer <= 0f) _sliding = false;
            }
            else
            {
                planar = wish * speed;
            }

            CurrentSpeed = new Vector3(planar.x, 0f, planar.z).magnitude;

            if (JumpPressed && IsGrounded && _stance != PlayerStance.Prone)
            {
                if (TryBeginVault())
                {
                    return;
                }
                if (_stance == PlayerStance.Crouch) _stance = PlayerStance.Stand;
                _velocity.y = jumpSpeed;
            }

            if (IsGrounded && _velocity.y < 0f) _velocity.y = -2f;
            _velocity.y += gravity * dt;

            Vector3 motion = planar + Vector3.up * _velocity.y;
            _controller.Move(motion * dt);
        }

        bool TryBeginVault()
        {
            Vector3 origin = transform.position + Vector3.up * 0.45f;
            if (!Physics.Raycast(origin, transform.forward, out RaycastHit hit, 0.85f, vaultMask, QueryTriggerInteraction.Ignore))
            {
                return false;
            }

            float obstacleTop = hit.collider.bounds.max.y;
            float height = obstacleTop - transform.position.y;
            if (height < vaultMinHeight || height > vaultMaxHeight) return false;
            if (!hit.collider.CompareTag("Vaultable") && hit.collider.bounds.size.y > vaultMaxHeight) return false;

            Vector3 land = hit.point + transform.forward * 1.15f;
            land.y = obstacleTop;
            if (Physics.Raycast(land + Vector3.up * 2f, Vector3.down, out RaycastHit ground, 3f, obstructionMask, QueryTriggerInteraction.Ignore))
            {
                land.y = ground.point.y;
            }

            _vaulting = true;
            _vaultTimer = 0f;
            _vaultStart = transform.position;
            _vaultEnd = land;
            _stance = PlayerStance.Stand;
            _controller.enabled = false;
            return true;
        }

        void TickVault(float dt)
        {
            _vaultTimer += dt / vaultDuration;
            float t = Mathf.Clamp01(_vaultTimer);
            float smooth = t * t * (3f - 2f * t);
            Vector3 pos = Vector3.Lerp(_vaultStart, _vaultEnd, smooth);
            pos.y += Mathf.Sin(t * Mathf.PI) * 0.55f;
            transform.position = pos;
            CurrentSpeed = 3.4f;
            if (t >= 1f)
            {
                transform.position = _vaultEnd;
                _vaulting = false;
                _controller.enabled = true;
                _velocity = Vector3.zero;
            }
        }

        void ConsumeButtons()
        {
            JumpPressed = false;
            CrouchPressed = false;
            PronePressed = false;
        }
    }
}
