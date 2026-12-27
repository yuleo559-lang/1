using System;
namespace ExtractionZero.Gunsmith {
    [Serializable] public sealed class EZAttachmentDef {
        public string id; public string displayName; public string displayNameZh; public string slot;
        public float recoilMul; public float adsSpeedMul; public float spreadMul; public float soundMul; public int capacityBonus; public string[] compatible;
    }
    [Serializable] public sealed class EZAttachmentCatalog { public string[] slots; public EZAttachmentDef[] attachments; }
    [Serializable] public sealed class EZSkinDef {
        public string id; public string displayName; public string displayNameZh; public string rarity;
        public float metalness; public float roughness; public int color; public int emissive; public string inspectFlourish; public string unlock;
    }
    [Serializable] public sealed class EZSkinCatalog { public string[] rarities; public EZSkinDef[] skins; public string[] appliesTo; }
}
