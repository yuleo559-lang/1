using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace ExtractionZero.EditorTools
{
    public static class IosBuild
    {
        const string ScenePath = "Assets/Scenes/Phase1_TrainingGround.unity";

        public static void Build()
        {
            EnsureScene();
            string output = GetArg("-customBuildPath", "Builds/iOS");
            Directory.CreateDirectory(output);

            PlayerSettings.companyName = "ExtractionZero";
            PlayerSettings.productName = "Extraction Zero";
            PlayerSettings.bundleVersion = "0.1.0";
            PlayerSettings.SetApplicationIdentifier(BuildTargetGroup.iOS, "com.extractionzero.phase1");
            PlayerSettings.iOS.targetOSVersionString = "15.0";
            PlayerSettings.iOS.sdkVersion = iOSSdkVersion.DeviceSDK;

            var options = new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = output,
                target = BuildTarget.iOS,
                options = BuildOptions.None
            };

            BuildReport report = BuildPipeline.BuildPlayer(options);
            if (report.summary.result != BuildResult.Succeeded)
            {
                throw new System.Exception("iOS export failed: " + report.summary.result);
            }
            Debug.Log("iOS Xcode project exported to " + output);
        }

        public static void BuildWebGL()
        {
            EnsureScene();
            string output = GetArg("-customBuildPath", "Builds/WebGL");
            Directory.CreateDirectory(output);
            var options = new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = output,
                target = BuildTarget.WebGL,
                options = BuildOptions.None
            };
            BuildReport report = BuildPipeline.BuildPlayer(options);
            if (report.summary.result != BuildResult.Succeeded)
            {
                throw new System.Exception("WebGL build failed: " + report.summary.result);
            }
        }

        static void EnsureScene()
        {
            if (!File.Exists(ScenePath))
            {
                Phase1SceneBootstrap.GenerateBatch();
            }
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
        }

        static string GetArg(string name, string fallback)
        {
            string[] args = System.Environment.GetCommandLineArgs();
            for (int i = 0; i < args.Length - 1; i++)
            {
                if (args[i] == name) return args[i + 1];
            }
            return fallback;
        }
    }
}
