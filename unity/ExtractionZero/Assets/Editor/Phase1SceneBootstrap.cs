using ExtractionZero.Integration;
using ExtractionZero.Player;
using ExtractionZero.SaveSystem;
using ExtractionZero.UI;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;
using UnityEngine.UI;

namespace ExtractionZero.EditorTools
{
    public static class Phase1SceneBootstrap
    {
        const string ScenePath = "Assets/Scenes/Phase1_TrainingGround.unity";

        [MenuItem("Extraction Zero/Generate Phase 1 Scene")]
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
            EnsureFolders();
            EnsureTags();
            EnsureUrp();

            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            scene.name = "Phase1_TrainingGround";

            CreateLighting();
            CreateGroundAndCompound();
            GameObject player = CreatePlayer(out Camera cam, out GameObject viewmodel, out GameObject body, out Transform fpAnchor);
            CreateHud(player, cam, viewmodel, body, fpAnchor);

            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
            AssetDatabase.SaveAssets();
            if (ping)
            {
                EditorUtility.DisplayDialog("Extraction Zero", "Phase 1 training ground generated:\n" + ScenePath, "OK");
            }
            Debug.Log("Extraction Zero Phase 1 scene generated at " + ScenePath);
        }

        static void EnsureFolders()
        {
            string[] folders =
            {
                "Assets/Art", "Assets/Animations", "Assets/Audio", "Assets/Materials", "Assets/Models",
                "Assets/Prefabs", "Assets/Scenes", "Assets/Textures", "Assets/ThirdParty",
                "Assets/Scripts/Player", "Assets/Scripts/Weapons", "Assets/Scripts/Inventory",
                "Assets/Scripts/AI", "Assets/Scripts/Maps", "Assets/Scripts/Extraction",
                "Assets/Scripts/Health", "Assets/Scripts/Economy", "Assets/Scripts/Missions",
                "Assets/Scripts/Skins", "Assets/Scripts/UI", "Assets/Scripts/SaveSystem"
            };
            foreach (string folder in folders)
            {
                if (!AssetDatabase.IsValidFolder(folder))
                {
                    string parent = System.IO.Path.GetDirectoryName(folder)?.Replace("\\", "/");
                    string name = System.IO.Path.GetFileName(folder);
                    if (!string.IsNullOrEmpty(parent) && !string.IsNullOrEmpty(name))
                    {
                        AssetDatabase.CreateFolder(parent, name);
                    }
                }
            }
        }

        static void EnsureTags()
        {
            AddTag("Vaultable");
            AddTag("Cover");
        }

        static void AddTag(string tag)
        {
            SerializedObject tagManager = new SerializedObject(AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/TagManager.asset")[0]);
            SerializedProperty tags = tagManager.FindProperty("tags");
            for (int i = 0; i < tags.arraySize; i++)
            {
                if (tags.GetArrayElementAtIndex(i).stringValue == tag) return;
            }
            tags.InsertArrayElementAtIndex(tags.arraySize);
            tags.GetArrayElementAtIndex(tags.arraySize - 1).stringValue = tag;
            tagManager.ApplyModifiedProperties();
        }

        static void EnsureUrp()
        {
            const string pipelinePath = "Assets/Settings/ExtractionZeroURP.asset";
            if (!AssetDatabase.IsValidFolder("Assets/Settings"))
            {
                AssetDatabase.CreateFolder("Assets", "Settings");
            }

            UniversalRenderPipelineAsset pipeline = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(pipelinePath);
            if (pipeline == null)
            {
                pipeline = ScriptableObject.CreateInstance<UniversalRenderPipelineAsset>();
                AssetDatabase.CreateAsset(pipeline, pipelinePath);
            }
            GraphicsSettings.defaultRenderPipeline = pipeline;
            QualitySettings.renderPipeline = pipeline;
        }

        static void CreateLighting()
        {
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogDensity = 0.018f;
            RenderSettings.fogColor = new Color(0.55f, 0.58f, 0.50f);
            ApplyHdriSky();
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.55f, 0.62f, 0.72f);
            RenderSettings.ambientEquatorColor = new Color(0.42f, 0.44f, 0.36f);
            RenderSettings.ambientGroundColor = new Color(0.18f, 0.18f, 0.14f);

            GameObject sunGo = new GameObject("Sun");
            Light sun = sunGo.AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.color = new Color(1f, 0.90f, 0.72f);
            sun.intensity = 1.35f;
            sun.shadows = LightShadows.Soft;
            sunGo.transform.rotation = Quaternion.Euler(42f, -35f, 0f);

            CreatePoint("BunkerLight", new Vector3(-14f, 3.4f, -8f), new Color(1f, 0.84f, 0.62f), 8f, 14f);
            CreatePoint("WarehouseLight", new Vector3(15f, 3.8f, 8f), new Color(1f, 0.84f, 0.62f), 7f, 16f);
            CreatePoint("TowerLight", new Vector3(24f, 7.2f, -20f), new Color(0.72f, 0.82f, 1f), 4f, 10f);
        }

