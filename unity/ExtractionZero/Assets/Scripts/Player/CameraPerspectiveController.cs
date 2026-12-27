using UnityEngine;

namespace ExtractionZero.Player
{
    /// <summary>
    /// Seamless first/third person toggle. Blend is continuous so the camera never pops,
    /// and third person uses a sphere cast so the boom does not clip through walls.
    /// </summary>
    public sealed class CameraPerspectiveController : MonoBehaviour
    {
        [SerializeField] Transform player;
        [SerializeField] PlayerMovementController movement;
        [SerializeField] Transform firstPersonAnchor;
        [SerializeField] Camera worldCamera;
        [SerializeField] GameObject firstPersonViewmodel;
        [SerializeField] GameObject thirdPersonBody;
        [SerializeField] float thirdPersonDistance = 2.55f;
        [SerializeField] float adsDistance = 1.85f;
        [SerializeField] float shoulderOffset = 0.48f;
        [SerializeField] float collisionRadius = 0.18f;
        [SerializeField] float blendSpeed = 8f;
        [SerializeField] LayerMask collisionMask = ~0;
        [SerializeField] float mouseSensitivity = 1.6f;
        [SerializeField] float minPitch = -70f;
        [SerializeField] float maxPitch = 72f;

        float _yaw;
        float _pitch;
        float _blend;
        bool _firstPerson = true;
        Vector2 _lookInput;
        float _ads;
        bool _inspectReturnToThird;
        float _inspectTimer;
        float _recoilPitch;
        float _recoilYaw;
        float _adsFov = 52f;
        float _recoilRecovery = 9.4f;

        public bool IsFirstPerson => _firstPerson;
        public float Blend => _blend;
        public Camera WorldCamera => worldCamera;
        public float Yaw => _yaw;

        public void Bind(Transform playerTransform, PlayerMovementController movementController, Transform fpAnchor, Camera cam, GameObject viewmodel, GameObject body)
        {
            player = playerTransform;
            movement = movementController;
            firstPersonAnchor = fpAnchor;
            worldCamera = cam;
            firstPersonViewmodel = viewmodel;
            thirdPersonBody = body;
            if (movement != null)
            {
                movement.WeaponHookFired -= OnWeaponHook;
                movement.WeaponHookFired += OnWeaponHook;
            }
        }

        void OnDestroy()
        {
            if (movement != null) movement.WeaponHookFired -= OnWeaponHook;
        }

        void OnWeaponHook(WeaponActionHook hook, int slot)
        {
            if (hook == WeaponActionHook.Inspect)
            {
                _inspectReturnToThird = !_firstPerson;
                _inspectTimer = 2.05f;
            }
            if (hook == WeaponActionHook.Fire)
            {
                _inspectTimer = 0f;
                _inspectReturnToThird = false;
            }
        }

        public void AddRecoil(float pitchDeg, float yawDeg)
        {
            _recoilPitch += pitchDeg;
            _recoilYaw += yawDeg;
        }

        public void ConfigureWeaponFeel(float adsFov, float recoveryRate)
        {
            if (adsFov > 20f) _adsFov = adsFov;
            if (recoveryRate > 0.1f) _recoilRecovery = recoveryRate;
        }

        public void SetLookInput(Vector2 lookDelta)
        {
            _lookInput = lookDelta;
        }

        public void AddGyroLook(Vector2 gyroDelta)
        {
            _lookInput += gyroDelta;
        }

        public void TogglePerspective()
        {
            _firstPerson = !_firstPerson;
        }

        public void SetSensitivity(float general, float ads, float fpMul, float tpMul)
        {
            mouseSensitivity = general * (_firstPerson ? fpMul : tpMul);
            if (movement != null && movement.AdsHeld)
            {
                mouseSensitivity = ads * (_firstPerson ? fpMul : tpMul);
            }
        }

