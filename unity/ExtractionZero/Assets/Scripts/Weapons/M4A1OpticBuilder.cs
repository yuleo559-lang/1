using UnityEngine;

namespace ExtractionZero.Weapons
{
    /// <summary>
    /// Builds a hollow red-dot on the imported M4 carbine sight node.
    /// The tube is open so ADS looks through the ring, and the reticle is a small unlit dot.
    /// </summary>
    public static class M4A1OpticBuilder
    {
        public static void Attach(Transform rifle)
        {
            if (rifle == null || rifle.Find("RedDotOptic") != null) return;
            Transform sight = Find(rifle, "sight") ?? rifle;
            GameObject optic = new GameObject("RedDotOptic");
            optic.transform.SetParent(sight, false);
            optic.transform.localPosition = new Vector3(0f, 0.02f, 0f);

            GameObject tube = new GameObject("OpticTube");
            tube.transform.SetParent(optic.transform, false);
            tube.AddComponent<MeshFilter>().sharedMesh = BuildTube(0.016f, 0.019f, 0.046f, 20);
            MeshRenderer tubeRenderer = tube.AddComponent<MeshRenderer>();
            tubeRenderer.sharedMaterial = MakeLit(new Color(0.1f, 0.11f, 0.1f), 0.8f, 0.32f);

            GameObject glass = GameObject.CreatePrimitive(PrimitiveType.Quad);
            glass.name = "OpticGlass";
            glass.transform.SetParent(optic.transform, false);
            glass.transform.localScale = new Vector3(0.026f, 0.026f, 1f);
            Strip(glass);
            Renderer glassRenderer = glass.GetComponent<Renderer>();
            if (glassRenderer != null)
            {
                glassRenderer.sharedMaterial = MakeGlass();
            }

            GameObject reticle = GameObject.CreatePrimitive(PrimitiveType.Quad);
            reticle.name = "RedReticle";
            reticle.transform.SetParent(optic.transform, false);
            reticle.transform.localPosition = new Vector3(0f, 0f, 0.001f);
            reticle.transform.localScale = new Vector3(0.003f, 0.003f, 1f);
            Strip(reticle);
            Renderer reticleRenderer = reticle.GetComponent<Renderer>();
            if (reticleRenderer != null)
            {
                reticleRenderer.sharedMaterial = MakeUnlit(new Color(1f, 0.16f, 0.12f));
            }

            GameObject center = new GameObject("OpticCenter");
            center.transform.SetParent(optic.transform, false);
        }

        static Mesh BuildTube(float inner, float outer, float length, int segments)
        {
            int ring = segments;
            Vector3[] vertices = new Vector3[ring * 4];
            int[] triangles = new int[ring * 24];
            float half = length * 0.5f;
            for (int i = 0; i < ring; i++)
            {
                float a = (i / (float)ring) * Mathf.PI * 2f;
                float c = Mathf.Cos(a);
                float s = Mathf.Sin(a);
                vertices[i] = new Vector3(c * outer, s * outer, -half);
                vertices[ring + i] = new Vector3(c * outer, s * outer, half);
                vertices[ring * 2 + i] = new Vector3(c * inner, s * inner, -half);
                vertices[ring * 3 + i] = new Vector3(c * inner, s * inner, half);
            }
            int t = 0;
            for (int i = 0; i < ring; i++)
            {
                int n = (i + 1) % ring;
                // outer wall
                t = Quad(triangles, t, i, n, ring + n, ring + i);
                // inner wall
                t = Quad(triangles, t, ring * 2 + n, ring * 2 + i, ring * 3 + i, ring * 3 + n);
                // rear rim
                t = Quad(triangles, t, ring * 2 + i, ring * 2 + n, n, i);
                // front rim
                t = Quad(triangles, t, ring + i, ring + n, ring * 3 + n, ring * 3 + i);
            }
            Mesh mesh = new Mesh { name = "OpticTube" };
            mesh.vertices = vertices;
            mesh.triangles = triangles;
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            return mesh;
        }

        static int Quad(int[] triangles, int t, int a, int b, int c, int d)
        {
            triangles[t++] = a;
            triangles[t++] = b;
            triangles[t++] = c;
            triangles[t++] = a;
            triangles[t++] = c;
            triangles[t++] = d;
            return t;
        }

        static Material MakeLit(Color color, float metallic, float roughness)
        {
            Shader shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            Material material = new Material(shader);
            material.color = color;
            if (material.HasProperty("_Metallic")) material.SetFloat("_Metallic", metallic);
            if (material.HasProperty("_Smoothness")) material.SetFloat("_Smoothness", 1f - roughness);
            return material;
        }

        static Material MakeGlass()
        {
            Shader shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            Material material = new Material(shader);
            material.color = new Color(0.61f, 0.69f, 0.65f, 0.08f);
            if (material.HasProperty("_Surface")) material.SetFloat("_Surface", 1f);
            if (material.HasProperty("_Metallic")) material.SetFloat("_Metallic", 0.02f);
            if (material.HasProperty("_Smoothness")) material.SetFloat("_Smoothness", 0.9f);
            material.SetOverrideTag("RenderType", "Transparent");
            material.renderQueue = 3000;
            return material;
        }

        static Material MakeUnlit(Color color)
        {
            Shader shader = Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Unlit/Color");
            Material material = new Material(shader);
            material.color = color;
            return material;
        }

        static void Strip(GameObject go)
        {
            Collider col = go.GetComponent<Collider>();
            if (col != null) Object.Destroy(col);
        }

        static Transform Find(Transform root, string name)
        {
            if (root.name == name) return root;
            for (int i = 0; i < root.childCount; i++)
            {
                Transform found = Find(root.GetChild(i), name);
                if (found != null) return found;
            }
            return null;
        }
    }
}
