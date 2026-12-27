using ExtractionZero.UI;
using UnityEngine;
using UnityEngine.InputSystem;

namespace ExtractionZero.Player
{
    public enum GyroAimMode
    {
        Off = 0,
        Always = 1,
        AdsOnly = 2
    }

    /// <summary>
    /// Unity Input System attitude / gyroscope look. Falls back cleanly when sensors are missing.
    /// </summary>
    public sealed class GyroscopeAimController : MonoBehaviour
    {
        [SerializeField] CameraPerspectiveController cameraController;
        [SerializeField] PlayerMovementController movement;
        [SerializeField] float smoothing = 12f;

        Quaternion _lastAttitude = Quaternion.identity;
        bool _hasLast;
        Vector2 _smoothed;
        string _status = "Gyroscope idle";

        public string Status => _status;
        public bool SensorAvailable { get; private set; }

        public void Bind(CameraPerspectiveController camera, PlayerMovementController player)
        {
            cameraController = camera;
            movement = player;
        }

        void OnEnable()
        {
            EnableSensors();
        }

        void OnDisable()
        {
            if (AttitudeSensor.current != null) InputSystem.DisableDevice(AttitudeSensor.current);
            if (UnityEngine.InputSystem.Gyroscope.current != null) InputSystem.DisableDevice(UnityEngine.InputSystem.Gyroscope.current);
        }

        public void EnableSensors()
        {
            SensorAvailable = false;
            if (AttitudeSensor.current != null)
            {
                InputSystem.EnableDevice(AttitudeSensor.current);
                SensorAvailable = true;
                _status = "AttitudeSensor enabled";
            }
            if (UnityEngine.InputSystem.Gyroscope.current != null)
            {
                InputSystem.EnableDevice(UnityEngine.InputSystem.Gyroscope.current);
                SensorAvailable = true;
                _status = SensorAvailable && AttitudeSensor.current != null
                    ? "AttitudeSensor + Gyroscope enabled"
                    : "Gyroscope enabled";
            }
            if (!SensorAvailable)
            {
                _status = "No AttitudeSensor / Gyroscope on this device";
            }
        }

        void OnGUI()
        {
            ControlSettingsData settings = ControlSettingsData.Current;
            string label = settings != null && settings.gyroMode != GyroAimMode.Off ? "陀螺仪 开" : "陀螺仪 关";
            if (GUI.Button(new Rect(Screen.width - 150f, 16f, 130f, 36f), label) && settings != null)
            {
                settings.gyroMode = settings.gyroMode == GyroAimMode.Off ? GyroAimMode.Always : GyroAimMode.Off;
                EnableSensors();
            }
            GUI.Label(new Rect(Screen.width - 360f, 54f, 340f, 24f), _status);
        }

        void Update()
        {
            ControlSettingsData settings = ControlSettingsData.Current;
            GyroAimMode mode = settings != null ? settings.gyroMode : GyroAimMode.Off;
            if (mode == GyroAimMode.Off)
            {
                _hasLast = false;
                _status = SensorAvailable ? "Gyroscope ready (off)" : _status;
                return;
            }

            bool ads = movement != null && movement.AdsHeld;
            if (mode == GyroAimMode.AdsOnly && !ads)
            {
                _hasLast = false;
                return;
            }

            Vector2 delta = ReadDelta();
            float sx = settings != null ? settings.gyroSensitivityX : 1f;
            float sy = settings != null ? settings.gyroSensitivityY : 1f;
            if (settings != null && settings.gyroInvertX) delta.x = -delta.x;
            if (settings != null && settings.gyroInvertY) delta.y = -delta.y;
            delta.x *= sx;
            delta.y *= sy;

            _smoothed = Vector2.Lerp(_smoothed, delta, 1f - Mathf.Exp(-smoothing * Time.deltaTime));
            if (cameraController != null)
            {
                cameraController.AddGyroLook(_smoothed);
            }
        }

        Vector2 ReadDelta()
        {
            if (AttitudeSensor.current != null)
            {
                Quaternion attitude = AttitudeSensor.current.attitude.ReadValue();
                if (!_hasLast)
                {
                    _lastAttitude = attitude;
                    _hasLast = true;
                    return Vector2.zero;
                }

                Quaternion delta = Quaternion.Inverse(_lastAttitude) * attitude;
                _lastAttitude = attitude;
                Vector3 euler = delta.eulerAngles;
                float yaw = Mathf.DeltaAngle(0f, euler.y);
                float pitch = Mathf.DeltaAngle(0f, euler.x);
                _status = $"Attitude Δ yaw {yaw:0.00} pitch {pitch:0.00}";
                return new Vector2(yaw, pitch) * 0.08f;
            }

            if (UnityEngine.InputSystem.Gyroscope.current != null)
            {
                Vector3 angular = UnityEngine.InputSystem.Gyroscope.current.angularVelocity.ReadValue();
                _status = $"Gyro ω {angular.x:0.00},{angular.y:0.00},{angular.z:0.00}";
                return new Vector2(-angular.y, -angular.x) * Time.deltaTime * 18f;
            }

            _status = "Gyroscope sensors unavailable";
            return Vector2.zero;
        }
    }
}
