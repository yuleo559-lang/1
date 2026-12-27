import "./style.css";
import { Game } from "./game";
import { LayoutEditor, TouchHud } from "./hud";
import { InputState } from "./input";
import {
  loadSettings,
  saveSettings,
  type ControlSettings,
  type GyroMode,
  type QualityPreset,
} from "./settings";

const canvas = document.getElementById("game-canvas") as HTMLCanvasElement;
const boot = document.getElementById("boot-screen")!;
const settingsModal = document.getElementById("settings-modal")!;
const layoutEditorEl = document.getElementById("layout-editor")!;
const touchRoot = document.getElementById("touch-hud")!;

const settings = loadSettings();
const input = new InputState(canvas);
const touchHud = new TouchHud(touchRoot, input, settings);
const game = new Game(input, settings, touchHud);
game.onSettingsRequest = () => {
  if (playing && !settingsOpen) openSettings();
};
const layoutEditor = new LayoutEditor(
  layoutEditorEl,
  document.getElementById("layout-stage")!,
  settings,
  () => {
    saveSettings(settings);
    touchHud.setSettings(settings);
  },
);

let playing = false;
let settingsOpen = false;

function persist(): void {
  saveSettings(settings);
  game.applySettings(settings);
  syncSettingsUi();
}

function bindSlider(id: string, key: keyof ControlSettings, digits = 2): void {
  const el = document.getElementById(id) as HTMLInputElement;
  el.value = String(settings[key]);
  el.addEventListener("input", () => {
    (settings[key] as number) = Number(el.value);
    persist();
  });
  const label = document.querySelector(`[data-for="${id}"]`);
  if (label) label.textContent = Number(settings[key]).toFixed(digits);
}

function syncSettingsUi(): void {
  const pairs: Array<[string, keyof ControlSettings, number]> = [
    ["sens-general", "generalSensitivity", 2],
    ["sens-ads", "adsSensitivity", 2],
    ["sens-fp", "fpMultiplier", 2],
    ["sens-tp", "tpMultiplier", 2],
    ["joy-deadzone", "joystickDeadzone", 2],
    ["joy-size", "joystickSize", 2],
    ["gyro-x", "gyroSensitivityX", 2],
    ["gyro-y", "gyroSensitivityY", 2],
  ];
  for (const [id, key, digits] of pairs) {
    const el = document.getElementById(id) as HTMLInputElement;
    el.value = String(settings[key]);
    const label = document.querySelector(`[data-for="${id}"]`);
    if (label) label.textContent = Number(settings[key]).toFixed(digits);
  }
  (document.getElementById("touch-preview") as HTMLInputElement).checked = settings.forceTouchHud;
  (document.getElementById("joy-floating") as HTMLInputElement).checked = settings.floatingJoystick;
  (document.getElementById("gyro-invert-x") as HTMLInputElement).checked = settings.gyroInvertX;
  (document.getElementById("gyro-invert-y") as HTMLInputElement).checked = settings.gyroInvertY;
  (document.getElementById("show-fps") as HTMLInputElement).checked = settings.showFps;
  document.querySelectorAll("#gyro-mode button").forEach((btn) => {
    btn.classList.toggle("active", (btn as HTMLButtonElement).dataset.mode === settings.gyroMode);
  });
  document.querySelectorAll("#quality-mode button").forEach((btn) => {
    btn.classList.toggle("active", (btn as HTMLButtonElement).dataset.quality === settings.quality);
  });
  const status = document.getElementById("gyro-status");
  if (status) status.textContent = input.gyroLive;
}

function openSettings(): void {
  settingsOpen = true;
  settingsModal.classList.remove("hidden");
  game.setPaused(true);
  syncSettingsUi();
}

function closeSettings(): void {
  settingsOpen = false;
  settingsModal.classList.add("hidden");
  if (playing && layoutEditorEl.classList.contains("hidden")) {
    game.setPaused(false);
    const touch = settings.forceTouchHud || matchMedia("(pointer: coarse)").matches;
    input.beginPlay(touch);
  }
}

let artReady: Promise<void> | null = null;

function ensureArt(): Promise<void> {
  if (!artReady) {
    const button = document.getElementById("btn-deploy") as HTMLButtonElement;
    button.disabled = true;
    button.textContent = "加载写实资源…";
    artReady = game.loadArt().then(() => {
      button.disabled = false;
      button.textContent = "进入训练场 DEPLOY";
    }).catch((error: unknown) => {
      button.disabled = false;
      button.textContent = "资源加载失败，仍可进入";
      console.error(error);
    });
  }
  return artReady;
}

async function deploy(): Promise<void> {
  await ensureArt();
  playing = true;
  boot.classList.add("hidden");
  const touch = settings.forceTouchHud || matchMedia("(pointer: coarse)").matches;
  input.beginPlay(touch);
  game.start();
  game.applySettings(settings);
  game.showHint("训练场已部署 · 左键开火 · B 切换单发/连发 · R 换弹 · V 切换 1P/3P");
  applyCaptureMode();
}

