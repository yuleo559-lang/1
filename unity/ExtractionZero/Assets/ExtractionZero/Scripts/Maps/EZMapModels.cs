using System;
namespace ExtractionZero.Maps {
    [Serializable] public sealed class EZMapLighting { public int fogColor; public float fogDensity; public int sun; public float ambient; public float exposure; }
    [Serializable] public sealed class EZMapExtract { public string id; public string displayName; public string displayNameZh; public string kind; public float x; public float z; public float radiusM; public float countdownSec; public float opensAfterSec; }
    [Serializable] public sealed class EZMapDef {
        public string id; public string displayName; public string displayNameZh; public string difficulty; public int risk; public int unlockLevel;
        public string layout; public EZMapLighting lighting; public string[] enemyIds; public int enemyCount; public string extractRule; public EZMapExtract[] extracts;
    }
    [Serializable] public sealed class EZMapCatalog { public string defaultMapId; public EZMapDef[] maps; }
}
