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
  weaponSlot: 1 | 2 | 3 | 0 = 0;
  move: MoveAxes = { x: 0, y: 0 };
  lookTouch: LookDelta = { x: 0, y: 0 };
  usingTouch = false;
  gyroDX = 0;
  gyroDY = 0;

  private lastGyro: { alpha: number; beta: number; gamma: number } | null = null;
  gyroAvailable = false;
  gyroPermission: "unknown" | "granted" | "denied" | "unsupported" = "unknown";
  gyroLive = "陀螺仪状态：未启用";

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("mousemove", this.onMouseMove);
    window.addEventListener("mousedown", this.onMouseDown);
    window.addEventListener("mouseup", this.onMouseUp);
    document.addEventListener("pointerlockchange", this.onPointerLock);
    window.addEventListener("deviceorientation", this.onGyro, true);
    this.canvas.addEventListener("click", () => {
      if (!this.usingTouch && !this.pointerLocked) {
        void this.canvas.requestPointerLock();
      }
    });
  }

  beginPlay(touch: boolean): void {
    this.usingTouch = touch;
    if (!touch) {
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
    if (gyroActive) {
      x += this.gyroDX * settings.gyroSensitivityX * perspMul * (settings.gyroInvertX ? -1 : 1);
      y += this.gyroDY * settings.gyroSensitivityY * perspMul * (settings.gyroInvertY ? -1 : 1);
    }
    return { x, y };
  }

  async requestGyroPermission(): Promise<void> {
    const DOE = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    if (typeof DOE === "undefined") {
      this.gyroPermission = "unsupported";
      this.gyroLive = "陀螺仪状态：当前环境不支持 DeviceOrientation";
      return;
    }
    if (typeof DOE.requestPermission === "function") {
      try {
        const result = await DOE.requestPermission();
        this.gyroPermission = result;
        this.gyroLive =
          result === "granted"
            ? "陀螺仪状态：iOS 权限已授予"
            : "陀螺仪状态：iOS 权限被拒绝";
      } catch {
        this.gyroPermission = "denied";
        this.gyroLive = "陀螺仪状态：权限请求失败，请在 Safari 中由用户手势触发";
      }
      return;
    }
    this.gyroPermission = "granted";
    this.gyroLive = "陀螺仪状态：浏览器无需额外权限，等待传感器数据";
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
    if (event.code === "KeyF") this.inspectPressed = true;
    if (event.code === "KeyV") this.toggleCamPressed = true;
    if (event.code === "Escape") this.settingsPressed = true;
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

  private onGyro = (event: DeviceOrientationEvent): void => {
    if (event.alpha == null || event.beta == null || event.gamma == null) {
      return;
    }
    this.gyroAvailable = true;
    const current = { alpha: event.alpha, beta: event.beta, gamma: event.gamma };
    if (this.lastGyro) {
      let dAlpha = current.alpha - this.lastGyro.alpha;
      if (dAlpha > 180) dAlpha -= 360;
      if (dAlpha < -180) dAlpha += 360;
      const dBeta = current.beta - this.lastGyro.beta;
      this.gyroDX += THREE_DEG * dAlpha * 0.045;
      this.gyroDY += THREE_DEG * dBeta * 0.045;
    }
    this.lastGyro = current;
    this.gyroLive = `陀螺仪状态：α ${current.alpha.toFixed(1)}  β ${current.beta.toFixed(1)}  γ ${current.gamma.toFixed(1)}`;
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

export function applyDeadzone(x: number, y: number, deadzone: number): MoveAxes {
  const mag = Math.hypot(x, y);
  if (mag < deadzone) return { x: 0, y: 0 };
  const scaled = (mag - deadzone) / (1 - deadzone);
  const nx = (x / mag) * clamp(scaled, 0, 1);
  const ny = (y / mag) * clamp(scaled, 0, 1);
  return { x: nx, y: ny };
}
