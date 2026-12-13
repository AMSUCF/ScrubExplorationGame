// The game's audio engine: music, ambience and sound effects on separate buses, started on the
// first tap (browsers require a gesture), paused when the tab is hidden.
import { Ambience, AmbienceMode } from './ambience';
import { Dialogue } from './dialogue';
import { MusicPlayer, ThemeId } from './music';
import { SFX, SfxName } from './sfx';
import { Synth } from './synth';
import { AnimalId, RobotMood, animalCall, robotVoice } from './voices';

const SETTINGS_KEY = 'scrubbot.audio';

interface Settings {
  music: boolean;
  sfx: boolean;
  voice: boolean;
  muted: boolean;
}

function loadSettings(): Settings {
  const defaults = { music: true, sfx: true, voice: true, muted: false };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      // Older saves used the effects switch for the opening voices.
      return { ...defaults, voice: saved.sfx ?? true, ...saved };
    }
  } catch {
    // Storage unavailable — use defaults.
  }
  return defaults;
}

export interface PlayOpts {
  vol?: number;
  pan?: number;
  delay?: number;
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  dialogue?: Dialogue;
  private musicBus!: GainNode;
  private voiceBus!: GainNode;
  private reading = false;
  private sfxBus!: GainNode;
  private ambBus!: GainNode;
  private musicPlayer!: MusicPlayer;
  private ambience!: Ambience;
  private motorGain!: GainNode;
  private settings = loadSettings();
  private wantTheme: ThemeId | null = null;
  private wantAmbience: AmbienceMode = 'off';
  private wantWeather = { kind: 'clear', windSpeed: 0.15 };
  private fireLevel = 0;
  private listeners = new Set<() => void>();

  /** Create / resume the context. Call from a user gesture. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      this.ctx = ctx;
      const master = ctx.createDynamicsCompressor();
      master.threshold.value = -14;
      master.ratio.value = 3;
      master.connect(ctx.destination);
      this.musicBus = ctx.createGain();
      this.sfxBus = ctx.createGain();
      this.ambBus = ctx.createGain();
      this.voiceBus = ctx.createGain();
      for (const b of [this.musicBus, this.sfxBus, this.ambBus, this.voiceBus]) b.connect(master);
      this.dialogue = new Dialogue(ctx, this.voiceBus);
      this.musicPlayer = new MusicPlayer(ctx, this.musicBus);
      this.ambience = new Ambience(ctx, this.ambBus);

      // Robot motor: a soft electric hum that follows driving speed.
      this.motorGain = ctx.createGain();
      this.motorGain.gain.value = 0;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 380;
      for (const [f, type] of [[72, 'sawtooth'], [109, 'triangle']] as [number, OscillatorType][]) {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = f;
        o.connect(lp);
        o.start();
      }
      lp.connect(this.motorGain).connect(this.sfxBus);

      this.applySettings();
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) void this.ctx?.suspend();
        else void this.ctx?.resume();
      });
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.musicPlayer.play(this.musicOn ? this.wantTheme : null);
    this.ambience.setMode(this.wantAmbience);
    this.weather(this.wantWeather.kind, this.wantWeather.windSpeed);
  }

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  private applySettings(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const speaking = (this.reading || this.wantTheme === 'intro') && this.voiceOn;
    this.voiceBus.gain.setTargetAtTime(this.voiceOn ? 1 : 0, now, 0.018);
    this.musicBus.gain.setTargetAtTime(this.musicOn ? (speaking ? 0.33 : 0.8) : 0, now, 0.12);
    this.sfxBus.gain.setTargetAtTime(this.sfxOn ? (this.reading && speaking ? 0.55 : 1) : 0, now, 0.05);
    this.ambBus.gain.setTargetAtTime(this.sfxOn ? (speaking ? 0.34 : 0.9) : 0, now, 0.12);
    this.musicPlayer.play(this.musicOn ? this.wantTheme : null);
  }

  private persist(): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // Not saved; fine for this session.
    }
    this.applySettings();
    this.listeners.forEach((fn) => fn());
  }

  setReading(reading: boolean): void {
    if (this.reading === reading) return;
    this.reading = reading;
    this.applySettings();
  }

  get musicOn(): boolean { return !this.settings.muted && this.settings.music; }
  get sfxOn(): boolean { return !this.settings.muted && this.settings.sfx; }
  get voiceOn(): boolean { return !this.settings.muted && this.settings.voice; }
  get soundOn(): boolean { return this.musicOn || this.sfxOn || this.voiceOn; }

  toggle(channel: 'music' | 'sfx' | 'voice'): void {
    if (this.settings.muted) this.settings = { muted: false, music: false, sfx: false, voice: false };
    this.settings[channel] = !this.settings[channel];
    this.persist();
  }

  /** The speaker button remembers the individual switches across a quick mute. */
  toggleAll(): void {
    const { music, sfx, voice } = this.settings;
    if (!music && !sfx && !voice) this.settings = { music: true, sfx: true, voice: true, muted: false };
    else this.settings.muted = !this.settings.muted;
    this.persist();
  }

  onChange(fn: () => void): void {
    this.listeners.add(fn);
  }

  private synth(opts: PlayOpts = {}): Synth | null {
    if (!this.ctx || !this.sfxOn || this.ctx.state !== 'running') return null;
    let out: AudioNode = this.sfxBus;
    if (opts.vol !== undefined && opts.vol !== 1) {
      const g = this.ctx.createGain();
      g.gain.value = opts.vol;
      g.connect(this.sfxBus);
      out = g;
    }
    if (opts.pan) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, opts.pan));
      p.connect(out);
      out = p;
    }
    return new Synth(this.ctx, out, this.ctx.currentTime + 0.01 + (opts.delay ?? 0));
  }

  sfx(name: SfxName, opts?: PlayOpts): void {
    const s = this.synth(opts);
    if (s) SFX[name](s);
  }

  robot(mood: RobotMood, opts?: PlayOpts): void {
    const s = this.synth(opts);
    if (s) robotVoice(s, mood);
  }

  animal(species: AnimalId, opts?: PlayOpts): void {
    const s = this.synth(opts);
    if (s) animalCall(s, species);
  }

  music(theme: ThemeId | null): void {
    this.wantTheme = theme;
    this.applySettings();
  }

  ambient(mode: AmbienceMode): void {
    this.wantAmbience = mode;
    this.ctx && this.ambience.setMode(mode);
  }

  dusk(level: number): void {
    this.ctx && this.ambience.setDusk(level);
  }

  /** Rain hiss, wind and insect chorus for today's weather. */
  weather(kind: string, windSpeed: number): void {
    this.wantWeather = { kind, windSpeed };
    if (!this.ctx) return;
    const rain = { rain: 0.6, storm: 0.85, hurricane: 1 }[kind] ?? 0;
    const insects = kind === 'rain' || kind === 'storm' || kind === 'hurricane' ? 0.25 : kind === 'cold' ? 0.1 : 1;
    this.ambience.setWeather(rain, windSpeed, insects);
  }

  /** Crackle and roar of a nearby fire, 0..1. */
  fire(level: number): void {
    if (Math.abs(level - this.fireLevel) < 0.02) return;
    this.fireLevel = level;
    this.ctx && this.ambience.setFire(level);
  }

  /** 0..1 driving speed → motor hum. */
  motor(level: number): void {
    if (!this.ctx) return;
    this.motorGain.gain.setTargetAtTime(level * 0.035, this.ctx.currentTime, 0.08);
  }
}

export const audio = new AudioEngine();
export type { AnimalId, RobotMood, SfxName, ThemeId };
