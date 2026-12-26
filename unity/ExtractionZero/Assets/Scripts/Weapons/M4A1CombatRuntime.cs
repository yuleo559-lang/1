using ExtractionZero.Data;
using ExtractionZero.Integration;
using ExtractionZero.Player;
using UnityEngine;

namespace ExtractionZero.Weapons
{
    /// <summary>
    /// Playable M4A1 combat layer: ballistics, recoil, procedural audio, casings, and range targets.
    /// Built beside Phase 1 movement/camera rather than replacing them.
    /// </summary>
    public sealed class M4A1CombatRuntime : MonoBehaviour
    {
        WeaponStateMachine _weapons;
        PlayerMovementController _movement;
        CameraPerspectiveController _camera;
        AudioSource _audio;
        Light _muzzle;
        Transform _casingRoot;
        readonly GameObject[] _casings = new GameObject[24];
        readonly Vector3[] _casingVel = new Vector3[24];
        readonly Vector3[] _casingSpin = new Vector3[24];
        readonly float[] _casingLife = new float[24];
        string _lastHit = "";
        AudioClip _shotClip;
        AudioClip _dryClip;
        AudioClip _reloadClip;

        public void Bind(WeaponStateMachine weapons, PlayerMovementController movement, CameraPerspectiveController camera)
        {
            if (_weapons != null)
            {
                _weapons.ShotFired -= OnShot;
                _weapons.DryFired -= OnDry;
                _weapons.ReloadStarted -= OnReload;
            }
            _weapons = weapons;
            _movement = movement;
            _camera = camera;
            if (_weapons != null)
            {
                _weapons.ShotFired += OnShot;
                _weapons.DryFired += OnDry;
                _weapons.ReloadStarted += OnReload;
                if (_camera != null && _weapons.Weapon != null)
                {
                    _camera.ConfigureWeaponFeel(_weapons.Weapon.adsFov, _weapons.Weapon.recoilRecoveryRate);
                }
            }
            EnsureAudio();
            EnsureMuzzle();
            EnsureCasings();
            EnsureRange();
        }

        void OnDestroy()
        {
            if (_weapons == null) return;
            _weapons.ShotFired -= OnShot;
            _weapons.DryFired -= OnDry;
            _weapons.ReloadStarted -= OnReload;
        }

        void Update()
        {
            TickCasings(Time.deltaTime);
            if (_muzzle != null) _muzzle.intensity = Mathf.MoveTowards(_muzzle.intensity, 0f, Time.deltaTime * 28f);
        }

        void OnGUI()
        {
            if (_weapons == null) return;
            string chamber = _weapons.Chambered > 0 ? "+1" : "";
            string ammo = _weapons.Ammo != null ? _weapons.Ammo.displayName + " · T" + _weapons.Ammo.tier : "ammo";
            string line = "M4A1  " + _weapons.Magazine + chamber + " / " + _weapons.Reserve +
                          "  · " + _weapons.Mode.ToString().ToUpperInvariant() +
                          "  · " + ammo +
                          "  · DUR " + _weapons.Durability.ToString("0.0") +
                          "  · " + _weapons.State;
            GUI.Label(new Rect(Screen.width - 640f, Screen.height - 42f, 620f, 28f), line);
            if (!string.IsNullOrEmpty(_lastHit))
            {
                GUI.Label(new Rect(Screen.width * 0.5f - 80f, Screen.height * 0.5f + 18f, 200f, 24f), _lastHit);
            }
        }

