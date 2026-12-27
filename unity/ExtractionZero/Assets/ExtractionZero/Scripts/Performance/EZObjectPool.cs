using System.Collections.Generic;
using UnityEngine;

namespace ExtractionZero.Performance
{
    /// <summary>Reusable pool for casings, tracers, and impact VFX on iPad 10.</summary>
    public sealed class EZObjectPool : MonoBehaviour
    {
        public GameObject prefab;
        public int prewarm = 16;
        readonly Queue<GameObject> _free = new Queue<GameObject>();

        void Awake()
        {
            if (prefab == null) return;
            for (int i = 0; i < prewarm; i++)
            {
                GameObject go = Instantiate(prefab, transform);
                go.SetActive(false);
                _free.Enqueue(go);
            }
        }

        public GameObject Rent(Vector3 position, Quaternion rotation)
        {
            GameObject go = _free.Count > 0 ? _free.Dequeue() : Instantiate(prefab, transform);
            go.transform.SetPositionAndRotation(position, rotation);
            go.SetActive(true);
            return go;
        }

        public void Return(GameObject go)
        {
            if (go == null) return;
            go.SetActive(false);
            _free.Enqueue(go);
        }
    }
}
