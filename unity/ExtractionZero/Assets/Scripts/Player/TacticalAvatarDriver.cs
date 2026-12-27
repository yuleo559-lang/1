using UnityEngine;
using UnityEngine.Animations;
using UnityEngine.Playables;

namespace ExtractionZero.Player
{
    /// <summary>
    /// Plays Mixamo SWAT rifle and prone clips through Playables and keeps the M4 parented to the right hand.
    /// </summary>
    public sealed class TacticalAvatarDriver : MonoBehaviour
    {
        [SerializeField] PlayerMovementController movement;
        [SerializeField] AnimationClip idle;
        [SerializeField] AnimationClip walk;
        [SerializeField] AnimationClip run;
        [SerializeField] AnimationClip crouch;
        [SerializeField] AnimationClip prone;
        [SerializeField] Transform rifle;

        Animator _animator;
        PlayableGraph _graph;
        AnimationMixerPlayable _mixer;
        AnimationClipPlayable[] _playables;
        int _active = -1;
        float _blend;
        Transform _rightHand;
        Transform _leftHand;
        Transform _rightMiddle;
        Transform _mount;
        bool _riflePrepared;

        public void Bind(
            PlayerMovementController controller,
            AnimationClip idleClip,
            AnimationClip walkClip,
            AnimationClip runClip,
            AnimationClip crouchClip,
            AnimationClip proneClip,
            Transform rifleTransform)
        {
            movement = controller;
            idle = idleClip;
            walk = walkClip;
            run = runClip;
            crouch = crouchClip;
            prone = proneClip;
            rifle = rifleTransform;
            BuildGraph();
        }

        void OnEnable()
        {
            if (!_graph.IsValid() && idle != null) BuildGraph();
        }

        void OnDisable()
        {
            if (_graph.IsValid()) _graph.Destroy();
        }

        void LateUpdate()
        {
            if (movement == null) return;
            if (!_graph.IsValid() && idle != null) BuildGraph();
            if (_graph.IsValid())
            {
                int next = 0;
                if (movement.Stance == PlayerStance.Prone) next = 4;
                else if (movement.Stance == PlayerStance.Crouch || movement.IsSliding) next = 3;
                else if (movement.CurrentSpeed > 0.2f && movement.IsGrounded)
                {
                    next = movement.CurrentSpeed > 4.6f ? 2 : 1;
                }
                if (next != _active)
                {
                    _active = next;
                    _blend = 0f;
                }
                _blend = Mathf.MoveTowards(_blend, 1f, Time.deltaTime / 0.18f);
                for (int i = 0; i < 5; i++)
                {
                    float target = i == _active ? 1f : 0f;
                    float current = _mixer.GetInputWeight(i);
                    _mixer.SetInputWeight(i, Mathf.Lerp(current, target, _blend));
                }
            }
            AlignRifle();
            KeepAboveGround();
        }

        void BuildGraph()
        {
            if (_graph.IsValid()) _graph.Destroy();
            _animator = GetComponent<Animator>();
            if (_animator == null) _animator = gameObject.AddComponent<Animator>();
            Loop(idle);
            Loop(walk);
            Loop(run);
            Loop(crouch);
            Loop(prone);
            _graph = PlayableGraph.Create("ExtractionZeroSwat");
            AnimationPlayableOutput output = AnimationPlayableOutput.Create(_graph, "Swat", _animator);
            _mixer = AnimationMixerPlayable.Create(_graph, 5);
            _playables = new AnimationClipPlayable[5];
            AnimationClip[] clips = { idle, walk, run, crouch, prone };
            for (int i = 0; i < 5; i++)
            {
                AnimationClip clip = clips[i] != null ? clips[i] : idle;
                _playables[i] = AnimationClipPlayable.Create(_graph, clip);
                _graph.Connect(_playables[i], 0, _mixer, i);
                _mixer.SetInputWeight(i, i == 0 ? 1f : 0f);
            }
            output.SetSourcePlayable(_mixer);
            _graph.Play();
            _active = 0;
            _blend = 1f;
        }

        static void Loop(AnimationClip clip)
        {
            if (clip != null) clip.wrapMode = WrapMode.Loop;
        }

