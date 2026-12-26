using UnityEngine;

namespace ExtractionZero.Extraction
{
    /// <summary>
    /// Death drops carried gear. Successful extraction keeps backpack and secure container.
    /// </summary>
    public sealed class RaidSessionController : MonoBehaviour
    {
        public GridInventory backpack = new GridInventory();
        public SecureContainer secure = new SecureContainer();
        public bool extracted;
        public bool dead;

        void Awake()
        {
            secure.ApplySize(SecureContainerSize.Size2x2);
        }

        public void NotifyDeath()
        {
            dead = true;
            extracted = false;
            backpack.Clear();
        }

        public void NotifyExtracted()
        {
            if (dead) return;
            extracted = true;
        }
    }
}
