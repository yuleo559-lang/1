using ExtractionZero.Combat;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace ExtractionZero.EditorTools
{
    /// <summary>
    /// Rebuilds CombatSlice after glTFast imports the CombatSlice GLBs.
    /// Menu: Extraction Zero / Generate Combat Slice Scene
    /// </summary>
    public static class CombatSliceSceneBootstrap
    {
        const string ScenePath = "Assets/Scenes/CombatSlice.unity";

        [MenuItem("Extraction Zero/Generate Combat Slice Scene")]
        public static void GenerateFromMenu()
        {
            GenerateInternal(true);
        }

        public static void GenerateBatch()
        {
            GenerateInternal(false);
        }

        static void GenerateInternal(bool ping)
        {
            Scene scene = EditorSceneManager.OpenScene(ScenePath, OpenSceneMode.Single);
            EZCombatSliceBootstrap bootstrap = Object.FindFirstObjectByType<EZCombatSliceBootstrap>();
            if (bootstrap == null)
            {
                var go = new GameObject("EZ_CombatSliceBootstrap");
                go.AddComponent<EZCombatSliceBootstrap>();
            }
            if (Object.FindFirstObjectByType<ExtractionZero.Environment.EZEnvironmentDirector>() == null)
            {
                var envGo = GameObject.Find("EZ_CombatSliceBootstrap") ?? new GameObject("EZ_EnvironmentDirector");
                if (envGo.GetComponent<ExtractionZero.Environment.EZEnvironmentDirector>() == null)
                {
                    envGo.AddComponent<ExtractionZero.Environment.EZEnvironmentDirector>();
                }
            }
            EditorSceneManager.MarkSceneDirty(scene);
            EditorSceneManager.SaveScene(scene);
            if (ping) Debug.Log("Combat slice scene saved: " + ScenePath);
        }
    }
}