        static void CreatePoint(string name, Vector3 pos, Color color, float intensity, float range)
        {
            GameObject go = new GameObject(name);
            go.transform.position = pos;
            Light light = go.AddComponent<Light>();
            light.type = LightType.Point;
            light.color = color;
            light.intensity = intensity;
            light.range = range;
        }

        static void CreateGroundAndCompound()
        {
            Material concrete = MakeMat("Concrete", new Color(0.62f, 0.61f, 0.57f), 0.9f, 0.04f, "concrete_wall_007");
            Material asphalt = MakeMat("Asphalt", new Color(0.18f, 0.18f, 0.18f), 0.95f, 0.02f, "asphalt_02");
            Material dirt = MakeMat("Dirt", new Color(0.32f, 0.27f, 0.18f), 0.96f, 0f, "forest_ground_04");
            Material metal = MakeMat("Metal", new Color(0.45f, 0.48f, 0.50f), 0.38f, 0.75f, "painted_metal_shutter");
            Material sand = MakeMat("Sandbag", new Color(0.55f, 0.48f, 0.30f), 0.93f, 0f, "hessian_380");
            Material crate = MakeMat("Crate", new Color(0.42f, 0.32f, 0.18f), 0.8f, 0.04f, "brown_planks_03");
            Material wood = MakeMat("Wood", new Color(0.40f, 0.28f, 0.16f), 0.84f, 0.02f, "brown_planks_03");
            Material foliage = MakeMat("Foliage", new Color(0.22f, 0.34f, 0.16f), 0.9f, 0f);

            CreateBox("Ground", new Vector3(0f, -0.05f, 0f), new Vector3(220f, 0.1f, 220f), dirt, false);
            CreateBox("CompoundPad", new Vector3(0f, 0.01f, 0f), new Vector3(78f, 0.04f, 78f), asphalt, false);

            CreateBox("WallN", new Vector3(0f, 1.3f, 38f), new Vector3(78f, 2.6f, 0.7f), concrete, false);
            CreateBox("WallS", new Vector3(0f, 1.3f, -38f), new Vector3(78f, 2.6f, 0.7f), concrete, false);
            CreateBox("WallE", new Vector3(38f, 1.3f, 0f), new Vector3(0.7f, 2.6f, 78f), concrete, false);
            CreateBox("WallW", new Vector3(-38f, 1.3f, 0f), new Vector3(0.7f, 2.6f, 78f), concrete, false);

            BuildBunker(concrete, crate, metal, wood);
            BuildWarehouse(concrete, crate, metal, wood);
            BuildTower(metal, wood);

            CreateBox("BarrierA", new Vector3(0f, 0.55f, 4f), new Vector3(3.4f, 1.1f, 0.55f), concrete, true);
            CreateBox("BarrierB", new Vector3(4.2f, 0.5f, -14f), new Vector3(0.55f, 1.0f, 3.2f), concrete, true);
            CreateBox("BarrierC", new Vector3(-6f, 0.48f, -18f), new Vector3(2.8f, 0.96f, 0.7f), metal, true);
            CreateBox("CoverWall", new Vector3(8f, 0.7f, 16f), new Vector3(4.6f, 1.4f, 0.5f), concrete, false);

            for (int i = 0; i < 6; i++)
            {
                CreateBox("SandbagA" + i, new Vector3(-4f + (i - 2.5f) * 0.72f, 0.4f, 10f), new Vector3(0.7f, 0.8f, 0.42f), sand, true);
            }

            CreateBox("Crate1", new Vector3(-2f, 0.55f, -2f), new Vector3(1.1f, 1.1f, 1.1f), crate, true);
            CreateBox("Crate2", new Vector3(-0.7f, 0.55f, -2.1f), new Vector3(1.1f, 1.1f, 1.1f), crate, true);
            PlaceImportedProps();

            for (int i = 0; i < 28; i++)
            {
                float ang = i / 28f * Mathf.PI * 2f;
                float rad = 48f + (i % 5) * 3f;
                CreateTree(new Vector3(Mathf.Cos(ang) * rad, 0f, Mathf.Sin(ang) * rad), wood, foliage, 0.9f + (i % 3) * 0.15f);
            }
        }

