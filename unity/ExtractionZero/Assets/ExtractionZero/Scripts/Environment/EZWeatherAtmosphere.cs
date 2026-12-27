using UnityEngine;

namespace ExtractionZero.Environment
{
    /// <summary>Subtle wind-driven fog density and weather particle follow.</summary>
    public sealed class EZWeatherAtmosphere : MonoBehaviour
    {
        EZEnvironmentDirector _director;
        float _phase;

        public void Bind(EZEnvironmentDirector director)
        {
            _director = director;
        }

        void Update()
        {
            _phase += Time.deltaTime * 0.17f;
            float pulse = 0.014f + Mathf.Sin(_phase) * 0.0035f;
            if (_director != null && !_director.indoor)
            {
                RenderSettings.fogDensity = Mathf.Lerp(RenderSettings.fogDensity, pulse, Time.deltaTime);
            }
            if (_director?.Weather != null && _director.player != null)
            {
                Vector3 p = _director.player.position;
                _director.Weather.transform.position = new Vector3(p.x, 3.2f, p.z);
            }
        }
    }
}
