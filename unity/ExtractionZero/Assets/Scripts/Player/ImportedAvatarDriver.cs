using UnityEngine;
using UnityEngine.Animations;
using UnityEngine.Playables;

namespace ExtractionZero.Player
{
    /// <summary>
    /// Plays imported Idle/Walk/Run clips on a rigged soldier without requiring a hand-authored Animator Controller.
    /// </summary>
    public sealed class ImportedAvatarDriver : MonoBehaviour
    {
        [SerializeField] PlayerMovementController movement;
        [SerializeField] AnimationClip idle;
        [SerializeField] AnimationClip walk;
        [SerializeField] AnimationClip run;

        PlayableGraph _graph;
        AnimationMixerPlayable _mixer;
        AnimationClipPlayable _idlePlayable;
        AnimationClipPlayable _walkPlayable;
        AnimationClipPlayable _runPlayable;
        int _active = -1;

        public void Bind(PlayerMovementController controller, AnimationClip idleClip, AnimationClip walkClip, AnimationClip runClip)
        {
            movement = controller;
            idle = idleClip;
            walk = walkClip;
            run = runClip;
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

        void Update()
        {
            if (!_graph.IsValid() || movement == null) return;
            int next = 0;
            if (movement.CurrentSpeed > 4.6f && movement.IsGrounded) next = 2;
            else if (movement.CurrentSpeed > 0.2f && movement.IsGrounded) next = 1;
            if (next == _active) return;
            _mixer.SetInputWeight(0, next == 0 ? 1f : 0f);
            _mixer.SetInputWeight(1, next == 1 ? 1f : 0f);
            _mixer.SetInputWeight(2, next == 2 ? 1f : 0f);
            _active = next;
        }

        void BuildGraph()
        {
            if (_graph.IsValid()) _graph.Destroy();
            Animator animator = GetComponent<Animator>();
            if (animator == null) animator = gameObject.AddComponent<Animator>();
            _graph = PlayableGraph.Create("ExtractionZeroAvatar");
            AnimationPlayableOutput output = AnimationPlayableOutput.Create(_graph, "Avatar", animator);
            _mixer = AnimationMixerPlayable.Create(_graph, 3);
            _idlePlayable = AnimationClipPlayable.Create(_graph, idle != null ? idle : walk);
            _walkPlayable = AnimationClipPlayable.Create(_graph, walk != null ? walk : idle);
            _runPlayable = AnimationClipPlayable.Create(_graph, run != null ? run : walk);
            _graph.Connect(_idlePlayable, 0, _mixer, 0);
            _graph.Connect(_walkPlayable, 0, _mixer, 1);
            _graph.Connect(_runPlayable, 0, _mixer, 2);
            _mixer.SetInputWeight(0, 1f);
            output.SetSourcePlayable(_mixer);
            _graph.Play();
            _active = 0;
        }
    }
}
