import { GameSettings, WeatherType } from '../game/types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private oceanFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private initialized = false;
  private settings: GameSettings;
  private muted = false;

  constructor(initialSettings: GameSettings) {
    this.settings = { ...initialSettings };
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.ambientGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyVolumes();
      this.startAmbientBeds();
      this.initialized = true;
    } catch {
      // Headless or blocked audio — fail silently
    }
  }

  public updateSettings(s: GameSettings): void {
    this.settings = { ...s };
    this.applyVolumes();
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    this.applyVolumes();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private applyVolumes(): void {
    if (!this.masterGain || !this.ambientGain || !this.sfxGain) return;
    const now = this.ctx?.currentTime ?? 0;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.settings.masterVolume, now, 0.05);
    this.ambientGain.gain.setTargetAtTime(this.settings.ambientVolume * 0.4, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.6, now, 0.05);
  }

  private makeNoiseBuffer(duration = 2.0): AudioBuffer {
    const sr = this.ctx!.sampleRate;
    const buf = this.ctx!.createBuffer(1, Math.floor(sr * duration), sr);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.8;
    }
    return buf;
  }

  private startAmbientBeds(): void {
    if (!this.ctx || !this.ambientGain) return;
    const noiseBuf = this.makeNoiseBuffer(3.0);

    // Ocean surf loop with slow wave filter modulation
    const oceanSrc = this.ctx.createBufferSource();
    oceanSrc.buffer = noiseBuf;
    oceanSrc.loop = true;
    this.oceanFilter = this.ctx.createBiquadFilter();
    this.oceanFilter.type = 'lowpass';
    this.oceanFilter.frequency.value = 340;
    const oceanGain = this.ctx.createGain();
    oceanGain.gain.value = 0.24;
    oceanSrc.connect(this.oceanFilter);
    this.oceanFilter.connect(oceanGain);
    oceanGain.connect(this.ambientGain);
    oceanSrc.start();

    // Rain ambient hiss bed
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 900;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.ambientGain);
    rainSrc.start();
  }

  public updateAmbient(elapsed: number, weather: WeatherType): void {
    if (!this.initialized || !this.ctx || !this.oceanFilter || !this.rainGain) return;
    const now = this.ctx.currentTime;
    const waveMod = 260 + Math.sin(elapsed * 0.42) * 140 + (weather === 'storm' ? 220 : 0);
    this.oceanFilter.frequency.setTargetAtTime(waveMod, now, 0.2);

    const rainTarget =
      weather === 'storm' ? 0.38 : weather === 'heavy_rain' ? 0.28 : weather === 'rain' ? 0.16 : 0;
    this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.4);
  }

  public playFootstep(surface: 'sand' | 'grass' | 'water'): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const pitchJitter = 0.92 + Math.random() * 0.16;
    if (surface === 'water') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    } else if (surface === 'sand') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.07);
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(135 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.06);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    }
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playGather(kind: 'pickup' | 'chop' | 'mine'): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    if (kind === 'pickup') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.11);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    } else if (kind === 'chop') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150 * (0.9 + Math.random() * 0.2), now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.1);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(520 * (0.92 + Math.random() * 0.16), now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.09);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    }
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playTone(freq: number, freqEnd: number, duration = 0.22, type: OscillatorType = 'triangle', volume = 0.18): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playCraft(): void {
    this.playTone(280, 420, 0.14, 'triangle', 0.18);
    setTimeout(() => this.playTone(460, 620, 0.16, 'sine', 0.16), 90);
  }

  public playBuild(): void {
    this.playTone(170, 90, 0.15, 'sawtooth', 0.2);
    setTimeout(() => this.playTone(260, 140, 0.14, 'triangle', 0.18), 80);
  }

  public playQuestFanfare(): void {
    const notes = [440, 554, 659, 880];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, n * 1.01, 0.26, 'sine', 0.15), i * 85);
    });
  }

  public playEatDrink(isDrink: boolean): void {
    if (isDrink) {
      this.playTone(320, 540, 0.12, 'sine', 0.12);
      setTimeout(() => this.playTone(360, 600, 0.12, 'sine', 0.11), 110);
    } else {
      this.playTone(190, 110, 0.09, 'triangle', 0.14);
      setTimeout(() => this.playTone(210, 120, 0.09, 'triangle', 0.12), 110);
    }
  }

  public playHurt(): void {
    this.playTone(140, 48, 0.22, 'sawtooth', 0.24);
  }

  public playThunder(): void {
    if (!this.initialized || !this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.makeNoiseBuffer(2.4);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 140;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.65, now + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ambientGain);
    src.start(now);
    src.stop(now + 2.3);
  }

  public playUiHover(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    this.playTone(540, 420, 0.04, 'triangle', 0.032);
  }

  public playUiClick(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    this.playTone(320, 180, 0.055, 'triangle', 0.09);
  }

  public playUiSelect(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    this.playTone(480, 640, 0.075, 'sine', 0.085);
  }

  public playUiOpen(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    this.playTone(260, 390, 0.09, 'triangle', 0.085);
    setTimeout(() => this.playTone(390, 520, 0.09, 'sine', 0.065), 45);
  }

  public playUiClose(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    this.playTone(420, 260, 0.085, 'triangle', 0.075);
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.initialized = false;
  }
}