        static void BuildBunker(Material concrete, Material crate, Material metal, Material wood)
        {
            CreateBox("BunkerN", new Vector3(-14f, 2.1f, -2.2f), new Vector3(16f, 4.2f, 0.38f), concrete, false);
            CreateBox("BunkerE", new Vector3(-6.2f, 2.1f, -8f), new Vector3(0.38f, 4.2f, 12f), concrete, false);
            CreateBox("BunkerW", new Vector3(-21.8f, 2.1f, -8f), new Vector3(0.38f, 4.2f, 12f), concrete, false);
            CreateBox("BunkerS_L", new Vector3(-18.1f, 2.1f, -13.8f), new Vector3(7.8f, 4.2f, 0.38f), concrete, false);
            CreateBox("BunkerS_R", new Vector3(-9.9f, 2.1f, -13.8f), new Vector3(7.8f, 4.2f, 0.38f), concrete, false);
            CreateBox("BunkerRoof", new Vector3(-14f, 4.32f, -8f), new Vector3(16.3f, 0.24f, 12.3f), concrete, false);
            CreateBox("BunkerInner", new Vector3(-14f, 2.1f, -8f), new Vector3(0.28f, 4.2f, 7.2f), concrete, false);
            CreateBox("BunkerCrate", new Vector3(-18.5f, 0.55f, -11.4f), new Vector3(1.1f, 1.1f, 1.1f), crate, true);
            CreateBox("BunkerLocker", new Vector3(-10.2f, 0.7f, -11.6f), new Vector3(1.8f, 1.4f, 0.7f), metal, false);
            CreateBox("BunkerBench", new Vector3(-10.4f, 0.45f, -5.2f), new Vector3(2.2f, 0.9f, 0.8f), wood, true);
        }

        static void BuildWarehouse(Material concrete, Material crate, Material metal, Material wood)
        {
            CreateBox("WareN", new Vector3(15f, 2.55f, 14.3f), new Vector3(18f, 5.1f, 0.38f), concrete, false);
            CreateBox("WareS", new Vector3(15f, 2.55f, 1.7f), new Vector3(18f, 5.1f, 0.38f), concrete, false);
            CreateBox("WareE", new Vector3(23.8f, 2.55f, 8f), new Vector3(0.38f, 5.1f, 13f), concrete, false);
            CreateBox("WareW_L", new Vector3(6.2f, 2.55f, 4.4f), new Vector3(0.38f, 5.1f, 5.8f), concrete, false);
            CreateBox("WareW_R", new Vector3(6.2f, 2.55f, 11.6f), new Vector3(0.38f, 5.1f, 5.8f), concrete, false);
            CreateBox("WareRoof", new Vector3(15f, 5.22f, 8f), new Vector3(18.3f, 0.24f, 13.3f), concrete, false);
            CreateBox("WareShelf", new Vector3(18.5f, 1.1f, 11.4f), new Vector3(3.4f, 2.2f, 1.2f), metal, false);
            CreateBox("WareCrate", new Vector3(12.2f, 0.6f, 11.6f), new Vector3(1.2f, 1.2f, 1.2f), crate, true);
            CreateBox("WareBench", new Vector3(20.4f, 0.5f, 4.2f), new Vector3(2.6f, 1.0f, 1.1f), wood, true);
        }

        static void BuildTower(Material metal, Material wood)
        {
            CreateBox("TowerP1", new Vector3(22.7f, 3.2f, -21.3f), new Vector3(0.22f, 6.4f, 0.22f), metal, false);
            CreateBox("TowerP2", new Vector3(25.3f, 3.2f, -21.3f), new Vector3(0.22f, 6.4f, 0.22f), metal, false);
            CreateBox("TowerP3", new Vector3(22.7f, 3.2f, -18.7f), new Vector3(0.22f, 6.4f, 0.22f), metal, false);
            CreateBox("TowerP4", new Vector3(25.3f, 3.2f, -18.7f), new Vector3(0.22f, 6.4f, 0.22f), metal, false);
            CreateBox("TowerDeck", new Vector3(24f, 6.45f, -20f), new Vector3(3.4f, 0.18f, 3.4f), wood, false);
            for (int i = 0; i < 10; i++)
            {
                CreateBox("Stair" + i, new Vector3(21.7f, 0.28f + i * 0.62f, -18.3f - i * 0.08f), new Vector3(0.9f, 0.12f, 0.42f), wood, false);
            }
        }

