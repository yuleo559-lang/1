import {
  DEFAULT_HUD_LAYOUT,
  HUD_BUTTON_IDS,
  HUD_BUTTON_LABELS,
  clamp,
  type ControlSettings,
  type HudButtonId,
  type HudButtonLayout,
} from "./settings";
import { applyDeadzone, type InputState } from "./input";

export class TouchHud {
  readonly root: HTMLElement;
  private readonly joyZone: HTMLElement;
  private readonly lookZone: HTMLElement;
  private readonly joyBase: HTMLElement;
  private readonly joyKnob: HTMLElement;
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private joyPointer: number | null = null;
  private lookPointer: number | null = null;
  private joyOrigin = { x: 0, y: 0 };
  private lookLast = { x: 0, y: 0 };
  adsToggle = false;
  sprintToggle = false;

  constructor(
    root: HTMLElement,
    private readonly input: InputState,
    private settings: ControlSettings,
  ) {
    this.root = root;
    this.joyZone = document.createElement("div");
    this.joyZone.className = "joy-zone";
    this.lookZone = document.createElement("div");
    this.lookZone.className = "look-zone";
    this.joyBase = document.createElement("div");
    this.joyBase.className = "joy-base";
    this.joyKnob = document.createElement("div");
    this.joyKnob.className = "joy-knob";
    this.root.append(this.joyZone, this.lookZone, this.joyBase, this.joyKnob);
    this.bindZones();
    this.rebuildButtons();
  }

  setSettings(settings: ControlSettings): void {
    this.settings = settings;
    this.layoutButtons();
  }

  setVisible(visible: boolean): void {
    this.root.classList.toggle("hidden", !visible);
  }

  layoutButtons(): void {
    const size = 64 * this.settings.joystickSize;
    this.joyBase.style.width = `${size}px`;
    this.joyBase.style.height = `${size}px`;
    this.joyKnob.style.width = `${size * 0.42}px`;
    this.joyKnob.style.height = `${size * 0.42}px`;
    if (!this.settings.floatingJoystick) {
      this.placeJoystick(window.innerWidth * 0.16, window.innerHeight * 0.78, 0, 0);
    } else if (this.joyPointer === null) {
      this.joyBase.style.opacity = "0";
      this.joyKnob.style.opacity = "0";
    }
    for (const layout of this.settings.hudLayout) {
      const btn = this.buttons.get(layout.id);
      if (!btn) continue;
      this.applyButtonLayout(btn, layout);
    }
  }

  rebuildButtons(): void {
    for (const btn of this.buttons.values()) btn.remove();
    this.buttons.clear();
    for (const id of HUD_BUTTON_IDS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "touch-btn";
      btn.dataset.id = id;
      btn.textContent = HUD_BUTTON_LABELS[id];
      this.root.append(btn);
      this.buttons.set(id, btn);
      this.bindAction(btn, id);
    }
    this.layoutButtons();
  }

  private applyButtonLayout(btn: HTMLElement, layout: HudButtonLayout): void {
    const size = 62 * layout.scale;
    btn.style.width = `${size}px`;
    btn.style.height = `${size}px`;
    btn.style.left = `${layout.x * 100}%`;
    btn.style.top = `${layout.y * 100}%`;
    btn.style.marginLeft = `${-size / 2}px`;
    btn.style.marginTop = `${-size / 2}px`;
    btn.style.opacity = String(layout.opacity);
  }