        void LateUpdate()
        {
            if (player == null || worldCamera == null) return;

            float dt = Time.deltaTime;
            _yaw += _lookInput.x * mouseSensitivity;
            _pitch = Mathf.Clamp(_pitch - _lookInput.y * mouseSensitivity, minPitch, maxPitch);
            _lookInput = Vector2.zero;
            _recoilPitch = Mathf.Lerp(_recoilPitch, 0f, 1f - Mathf.Exp(-_recoilRecovery * dt));
            _recoilYaw = Mathf.Lerp(_recoilYaw, 0f, 1f - Mathf.Exp(-_recoilRecovery * dt));

            player.rotation = Quaternion.Euler(0f, _yaw, 0f);

            float adsTarget = movement != null && movement.AdsHeld ? 1f : 0f;
            _ads = Mathf.Lerp(_ads, adsTarget, 1f - Mathf.Exp(-10f * dt));

            if (_inspectTimer > 0f)
            {
                _inspectTimer -= dt;
                if (movement != null && (movement.AdsHeld || movement.IsSprinting))
                {
                    _inspectTimer = 0f;
                }
            }
            bool inspecting = _inspectTimer > 0f;
            if (!inspecting && ! (movement != null && movement.AdsHeld))
            {
                _inspectReturnToThird = false;
            }

            bool forceFirstPerson = (movement != null && movement.AdsHeld) || inspecting || _inspectReturnToThird;
            float targetBlend = (_firstPerson || forceFirstPerson) ? 0f : 1f;
            _blend = Mathf.Lerp(_blend, targetBlend, 1f - Mathf.Exp(-blendSpeed * dt));

            float lean = movement != null ? movement.Lean : 0f;
            float leanOffset = movement != null ? movement.LeanOffset : 0f;
            Vector3 head = firstPersonAnchor != null
                ? firstPersonAnchor.position
                : player.position + Vector3.up * 1.62f;
            head += player.right * leanOffset;

            Quaternion lookRot = Quaternion.Euler(_pitch - _recoilPitch, _yaw + _recoilYaw, -lean * 12f);
            Vector3 forward = lookRot * Vector3.forward;
            Vector3 right = Quaternion.Euler(0f, _yaw, 0f) * Vector3.right;

            Vector3 fpPos = head + forward * 0.08f;
            Vector3 pivot = head + right * shoulderOffset + Vector3.up * 0.08f;
            float arm = Mathf.Lerp(thirdPersonDistance, adsDistance, _ads);
            Vector3 desired = pivot - forward * arm + right * 0.18f + Vector3.up * 0.18f;

            Vector3 toCam = desired - pivot;
            float dist = toCam.magnitude;
            if (dist > 0.001f)
            {
                Vector3 dir = toCam / dist;
                if (Physics.SphereCast(pivot, collisionRadius, dir, out RaycastHit hit, dist, collisionMask, QueryTriggerInteraction.Ignore))
                {
                    desired = pivot + dir * Mathf.Max(0.35f, hit.distance - 0.18f);
                }
            }

            Vector3 camPos = Vector3.Lerp(fpPos, desired, _blend);
            Vector3 lookPoint = Vector3.Lerp(fpPos + forward, pivot + forward * 6f, _blend);
            worldCamera.transform.position = camPos;
            worldCamera.transform.rotation = Quaternion.LookRotation((lookPoint - camPos).normalized, Vector3.up);
            worldCamera.transform.Rotate(0f, 0f, -lean * 8f * (1f - _blend * 0.3f), Space.Self);

            float targetFov = Mathf.Lerp(72f, _adsFov, _ads);
            worldCamera.fieldOfView = Mathf.Lerp(worldCamera.fieldOfView, targetFov, 1f - Mathf.Exp(-10f * dt));

            bool showFp = _blend < 0.45f;
            if (firstPersonViewmodel != null)
            {
                firstPersonViewmodel.SetActive(showFp);
                if (showFp) AlignViewmodel();
            }
            if (thirdPersonBody != null) thirdPersonBody.SetActive(!showFp);
        }

        void AlignViewmodel()
        {
            Transform vm = firstPersonViewmodel.transform;
            Vector3 hip = new Vector3(0.22f, -0.22f, 0.42f);
            Vector3 ads = new Vector3(0f, 0f, 0.28f);
            vm.localPosition = Vector3.Lerp(hip, ads, _ads);
            vm.localRotation = Quaternion.identity;
            if (_ads < 0.92f || worldCamera == null) return;
            Transform reticle = FindNamed(vm, "OpticCenter") ?? FindNamed(vm, "RedReticle");
            if (reticle == null) return;
            Vector3 local = worldCamera.transform.InverseTransformPoint(reticle.position);
            vm.position -= worldCamera.transform.right * local.x + worldCamera.transform.up * local.y;
        }

        static Transform FindNamed(Transform root, string name)
        {
            if (root.name == name) return root;
            for (int i = 0; i < root.childCount; i++)
            {
                Transform found = FindNamed(root.GetChild(i), name);
                if (found != null) return found;
            }
            return null;
        }
    }
}
