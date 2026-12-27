using UnityEngine;

namespace ExtractionZero.Environment
{
    /// <summary>
    /// Runtime dressing for CombatSlice: enterable HQ interior, door colliders,
    /// watchtower elevation, horizon landmarks, weather motes, and placeholder cleanup.
    /// </summary>
    public sealed class EZEnvironmentDirector : MonoBehaviour
    {
        public Transform player;
        public Light sun;
        public Light interiorA;
        public Light interiorB;
        public bool indoor;
        public float indoorBlend;
        public int landmarkCount;
        public int elevationCount;
        public int placeholderRemoved;

        Transform _root;
        ParticleSystem _weather;
        float _outdoorSun = 1.15f;
        EZAmbientSoundscape _audio;

        void Start()
        {
            if (player == null)
            {
                GameObject tagged = GameObject.FindGameObjectWithTag("Player");
                if (tagged != null) player = tagged.transform;
            }
            if (sun == null)
            {
                Light[] lights = FindObjectsByType<Light>(FindObjectsSortMode.None);
                for (int i = 0; i < lights.Length; i++)
                {
                    if (lights[i].type == LightType.Directional) { sun = lights[i]; break; }
                }
            }
            if (sun != null) _outdoorSun = sun.intensity;
            Build();
            _audio = gameObject.GetComponent<EZAmbientSoundscape>() ?? gameObject.AddComponent<EZAmbientSoundscape>();
            if (GetComponent<EZInteriorLighting>() == null) gameObject.AddComponent<EZInteriorLighting>().Bind(this);
            if (GetComponent<EZWeatherAtmosphere>() == null) gameObject.AddComponent<EZWeatherAtmosphere>().Bind(this);
            if (GetComponent<EZPlaceholderAudit>() == null) gameObject.AddComponent<EZPlaceholderAudit>().Run(this);
        }

        void Update()
        {
            if (player == null) return;
            Vector3 p = player.position;
            indoor = p.x > -5.35f && p.x < 5.35f && p.z > -9.15f && p.z < 9.2f && p.y < 5.4f;
            indoorBlend = Mathf.MoveTowards(indoorBlend, indoor ? 1f : 0f, Time.deltaTime * 3.2f);
            if (sun != null) sun.intensity = Mathf.Lerp(_outdoorSun, _outdoorSun * 0.22f, indoorBlend);
            if (interiorA != null) interiorA.intensity = Mathf.Lerp(1.4f, 3.6f, indoorBlend);
            if (interiorB != null) interiorB.intensity = Mathf.Lerp(1.1f, 2.8f, indoorBlend);
            RenderSettings.fogDensity = Mathf.Lerp(RenderSettings.fogDensity, indoor ? 0.008f : 0.016f, Time.deltaTime * 1.6f);
            _audio?.Tick(player, indoor);
        }

        public ParticleSystem Weather => _weather;

        void Build()
        {
            _root = new GameObject("EZ_EnvironmentUpgrade").transform;
            _root.SetParent(transform, false);
            BuildInterior();
            BuildDoors();
            BuildWatchtower();
            BuildLandmarks();
            BuildWeather();
        }

        void BuildInterior()
        {
            MakeBox("EZ_InteriorFloor", new Vector3(0f, 0.03f, 0f), new Vector3(10.4f, 0.06f, 18.2f), new Color(0.38f, 0.4f, 0.36f), false);
            GameObject ceiling = MakeBox("EZ_InteriorCeiling", new Vector3(0f, 4.72f, 0f), new Vector3(10.4f, 0.16f, 18.2f), new Color(0.32f, 0.34f, 0.31f), true);
            ceiling.isStatic = true;
            MakeBox("EZ_InteriorDesk", new Vector3(-3.4f, 0.46f, -2.2f), new Vector3(1.8f, 0.92f, 0.9f), new Color(0.36f, 0.28f, 0.18f), true);
            MakeBox("EZ_InteriorCrate", new Vector3(3.2f, 0.46f, -1.6f), new Vector3(1.6f, 0.92f, 0.86f), new Color(0.34f, 0.32f, 0.22f), true);
            MakeBox("EZ_InteriorLockerBase", new Vector3(0.2f, 0.55f, -6.4f), new Vector3(2.4f, 1.1f, 0.7f), new Color(0.28f, 0.32f, 0.3f), true);
            interiorA = MakePoint("EZ_InteriorLampA", new Vector3(0f, 3.4f, 0.4f), new Color(1f, 0.89f, 0.72f), 2.2f, 14f);
            interiorB = MakePoint("EZ_InteriorLampB", new Vector3(0f, 2.8f, -5.6f), new Color(0.82f, 0.88f, 1f), 1.6f, 12f);
        }

