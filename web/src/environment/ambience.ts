export type SurfaceKind = "dirt" | "concrete" | "wood" | "metal";

export class AmbientSoundscape {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private ambient: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private started = false;
  private footTimer = 0;
  masterVolume = 0.85;
  sfxVolume = 0.9;
  ambientVolume = 0.7;

  unlock(): void {
    const ctx = this.ensure();
    if (ctx.state === "suspended") void ctx.resume();
    this.startBeds();
  }

  setVolumes(master: number, sfx: number, ambient: number): void {
    this.masterVolume = master;
    this.sfxVolume = sfx;
    this.ambientVolume = ambient;
    if (this.master) this.master.gain.value = master;
    if (this.sfx) this.sfx.gain.value = sfx;
    if (this.ambient) this.ambient.gain.value = ambient;
  }

  update(dt: number, speed: number, indoor: boolean, surface: SurfaceKind, grounded: boolean): void {
    if (!this.started) return;
    if (this.windGain && this.windFilter) {
      const target = indoor ? 0.035 : 0.11;
      this.windGain.gain.value += (target - this.windGain.gain.value) * Math.min(1, dt * 2.4);
      this.windFilter.frequency.value = indoor ? 280 : 520;
    }
    if (!grounded || speed < 0.35) {
      this.footTimer = 0;
      return;
    }
    const cadence = speed > 4.4 ? 0.28 : speed > 2.2 ? 0.4 : 0.52;
    this.footTimer += dt;
    if (this.footTimer >= cadence) {
      this.footTimer = 0;
      this.footstep(surface, indoor);
    }
  }

  footstep(surface: SurfaceKind, indoor: boolean): void {
    const ctx = this.ensure();
    const dest = this.sfx ?? ctx.destination;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(ctx, 0.09);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = surface === "concrete" ? 980 : surface === "wood" ? 620 : surface === "metal" ? 1400 : 420;
    filter.Q.value = surface === "metal" ? 1.4 : 0.7;
    const gain = ctx.createGain();
    const amp = indoor ? 0.16 : 0.12;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(amp, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    noise.connect(filter).connect(gain).connect(dest);
    noise.start(now);
    noise.stop(now + 0.09);
  }

  distantPulse(): void {
    if (!this.started) return;
    const ctx = this.ensure();
    const dest = this.ambient ?? ctx.destination;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.7);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
    osc.connect(gain).connect(dest);
    osc.start(now);
    osc.stop(now + 0.78);
  }

  probe(): Record<string, unknown> {
    return {
      started: this.started,
      master: this.masterVolume,
      sfx: this.sfxVolume,
      ambient: this.ambientVolume,
      wind: this.windGain?.gain.value ?? 0,
    };
  }

  private startBeds(): void {
    if (this.started) return;
    const ctx = this.ensure();
    this.master = ctx.createGain();
    this.sfx = ctx.createGain();
    this.ambient = ctx.createGain();
    this.master.gain.value = this.masterVolume;
    this.sfx.gain.value = this.sfxVolume;
    this.ambient.gain.value = this.ambientVolume;
    this.sfx.connect(this.master);
    this.ambient.connect(this.master);
    this.master.connect(ctx.destination);

    const wind = ctx.createBufferSource();
    wind.buffer = this.loopNoise(ctx, 2.4);
    wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = "lowpass";
    this.windFilter.frequency.value = 520;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.11;
    wind.connect(this.windFilter).connect(this.windGain).connect(this.ambient);
    wind.start();

    const rumble = ctx.createOscillator();
    rumble.type = "sine";
    rumble.frequency.value = 46;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.018;
    rumble.connect(rumbleGain).connect(this.ambient);
    rumble.start();
    this.started = true;
  }

  private ensure(): AudioContext {
    if (!this.ctx) this.ctx = new AudioContext();
    return this.ctx;
  }

  private noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    return buffer;
  }

  private loopNoise(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
      data[i] = last;
    }
    return buffer;
  }
}

export function surfaceAt(x: number, z: number, indoor: boolean): SurfaceKind {
  if (indoor) return "concrete";
  if (Math.abs(x) < 5.2 && z > 8 && z < 36) return "concrete";
  if (Math.abs(x) < 18 && z > 0 && z < 26) return "concrete";
  return "dirt";
}