function applyCaptureMode(): void {
  const mode = new URLSearchParams(window.location.search).get("capture");
  if (!mode) return;
  if (mode === "3p" || mode === "ads" || mode === "inspect") {
    game.setFirstPerson(false);
  }
  if (mode === "1p") game.setFirstPerson(true);
  if (mode === "ads") game.beginAds();
  if (mode === "inspect") game.beginInspect();
  if (mode === "prone") game.setCapturePose("prone");
  if (mode === "sprint") game.setCapturePose("sprint");
  if (mode === "stand") game.setCapturePose("stand");
  if (mode === "targets") game.setCapturePose("targets");
}

bindSlider("sens-general", "generalSensitivity");
bindSlider("sens-ads", "adsSensitivity");
bindSlider("sens-fp", "fpMultiplier");
bindSlider("sens-tp", "tpMultiplier");
bindSlider("joy-deadzone", "joystickDeadzone");
bindSlider("joy-size", "joystickSize");
bindSlider("gyro-x", "gyroSensitivityX");
bindSlider("gyro-y", "gyroSensitivityY");

document.getElementById("btn-deploy")!.addEventListener("click", () => {
  void deploy();
});
void ensureArt();
if (new URLSearchParams(window.location.search).get("capture")) {
  void deploy();
}
document.getElementById("btn-close-settings")!.addEventListener("click", closeSettings);
document.getElementById("touch-preview")!.addEventListener("change", (event) => {
  settings.forceTouchHud = (event.target as HTMLInputElement).checked;
  persist();
});
document.getElementById("joy-floating")!.addEventListener("change", (event) => {
  settings.floatingJoystick = (event.target as HTMLInputElement).checked;
  persist();
});
document.getElementById("gyro-invert-x")!.addEventListener("change", (event) => {
  settings.gyroInvertX = (event.target as HTMLInputElement).checked;
  persist();
});
document.getElementById("gyro-invert-y")!.addEventListener("change", (event) => {
  settings.gyroInvertY = (event.target as HTMLInputElement).checked;
  persist();
});
document.getElementById("show-fps")!.addEventListener("change", (event) => {
  settings.showFps = (event.target as HTMLInputElement).checked;
  persist();
});
document.querySelectorAll("#gyro-mode button").forEach((btn) => {
  btn.addEventListener("click", () => {
    settings.gyroMode = ((btn as HTMLButtonElement).dataset.mode ?? "off") as GyroMode;
    persist();
  });
});
document.querySelectorAll("#quality-mode button").forEach((btn) => {
  btn.addEventListener("click", () => {
    settings.quality = ((btn as HTMLButtonElement).dataset.quality ?? "medium") as QualityPreset;
    persist();
  });
});
async function enableGyroFromGesture(): Promise<void> {
  await input.requestGyroPermission();
  if (input.gyroPermission === "granted") {
    settings.gyroMode = "always";
    persist();
  }
  syncGyroHud();
  syncSettingsUi();
}

function syncGyroHud(): void {
  const button = document.getElementById("btn-gyro-hud");
  const live = document.getElementById("gyro-live");
  if (button) button.textContent = settings.gyroMode === "off" ? "陀螺仪 关" : "陀螺仪 开";
  if (live) {
    live.textContent = input.gyroLive;
    live.classList.toggle("hidden", !playing);
  }
}

document.getElementById("btn-gyro-permission")!.addEventListener("click", () => {
  void enableGyroFromGesture();
});
document.getElementById("btn-gyro-hud")!.addEventListener("click", () => {
  if (settings.gyroMode === "off" || input.gyroPermission !== "granted") {
    void enableGyroFromGesture();
    return;
  }
  settings.gyroMode = "off";
  persist();
  input.gyroLive = "陀螺仪状态：已关闭";
  syncGyroHud();
});
document.getElementById("btn-open-layout")!.addEventListener("click", () => {
  settingsModal.classList.add("hidden");
  layoutEditor.open();
  game.setPaused(true);
});
document.getElementById("btn-layout-close")!.addEventListener("click", () => {
  layoutEditor.close();
  persist();
  openSettings();
});
document.getElementById("btn-layout-save")!.addEventListener("click", () => {
  persist();
  game.showHint("按键布局已保存到本机");
});
document.getElementById("btn-layout-reset")!.addEventListener("click", () => {
  layoutEditor.reset();
  persist();
});

window.addEventListener("keydown", (event) => {
  if (event.code === "Escape" && playing) {
    if (!layoutEditorEl.classList.contains("hidden")) {
      layoutEditor.close();
      openSettings();
      return;
    }
    if (settingsOpen) closeSettings();
    else openSettings();
  }
});

window.setInterval(() => {
  const status = document.getElementById("gyro-status");
  if (status) status.textContent = input.gyroLive;
  syncGyroHud();
}, 200);

canvas.addEventListener("contextmenu", (event) => event.preventDefault());
syncSettingsUi();
