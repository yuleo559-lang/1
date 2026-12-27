import { clamp, type ControlSettings } from "./settings";

export interface LookDelta {
  x: number;
  y: number;
}

export interface MoveAxes {
  x: number;
  y: number;
}

export class InputState {
  readonly keys = new Set<string>();
  mouseDX = 0;
  mouseDY = 0;
  pointerLocked = false;
  firePressed = false;
  fireHeld = false;
  fireModePressed = false;
  adsHeld = false;
  reloadPressed = false;
  inspectPressed = false;
  jumpPressed = false;
  crouchPressed = false;
  pronePressed = false;
  leanLeft = false;
  leanRight = false;
  sprintHeld = false;
  toggleCamPressed = false;
  settingsPressed = false;
  debugPressed = false;
  respawnPressed = false;
  inventoryPressed = false;
  interactPressed = false;
  weaponSlot: 1 | 2 | 3 | 0 = 0;
  move: MoveAxes = { x: 0, y: 0 };
  lookTouch: LookDelta = { x: 0, y: 0 };
  usingTouch = false;
  gyroDX = 0;
  gyroDY = 0;

  private lastGyro: { alpha: number; beta: number; gamma: number } | null = null;
  private lastMotionAt = 0;
  gyroAvailable = false;
  gyroPermission: "unknown" | "granted" | "denied" | "unsupported" = "unknown";
  gyroLive = "陀螺仪状态：未启用";
  gyroYawRate = 0;
  gyroPitchRate = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("mousemove", this.onMouseMove);
    window.addEventListener("mousedown", this.onMouseDown);
    window.addEventListener("mouseup", this.onMouseUp);
    document.addEventListener("pointerlockchange", this.onPointerLock);
    window.addEventListener("deviceorientation", this.onGyro, true);
    window.addEventListener("devicemotion", this.onMotion, true);
    this.canvas.addEventListener("click", () => {
      if (!this.usingTouch && !this.pointerLocked) {
        void this.canvas.requestPointerLock();
      }
    });
  }

  beginPlay(touch: boolean): void {
    this.usingTouch = touch;
    const capture = new URLSearchParams(window.location.search).get("capture");
    if (!touch && !capture) {
      void this.canvas.requestPointerLock();
    }
  }

  endFrame(): void {
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.lookTouch.x = 0;
    this.lookTouch.y = 0;
    this.gyroDX = 0;
    this.gyroDY = 0;
    this.firePressed = false;
    this.fireModePressed = false;
    this.reloadPressed = false;
    this.inspectPressed = false;
    this.jumpPressed = false;
    this.crouchPressed = false;
    this.pronePressed = false;
    this.toggleCamPressed = false;
    this.settingsPressed = false;
    this.debugPressed = false;
    this.respawnPressed = false;
    this.inventoryPressed = false;
    this.interactPressed = false;
    this.weaponSlot = 0;
  }

  consumeLook(settings: ControlSettings, ads: boolean, firstPerson: boolean): LookDelta {
    const stanceMul = ads ? settings.adsSensitivity : settings.generalSensitivity;
    const perspMul = firstPerson ? settings.fpMultiplier : settings.tpMultiplier;
    const mouseScale = 0.0022 * stanceMul * perspMul;
    const touchScale = 0.0045 * stanceMul * perspMul;
    let x = this.mouseDX * mouseScale + this.lookTouch.x * touchScale;
    let y = this.mouseDY * mouseScale + this.lookTouch.y * touchScale;

    const gyroActive =
      settings.gyroMode === "always" || (settings.gyroMode === "ads" && ads);
    if (gyroActive && (this.usingTouch || this.gyroAvailable)) {
      x += this.gyroDX * settings.gyroSensitivityX * perspMul * (settings.gyroInvertX ? -1 : 1);
      y += this.gyroDY * settings.gyroSensitivityY * perspMul * (settings.gyroInvertY ? -1 : 1);
    }
    return { x, y };
  }

  async requestGyroPermission(): Promise<void> {
    const DOE = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    const DME = window.DeviceMotionEvent as typeof DeviceMotionEvent & {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    if (typeof DOE === "undefined" && typeof DME === "undefined") {
      this.gyroPermission = "unsupported";
      this.gyroLive = "陀螺仪状态：当前环境不支持动作传感器";
      return;
    }

    try {
      const motion = typeof DME?.requestPermission === "function" ? await DME.requestPermission() : "granted";
      const orientation = typeof DOE?.requestPermission === "function" ? await DOE.requestPermission() : "granted";
      const granted = motion === "granted" || orientation === "granted";
      this.gyroPermission = granted ? "granted" : "denied";
      this.gyroLive = granted ? "陀螺仪已开启 · 等待实时转动" : "陀螺仪状态：iOS 权限被拒绝";
    } catch {
      this.gyroPermission = "denied";
      this.gyroLive = "陀螺仪状态：权限请求失败，请在 Safari 中由用户手势触发";
    }
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat) {
      this.keys.add(event.code);
      return;
    }
    this.keys.add(event.code);
    if (event.code === "Space") this.jumpPressed = true;
    if (event.code === "KeyC") this.crouchPressed = true;
    if (event.code === "KeyZ") this.pronePressed = true;
    if (event.code === "KeyR") this.reloadPressed = true;
    if (event.code === "KeyB") this.fireModePressed = true;
    if (event.code === "KeyF") {
      this.inspectPressed = true;
      this.interactPressed = true;
    }
    if (event.code === "Tab" || event.code === "KeyI") {
      event.preventDefault();
      this.inventoryPressed = true;
    }
    if (event.code === "KeyV") this.toggleCamPressed = true;
    if (event.code === "Escape") this.settingsPressed = true;
    if (event.code === "KeyP") this.debugPressed = true;
    if (event.code === "KeyR" && event.shiftKey) this.respawnPressed = true;
    if (event.code === "F8") this.respawnPressed = true;
    if (event.code === "Digit1") this.weaponSlot = 1;
    if (event.code === "Digit2") this.weaponSlot = 2;
    if (event.code === "Digit3") this.weaponSlot = 3;
    if (event.code === "KeyQ") this.leanLeft = true;
    if (event.code === "KeyE") this.leanRight = true;
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
    if (event.code === "KeyQ") this.leanLeft = false;
    if (event.code === "KeyE") this.leanRight = false;
  };

  private onMouseMove = (event: MouseEvent): void => {
    if (!this.pointerLocked) return;
    this.mouseDX += event.movementX;
    this.mouseDY += event.movementY;
  };

  private onMouseDown = (event: MouseEvent): void => {
    if (!this.pointerLocked) return;
    if (event.button === 0) {
      this.firePressed = true;
      this.fireHeld = true;
    }
    if (event.button === 2) this.adsHeld = true;
  };

  private onMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) this.fireHeld = false;
    if (event.button === 2) this.adsHeld = false;
  };

  private onPointerLock = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  };

  private onMotion = (event: DeviceMotionEvent): void => {
    const rate = event.rotationRate;
    if (!rate || rate.alpha == null || rate.beta == null || rate.gamma == null) return;
    const dt = Math.min(0.05, (event.interval || 16.7) / 1000);
    const mapped = mapGyroAxes(rate.alpha, rate.beta, rate.gamma);
    this.gyroDX += mapped.yaw * THREE_DEG * dt * 1.35;
    this.gyroDY += mapped.pitch * THREE_DEG * dt * 1.35;
    this.gyroYawRate = mapped.yaw;
    this.gyroPitchRate = mapped.pitch;
    this.gyroAvailable = true;
    this.lastMotionAt = performance.now();
    this.gyroLive = `陀螺仪已开启 · 实时转动中  yaw ${mapped.yaw.toFixed(1)}  pitch ${mapped.pitch.toFixed(1)}`;
  };

  private onGyro = (event: DeviceOrientationEvent): void => {
    if (performance.now() - this.lastMotionAt < 250) return;
    if (event.alpha == null || event.beta == null || event.gamma == null) return;
    this.gyroAvailable = true;
    const current = { alpha: event.alpha, beta: event.beta, gamma: event.gamma };
    if (this.lastGyro) {
      let dAlpha = current.alpha - this.lastGyro.alpha;
      if (dAlpha > 180) dAlpha -= 360;
      if (dAlpha < -180) dAlpha += 360;
      const dBeta = current.beta - this.lastGyro.beta;
      const mapped = mapOrientationDelta(dAlpha, dBeta, current.gamma - this.lastGyro.gamma);
      this.gyroDX += mapped.yaw * THREE_DEG * 1.15;
      this.gyroDY += mapped.pitch * THREE_DEG * 1.15;
      this.gyroYawRate = mapped.yaw;
      this.gyroPitchRate = mapped.pitch;
    }
    this.lastGyro = current;
    this.gyroLive = `陀螺仪已开启 · 实时转动中  α ${current.alpha.toFixed(1)}  β ${current.beta.toFixed(1)}`;
  };

  keyboardMove(): MoveAxes {
    let x = 0;
    let y = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) y += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) y -= 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  wantsSprint(): boolean {
    return this.sprintHeld || this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
  }
}

