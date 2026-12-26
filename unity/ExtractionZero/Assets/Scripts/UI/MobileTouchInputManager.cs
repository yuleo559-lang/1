using ExtractionZero.Integration;
using ExtractionZero.Player;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace ExtractionZero.UI
{
    /// <summary>
    /// Left stick + right look pad + action buttons. Feeds PlayerMovementController and camera look.
    /// Desktop keyboard/mouse remain active in parallel through DesktopInputBridge.
    /// </summary>
    public sealed class MobileTouchInputManager : MonoBehaviour
    {
        [SerializeField] PlayerMovementController movement;
        [SerializeField] CameraPerspectiveController cameraController;
        [SerializeField] RectTransform joystickBase;
        [SerializeField] RectTransform joystickKnob;
        [SerializeField] RectTransform lookPad;
        [SerializeField] float lookSensitivity = 0.12f;

        Vector2 _move;
        Vector2 _look;
        int _joyFinger = -1;
        int _lookFinger = -1;
        Vector2 _joyOrigin;
        bool _sprintToggle;
        bool _adsToggle;
        bool _touchFire;

        public Vector2 Move => _move;
        public Vector2 LookDelta => _look;
        public bool SprintHeld => _sprintToggle;
        public bool AdsHeld => _adsToggle;

        public void Bind(PlayerMovementController player, CameraPerspectiveController camera, RectTransform joyBase, RectTransform joyKnob, RectTransform look)
        {
            movement = player;
            cameraController = camera;
            joystickBase = joyBase;
            joystickKnob = joyKnob;
            lookPad = look;
        }

        void Update()
        {
            _look = Vector2.zero;
            HandleTouches();
            if (movement == null) return;

            Vector2 keyboard = new Vector2(Input.GetAxisRaw("Horizontal"), Input.GetAxisRaw("Vertical"));
            Vector2 move = _move.sqrMagnitude > 0.01f ? _move : keyboard;
            movement.MoveInput = move;
            movement.SprintHeld = _sprintToggle || Input.GetKey(KeyCode.LeftShift);
            movement.AdsHeld = _adsToggle || Input.GetMouseButton(1);
            movement.LeanLeftHeld = movement.LeanLeftHeld || Input.GetKey(KeyCode.Q);
            movement.LeanRightHeld = movement.LeanRightHeld || Input.GetKey(KeyCode.E);

            if (Input.GetKeyDown(KeyCode.Space)) movement.JumpPressed = true;
            if (Input.GetKeyDown(KeyCode.C)) movement.CrouchPressed = true;
            if (Input.GetKeyDown(KeyCode.Z)) movement.PronePressed = true;
            if (Input.GetKeyDown(KeyCode.R)) movement.RequestReload(Input.GetKey(KeyCode.LeftShift));
            if (Input.GetKeyDown(KeyCode.F)) movement.RequestInspect();
            bool mouseFire = Input.GetMouseButton(0) && Cursor.lockState == CursorLockMode.Locked;
            movement.FireHeld = mouseFire || _touchFire;
            if (Input.GetMouseButtonDown(0) && Cursor.lockState == CursorLockMode.Locked) movement.RequestFire();
            if (Input.GetKeyDown(KeyCode.B))
            {
                FindFirstObjectByType<WeaponStateMachine>()?.ToggleFireMode();
            }
            if (Input.GetKeyDown(KeyCode.Alpha1)) movement.RequestWeaponSwitch(1);
            if (Input.GetKeyDown(KeyCode.Alpha2)) movement.RequestWeaponSwitch(2);
            if (Input.GetKeyDown(KeyCode.Alpha3)) movement.RequestWeaponSwitch(3);
            if (Input.GetKeyDown(KeyCode.V) && cameraController != null) cameraController.TogglePerspective();

            Vector2 mouse = Vector2.zero;
            if (Cursor.lockState == CursorLockMode.Locked)
            {
                mouse = new Vector2(Input.GetAxisRaw("Mouse X"), Input.GetAxisRaw("Mouse Y"));
            }
            if (cameraController != null)
            {
                cameraController.SetLookInput(mouse + _look * lookSensitivity);
            }

            if (Input.GetMouseButtonDown(0) && Cursor.lockState != CursorLockMode.Locked && !Application.isMobilePlatform)
            {
                Cursor.lockState = CursorLockMode.Locked;
                Cursor.visible = false;
            }
        }

        public void OnButton(string id)
        {
            if (movement == null) return;
            switch (id)
            {
                case "fire":
                    _touchFire = true;
                    movement.FireHeld = true;
                    movement.RequestFire();
                    break;
                case "fireMode":
                    FindFirstObjectByType<WeaponStateMachine>()?.ToggleFireMode();
                    break;
                case "ads":
                    _adsToggle = !_adsToggle;
                    break;
                case "reload":
                    movement.RequestReload(_sprintToggle);
                    break;
                case "inspect":
                    movement.RequestInspect();
                    break;
                case "jump":
                    movement.JumpPressed = true;
                    break;
                case "crouch":
                    movement.CrouchPressed = true;
                    break;
                case "prone":
                    movement.PronePressed = true;
                    break;
                case "toggleCam":
                    cameraController?.TogglePerspective();
                    break;
                case "sprint":
                    _sprintToggle = !_sprintToggle;
                    break;
            }
        }

        public void SetLean(string id, bool held)
        {
            if (movement == null) return;
            if (id == "leanL") movement.LeanLeftHeld = held;
            if (id == "leanR") movement.LeanRightHeld = held;
        }

        public void SetFireHeld(bool held)
        {
            _touchFire = held;
            if (movement != null) movement.FireHeld = held || (Input.GetMouseButton(0) && Cursor.lockState == CursorLockMode.Locked);
        }

        void HandleTouches()
        {
            ControlSettingsData settings = ControlSettingsData.Current;
            float deadzone = settings != null ? settings.joystickDeadzone : 0.12f;
            float size = settings != null ? settings.joystickSize : 1f;
            float radius = 90f * size;

            for (int i = 0; i < Input.touchCount; i++)
            {
                Touch touch = Input.GetTouch(i);
                bool left = touch.position.x < Screen.width * 0.46f;
                if (touch.phase == TouchPhase.Began)
                {
                    if (left && _joyFinger < 0)
                    {
                        _joyFinger = touch.fingerId;
                        bool floating = settings == null || settings.floatingJoystick;
                        _joyOrigin = floating ? touch.position : new Vector2(Screen.width * 0.16f, Screen.height * 0.22f);
                    }
                    else if (!left && _lookFinger < 0 && !IsOverUiButton(touch.position))
                    {
                        _lookFinger = touch.fingerId;
                    }
                }

                if (touch.fingerId == _joyFinger)
                {
                    Vector2 delta = touch.position - _joyOrigin;
                    if (delta.magnitude > radius) delta = delta.normalized * radius;
                    Vector2 axes = delta / radius;
                    if (axes.magnitude < deadzone) axes = Vector2.zero;
                    else axes = axes.normalized * ((axes.magnitude - deadzone) / (1f - deadzone));
                    _move = axes;
                    PlaceJoystick(_joyOrigin, delta);
                    if (touch.phase == TouchPhase.Ended || touch.phase == TouchPhase.Canceled)
                    {
                        _joyFinger = -1;
                        _move = Vector2.zero;
                    }
                }
                else if (touch.fingerId == _lookFinger)
                {
                    _look += touch.deltaPosition;
                    if (touch.phase == TouchPhase.Ended || touch.phase == TouchPhase.Canceled)
                    {
                        _lookFinger = -1;
                    }
                }
            }
        }

        void PlaceJoystick(Vector2 origin, Vector2 delta)
        {
            if (joystickBase == null || joystickKnob == null) return;
            joystickBase.position = origin;
            joystickKnob.position = origin + delta;
        }

        static bool IsOverUiButton(Vector2 screen)
        {
            if (EventSystem.current == null) return false;
            var data = new PointerEventData(EventSystem.current) { position = screen };
            var results = new System.Collections.Generic.List<RaycastResult>();
            EventSystem.current.RaycastAll(data, results);
            for (int i = 0; i < results.Count; i++)
            {
                if (results[i].gameObject.GetComponent<Button>() != null) return true;
            }
            return false;
        }
    }

    public sealed class HudActionButton : MonoBehaviour, IPointerDownHandler, IPointerUpHandler
    {
        public string buttonId;
        public MobileTouchInputManager input;

        public void OnPointerDown(PointerEventData eventData)
        {
            if (input == null) return;
            if (buttonId == "leanL" || buttonId == "leanR") input.SetLean(buttonId, true);
            else if (buttonId == "settings")
            {
                Object.FindFirstObjectByType<SettingsMenuController>()?.Toggle();
            }
            else input.OnButton(buttonId);
        }

        public void OnPointerUp(PointerEventData eventData)
        {
            if (input == null) return;
            if (buttonId == "leanL" || buttonId == "leanR") input.SetLean(buttonId, false);
            if (buttonId == "fire") input.SetFireHeld(false);
        }
    }
}
