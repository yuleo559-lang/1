using System;
using System.IO;
using ExtractionZero.UI;
using UnityEngine;

namespace ExtractionZero.SaveSystem
{
    [Serializable]
    public sealed class PhaseSaveBlob
    {
        public int version = 1;
        public ControlSettingsData settings = ControlSettingsData.CreateDefault();
        public string lastScene = "Phase1_TrainingGround";
        public float playTimeSeconds;
    }

    /// <summary>
    /// JSON save foundation for Phase 1 settings and later phases (inventory, extraction, economy).
    /// </summary>
    public sealed class LocalSaveManager : MonoBehaviour
    {
        public static LocalSaveManager Instance { get; private set; }

        const string FileName = "extraction-zero-save.json";
        PhaseSaveBlob _blob = new PhaseSaveBlob();

        public PhaseSaveBlob Blob => _blob;
        public string SavePath => Path.Combine(Application.persistentDataPath, FileName);

        void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            DontDestroyOnLoad(gameObject);
            Load();
        }

        public void Load()
        {
            try
            {
                if (File.Exists(SavePath))
                {
                    string json = File.ReadAllText(SavePath);
                    PhaseSaveBlob loaded = JsonUtility.FromJson<PhaseSaveBlob>(json);
                    if (loaded != null) _blob = loaded;
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning("Save load failed, using defaults: " + ex.Message);
                _blob = new PhaseSaveBlob();
            }

            if (_blob.settings == null) _blob.settings = ControlSettingsData.CreateDefault();
            ControlSettingsData.SetCurrent(_blob.settings);
        }

        public void SaveSettings(ControlSettingsData settings)
        {
            if (settings != null) _blob.settings = settings;
            ControlSettingsData.SetCurrent(_blob.settings);
            Write();
        }

        public void Write()
        {
            try
            {
                string json = JsonUtility.ToJson(_blob, true);
                File.WriteAllText(SavePath, json);
            }
            catch (Exception ex)
            {
                Debug.LogError("Save write failed: " + ex.Message);
            }
        }

        void OnApplicationPause(bool paused)
        {
            if (paused) Write();
        }

        void OnApplicationQuit()
        {
            Write();
        }
    }
}
