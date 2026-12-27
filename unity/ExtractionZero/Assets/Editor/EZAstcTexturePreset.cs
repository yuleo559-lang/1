#if UNITY_EDITOR
using UnityEditor;
using UnityEngine;

namespace ExtractionZero.EditorTools
{
    /// <summary>
    /// iOS texture importer preset: ASTC 6x6 for albedo, ASTC 8x8 for masks, 1024 max, with ASTC fallback.
    /// </summary>
    public sealed class EZAstcTexturePreset : AssetPostprocessor
    {
        void OnPreprocessTexture()
        {
            if (!assetPath.Contains("ExtractionZero") && !assetPath.Contains("ThirdParty") && !assetPath.Contains("PolyHaven")) return;
            TextureImporter importer = (TextureImporter)assetImporter;
            bool mask = assetPath.Contains("_nor_") || assetPath.Contains("_arm_") || assetPath.Contains("_rough_") || assetPath.Contains("_metal");
            TextureImporterPlatformSettings ios = importer.GetPlatformTextureSettings("iPhone");
            ios.overridden = true;
            ios.maxTextureSize = 1024;
            ios.format = mask ? TextureImporterFormat.ASTC_8x8 : TextureImporterFormat.ASTC_6x6;
            ios.compressionQuality = 50;
            importer.SetPlatformTextureSettings(ios);
            importer.mipmapEnabled = true;
        }

        [MenuItem("Extraction Zero/Apply ASTC iPad Preset")]
        static void ApplyAll()
        {
            string[] guids = AssetDatabase.FindAssets("t:Texture");
            int count = 0;
            for (int i = 0; i < guids.Length; i++)
            {
                string path = AssetDatabase.GUIDToAssetPath(guids[i]);
                TextureImporter importer = AssetImporter.GetAtPath(path) as TextureImporter;
                if (importer == null) continue;
                bool mask = path.Contains("_nor_") || path.Contains("_arm_") || path.Contains("_rough_");
                TextureImporterPlatformSettings ios = importer.GetPlatformTextureSettings("iPhone");
                ios.overridden = true;
                ios.maxTextureSize = 1024;
                ios.format = mask ? TextureImporterFormat.ASTC_8x8 : TextureImporterFormat.ASTC_6x6;
                importer.SetPlatformTextureSettings(ios);
                importer.SaveAndReimport();
                count++;
            }
            Debug.Log("Applied ASTC iPad preset to " + count + " textures. Device FPS still requires physical iPad 10 profiling.");
        }
    }
}
#endif