const THREE_DEG = Math.PI / 180;

function screenAngle(): number {
  const screenOrientation = window.screen?.orientation?.angle;
  if (typeof screenOrientation === "number") return screenOrientation;
  const legacy = (window as Window & { orientation?: number }).orientation;
  return typeof legacy === "number" ? legacy : 0;
}

function mapGyroAxes(alpha: number, beta: number, gamma: number): { yaw: number; pitch: number } {
  const angle = screenAngle();
  if (angle === 90) return { yaw: beta, pitch: -gamma };
  if (angle === 270 || angle === -90) return { yaw: -beta, pitch: gamma };
  if (angle === 180) return { yaw: -alpha, pitch: -beta };
  return { yaw: alpha, pitch: beta };
}

function mapOrientationDelta(dAlpha: number, dBeta: number, dGamma: number): { yaw: number; pitch: number } {
  const angle = screenAngle();
  if (angle === 90) return { yaw: dBeta, pitch: -dGamma };
  if (angle === 270 || angle === -90) return { yaw: -dBeta, pitch: dGamma };
  if (angle === 180) return { yaw: -dAlpha, pitch: -dBeta };
  return { yaw: dAlpha, pitch: dBeta };
}

export function applyDeadzone(x: number, y: number, deadzone: number): MoveAxes {
  const mag = Math.hypot(x, y);
  if (mag < deadzone) return { x: 0, y: 0 };
  const scaled = (mag - deadzone) / (1 - deadzone);
  const nx = (x / mag) * clamp(scaled, 0, 1);
  const ny = (y / mag) * clamp(scaled, 0, 1);
  return { x: nx, y: ny };
}