        void AlignRifle()
        {
            if (rifle == null) return;
            if (_rightHand == null)
            {
                _rightHand = FindBone("mixamorig:RightHand") ?? FindBone("mixamorigRightHand");
                _leftHand = FindBone("mixamorig:LeftHand") ?? FindBone("mixamorigLeftHand");
                _rightMiddle = FindBone("mixamorig:RightHandMiddle1") ?? FindBone("mixamorigRightHandMiddle1");
                _mount = rifle.parent;
            }
            if (_rightHand == null || _leftHand == null || _mount == null) return;

            Vector3 hand = _rightHand.position;
            Vector3 palm = hand;
            if (_rightMiddle != null)
            {
                Vector3 finger = _rightMiddle.position - hand;
                if (finger.sqrMagnitude > 0.0000001f) palm += finger.normalized * 0.038f;
            }

            Vector3 barrel = _leftHand.position - hand;
            if (barrel.sqrMagnitude < 0.0025f) barrel = transform.forward;
            barrel.Normalize();
            Vector3 upHint = Mathf.Abs(barrel.y) > 0.92f ? transform.forward : Vector3.up;
            _mount.SetPositionAndRotation(palm, Quaternion.LookRotation(barrel, upHint));
            float handScale = Mathf.Max(0.0001f, _rightHand.lossyScale.x);
            // Keep the mount at world scale 1 so the carbine stays in meters.
            _mount.localScale = Vector3.one / handScale;
            Vector3 worldScale = _mount.lossyScale;
            if (worldScale.x > 0.0001f)
            {
                _mount.localScale *= 1f / worldScale.x;
            }
            if (!_riflePrepared) PrepareRifle();
        }

        void PrepareRifle()
        {
            Transform muzzle = FindBoneOn(rifle, "muzzle");
            Transform trigger = FindBoneOn(rifle, "trigger");
            if (muzzle != null && trigger != null)
            {
                Vector3 barrel = muzzle.position - trigger.position;
                if (barrel.sqrMagnitude > 0.000001f)
                {
                    Quaternion align = Quaternion.FromToRotation(barrel.normalized, _mount.forward);
                    rifle.rotation = align * rifle.rotation;
                }
                Vector3 grip = trigger.position + Vector3.down * 0.028f;
                rifle.position += _mount.position - grip;
            }
            _riflePrepared = true;
        }

        Transform FindBone(string name)
        {
            return FindBoneOn(transform, name);
        }

        static Transform FindBoneOn(Transform root, string name)
        {
            if (root == null) return null;
            if (root.name == name) return root;
            for (int i = 0; i < root.childCount; i++)
            {
                Transform found = FindBoneOn(root.GetChild(i), name);
                if (found != null) return found;
            }
            return null;
        }

        void KeepAboveGround()
        {
            Vector3 local = transform.localPosition;
            local.y = 0f;
            transform.localPosition = local;

            float minY = float.PositiveInfinity;
            foreach (SkinnedMeshRenderer skin in GetComponentsInChildren<SkinnedMeshRenderer>())
            {
                if (rifle != null && skin.transform.IsChildOf(rifle)) continue;
                skin.updateWhenOffscreen = true;
                Mesh baked = new Mesh();
                skin.BakeMesh(baked);
                Vector3[] vertices = baked.vertices;
                Matrix4x4 matrix = skin.transform.localToWorldMatrix;
                int step = vertices.Length > 2400 ? 2 : 1;
                for (int i = 0; i < vertices.Length; i += step)
                {
                    float y = matrix.MultiplyPoint3x4(vertices[i]).y;
                    if (y < minY) minY = y;
                }
                Destroy(baked);
            }
            if (float.IsInfinity(minY)) return;
            float floor = transform.parent != null ? transform.parent.position.y : 0f;
            bool prone = movement != null && movement.Stance == PlayerStance.Prone;
            float lift = floor + (prone ? 0.0f : 0.006f) - minY;
            if (Mathf.Abs(lift) > 0.0005f)
            {
                Vector3 pos = transform.position;
                pos.y += lift;
                transform.position = pos;
            }
        }
    }
}
