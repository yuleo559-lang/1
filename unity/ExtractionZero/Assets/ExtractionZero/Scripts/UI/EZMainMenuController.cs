using UnityEngine;
using UnityEngine.SceneManagement;

namespace ExtractionZero.UI
{
    /// <summary>
    /// Commercial main menu actions: Start Raid, Continue, Stash, Loadout, Traders,
    /// Quests, Gunsmith, Settings, Exit. Scene wiring binds buttons in the Editor.
    /// </summary>
    public sealed class EZMainMenuController : MonoBehaviour
    {
        public GameObject menuRoot;
        public GameObject stashRoot;
        public GameObject settingsRoot;
        public string raidScene = "CombatSlice";

        public void StartRaid()
        {
            PlayerPrefs.SetString("ez.menu.intent", "raid");
            SceneManager.LoadScene(raidScene);
        }

        public void Continue()
        {
            PlayerPrefs.SetString("ez.menu.intent", "continue");
            OpenStash();
        }

        public void OpenStash() { ShowHub("stash"); }
        public void OpenLoadout() { ShowHub("loadout"); }
        public void OpenTraders() { ShowHub("traders"); }
        public void OpenQuests() { ShowHub("quests"); }
        public void OpenGunsmith() { ShowHub("gunsmith"); }

        public void OpenSettings()
        {
            if (settingsRoot != null) settingsRoot.SetActive(true);
        }

        public void Exit()
        {
            PlayerPrefs.Save();
            Application.Quit();
        }

        void ShowHub(string tab)
        {
            PlayerPrefs.SetString("ez.menu.hubTab", tab);
            if (menuRoot != null) menuRoot.SetActive(false);
            if (stashRoot != null) stashRoot.SetActive(true);
        }
    }
}
