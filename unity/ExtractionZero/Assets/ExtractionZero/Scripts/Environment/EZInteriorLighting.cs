using UnityEngine;

namespace ExtractionZero.Environment
{
    /// <summary>Blends outdoor sun with interior practicals as the player crosses the HQ threshold.</summary>
    public sealed class EZInteriorLighting : MonoBehaviour
    {
        EZEnvironmentDirector _director;
        public float lastBlend;

        public void Bind(EZEnvironmentDirector director)
        {
            _director = director;
        }

        void LateUpdate()
        {
            if (_director == null) return;
            lastBlend = _director.indoorBlend;
            RenderSettings.ambientIntensity = Mathf.Lerp(1f, 0.55f, lastBlend);
        }
    }
}