        void OnShot()
        {
            WeaponDefinition weapon = _weapons.Weapon ?? SharedGameDataLoader.GetWeapon("m4a1");
            AmmoDefinition ammo = _weapons.Ammo ?? SharedGameDataLoader.GetAmmo(weapon.defaultAmmoId);
            Camera cam = _camera != null ? _camera.WorldCamera : Camera.main;
            if (cam == null) return;

            bool ads = _movement != null && _movement.AdsHeld;
            bool moving = _movement != null && _movement.CurrentSpeed > 0.25f;
            PlayerStance stance = _movement != null ? _movement.Stance : PlayerStance.Stand;
            float spread = _weapons.CurrentSpread(ads, moving, stance);
            Vector3 dir = cam.transform.forward;
            dir = Quaternion.Euler(
                Random.Range(-spread, spread),
                Random.Range(-spread, spread),
                0f) * dir;

            if (_camera != null)
            {
                float recoilMod = ammo != null ? ammo.recoilModifier : 1f;
                _camera.AddRecoil(weapon.verticalRecoilDeg * recoilMod * (ads ? 0.72f : 1f), Random.Range(-weapon.horizontalRecoilDeg, weapon.horizontalRecoilDeg) * recoilMod);
            }

            if (_audio != null && _shotClip != null) _audio.PlayOneShot(_shotClip, 0.85f);
            if (_muzzle != null) _muzzle.intensity = 6.5f;
            EjectCasing(cam.transform);

            if (Physics.Raycast(cam.transform.position, dir, out RaycastHit hit, weapon.effectiveRangeM, ~0, QueryTriggerInteraction.Ignore))
            {
                TrainingRangeTarget target = hit.collider.GetComponent<TrainingRangeTarget>();
                if (target != null)
                {
                    target.ApplyHit(ammo, out bool penetrated, out float damage);
                    _lastHit = "T" + target.tier + (penetrated ? " PEN " : " BLUNT ") + damage.ToString("0.0");
                }
                else
                {
                    _lastHit = "HIT";
                }
            }
            else
            {
                _lastHit = "MISS";
            }
        }

        void OnDry()
        {
            if (_audio != null && _dryClip != null) _audio.PlayOneShot(_dryClip, 0.7f);
        }

        void OnReload(bool empty)
        {
            if (_audio != null && _reloadClip != null) _audio.PlayOneShot(_reloadClip, empty ? 0.8f : 0.65f);
        }

        void EnsureAudio()
        {
            _audio = GetComponent<AudioSource>();
            if (_audio == null) _audio = gameObject.AddComponent<AudioSource>();
            _audio.playOnAwake = false;
            _audio.spatialBlend = 0f;
            if (_shotClip == null) _shotClip = BuildNoiseClip("EZ_Gunshot", 0.16f, 0.7f, 90f);
            if (_dryClip == null) _dryClip = BuildToneClip("EZ_DryFire", 0.05f, 1600f, 0.25f);
            if (_reloadClip == null) _reloadClip = BuildToneClip("EZ_Reload", 0.22f, 720f, 0.2f);
        }

        void EnsureMuzzle()
        {
            if (_muzzle != null) return;
            GameObject go = new GameObject("MuzzleFlash");
            Camera cam = _camera != null ? _camera.WorldCamera : Camera.main;
            if (cam != null) go.transform.SetParent(cam.transform, false);
            go.transform.localPosition = new Vector3(0.18f, -0.12f, 0.55f);
            _muzzle = go.AddComponent<Light>();
            _muzzle.type = LightType.Point;
            _muzzle.color = new Color(1f, 0.76f, 0.42f);
            _muzzle.range = 4.5f;
            _muzzle.intensity = 0f;
        }

        void EnsureCasings()
        {
            if (_casingRoot != null) return;
            _casingRoot = new GameObject("ShellCasings").transform;
            for (int i = 0; i < _casings.Length; i++)
            {
                GameObject casing = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                casing.name = "Casing_" + i;
                casing.transform.SetParent(_casingRoot, false);
                casing.transform.localScale = new Vector3(0.016f, 0.014f, 0.016f);
                Collider col = casing.GetComponent<Collider>();
                if (col != null) Destroy(col);
                Renderer renderer = casing.GetComponent<Renderer>();
                if (renderer != null) renderer.material.color = new Color(0.78f, 0.62f, 0.28f);
                casing.SetActive(false);
                _casings[i] = casing;
            }
        }

