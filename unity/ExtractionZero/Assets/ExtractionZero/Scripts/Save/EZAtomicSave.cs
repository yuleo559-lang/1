using System;
using System.IO;
using UnityEngine;

namespace ExtractionZero.Save
{
    /// <summary>
    /// Atomic JSON persistence using temp-file rename so a crash cannot leave a half-written ledger.
    /// </summary>
    public static class EZAtomicSave
    {
        public static string PathFor(string fileName)
        {
            return Path.Combine(Application.persistentDataPath, fileName);
        }

        public static void WriteAtomic(string fileName, string json)
        {
            string path = PathFor(fileName);
            string temp = path + ".tmp";
            string backup = path + ".bak";
            File.WriteAllText(temp, json);
            if (File.Exists(path))
            {
                if (File.Exists(backup)) File.Delete(backup);
                File.Replace(temp, path, backup);
            }
            else
            {
                File.Move(temp, path);
            }
        }

        public static string ReadWithBackup(string fileName)
        {
            string path = PathFor(fileName);
            string backup = path + ".bak";
            if (File.Exists(path))
            {
                try { return File.ReadAllText(path); }
                catch { /* fall through to backup */ }
            }
            return File.Exists(backup) ? File.ReadAllText(backup) : null;
        }

        public static string Read(string fileName)
        {
            string path = PathFor(fileName);
            return File.Exists(path) ? File.ReadAllText(path) : null;
        }

        public static void Delete(string fileName)
        {
            string path = PathFor(fileName);
            if (File.Exists(path)) File.Delete(path);
            string temp = path + ".tmp";
            if (File.Exists(temp)) File.Delete(temp);
        }
    }

    [Serializable]
    public sealed class EZSavedStack
    {
        public string itemId;
        public int count;
        public bool rotated;
    }

    [Serializable]
    public sealed class EZStashBlob
    {
        public int credits = 8500;
        public int xp;
        public string secureSize = "secure_2x2";
        public string backpackId = "tactical";
        public EZSavedStack[] items;
        public EZSavedStack[] secure;
    }

    [Serializable]
    public sealed class EZRaidLedger
    {
        public string raidId;
        public long startedAt;
        public bool settled;
        public string settlementId;
        public EZSavedStack[] broughtBackpack;
        public EZSavedStack[] broughtSecure;
        public EZSavedStack[] liveBackpack;
        public EZSavedStack[] liveSecure;
        public int broughtCredits;
    }
}
