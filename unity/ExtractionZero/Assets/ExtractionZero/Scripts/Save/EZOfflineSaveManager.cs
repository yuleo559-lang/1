using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using UnityEngine;

namespace ExtractionZero.Save
{
    [Serializable]
    public sealed class EZOfflineSaveBlob
    {
        public int version = 2;
        public long savedAt;
        public string checksum;
        public string profileJson;
        public string stashJson;
        public string equipmentJson;
        public string questsJson;
        public string tradersJson;
        public int currency;
        public string mapUnlocksJson;
        public string settingsJson;
        public string ledgerJson;
        public string settledIdsJson;
    }

    /// <summary>
    /// Versioned checksum save with atomic temp-write and backup swap.
    /// Corrupt primary files recover from the last good backup.
    /// </summary>
    public sealed class EZOfflineSaveManager : MonoBehaviour
    {
        public const string FileName = "ez-offline-save.json";
        public const int CurrentVersion = 2;
        public EZOfflineSaveBlob blob = new EZOfflineSaveBlob();
        public bool recoveredFromBackup;

        public void Write(EZOfflineSaveBlob next)
        {
            next.version = CurrentVersion;
            next.savedAt = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            next.checksum = Checksum(Canonical(next));
            blob = next;
            EZAtomicSave.WriteAtomic(FileName, JsonUtility.ToJson(next, true));
        }

        public EZOfflineSaveBlob Load()
        {
            recoveredFromBackup = false;
            string json = EZAtomicSave.Read(FileName);
            EZOfflineSaveBlob loaded = TryParse(json);
            if (IsValid(loaded))
            {
                blob = loaded;
                return blob;
            }
            string backupPath = EZAtomicSave.PathFor(FileName) + ".bak";
            if (File.Exists(backupPath))
            {
                loaded = TryParse(File.ReadAllText(backupPath));
                if (IsValid(loaded))
                {
                    blob = loaded;
                    recoveredFromBackup = true;
                    EZAtomicSave.WriteAtomic(FileName, JsonUtility.ToJson(loaded, true));
                    return blob;
                }
            }
            blob = new EZOfflineSaveBlob();
            return blob;
        }

        public static bool AlreadySettled(string settledIdsJson, string settlementId)
        {
            return !string.IsNullOrEmpty(settledIdsJson) && settledIdsJson.Contains(settlementId);
        }

        static EZOfflineSaveBlob TryParse(string json)
        {
            if (string.IsNullOrEmpty(json)) return null;
            try { return JsonUtility.FromJson<EZOfflineSaveBlob>(json); }
            catch { return null; }
        }

        static bool IsValid(EZOfflineSaveBlob candidate)
        {
            if (candidate == null || candidate.version != CurrentVersion) return false;
            return candidate.checksum == Checksum(Canonical(candidate));
        }

        static string Canonical(EZOfflineSaveBlob data)
        {
            return string.Join("|", data.version, data.profileJson, data.stashJson, data.equipmentJson, data.questsJson, data.tradersJson, data.currency, data.mapUnlocksJson, data.settingsJson, data.ledgerJson, data.settledIdsJson);
        }

        static string Checksum(string text)
        {
            using (SHA256 sha = SHA256.Create())
            {
                byte[] bytes = sha.ComputeHash(Encoding.UTF8.GetBytes(text ?? ""));
                var sb = new StringBuilder(bytes.Length * 2);
                for (int i = 0; i < bytes.Length; i++) sb.Append(bytes[i].ToString("x2"));
                return sb.ToString();
            }
        }
    }
}
