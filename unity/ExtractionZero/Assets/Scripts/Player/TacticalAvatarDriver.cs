using UnityEngine;

namespace ExtractionZero.Player
{
    /// <summary>
    /// Drives the Grab3D tactical operator: walk/run clips plus procedural crouch, prone,
    /// and a two-handed rifle grip. Does not squash the mesh.
    /// </summary>
    public sealed class TacticalAvatarDriver : MonoBehaviour
    {
        [SerializeField] PlayerMovementController movement;
        [SerializeField] AnimationClip walk;
        [SerializeField] AnimationClip run;
        [SerializeField] Transform rifle;

        Animator _animator;
        Transform _hips;
        float _crouch;
        float _prone;

        public void Bind(PlayerMovementController controller, AnimationClip walkClip, AnimationClip runClip, Transform rifleTransform)
        {
            movement = controller;
            walk = walkClip;
            run = runClip;
            rifle = rifleTransform;
            _animator = GetComponent<Animator>();
            if (_animator == null) _animator = gameObject.AddComponent<Animator>();
            _hips = FindBone("Hips");
        }

        void LateUpdate()
        {
            if (movement == null) return;
            float dt = Time.deltaTime;
            bool moving = movement.CurrentSpeed > 0.2f && movement.IsGrounded && movement.Stance == PlayerStance.Stand;
            if (_animator != null)
            {
                AnimationClip clip = null;
                if (moving && movement.CurrentSpeed > 4.6f) clip = run != null ? run : walk;
                else if (moving) clip = walk;
                if (clip != null && !_animator.GetCurrentAnimatorStateInfo(0).IsName(clip.name))
                {
                    _animator.Play(clip.name);
                }
            }

            _crouch = Mathf.MoveTowards(_crouch, movement.Stance == PlayerStance.Crouch || movement.IsSliding ? 1f : 0f, dt * 6f);
            _prone = Mathf.MoveTowards(_prone, movement.Stance == PlayerStance.Prone ? 1f : 0f, dt * 5f);
            ApplyCrouch(_crouch * (1f - _prone));
            ApplyProne(_prone);
            ApplyGrip();
        }

        void ApplyCrouch(float amount)
        {
            if (amount <= 0.001f) return;
            Rotate("LeftUpLeg", 55f * amount, 0f, 0f);
            Rotate("RightUpLeg", 55f * amount, 0f, 0f);
            Rotate("LeftLeg", -80f * amount, 0f, 0f);
            Rotate("RightLeg", -80f * amount, 0f, 0f);
            if (_hips != null) _hips.localPosition += Vector3.down * 0.28f * amount;
        }

        void ApplyProne(float amount)
        {
            if (amount <= 0.001f || _hips == null) return;
            Vector3 pos = _hips.localPosition;
            pos.y = Mathf.Lerp(pos.y, 0.16f, amount);
            _hips.localPosition = pos;
            Rotate("Hips", 70f * amount, 0f, 0f);
            Rotate("Spine", -10f * amount, 0f, 0f);
            Rotate("neck", -30f * amount, 0f, 0f);
            Rotate("Head", -20f * amount, 0f, 0f);
            Rotate("LeftFoot", 25f * amount, 0f, 0f);
            Rotate("RightFoot", 25f * amount, 0f, 0f);
        }

        void ApplyGrip()
        {
            bool sprint = movement.IsSprinting && movement.Stance == PlayerStance.Stand && !movement.AdsHeld;
            bool prone = movement.Stance == PlayerStance.Prone;
            if (rifle != null)
            {
                rifle.localPosition = prone ? new Vector3(0.04f, 0.28f, 0.42f) : new Vector3(0.08f, 1.22f, 0.24f);
                rifle.localRotation = sprint ? Quaternion.Euler(28f, 140f, -18f) : Quaternion.Euler(4f, 180f, 0f);
            }

            if (sprint)
            {
                Rotate("RightArm", -30f, -20f, 40f);
                Rotate("LeftArm", -20f, 30f, -35f);
            }
            else
            {
                Rotate("RightArm", -50f, -10f, 18f);
                Rotate("RightForeArm", -40f, 0f, 0f);
                Rotate("LeftArm", -55f, 24f, -12f);
                Rotate("LeftForeArm", -50f, 0f, 0f);
            }
        }

        void Rotate(string bone, float x, float y, float z)
        {
            Transform t = FindBone(bone);
            if (t != null) t.localRotation *= Quaternion.Euler(x, y, z);
        }

        Transform FindBone(string name)
        {
            Transform[] all = GetComponentsInChildren<Transform>(true);
            for (int i = 0; i < all.Length; i++)
            {
                if (all[i].name == name) return all[i];
            }
            return null;
        }
    }
}
