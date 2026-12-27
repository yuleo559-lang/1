using UnityEngine;

namespace ExtractionZero.Environment
{
    /// <summary>
    /// Procedural wind / distant ambience / surface footsteps. Uses generated clips so the
    /// scene stays license-clean without extra audio packs.
    /// </summary>
    public sealed class EZAmbientSoundscape : MonoBehaviour
    {
        public float masterVolume = 0.85f;
        public float sfxVolume = 0.9f;
        public float ambientVolume = 0.7f;

        AudioSource _wind;
        AudioSource _sfx;
        float _stepTimer;
        Vector3 _lastPos;
        bool _ready;

        void Start()
        {
            _wind = gameObject.AddComponent<AudioSource>();
            _wind.loop = true;
            _wind.playOnAwake = false;
            _wind.spatialBlend = 0f;
            _wind.clip = MakeNoise("EZ_Wind", 2.4f, 0.18f);
            _sfx = gameObject.AddComponent<AudioSource>();
            _sfx.playOnAwake = false;
            _sfx.spatialBlend = 0f;
            _wind.Play();
            _ready = true;
        }

        public void Tick(Transform player, bool indoor)
        {
            if (!_ready || player == null) return;
            _wind.volume = ambientVolume * masterVolume * (indoor ? 0.28f : 0.85f);
            float speed = (player.position - _lastPos).magnitude / Mathf.Max(Time.deltaTime, 0.0001f);
            _lastPos = player.position;
            if (speed < 0.4f) return;
            _stepTimer += Time.deltaTime;
            float cadence = speed > 4.4f ? 0.28f : 0.42f;
            if (_stepTimer < cadence) return;
            _stepTimer = 0f;
            _sfx.pitch = indoor ? 1.12f : 0.92f;
            _sfx.PlayOneShot(MakeNoise("EZ_Step", 0.08f, indoor ? 0.22f : 0.16f), sfxVolume * masterVolume);
        }

        static AudioClip MakeNoise(string name, float seconds, float amp)
        {
            int samples = Mathf.CeilToInt(44100 * seconds);
            AudioClip clip = AudioClip.Create(name, samples, 1, 44100, false);
            float[] data = new float[samples];
            float last = 0f;
            for (int i = 0; i < samples; i++)
            {
                last = last * 0.96f + (Random.value * 2f - 1f) * 0.04f;
                data[i] = last * amp;
            }
            clip.SetData(data, 0);
            return clip;
        }
    }
}
