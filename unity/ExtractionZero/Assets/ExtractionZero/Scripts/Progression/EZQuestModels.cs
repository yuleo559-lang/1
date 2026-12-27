using System;
namespace ExtractionZero.Progression {
    [Serializable] public sealed class EZQuestRewards { public int xp; public int credits; public string[] unlocks; }
    [Serializable] public sealed class EZQuestDef {
        public string id; public string type; public string displayName; public string displayNameZh; public string traderId;
        public string[] targetEnemyIds; public string[] targetItemIds; public string weaponId; public string mapId; public int required;
        public EZQuestRewards rewards;
    }
    [Serializable] public sealed class EZQuestCatalog { public EZQuestDef[] quests; }
    [Serializable] public sealed class EZQuestProgress { public string id; public bool accepted; public int current; public bool completed; public bool turnedIn; }
    [Serializable] public sealed class EZSkillDef { public string id; public string displayName; public string displayNameZh; public int maxLevel; public float effectPerLevel; public string stat; }
    [Serializable] public sealed class EZProgressionCatalog { public int maxLevel; public int[] xpCurve; public EZSkillDef[] skills; }
}
