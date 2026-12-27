import type { MapCatalog } from "../maps/types";
import type { ProgressionCatalog, QuestCatalog } from "./types";
import { acceptQuest, turnInQuest, type ProgressionState } from "./system";
import type { MetaSession } from "../meta/profile";

export class QuestMapPanel {
  constructor(
    private readonly quests: QuestCatalog,
    private readonly progression: ProgressionCatalog,
    private readonly maps: MapCatalog,
    private readonly state: ProgressionState,
    private readonly meta: MetaSession,
    private readonly onMap: (mapId: string) => void,
  ) {
    this.bind();
  }

  bind(): void {
    document.getElementById("btn-quest-accept")?.addEventListener("click", () => {
      const id = (document.getElementById("quest-select") as HTMLSelectElement | null)?.value;
      if (id) acceptQuest(this.state, id);
      this.render();
    });
    document.getElementById("btn-quest-turnin")?.addEventListener("click", () => {
      const id = (document.getElementById("quest-select") as HTMLSelectElement | null)?.value;
      if (id) turnInQuest(this.state, this.quests, this.progression, this.meta.profile, id);
      this.meta.save();
      this.render();
    });
  }

  render(): void {
    const select = document.getElementById("quest-select") as HTMLSelectElement | null;
    const list = document.getElementById("quest-list");
    const maps = document.getElementById("map-select");
    const skills = document.getElementById("skill-bars");
    if (select && select.options.length === 0) {
      for (const quest of this.quests.quests) {
        const opt = document.createElement("option");
        opt.value = quest.id;
        opt.textContent = `${quest.displayNameZh} · ${quest.type}`;
        select.appendChild(opt);
      }
    }
    if (list) {
      list.innerHTML = this.quests.quests.map((quest) => {
        const row = this.state.quests.find((item) => item.id === quest.id);
        const status = !row?.accepted ? "未接取" : row.turnedIn ? "已交付" : row.completed ? "可交付" : `${row.current}/${quest.required}`;
        return `<div data-quest="${quest.id}"><strong>${quest.displayNameZh}</strong> · ${quest.type} · ${status}</div>`;
      }).join("");
    }
    if (maps) {
      maps.innerHTML = "";
      for (const map of this.maps.maps) {
        const unlocked = this.state.unlockedMaps.includes(map.id) || this.state.level >= map.unlockLevel;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.map = map.id;
        btn.disabled = !unlocked;
        btn.className = this.state.selectedMapId === map.id ? "active" : "";
        btn.textContent = `${map.displayNameZh} · ${map.difficulty}`;
        btn.addEventListener("click", () => {
          this.state.selectedMapId = map.id;
          this.onMap(map.id);
          this.render();
        });
        maps.appendChild(btn);
      }
    }
    if (skills) {
      skills.innerHTML = `LV ${this.state.level} · XP ${this.state.xp}<br/>力量 ${this.state.skills.strength} · 耐力 ${this.state.skills.endurance} · 搜索 ${this.state.skills.searchSpeed} · 后坐 ${this.state.skills.recoilControl}`;
    }
  }
}