  private bindAction(btn: HTMLButtonElement, id: HudButtonId): void {
    const down = (event: PointerEvent): void => {
      event.preventDefault();
      event.stopPropagation();
      btn.classList.add("active");
      btn.setPointerCapture(event.pointerId);
      if (id === "fire") {
        this.input.firePressed = true;
        this.input.fireHeld = true;
      }
      if (id === "fireMode") this.input.fireModePressed = true;
      if (id === "ads") {
        this.adsToggle = !this.adsToggle;
        this.input.adsHeld = this.adsToggle;
      }
      if (id === "reload") this.input.reloadPressed = true;
      if (id === "inspect") this.input.inspectPressed = true;
      if (id === "jump") this.input.jumpPressed = true;
      if (id === "crouch") this.input.crouchPressed = true;
      if (id === "prone") this.input.pronePressed = true;
      if (id === "leanL") this.input.leanLeft = true;
      if (id === "leanR") this.input.leanRight = true;
      if (id === "toggleCam") this.input.toggleCamPressed = true;
      if (id === "settings") this.input.settingsPressed = true;
      if (id === "sprint") {
        this.sprintToggle = !this.sprintToggle;
        this.input.sprintHeld = this.sprintToggle;
      }
    };
    const up = (event: PointerEvent): void => {
      event.preventDefault();
      btn.classList.remove("active");
      if (id === "leanL") this.input.leanLeft = false;
      if (id === "leanR") this.input.leanRight = false;
      if (id === "fire") this.input.fireHeld = false;
    };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
  }

  private bindZones(): void {
    this.joyZone.addEventListener("pointerdown", (event) => {
      if (this.joyPointer !== null) return;
      this.joyPointer = event.pointerId;
      this.joyZone.setPointerCapture(event.pointerId);
      const originX = this.settings.floatingJoystick ? event.clientX : window.innerWidth * 0.16;
      const originY = this.settings.floatingJoystick ? event.clientY : window.innerHeight * 0.78;
      this.joyOrigin = { x: originX, y: originY };
      this.placeJoystick(originX, originY, 0, 0);
    });
    this.joyZone.addEventListener("pointermove", (event) => {
      if (event.pointerId !== this.joyPointer) return;
      const radius = 52 * this.settings.joystickSize;
      let dx = event.clientX - this.joyOrigin.x;
      let dy = event.clientY - this.joyOrigin.y;
      const mag = Math.hypot(dx, dy);
      if (mag > radius) {
        dx = (dx / mag) * radius;
        dy = (dy / mag) * radius;
      }
      this.placeJoystick(this.joyOrigin.x, this.joyOrigin.y, dx, dy);
      const axes = applyDeadzone(dx / radius, -dy / radius, this.settings.joystickDeadzone);
      this.input.move = axes;
    });
    const endJoy = (event: PointerEvent): void => {
      if (event.pointerId !== this.joyPointer) return;
      this.joyPointer = null;
      this.input.move = { x: 0, y: 0 };
      if (this.settings.floatingJoystick) {
        this.joyBase.style.opacity = "0";
        this.joyKnob.style.opacity = "0";
      } else {
        this.placeJoystick(window.innerWidth * 0.16, window.innerHeight * 0.78, 0, 0);
      }
    };
    this.joyZone.addEventListener("pointerup", endJoy);
    this.joyZone.addEventListener("pointercancel", endJoy);

    this.lookZone.addEventListener("pointerdown", (event) => {
      if ((event.target as HTMLElement).closest(".touch-btn")) return;
      this.lookPointer = event.pointerId;
      this.lookZone.setPointerCapture(event.pointerId);
      this.lookLast = { x: event.clientX, y: event.clientY };
    });
    this.lookZone.addEventListener("pointermove", (event) => {
      if (event.pointerId !== this.lookPointer) return;
      this.input.lookTouch.x += event.clientX - this.lookLast.x;
      this.input.lookTouch.y += event.clientY - this.lookLast.y;
      this.lookLast = { x: event.clientX, y: event.clientY };
    });
    const endLook = (event: PointerEvent): void => {
      if (event.pointerId !== this.lookPointer) return;
      this.lookPointer = null;
    };
    this.lookZone.addEventListener("pointerup", endLook);
    this.lookZone.addEventListener("pointercancel", endLook);
  }