        void EnsureRange()
        {
            if (GameObject.Find("TrainingRange") != null) return;
            GameObject root = new GameObject("TrainingRange");
            for (int tier = 1; tier <= 6; tier++)
            {
                GameObject plate = GameObject.CreatePrimitive(PrimitiveType.Cube);
                plate.transform.SetParent(root.transform, false);
                plate.transform.position = new Vector3(-10f + (tier - 1) * 4f, 1.15f, 8.5f);
                plate.transform.localScale = new Vector3(1.15f, 1.7f, 0.08f);
                TrainingRangeTarget target = plate.AddComponent<TrainingRangeTarget>();
                target.Configure(tier);

                GameObject label = new GameObject("Label_T" + tier);
                label.transform.SetParent(root.transform, false);
                label.transform.position = plate.transform.position + Vector3.up * 1.15f;
                TextMesh text = label.AddComponent<TextMesh>();
                text.text = "T" + tier + " ARMOR";
                text.characterSize = 0.12f;
                text.anchor = TextAnchor.MiddleCenter;
                text.color = new Color(0.91f, 0.84f, 0.64f);
            }
        }

        void EjectCasing(Transform cam)
        {
            int index = 0;
            for (int i = 0; i < _casings.Length; i++)
            {
                if (_casingLife[i] <= 0f)
                {
                    index = i;
                    break;
                }
            }
            GameObject casing = _casings[index];
            casing.SetActive(true);
            casing.transform.position = cam.position + cam.right * 0.18f + cam.forward * 0.4f - cam.up * 0.08f;
            _casingVel[index] = cam.right * 2.1f + cam.up * 1.5f - cam.forward * 0.2f;
            _casingSpin[index] = new Vector3(Random.Range(240f, 520f), Random.Range(180f, 420f), Random.Range(120f, 360f));
            _casingLife[index] = 1.6f;
        }

        void TickCasings(float dt)
        {
            for (int i = 0; i < _casings.Length; i++)
            {
                if (_casingLife[i] <= 0f) continue;
                _casingLife[i] -= dt;
                _casingVel[i] += Vector3.down * 9.8f * dt;
                _casings[i].transform.position += _casingVel[i] * dt;
                _casings[i].transform.Rotate(_casingSpin[i] * dt, Space.World);
                if (_casings[i].transform.position.y < 0.03f)
                {
                    Vector3 pos = _casings[i].transform.position;
                    pos.y = 0.03f;
                    _casings[i].transform.position = pos;
                    _casingVel[i] = new Vector3(_casingVel[i].x * 0.6f, Mathf.Abs(_casingVel[i].y) * 0.25f, _casingVel[i].z * 0.6f);
                }
                if (_casingLife[i] <= 0f) _casings[i].SetActive(false);
            }
        }

        static AudioClip BuildNoiseClip(string name, float seconds, float volume, float thumpHz)
        {
            int sampleRate = 22050;
            int samples = Mathf.CeilToInt(sampleRate * seconds);
            AudioClip clip = AudioClip.Create(name, samples, 1, sampleRate, false);
            float[] data = new float[samples];
            for (int i = 0; i < samples; i++)
            {
                float t = i / (float)sampleRate;
                float env = Mathf.Exp(-t * 18f);
                float noise = (Random.value * 2f - 1f) * env;
                float thump = Mathf.Sin(2f * Mathf.PI * thumpHz * t) * Mathf.Exp(-t * 14f);
                data[i] = (noise * 0.7f + thump * 0.45f) * volume;
            }
            clip.SetData(data, 0);
            return clip;
        }

        static AudioClip BuildToneClip(string name, float seconds, float hz, float volume)
        {
            int sampleRate = 22050;
            int samples = Mathf.CeilToInt(sampleRate * seconds);
            AudioClip clip = AudioClip.Create(name, samples, 1, sampleRate, false);
            float[] data = new float[samples];
            for (int i = 0; i < samples; i++)
            {
                float t = i / (float)sampleRate;
                float env = Mathf.Exp(-t * 22f);
                data[i] = Mathf.Sin(2f * Mathf.PI * hz * t) * env * volume;
            }
            clip.SetData(data, 0);
            return clip;
        }
    }
}
