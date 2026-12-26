using UnityEngine;

namespace ExtractionZero.Player
{
    /// <summary>
    /// Pushes locomotion state into both first-person and third-person Animators.
    /// Safe when a rig has no Animator yet: parameters are applied only if present.
    /// </summary>
    public sealed class PlayerAnimatorBridge : MonoBehaviour
    {
        [SerializeField] PlayerMovementController movement;
        [SerializeField] Animator firstPersonAnimator;
        [SerializeField] Animator thirdPersonAnimator;

        static readonly int SpeedHash = Animator.StringToHash("Speed");
        static readonly int StanceHash = Animator.StringToHash("Stance");
        static readonly int GroundedHash = Animator.StringToHash("Grounded");
        static readonly int SprintHash = Animator.StringToHash("Sprinting");
        static readonly int SlideHash = Animator.StringToHash("Sliding");
        static readonly int VaultHash = Animator.StringToHash("Vaulting");
        static readonly int LeanHash = Animator.StringToHash("Lean");
        static readonly int AdsHash = Animator.StringToHash("Ads");
        static readonly int WeaponHash = Animator.StringToHash("WeaponSlot");
        static readonly int ReloadHash = Animator.StringToHash("Reload");
        static readonly int InspectHash = Animator.StringToHash("Inspect");
        static readonly int FireHash = Animator.StringToHash("Fire");

        public void Bind(PlayerMovementController controller, Animator fp, Animator tp)
        {
            if (movement != null)
            {
                movement.WeaponHookFired -= OnWeaponHook;
            }
            movement = controller;
            firstPersonAnimator = fp;
            thirdPersonAnimator = tp;
            if (movement != null)
            {
                movement.WeaponHookFired += OnWeaponHook;
            }
        }

        void OnEnable()
        {
            if (movement != null) movement.WeaponHookFired += OnWeaponHook;
        }

        void OnDisable()
        {
            if (movement != null) movement.WeaponHookFired -= OnWeaponHook;
        }

        void Update()
        {
            if (movement == null) return;
            Apply(firstPersonAnimator);
            Apply(thirdPersonAnimator);
        }

        void Apply(Animator animator)
        {
            if (animator == null || animator.runtimeAnimatorController == null) return;
            animator.SetFloat(SpeedHash, movement.CurrentSpeed);
            animator.SetInteger(StanceHash, (int)movement.Stance);
            animator.SetBool(GroundedHash, movement.IsGrounded);
            animator.SetBool(SprintHash, movement.IsSprinting);
            animator.SetBool(SlideHash, movement.IsSliding);
            animator.SetBool(VaultHash, movement.IsVaulting);
            animator.SetFloat(LeanHash, movement.Lean);
            animator.SetBool(AdsHash, movement.AdsHeld);
            animator.SetInteger(WeaponHash, movement.WeaponSlot);
        }

        void OnWeaponHook(WeaponActionHook hook, int slot)
        {
            Trigger(firstPersonAnimator, hook);
            Trigger(thirdPersonAnimator, hook);
        }

        static void Trigger(Animator animator, WeaponActionHook hook)
        {
            if (animator == null || animator.runtimeAnimatorController == null) return;
            if (hook == WeaponActionHook.Reload || hook == WeaponActionHook.TacticalReload) animator.SetTrigger(ReloadHash);
            if (hook == WeaponActionHook.Inspect) animator.SetTrigger(InspectHash);
            if (hook == WeaponActionHook.Fire) animator.SetTrigger(FireHash);
        }
    }
}