  private placeJoystick(x: number, y: number, dx: number, dy: number): void {
    const size = 64 * this.settings.joystickSize;
    const knob = size * 0.42;
    this.joyBase.style.opacity = "1";
    this.joyKnob.style.opacity = "1";
    this.joyBase.style.left = `${x - size / 2}px`;
    this.joyBase.style.top = `${y - size / 2}px`;
    this.joyKnob.style.left = `${x + dx - knob / 2}px`;
    this.joyKnob.style.top = `${y + dy - knob / 2}px`;
  }
}

export class LayoutEditor {
  private selected: HudButtonId | null = null;
  private dragId: HudButtonId | null = null;
  private readonly buttons = new Map<string, HTMLButtonElement>();

  constructor(
    private readonly overlay: HTMLElement,
    private readonly stage: HTMLElement,
    private readonly settings: ControlSettings,
    private readonly onChange: () => void,
  ) {
    const scale = overlay.querySelector("#layout-scale") as HTMLInputElement;
    const opacity = overlay.querySelector("#layout-opacity") as HTMLInputElement;
    scale.addEventListener("input", () => {
      const item = this.current();
      if (!item) return;
      item.scale = Number(scale.value);
      this.render();
      this.onChange();
    });
    opacity.addEventListener("input", () => {
      const item = this.current();
      if (!item) return;
      item.opacity = Number(opacity.value);
      this.render();
      this.onChange();
    });
  }

  open(): void {
    this.overlay.classList.remove("hidden");
    this.render();
  }

  close(): void {
    this.overlay.classList.add("hidden");
  }

  reset(): void {
    this.settings.hudLayout = DEFAULT_HUD_LAYOUT.map((item) => ({ ...item }));
    this.render();
    this.onChange();
  }

  private current(): HudButtonLayout | undefined {
    return this.settings.hudLayout.find((item) => item.id === this.selected);
  }

  private render(): void {
    this.stage.replaceChildren();
    this.buttons.clear();
    for (const layout of this.settings.hudLayout) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "touch-btn";
      btn.dataset.id = layout.id;
      btn.textContent = HUD_BUTTON_LABELS[layout.id as HudButtonId] ?? layout.id;
      if (layout.id === this.selected) btn.classList.add("selected");
      const size = 62 * layout.scale;
      btn.style.width = `${size}px`;
      btn.style.height = `${size}px`;
      btn.style.left = `${layout.x * 100}%`;
      btn.style.top = `${layout.y * 100}%`;
      btn.style.marginLeft = `${-size / 2}px`;
      btn.style.marginTop = `${-size / 2}px`;
      btn.style.opacity = String(layout.opacity);
      btn.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        this.selected = layout.id as HudButtonId;
        this.dragId = layout.id as HudButtonId;
        btn.setPointerCapture(event.pointerId);
        this.syncSliders();
        for (const other of this.buttons.values()) other.classList.remove("selected");
        btn.classList.add("selected");
        const label = this.overlay.querySelector("#layout-selected");
        if (label) label.textContent = `已选择：${HUD_BUTTON_LABELS[this.selected]}`;
      });
      btn.addEventListener("pointermove", (event) => {
        if (this.dragId !== layout.id) return;
        layout.x = clamp(event.clientX / window.innerWidth, 0.04, 0.96);
        layout.y = clamp(event.clientY / window.innerHeight, 0.08, 0.94);
        btn.style.left = `${layout.x * 100}%`;
        btn.style.top = `${layout.y * 100}%`;
      });
      btn.addEventListener("pointerup", () => {
        this.dragId = null;
        this.onChange();
      });
      this.stage.append(btn);
      this.buttons.set(layout.id, btn);
    }
    const label = this.overlay.querySelector("#layout-selected");
    if (label) {
      label.textContent = this.selected
        ? `已选择：${HUD_BUTTON_LABELS[this.selected]}`
        : "未选择按键";
    }
  }

  private syncSliders(): void {
    const item = this.current();
    const scale = this.overlay.querySelector("#layout-scale") as HTMLInputElement;
    const opacity = this.overlay.querySelector("#layout-opacity") as HTMLInputElement;
    if (!item) return;
    scale.value = String(item.scale);
    opacity.value = String(item.opacity);
  }
}
