export type GyroMode = "off" | "always" | "ads";
export type QualityPreset = "low" | "medium" | "high";

export interface HudButtonLayout {
  id: string;
  x: number;
  y: number;
  scale: number;
  opacity: number;
}

export interface ControlSettings {
  generalSensitivity: number;
  adsSensitivity: number;
  fpMultiplier: number;
  tpMultiplier: number;
  joystickDeadzone: number;
  joystickSize: number;
  floatingJoystick: boolean;
  forceTouchHud: boolean;
  gyroMode: GyroMode;
  gyroSensitivityX: number;
  gyroSensitivityY: number;
  gyroInvertX: boolean;
  gyroInvertY: boolean;
  quality: QualityPreset;
  showFps: boolean;
  defaultFirstPerson: boolean;
  masterVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  hudLayout: HudButtonLayout[];
}

export const HUD_BUTTON_IDS = [
  "fire",
  "ads",
  "reload",
  "crouch",
  "prone",
  "jump",
  "leanL",
  "leanR",
  "toggleCam",
  "inspect",
  "sprint",
  "fireMode",
  "settings",
] as const;

export type HudButtonId = (typeof HUD_BUTTON_IDS)[number];

export const HUD_BUTTON_LABELS: Record<HudButtonId, string> = {
  fire: "开火",
  ads: "瞄准",
  reload: "换弹",
  crouch: "蹲下",
  prone: "卧倒",
  jump: "跳跃",
  leanL: "左倾",
  leanR: "右倾",
  toggleCam: "视角",
  inspect: "检视",
  sprint: "冲刺",
  fireMode: "模式",
  settings: "设置",
};

export const DEFAULT_HUD_LAYOUT: HudButtonLayout[] = [
  { id: "fire", x: 0.86, y: 0.72, scale: 1.15, opacity: 0.86 },
  { id: "ads", x: 0.72, y: 0.62, scale: 1, opacity: 0.82 },
  { id: "reload", x: 0.86, y: 0.52, scale: 0.95, opacity: 0.8 },
  { id: "crouch", x: 0.7, y: 0.8, scale: 0.95, opacity: 0.8 },
  { id: "prone", x: 0.58, y: 0.86, scale: 0.9, opacity: 0.78 },
  { id: "jump", x: 0.86, y: 0.86, scale: 1.05, opacity: 0.86 },
  { id: "leanL", x: 0.58, y: 0.58, scale: 0.9, opacity: 0.78 },
  { id: "leanR", x: 0.68, y: 0.48, scale: 0.9, opacity: 0.78 },
  { id: "toggleCam", x: 0.12, y: 0.16, scale: 0.9, opacity: 0.8 },
  { id: "inspect", x: 0.24, y: 0.16, scale: 0.85, opacity: 0.76 },
  { id: "sprint", x: 0.22, y: 0.78, scale: 0.95, opacity: 0.8 },
  { id: "fireMode", x: 0.36, y: 0.16, scale: 0.85, opacity: 0.76 },
  { id: "settings", x: 0.92, y: 0.1, scale: 0.85, opacity: 0.82 },
];

export const DEFAULT_SETTINGS: ControlSettings = {
  generalSensitivity: 1,
  adsSensitivity: 0.7,
  fpMultiplier: 1,
  tpMultiplier: 1,
  joystickDeadzone: 0.12,
  joystickSize: 1,
  floatingJoystick: true,
  forceTouchHud: false,
  gyroMode: "off",
  gyroSensitivityX: 1.35,
  gyroSensitivityY: 1.35,
  gyroInvertX: false,
  gyroInvertY: false,
  quality: "medium",
  showFps: false,
  defaultFirstPerson: false,
  masterVolume: 0.85,
  sfxVolume: 0.9,
  ambientVolume: 0.7,
  hudLayout: DEFAULT_HUD_LAYOUT.map((b) => ({ ...b })),
};

const STORAGE_KEY = "extraction-zero-phase1-settings";

function cloneLayout(layout: HudButtonLayout[]): HudButtonLayout[] {
  const byId = new Map(layout.map((item) => [item.id, item]));
  return DEFAULT_HUD_LAYOUT.map((fallback) => {
    const found = byId.get(fallback.id);
    return found
      ? {
          id: fallback.id,
          x: clamp(found.x, 0.04, 0.96),
          y: clamp(found.y, 0.06, 0.94),
          scale: clamp(found.scale, 0.6, 1.8),
          opacity: clamp(found.opacity, 0.25, 1),
        }
      : { ...fallback };
  });
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function loadSettings(): ControlSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return structuredClone(DEFAULT_SETTINGS);
    }
    const parsed = JSON.parse(raw) as Partial<ControlSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      hudLayout: cloneLayout(parsed.hudLayout ?? DEFAULT_HUD_LAYOUT),
      defaultFirstPerson: Boolean(parsed.defaultFirstPerson),
      masterVolume: clamp(parsed.masterVolume ?? DEFAULT_SETTINGS.masterVolume, 0, 1),
      sfxVolume: clamp(parsed.sfxVolume ?? DEFAULT_SETTINGS.sfxVolume, 0, 1),
      ambientVolume: clamp(parsed.ambientVolume ?? DEFAULT_SETTINGS.ambientVolume, 0, 1),
    };
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings: ControlSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export function resetHudLayout(settings: ControlSettings): void {
  settings.hudLayout = DEFAULT_HUD_LAYOUT.map((b) => ({ ...b }));
}

export interface QualityConfig {
  pixelRatio: number;
  shadowMapSize: number;
  shadowDistance: number;
  fogDensity: number;
  foliageCount: number;
  targetFps: number;
  anisotropy: number;
  drawDistance: number;
  dynamicLights: number;
  postProcessing: boolean;
  aiTickScale: number;
  weatherParticles: number;
  casingPool: number;
}

export function qualityConfig(preset: QualityPreset): QualityConfig {
  const dpr = window.devicePixelRatio || 1;
  if (preset === "low") {
    return {
      pixelRatio: Math.min(dpr, 0.75),
      shadowMapSize: 512,
      shadowDistance: 28,
      fogDensity: 0.028,
      foliageCount: 40,
      targetFps: 30,
      anisotropy: 1,
      drawDistance: 140,
      dynamicLights: 1,
      postProcessing: false,
      aiTickScale: 0.55,
      weatherParticles: 80,
      casingPool: 8,
    };
  }
  if (preset === "high") {
    return {
      pixelRatio: Math.min(dpr, 2),
      shadowMapSize: 2048,
      shadowDistance: 70,
      fogDensity: 0.014,
      foliageCount: 140,
      targetFps: 60,
      anisotropy: 8,
      drawDistance: 280,
      dynamicLights: 4,
      postProcessing: true,
      aiTickScale: 1,
      weatherParticles: 420,
      casingPool: 32,
    };
  }
  return {
    pixelRatio: Math.min(dpr, 1.25),
    shadowMapSize: 1024,
    shadowDistance: 48,
    fogDensity: 0.02,
    foliageCount: 90,
    targetFps: 60,
    anisotropy: 4,
    drawDistance: 210,
    dynamicLights: 2,
    postProcessing: true,
    aiTickScale: 0.8,
    weatherParticles: 220,
    casingPool: 16,
  };
}
