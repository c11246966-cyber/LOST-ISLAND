import { WeatherType, WorldId } from '../types/game';

class ProceduralAudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;

  // 8D Spatial Panning & Binaural Depth Nodes
  private musicPanner: StereoPannerNode | null = null;
  private ambientPanner: StereoPannerNode | null = null;
  private reverbDelayL: DelayNode | null = null;
  private reverbDelayR: DelayNode | null = null;
  private reverbWetGain: GainNode | null = null;
  private eightDEnabled = true;
  private listenerPos: [number, number, number] = [0, 1.5, 20];
  private listenerYaw = Math.PI;

  private masterVol = 0.75;
  private musicVol = 0.55;
  private sfxVol = 0.85;
  private muted = false;

  private musicTimer: number | null = null;
  private ambientTimer: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private activeWorld: WorldId = WorldId.MYSTERY_JUNGLE;
  private isBossFight = false;
  private stepCount = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();

      // 8D Stereo Panners + Cross-Stereo Haas/Echo Depth Bus
      this.musicPanner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      this.ambientPanner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;

      this.reverbDelayL = this.ctx.createDelay(0.5);
      this.reverbDelayR = this.ctx.createDelay(0.5);
      this.reverbDelayL.delayTime.value = 0.042;
      this.reverbDelayR.delayTime.value = 0.068;
      this.reverbWetGain = this.ctx.createGain();
      this.reverbWetGain.gain.value = this.eightDEnabled ? 0.24 : 0;

      const reverbMerge = this.ctx.createChannelMerger(2);
      this.reverbDelayL.connect(reverbMerge, 0, 0);
      this.reverbDelayR.connect(reverbMerge, 0, 1);
      reverbMerge.connect(this.reverbWetGain);
      this.reverbWetGain.connect(this.masterGain);

      if (this.musicPanner) {
        this.musicGain.connect(this.musicPanner);
        this.musicPanner.connect(this.masterGain);
        this.musicPanner.connect(this.reverbDelayL);
        this.musicPanner.connect(this.reverbDelayR);
      } else {
        this.musicGain.connect(this.masterGain);
      }

      if (this.ambientPanner) {
        this.ambientGain.connect(this.ambientPanner);
        this.ambientPanner.connect(this.masterGain);
        this.ambientPanner.connect(this.reverbDelayR);
      } else {
        this.ambientGain.connect(this.masterGain);
      }

      this.sfxGain.connect(this.masterGain);
      this.sfxGain.connect(this.reverbDelayL);
      this.masterGain.connect(this.ctx.destination);

      this.createNoiseBuffer();
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, sampleRate * 2, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public unlock() {
    this.ensureContext();
  }

  public setEightDEnabled(enabled: boolean) {
    this.eightDEnabled = enabled;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.reverbWetGain) {
      this.reverbWetGain.gain.setTargetAtTime(enabled ? 0.24 : 0, now, 0.08);
    }
    if (!enabled) {
      this.musicPanner?.pan.setTargetAtTime(0, now, 0.08);
      this.ambientPanner?.pan.setTargetAtTime(0, now, 0.08);
    }
  }

  public setEightDSpatialState(
    listenerPos: [number, number, number],
    listenerYaw: number,
    musicPan: number,
    ambientPan: number
  ) {
    this.listenerPos = listenerPos;
    this.listenerYaw = listenerYaw;
    if (!this.ctx || !this.eightDEnabled) return;
    const now = this.ctx.currentTime;
    if (this.musicPanner) {
      this.musicPanner.pan.setTargetAtTime(Math.max(-1, Math.min(1, musicPan)), now, 0.06);
    }
    if (this.ambientPanner) {
      this.ambientPanner.pan.setTargetAtTime(Math.max(-1, Math.min(1, ambientPan)), now, 0.08);
    }
  }

  public computePanFromWorld(worldPos: [number, number, number]): number {
    if (!this.eightDEnabled) return 0;
    const dx = worldPos[0] - this.listenerPos[0];
    const dz = worldPos[2] - this.listenerPos[2];
    const dist = Math.hypot(dx, dz);
    if (dist < 0.25) return 0;
    // Right vector in Three.js camera yaw frame: (cos(yaw), -sin(yaw))
    const rightX = Math.cos(this.listenerYaw);
    const rightZ = -Math.sin(this.listenerYaw);
    const dot = (dx * rightX + dz * rightZ) / dist;
    const atten = Math.min(1, dist / 4);
    return Math.max(-1, Math.min(1, dot * atten));
  }

  public setVolumes(master: number, music: number, sfx: number, muted: boolean) {
    this.masterVol = master;
    this.musicVol = music;
    this.sfxVol = sfx;
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes() {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const m = this.muted ? 0 : this.masterVol;
    this.masterGain.gain.setTargetAtTime(m, now, 0.05);
    this.musicGain.gain.setTargetAtTime(this.musicVol * 0.4, now, 0.08);
    this.ambientGain.gain.setTargetAtTime(this.musicVol * 0.35, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol * 0.75, now, 0.04);
  }

  public startWorldSoundscape(worldId: WorldId, weather: WeatherType, bossActive: boolean) {
    this.activeWorld = worldId;
    this.isBossFight = bossActive;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopLoops();

    const scales: Record<WorldId, number[]> = {
      [WorldId.MYSTERY_JUNGLE]: [220, 261.63, 293.66, 329.63, 392, 440, 523.25],
      [WorldId.LOST_DESERT]: [220, 233.08, 293.66, 329.63, 349.23, 440, 466.16],
      [WorldId.FROZEN_KINGDOM]: [246.94, 293.66, 329.63, 369.99, 440, 493.88, 587.33],
      [WorldId.DEEP_OCEAN]: [196, 246.94, 293.66, 329.63, 392, 493.88],
      [WorldId.DARK_KINGDOM]: [146.83, 155.56, 196, 220, 233.08, 293.66],
    };

    const runMusicStep = () => {
      if (!this.ctx || !this.musicGain || this.muted) return;
      const now = this.ctx.currentTime;
      const scale = scales[this.activeWorld];
      const idx = (this.stepCount * (this.isBossFight ? 3 : 2) + (this.stepCount % 3)) % scale.length;
      const freq = scale[idx] * (this.isBossFight ? 0.5 : 1);

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.isBossFight ? 'sawtooth' : this.activeWorld === WorldId.DEEP_OCEAN ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.isBossFight ? 950 : 1350, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(this.isBossFight ? 0.16 : 0.11, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (this.isBossFight ? 0.42 : 1.45));

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + (this.isBossFight ? 0.45 : 1.5));

      // Harmonic sub-pad on every 4th step for 8D warmth
      if (this.eightDEnabled && this.stepCount % 4 === 0) {
        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(freq * 0.5, now);
        subGain.gain.setValueAtTime(0.001, now);
        subGain.gain.linearRampToValueAtTime(0.08, now + 0.25);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
        sub.connect(subGain);
        subGain.connect(this.musicGain);
        sub.start(now);
        sub.stop(now + 1.85);
      }

      // Boss rhythmic war drum
      if (this.isBossFight && this.stepCount % 2 === 0) {
        const drum = this.ctx.createOscillator();
        const dGain = this.ctx.createGain();
        drum.type = 'sine';
        drum.frequency.setValueAtTime(110, now);
        drum.frequency.exponentialRampToValueAtTime(42, now + 0.22);
        dGain.gain.setValueAtTime(0.32, now);
        dGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        drum.connect(dGain);
        dGain.connect(this.musicGain);
        drum.start(now);
        drum.stop(now + 0.26);
      }
      this.stepCount++;
    };

    const intervalMs = this.isBossFight ? 420 : 1350;
    this.musicTimer = window.setInterval(runMusicStep, intervalMs);

    this.ambientTimer = window.setInterval(() => {
      if (!this.ctx || !this.ambientGain || !this.noiseBuffer || this.muted) return;
      const now = this.ctx.currentTime;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(
        weather === WeatherType.RAIN
          ? 1600
          : this.activeWorld === WorldId.DEEP_OCEAN
            ? 260
            : this.activeWorld === WorldId.DARK_KINGDOM
              ? 180
              : 650,
        now
      );
      filter.Q.value = 1.4;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(weather === WeatherType.RAIN ? 0.14 : 0.08, now + 0.8);
      g.gain.linearRampToValueAtTime(0.001, now + 2.4);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.ambientGain);
      src.start(now);
      src.stop(now + 2.5);

      if (this.activeWorld === WorldId.MYSTERY_JUNGLE && Math.random() < 0.55) {
        const chirp = this.ctx.createOscillator();
        const cg = this.ctx.createGain();
        chirp.type = 'sine';
        const baseF = 1800 + Math.random() * 900;
        chirp.frequency.setValueAtTime(baseF, now + 0.2);
        chirp.frequency.exponentialRampToValueAtTime(baseF * 1.35, now + 0.28);
        chirp.frequency.exponentialRampToValueAtTime(baseF * 0.9, now + 0.36);
        cg.gain.setValueAtTime(0.001, now + 0.2);
        cg.gain.linearRampToValueAtTime(0.06, now + 0.24);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        chirp.connect(cg);
        cg.connect(this.ambientGain);
        chirp.start(now + 0.2);
        chirp.stop(now + 0.42);
      }

      if (weather === WeatherType.RAIN && Math.random() < 0.2) {
        this.playThunder();
      }
    }, 2600);
  }

  public stopLoops() {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ambientTimer !== null) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
  }

  private playThunder() {
    if (!this.ctx || !this.ambientGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.ambientGain);
    src.start(now);
    src.stop(now + 1.9);
  }

  public playSfx(
    kind:
      | 'click'
      | 'footstep'
      | 'jump'
      | 'dodge'
      | 'melee'
      | 'ranged'
      | 'hit'
      | 'hurt'
      | 'coin'
      | 'diamond'
      | 'chest'
      | 'puzzle'
      | 'victory'
      | 'gameover',
    worldPos?: [number, number, number]
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;

    const panValue = worldPos ? this.computePanFromWorld(worldPos) : 0;
    const panNode =
      this.eightDEnabled && panValue !== 0 && ctx.createStereoPanner
        ? ctx.createStereoPanner()
        : null;
    if (panNode) {
      panNode.pan.setValueAtTime(panValue, now);
      panNode.connect(this.sfxGain);
    }
    const targetOut: AudioNode = panNode || this.sfxGain;

    const tone = (
      freq: number,
      endFreq: number,
      dur: number,
      type: OscillatorType = 'sine',
      vol = 0.2,
      delay = 0
    ) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + delay + dur);
      g.gain.setValueAtTime(vol, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(g);
      g.connect(targetOut);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    switch (kind) {
      case 'click':
        tone(540, 720, 0.06, 'triangle', 0.14);
        break;
      case 'footstep':
        tone(110 + Math.random() * 25, 60, 0.06, 'triangle', 0.07);
        break;
      case 'jump':
        tone(190, 420, 0.16, 'sine', 0.16);
        break;
      case 'dodge':
        tone(340, 140, 0.18, 'triangle', 0.18);
        break;
      case 'melee':
        tone(420, 130, 0.14, 'sawtooth', 0.18);
        break;
      case 'ranged':
        tone(680, 260, 0.15, 'triangle', 0.2);
        break;
      case 'hit':
        tone(180, 70, 0.12, 'square', 0.22);
        break;
      case 'hurt':
        tone(150, 55, 0.22, 'sawtooth', 0.26);
        break;
      case 'coin':
        tone(880, 1318, 0.12, 'sine', 0.2);
        tone(1318, 1760, 0.16, 'sine', 0.15, 0.06);
        break;
      case 'diamond':
        tone(784, 1568, 0.22, 'triangle', 0.22);
        tone(1174, 2093, 0.25, 'sine', 0.18, 0.08);
        break;
      case 'chest':
        tone(392, 523, 0.16, 'triangle', 0.22, 0);
        tone(523, 659, 0.16, 'triangle', 0.22, 0.1);
        tone(659, 784, 0.28, 'triangle', 0.25, 0.2);
        break;
      case 'puzzle':
        tone(440, 660, 0.25, 'sine', 0.22);
        tone(880, 1320, 0.35, 'sine', 0.18, 0.12);
        break;
      case 'victory':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          tone(f, f * 1.02, 0.35, 'triangle', 0.22, idx * 0.11);
        });
        break;
      case 'gameover':
        [330, 293.66, 246.94, 196].forEach((f, idx) => {
          tone(f, f * 0.94, 0.38, 'sawtooth', 0.18, idx * 0.14);
        });
        break;
    }
  }
}

export const AudioManager = new ProceduralAudioManager();