        static void CreateTree(Vector3 pos, Material wood, Material foliage, float scale)
        {
            GameObject trunk = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            trunk.name = "TreeTrunk";
            trunk.transform.position = pos + Vector3.up * 1.1f * scale;
            trunk.transform.localScale = new Vector3(0.35f * scale, 1.1f * scale, 0.35f * scale);
            trunk.GetComponent<Renderer>().sharedMaterial = wood;

            GameObject crown = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            crown.name = "TreeCrown";
            crown.transform.position = pos + Vector3.up * 3.1f * scale;
            crown.transform.localScale = Vector3.one * 2.4f * scale;
            crown.GetComponent<Renderer>().sharedMaterial = foliage;
            Object.DestroyImmediate(crown.GetComponent<Collider>());
        }

        static GameObject CreateBox(string name, Vector3 pos, Vector3 scale, Material mat, bool vaultable)
        {
            GameObject go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            go.transform.position = pos;
            go.transform.localScale = scale;
            go.GetComponent<Renderer>().sharedMaterial = mat;
            go.isStatic = true;
            if (vaultable) go.tag = "Vaultable";
            return go;
        }

        static Material MakeMat(string name, Color color, float roughness, float metal, string textureId = null)
        {
            string path = "Assets/Materials/" + name + ".mat";
            Material mat = AssetDatabase.LoadAssetAtPath<Material>(path);
            Shader shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null) shader = Shader.Find("Standard");
            if (mat == null)
            {
                mat = new Material(shader);
                AssetDatabase.CreateAsset(mat, path);
            }
            mat.shader = shader;
            mat.color = color;
            if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", 1f - roughness);
            if (mat.HasProperty("_Metallic")) mat.SetFloat("_Metallic", metal);
            if (!string.IsNullOrEmpty(textureId))
            {
                Texture2D albedo = LoadTex("Assets/ThirdParty/PolyHaven/textures/" + textureId + "/" + textureId + "_diff_1k.jpg");
                Texture2D normal = LoadTex("Assets/ThirdParty/PolyHaven/textures/" + textureId + "/" + textureId + "_nor_dx_1k.jpg");
                Texture2D arm = LoadTex("Assets/ThirdParty/PolyHaven/textures/" + textureId + "/" + textureId + "_arm_1k.jpg");
                if (albedo != null)
                {
                    mat.color = Color.white;
                    if (mat.HasProperty("_BaseMap")) mat.SetTexture("_BaseMap", albedo);
                    mat.mainTexture = albedo;
                }
                if (normal != null && mat.HasProperty("_BumpMap"))
                {
                    mat.SetTexture("_BumpMap", normal);
                    mat.EnableKeyword("_NORMALMAP");
                }
                if (arm != null && mat.HasProperty("_MetallicGlossMap"))
                {
                    mat.SetTexture("_MetallicGlossMap", arm);
                    mat.EnableKeyword("_METALLICSPECGLOSSMAP");
                }
            }
            EditorUtility.SetDirty(mat);
            return mat;
        }

        static Texture2D LoadTex(string path)
        {
            return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
        }

        static void ApplyHdriSky()
        {
            Texture hdr = AssetDatabase.LoadAssetAtPath<Texture>("Assets/ThirdParty/PolyHaven/hdris/ahornsteig_1k.hdr");
            if (hdr == null) return;
            Shader sky = Shader.Find("Skybox/Panoramic");
            if (sky == null) return;
            Material skyMat = new Material(sky);
            skyMat.SetTexture("_MainTex", hdr);
            RenderSettings.skybox = skyMat;
            RenderSettings.defaultReflectionMode = DefaultReflectionMode.Skybox;
        }

        static GameObject LoadModel(string path)
        {
            return AssetDatabase.LoadAssetAtPath<GameObject>(path);
        }

        static void PlaceModel(string path, Vector3 pos, float scale, float yaw)
        {
            GameObject prefab = LoadModel(path);
            if (prefab == null) return;
            GameObject instance = (GameObject)PrefabUtility.InstantiatePrefab(prefab);
            if (instance == null) instance = Object.Instantiate(prefab);
            instance.transform.position = pos;
            instance.transform.rotation = Quaternion.Euler(0f, yaw, 0f);
            instance.transform.localScale = Vector3.one * scale;
        }

        static void HideRenderer(string objectName)
        {
            GameObject go = GameObject.Find(objectName);
            if (go == null) return;
            Renderer renderer = go.GetComponent<Renderer>();
            if (renderer != null) renderer.enabled = false;
        }

        static void PlaceImportedProps()
        {
            PlaceModel("Assets/ThirdParty/PolyHaven/models/wooden_military_crate/wooden_military_crate_1k.fbx", new Vector3(-2f, 0f, -2f), 0.95f, 12f);
            PlaceModel("Assets/ThirdParty/PolyHaven/models/wooden_military_crate/wooden_military_crate_1k.fbx", new Vector3(-0.7f, 0f, -2.1f), 0.95f, -8f);
            PlaceModel("Assets/ThirdParty/PolyHaven/models/wooden_military_crate/wooden_military_crate_1k.fbx", new Vector3(-18.5f, 0f, -11.4f), 0.9f, 20f);
            PlaceModel("Assets/ThirdParty/PolyHaven/models/wooden_military_crate/wooden_military_crate_1k.fbx", new Vector3(12.2f, 0f, 11.6f), 1f, 0f);
            PlaceModel("Assets/ThirdParty/PolyHaven/models/concrete_road_barrier/concrete_road_barrier_1k.fbx", new Vector3(0f, 0f, 4f), 0.85f, 0f);
            PlaceModel("Assets/ThirdParty/PolyHaven/models/concrete_road_barrier/concrete_road_barrier_1k.fbx", new Vector3(4.2f, 0f, -14f), 0.85f, 90f);
            PlaceModel("Assets/ThirdParty/PolyHaven/models/Barrel_01/Barrel_01_1k.fbx", new Vector3(-5.2f, 0f, -17.4f), 1.05f, 18f);
            PlaceModel("Assets/ThirdParty/PolyHaven/models/ammo_box/ammo_box_1k.fbx", new Vector3(-10.6f, 0f, -10.8f), 1.15f, 24f);
            PlaceModel("Assets/ThirdParty/PolyHaven/models/boulder_01/boulder_01_1k.fbx", new Vector3(11.5f, 0f, -8.5f), 0.55f, 40f);
            PlaceModel("Assets/ThirdParty/PolyHaven/models/shrub_01/shrub_01_1k.fbx", new Vector3(-30f, 0f, 8f), 0.55f, 10f);
            HideRenderer("Crate1");
            HideRenderer("Crate2");
            HideRenderer("BunkerCrate");
            HideRenderer("WareCrate");
            HideRenderer("BarrierA");
            HideRenderer("BarrierB");
        }

        static GameObject CreatePlayer(out Camera cam, out GameObject viewmodel, out GameObject body, out Transform fpAnchor)
        {
            GameObject player = new GameObject("Player");
            player.tag = "Player";
            player.transform.position = new Vector3(0f, 0.1f, 20f);
            player.transform.rotation = Quaternion.Euler(0f, 180f, 0f);
            CharacterController cc = player.AddComponent<CharacterController>();
            cc.height = 1.82f;
            cc.radius = 0.34f;
            cc.center = new Vector3(0f, 0.91f, 0f);

            PlayerMovementController movement = player.AddComponent<PlayerMovementController>();
            PlayerAnimatorBridge bridge = player.AddComponent<PlayerAnimatorBridge>();
            CameraPerspectiveController perspective = player.AddComponent<CameraPerspectiveController>();
            GyroscopeAimController gyro = player.AddComponent<GyroscopeAimController>();

            body = new GameObject("ThirdPersonBody");
            body.transform.SetParent(player.transform, false);
            GameObject soldierPrefab = LoadModel("Assets/ThirdParty/Characters/MixamoSwat/Swat.fbx");
            Animator thirdPersonAnimator = null;
            if (soldierPrefab != null)
            {
                GameObject soldier = (GameObject)PrefabUtility.InstantiatePrefab(soldierPrefab);
                if (soldier == null) soldier = Object.Instantiate(soldierPrefab);
                soldier.name = "SoldierAvatar";
                soldier.transform.SetParent(body.transform, false);
                soldier.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
                thirdPersonAnimator = soldier.GetComponent<Animator>();
                if (thirdPersonAnimator == null) thirdPersonAnimator = soldier.AddComponent<Animator>();
                Transform rifle = AttachRifleToHand(soldier.transform);
                TacticalAvatarDriver driver = soldier.AddComponent<TacticalAvatarDriver>();
                driver.Bind(
                    movement,
                    FindClip("Assets/ThirdParty/Characters/MixamoSwat/Rifle_Idle.fbx"),
                    FindClip("Assets/ThirdParty/Characters/MixamoSwat/Rifle_Walk.fbx"),
                    FindClip("Assets/ThirdParty/Characters/MixamoSwat/Rifle_Run.fbx"),
                    FindClip("Assets/ThirdParty/Characters/MixamoSwat/Rifle_Crouch.fbx"),
                    FindClip("Assets/ThirdParty/Characters/MixamoSwat/Prone_Idle.fbx"),
                    rifle);
            }
            else
            {
                CreateBodyPart(body.transform, "Pelvis", new Vector3(0f, 0.95f, 0f), new Vector3(0.38f, 0.2f, 0.24f));
                CreateBodyPart(body.transform, "Torso", new Vector3(0f, 1.28f, 0f), new Vector3(0.42f, 0.5f, 0.26f));
                CreateBodyPart(body.transform, "Head", new Vector3(0f, 1.68f, 0f), new Vector3(0.24f, 0.24f, 0.24f));
                CreateBodyPart(body.transform, "LegL", new Vector3(-0.12f, 0.5f, 0f), new Vector3(0.14f, 0.8f, 0.14f));
                CreateBodyPart(body.transform, "LegR", new Vector3(0.12f, 0.5f, 0f), new Vector3(0.14f, 0.8f, 0.14f));
            }

            GameObject anchor = new GameObject("FirstPersonAnchor");
            anchor.transform.SetParent(player.transform, false);
            anchor.transform.localPosition = new Vector3(0f, 1.62f, 0f);
            fpAnchor = anchor.transform;

            GameObject camGo = new GameObject("PlayerCamera");
            cam = camGo.AddComponent<Camera>();
            cam.nearClipPlane = 0.06f;
            cam.farClipPlane = 280f;
            cam.fieldOfView = 72f;
            camGo.AddComponent<AudioListener>();
            camGo.AddComponent<UniversalAdditionalCameraData>();

            viewmodel = new GameObject("WeaponViewmodel");
            viewmodel.transform.SetParent(camGo.transform, false);
            viewmodel.transform.localPosition = new Vector3(0.22f, -0.22f, 0.42f);
            GameObject riflePrefab = LoadModel("Assets/ThirdParty/Tevy/m4a1_carbine.glb");
            if (riflePrefab != null)
            {
                GameObject rifle = (GameObject)PrefabUtility.InstantiatePrefab(riflePrefab);
                if (rifle == null) rifle = Object.Instantiate(riflePrefab);
                rifle.name = "Rifle";
                rifle.transform.SetParent(viewmodel.transform, false);
                rifle.transform.localScale = Vector3.one * 0.72f;
                rifle.transform.localRotation = Quaternion.identity;
                ExtractionZero.Weapons.M4A1OpticBuilder.Attach(rifle.transform);
                Transform muzzle = FindChild(rifle.transform, "muzzle");
                Transform triggerNode = FindChild(rifle.transform, "trigger");
                if (muzzle != null && triggerNode != null && muzzle.position.z < triggerNode.position.z)
                {
                    rifle.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
                }
                Transform reticle = FindChild(rifle.transform, "OpticCenter") ?? FindChild(rifle.transform, "RedReticle");
                if (reticle != null)
                {
                    rifle.transform.position += viewmodel.transform.position - reticle.position;
                }
            }
            else
            {
                GameObject rifle = GameObject.CreatePrimitive(PrimitiveType.Cube);
                rifle.name = "Rifle";
                rifle.transform.SetParent(viewmodel.transform, false);
                rifle.transform.localScale = new Vector3(0.07f, 0.1f, 0.72f);
                Object.DestroyImmediate(rifle.GetComponent<Collider>());
            }

            perspective.Bind(player.transform, movement, fpAnchor, cam, viewmodel, body);
            gyro.Bind(perspective, movement);
            bridge.Bind(movement, null, thirdPersonAnimator);
            return player;
        }

        static AnimationClip FindClip(string path)
        {
            Object[] assets = AssetDatabase.LoadAllAssetsAtPath(path);
            foreach (Object asset in assets)
            {
                AnimationClip clip = asset as AnimationClip;
                if (clip != null && !clip.name.StartsWith("__preview")) return clip;
            }
            return null;
        }

        static Transform AttachRifleToHand(Transform soldier)
        {
            GameObject riflePrefab = LoadModel("Assets/ThirdParty/Tevy/m4a1_carbine.glb");
            if (riflePrefab == null) return null;
            GameObject rifle = (GameObject)PrefabUtility.InstantiatePrefab(riflePrefab);
            if (rifle == null) rifle = Object.Instantiate(riflePrefab);
            rifle.name = "ThirdPersonRifle";
            Transform hand = FindChild(soldier, "mixamorig:RightHand") ?? FindChild(soldier, "mixamorigRightHand") ?? soldier;
            GameObject mount = new GameObject("RifleMount");
            mount.transform.SetParent(hand, false);
            float handScale = Mathf.Max(0.0001f, hand.lossyScale.x);
            mount.transform.localScale = Vector3.one / handScale;
            rifle.transform.SetParent(mount.transform, false);
            rifle.transform.localRotation = Quaternion.identity;
            rifle.transform.localPosition = Vector3.zero;
            Renderer[] renderers = rifle.GetComponentsInChildren<Renderer>();
            if (renderers.Length > 0)
            {
                Bounds bounds = renderers[0].bounds;
                for (int i = 1; i < renderers.Length; i++) bounds.Encapsulate(renderers[i].bounds);
                float longest = Mathf.Max(bounds.size.x, Mathf.Max(bounds.size.y, bounds.size.z));
                if (longest > 0.001f) rifle.transform.localScale = Vector3.one * (0.86f / longest);
            }
            else rifle.transform.localScale = Vector3.one * 0.86f;
            return rifle.transform;
        }

        static Transform FindChild(Transform root, string name)
        {
            if (root.name == name) return root;
            for (int i = 0; i < root.childCount; i++)
            {
                Transform found = FindChild(root.GetChild(i), name);
                if (found != null) return found;
            }
            return null;
        }

        static void CreateBodyPart(Transform parent, string name, Vector3 localPos, Vector3 scale)
        {
            GameObject part = GameObject.CreatePrimitive(PrimitiveType.Cube);
            part.name = name;
            part.transform.SetParent(parent, false);
            part.transform.localPosition = localPos;
            part.transform.localScale = scale;
            Object.DestroyImmediate(part.GetComponent<Collider>());
        }

        static void CreateHud(GameObject player, Camera cam, GameObject viewmodel, GameObject body, Transform fpAnchor)
        {
            GameObject systems = new GameObject("Systems");
            systems.AddComponent<LocalSaveManager>();
            systems.AddComponent<ExtractionZeroRuntime>();
            GraphicsQualityManager quality = systems.AddComponent<GraphicsQualityManager>();

            GameObject canvasGo = new GameObject("HUDCanvas");
            Canvas canvas = canvasGo.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            canvasGo.AddComponent<CanvasScaler>().uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            canvasGo.AddComponent<GraphicRaycaster>();
            if (Object.FindFirstObjectByType<EventSystem>() == null)
            {
                GameObject es = new GameObject("EventSystem");
                es.AddComponent<EventSystem>();
                es.AddComponent<StandaloneInputModule>();
            }

            RectTransform canvasRect = canvasGo.GetComponent<RectTransform>();
            MobileTouchInputManager touch = canvasGo.AddComponent<MobileTouchInputManager>();
            CustomHudLayoutManager layout = canvasGo.AddComponent<CustomHudLayoutManager>();
            SettingsMenuController settings = canvasGo.AddComponent<SettingsMenuController>();

            RectTransform joyBase = CreateUiPanel(canvasRect, "JoystickBase", new Vector2(160f, 160f), new Color(0.1f, 0.12f, 0.1f, 0.35f));
            RectTransform joyKnob = CreateUiPanel(canvasRect, "JoystickKnob", new Vector2(68f, 68f), new Color(0.84f, 0.69f, 0.35f, 0.8f));
            RectTransform look = CreateUiPanel(canvasRect, "LookPad", new Vector2(10f, 10f), new Color(0f, 0f, 0f, 0f));
            look.anchorMin = new Vector2(0.46f, 0f);
            look.anchorMax = new Vector2(1f, 1f);
            look.offsetMin = Vector2.zero;
            look.offsetMax = Vector2.zero;

            string[] ids = { "fire", "ads", "reload", "crouch", "prone", "jump", "leanL", "leanR", "toggleCam", "inspect", "sprint", "fireMode", "settings" };
            foreach (string id in ids)
            {
                RectTransform btn = CreateUiButton(canvasRect, id, id);
                HudActionButton action = btn.gameObject.AddComponent<HudActionButton>();
                action.buttonId = id;
                action.input = touch;
                layout.RegisterButton(id, btn);
            }

            Text fps = CreateUiText(canvasRect, "FpsLabel", "FPS", new Vector2(0.02f, 0.95f));
            quality.BindFpsLabel(fps);

            GameObject settingsPanel = new GameObject("SettingsPanel");
            settingsPanel.transform.SetParent(canvasRect, false);
            RectTransform sp = settingsPanel.AddComponent<RectTransform>();
            sp.anchorMin = new Vector2(0.2f, 0.12f);
            sp.anchorMax = new Vector2(0.8f, 0.88f);
            sp.offsetMin = Vector2.zero;
            sp.offsetMax = Vector2.zero;
            Image bg = settingsPanel.AddComponent<Image>();
            bg.color = new Color(0.06f, 0.08f, 0.06f, 0.94f);

            Slider general = CreateSlider(sp, "GeneralSens", new Vector2(0.1f, 0.78f));
            Slider ads = CreateSlider(sp, "AdsSens", new Vector2(0.1f, 0.68f));
            Slider fp = CreateSlider(sp, "FpSens", new Vector2(0.1f, 0.58f));
            Slider tp = CreateSlider(sp, "TpSens", new Vector2(0.1f, 0.48f));
            Text gyroStatus = CreateUiText(sp, "GyroStatus", "Gyroscope", new Vector2(0.1f, 0.36f));

            GameObject editor = new GameObject("LayoutEditor");
            editor.transform.SetParent(canvasRect, false);
            RectTransform er = editor.AddComponent<RectTransform>();
            er.anchorMin = Vector2.zero;
            er.anchorMax = Vector2.one;
            er.offsetMin = Vector2.zero;
            er.offsetMax = Vector2.zero;
            editor.SetActive(false);
            Slider scale = CreateSlider(er, "LayoutScale", new Vector2(0.05f, 0.95f));
            Slider opacity = CreateSlider(er, "LayoutOpacity", new Vector2(0.35f, 0.95f));
            Text selected = CreateUiText(er, "SelectedLabel", "未选择按键", new Vector2(0.65f, 0.95f));

            PlayerMovementController movement = player.GetComponent<PlayerMovementController>();
            CameraPerspectiveController perspective = player.GetComponent<CameraPerspectiveController>();
            GyroscopeAimController gyro = player.GetComponent<GyroscopeAimController>();
            touch.Bind(movement, perspective, joyBase, joyKnob, look);
            layout.Bind(canvasRect, editor, scale, opacity, selected);
            settings.Bind(settingsPanel, perspective, gyro, quality, layout, gyroStatus, general, ads, fp, tp);
        }

        static RectTransform CreateUiPanel(RectTransform parent, string name, Vector2 size, Color color)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            RectTransform rt = go.AddComponent<RectTransform>();
            rt.sizeDelta = size;
            Image img = go.AddComponent<Image>();
            img.color = color;
            return rt;
        }

        static RectTransform CreateUiButton(RectTransform parent, string name, string label)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            RectTransform rt = go.AddComponent<RectTransform>();
            rt.sizeDelta = new Vector2(92f, 92f);
            Image img = go.AddComponent<Image>();
            img.color = new Color(0.08f, 0.1f, 0.08f, 0.7f);
            go.AddComponent<Button>();
            Text text = CreateUiText(rt, "Label", label, new Vector2(0.5f, 0.5f));
            text.alignment = TextAnchor.MiddleCenter;
            return rt;
        }

        static Text CreateUiText(RectTransform parent, string name, string value, Vector2 anchor)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            RectTransform rt = go.AddComponent<RectTransform>();
            rt.anchorMin = anchor;
            rt.anchorMax = anchor;
            rt.sizeDelta = new Vector2(240f, 36f);
            Text text = go.AddComponent<Text>();
            text.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            if (text.font == null) text.font = Resources.GetBuiltinResource<Font>("Arial.ttf");
            text.text = value;
            text.color = Color.white;
            text.fontSize = 18;
            return text;
        }

        static Slider CreateSlider(RectTransform parent, string name, Vector2 anchor)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            RectTransform rt = go.AddComponent<RectTransform>();
            rt.anchorMin = anchor;
            rt.anchorMax = anchor;
            rt.sizeDelta = new Vector2(260f, 20f);
            Slider slider = go.AddComponent<Slider>();
            slider.minValue = 0.2f;
            slider.maxValue = 3f;
            return slider;
        }
    }
}
