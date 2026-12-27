using UnityEngine;

namespace ExtractionZero.Weapons
{
    /// <summary>
    /// Builds a holographic red-dot on the imported M4 carbine sight node.
    /// </summary>
    public static class M4A1OpticBuilder
    {
        public static void Attach(Transform rifle)
        {
            if (rifle == null || rifle.Find("RedDotOptic") != null) return;
            Transform sight = Find(rifle, "sight") ?? rifle;
            GameObject optic = new GameObject("RedDotOptic");
            optic.transform.SetParent(sight, false);
            optic.transform.localPosition = new Vector3(0f, 0.012f, 0f);

            GameObject body = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            body.name = "OpticBody";
            body.transform.SetParent(optic.transform, false);
            body.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            body.transform.localScale = new Vector3(0.034f, 0.023f, 0.034f);
            Strip(body);
            Paint(body, new Color(0.1f, 0.11f, 0.1f), 0.8f, 0.32f);

            GameObject glass = GameObject.CreatePrimitive(PrimitiveType.Quad);
            glass.name = "OpticGlass";
            glass.transform.SetParent(optic.transform, false);
            glass.transform.localPosition = new Vector3(0f, 0f, 0.02f);
            glass.transform.localScale = new Vector3(0.026f, 0.026f, 1f);
            Strip(glass);

            GameObject reticle = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            reticle.name = "RedReticle";
            reticle.transform.SetParent(optic.transform, false);
            reticle.transform.localPosition = new Vector3(0f, 0f, 0.022f);
            reticle.transform.localScale = Vector3.one * 0.006f;
            Strip(reticle);
            Renderer renderer = reticle.GetComponent<Renderer>();
            if (renderer != null)
            {
                renderer.material.color = new Color(1f, 0.15f, 0.12f);
                renderer.material.EnableKeyword("_EMISSION");
                renderer.material.SetColor("_EmissionColor", new Color(1f, 0.12f, 0.08f) * 2.4f);
            }
        }

        static void Strip(GameObject go)
        {
            Collider col = go.GetComponent<Collider>();
            if (col != null) Object.Destroy(col);
        }

        static void Paint(GameObject go, Color color, float metallic, float roughness)
        {
            Renderer renderer = go.GetComponent<Renderer>();
            if (renderer == null) return;
            renderer.material.color = color;
            if (renderer.material.HasProperty("_Metallic")) renderer.material.SetFloat("_Metallic", metallic);
            if (renderer.material.HasProperty("_Smoothness")) renderer.material.SetFloat("_Smoothness", 1f - roughness);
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