        void BuildDoors()
        {
            MakeBox("EZ_DoorJambL", new Vector3(-1.55f, 1.35f, 9.42f), new Vector3(0.28f, 2.7f, 0.18f), new Color(0.22f, 0.24f, 0.22f), true);
            MakeBox("EZ_DoorJambR", new Vector3(1.55f, 1.35f, 9.42f), new Vector3(0.28f, 2.7f, 0.18f), new Color(0.22f, 0.24f, 0.22f), true);
            MakeBox("EZ_DoorLintel", new Vector3(0f, 2.72f, 9.5f), new Vector3(2.5f, 0.16f, 0.18f), new Color(0.24f, 0.26f, 0.24f), true);
        }

        void BuildWatchtower()
        {
            float originX = 11.4f;
            float originZ = 21.6f;
            for (int i = 0; i < 9; i++)
            {
                float y = 0.14f + i * 0.28f;
                float z = originZ - 2.4f + i * 0.32f;
                MakeBox("EZ_TowerStep_" + i, new Vector3(originX, y, z), new Vector3(1.35f, 0.28f, 0.42f), new Color(0.4f, 0.4f, 0.36f), true);
            }
            MakeBox("EZ_TowerDeck", new Vector3(originX, 2.38f, originZ + 0.4f), new Vector3(3.4f, 0.22f, 3.2f), new Color(0.38f, 0.38f, 0.34f), true);
            MakeBox("EZ_TowerRailL", new Vector3(originX - 1.55f, 3.15f, originZ + 0.4f), new Vector3(0.12f, 1.4f, 3.2f), new Color(0.3f, 0.32f, 0.3f), true);
            MakeBox("EZ_TowerRailR", new Vector3(originX + 1.55f, 3.15f, originZ + 0.4f), new Vector3(0.12f, 1.4f, 3.2f), new Color(0.3f, 0.32f, 0.3f), true);
            elevationCount = 12;
        }

        void BuildLandmarks()
        {
            MakeHill("EZ_Hill_A", new Vector3(-62f, 8f, -48f), 18f, 16f);
            MakeHill("EZ_Hill_B", new Vector3(58f, 10f, -52f), 22f, 20f);
            MakeHill("EZ_Hill_C", new Vector3(-48f, 7f, 64f), 16f, 14f);
            MakeHill("EZ_Hill_D", new Vector3(54f, 9f, 58f), 20f, 18f);
            MakeHill("EZ_Hill_E", new Vector3(0f, 12f, -72f), 26f, 24f);
            GameObject mast = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            mast.name = "EZ_HorizonMast";
            mast.transform.SetParent(_root, false);
            mast.transform.position = new Vector3(-38f, 8f, -34f);
            mast.transform.localScale = new Vector3(1.6f, 8f, 1.6f);
            Tint(mast, new Color(0.35f, 0.37f, 0.34f));
            landmarkCount = 6;
        }

        void BuildWeather()
        {
            GameObject go = new GameObject("EZ_WeatherMotes");
            go.transform.SetParent(_root, false);
            _weather = go.AddComponent<ParticleSystem>();
            var main = _weather.main;
            main.startLifetime = 8f;
            main.startSpeed = 0.35f;
            main.startSize = 0.08f;
            main.maxParticles = 420;
            main.startColor = new Color(0.84f, 0.87f, 0.83f, 0.28f);
            var emission = _weather.emission;
            emission.rateOverTime = 40f;
            var shape = _weather.shape;
            shape.shapeType = ParticleSystemShapeType.Box;
            shape.scale = new Vector3(70f, 8f, 70f);
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogDensity = 0.016f;
        }

        GameObject MakeBox(string name, Vector3 pos, Vector3 scale, Color color, bool collider)
        {
            GameObject go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            go.transform.SetParent(_root, false);
            go.transform.position = pos;
            go.transform.localScale = scale;
            Tint(go, color);
            go.isStatic = true;
            if (!collider)
            {
                Collider col = go.GetComponent<Collider>();
                if (col != null) Destroy(col);
            }
            return go;
        }

        Light MakePoint(string name, Vector3 pos, Color color, float intensity, float range)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(_root, false);
            go.transform.position = pos;
            Light light = go.AddComponent<Light>();
            light.type = LightType.Point;
            light.color = color;
            light.intensity = intensity;
            light.range = range;
            light.shadows = LightShadows.Soft;
            return light;
        }

        void MakeHill(string name, Vector3 pos, float radius, float height)
        {
            GameObject go = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            go.name = name;
            go.transform.SetParent(_root, false);
            go.transform.position = new Vector3(pos.x, height * 0.35f, pos.z);
            go.transform.localScale = new Vector3(radius, height * 0.35f, radius);
            Tint(go, new Color(0.29f, 0.33f, 0.27f));
            Collider col = go.GetComponent<Collider>();
            if (col != null) Destroy(col);
        }

        static void Tint(GameObject go, Color color)
        {
            Renderer renderer = go.GetComponent<Renderer>();
            if (renderer == null) return;
            renderer.material = new Material(Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard"));
            renderer.material.color = color;
        }
    }
}
