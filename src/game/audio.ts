import type { VehicleKind } from './types';

export class DelhiAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private rainNode: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private muted = false;
  private initialized = false;
  private footstepAccum = 0;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);

      // Continuous vehicle engine synth (muted when on foot)
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 65;

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 32;

      this.engineOsc.connect(engineFilter);
      this.engineSubOsc.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc.start();
      this.engineSubOsc.start();

      // Continuous rain white-noise loop
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const out = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        out[i] = Math.random() * 2 - 1;
      }
      this.rainNode = this.ctx.createBufferSource();
      this.rainNode.buffer = noiseBuf;
      this.rainNode.loop = true;

      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1100;
      rainFilter.Q.value = 0.6;

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;

      this.rainNode.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      this.rainNode.start();

      // Dual-tone Indian road horn
      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.value = 0;
      this.hornOscA = this.ctx.createOscillator();
      this.hornOscA.type = 'sawtooth';
      this.hornOscA.frequency.value = 415;
      this.hornOscB = this.ctx.createOscillator();
      this.hornOscB.type = 'sawtooth';
      this.hornOscB.frequency.value = 523;
      const hornFilter = this.ctx.createBiquadFilter();
      hornFilter.type = 'bandpass';
      hornFilter.frequency.value = 1150;
      this.hornOscA.connect(hornFilter);
      this.hornOscB.connect(hornFilter);
      hornFilter.connect(this.hornGain);
      this.hornGain.connect(this.masterGain);
      this.hornOscA.start();
      this.hornOscB.start();

      this.initialized = true;
    } catch {
      // Ignore audio init errors on restricted contexts
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateContinuous(
    dt: number,
    inVehicle: boolean,
    vehicleKind: VehicleKind | null,
    speedKmh: number,
    rainIntensity: number,
    hornActive: boolean,
    isWalkingOnGround: boolean,
    walkSpeed: number
  ): void {
    if (!this.initialized || !this.ctx || !this.engineGain || !this.engineOsc || !this.engineSubOsc || !this.rainGain || !this.hornGain) {
      return;
    }
    const now = this.ctx.currentTime;

    if (inVehicle && vehicleKind) {
      const norm = Math.min(Math.abs(speedKmh) / 90, 1);
      let baseFreq = 58;
      let maxBoost = 115;
      let vol = 0.14;
      if (vehicleKind === 'auto') {
        baseFreq = 72;
        maxBoost = 135;
        vol = 0.16;
      } else if (vehicleKind === 'bike') {
        baseFreq = 86;
        maxBoost = 190;
        vol = 0.13;
      } else if (vehicleKind === 'bus') {
        baseFreq = 42;
        maxBoost = 68;
        vol = 0.18;
      }
      const targetFreq = baseFreq + norm * maxBoost;
      this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
      this.engineSubOsc.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.06);
      this.engineGain.gain.setTargetAtTime(vol + norm * 0.07, now, 0.08);

      // Tune horn frequency by vehicle type (bus deep air horn vs auto shrill horn)
      if (this.hornOscA && this.hornOscB) {
        if (vehicleKind === 'bus') {
          this.hornOscA.frequency.setTargetAtTime(220, now, 0.02);
          this.hornOscB.frequency.setTargetAtTime(277, now, 0.02);
        } else if (vehicleKind === 'auto') {
          this.hornOscA.frequency.setTargetAtTime(480, now, 0.02);
          this.hornOscB.frequency.setTargetAtTime(610, now, 0.02);
        } else if (vehicleKind === 'bike') {
          this.hornOscA.frequency.setTargetAtTime(550, now, 0.02);
          this.hornOscB.frequency.setTargetAtTime(660, now, 0.02);
        } else {
          this.hornOscA.frequency.setTargetAtTime(392, now, 0.02);
          this.hornOscB.frequency.setTargetAtTime(494, now, 0.02);
        }
      }
      this.hornGain.gain.setTargetAtTime(hornActive ? 0.18 : 0, now, 0.02);
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.hornGain.gain.setTargetAtTime(0, now, 0.02);

      // Subtle footsteps when walking/running on foot
      if (isWalkingOnGround && walkSpeed > 0.6) {
        this.footstepAccum += dt * (walkSpeed > 6 ? 2.9 : 2.0);
        if (this.footstepAccum >= 1) {
          this.footstepAccum = 0;
          this.playFootstep();
        }
      }
    }

    this.rainGain.gain.setTargetAtTime(rainIntensity * 0.22, now, 0.2);
  }

  private playFootstep(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.06);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playJump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.11);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playImpact(strength = 0.6): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.16);
    g.gain.setValueAtTime(Math.min(0.28, 0.12 + strength * 0.16), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playChime(type: 'pickup' | 'complete' | 'enter'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes =
      type === 'complete'
        ? [523.25, 659.25, 783.99, 1046.5]
        : type === 'pickup'
          ? [440, 587.33]
          : [330, 440];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playThunder(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 1.4);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.55);
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.rainNode?.stop();
      this.hornOscA?.stop();
      this.hornOscB?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.initialized = false;
  }
}
