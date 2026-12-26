using ExtractionZero.Data;
using UnityEngine;

namespace ExtractionZero.Extraction
{
    /// <summary>
    /// Death drops carried gear. Successful extraction keeps backpack and secure container.
    /// Raid timing and drop rules come from shared/data/extraction_rules.json.
    /// </summary>
    public sealed class RaidSessionController : MonoBehaviour
    {
        public GridInventory backpack = new GridInventory();
        public SecureContainer secure = new SecureContainer();
        public bool extracted;
        public bool dead;
        public float raidDurationSec = 1800f;
        public float extractionCountdownSec = 8f;
        public bool dropBackpackOnDeath = true;
        public bool protectSecureContainer = true;
        public bool keepEquippedOnExtract = true;

        void Awake()
        {
            SharedGameDataLoader.EnsureLoaded();
            backpack.ApplySharedRules();
            secure.ApplySize(SecureContainerSize.Size2x2);
            ExtractionRules rules = SharedGameDataLoader.Extraction;
            raidDurationSec = rules.raidDurationSec;
            extractionCountdownSec = rules.extractionCountdownSec;
            dropBackpackOnDeath = rules.dropBackpackOnDeath;
            protectSecureContainer = rules.protectSecureContainer;
            keepEquippedOnExtract = rules.keepEquippedOnExtract;
        }

        public void NotifyDeath()
        {
            dead = true;
            extracted = false;
            if (dropBackpackOnDeath) backpack.Clear();
            if (!protectSecureContainer) secure.grid.Clear();
        }

        public void NotifyExtracted()
        {
            if (dead) return;
            extracted = true;
        }
    }
}
