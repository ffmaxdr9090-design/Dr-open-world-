import type { RadioStation, WeaponId } from './types';

export interface StreetSongDef {
  url: string;
  title: string;
}

export const STREET_SONGS: StreetSongDef[] = [
  {
    url: '/assets/aistudio/________________________________________cool_song_like_one_128k__bd604c66.m4a',
    title: 'Korechhu Chitra Timrai',
  },
  {
    url: '/assets/aistudio/Perfect_x_Line_Without_a_Hook___JepzzLyrics__viral_tiktok_128k__d9b6a22d.m4a',
    title: 'Perfect x Line Without a Hook',
  },
  {
    url: '/assets/aistudio/Galti_Mero_Chaina___Ethos_Ft._Sanjaya_Chaudhary___BulletFlo_Thapa_Kazi_128k__9e2dc50e.m4a',
    title: 'Galti Mero Chaina',
  },
];

interface SpatialChannel {
  audio: HTMLAudioElement;
  source: MediaElementAudioSourceNode | null;
  gain: GainNode | null;
  lastGain: number;
}

export interface SpatialSourceState {
  trackIndex: number;
  x: number;
  y: number;
  z: number;
  active: boolean;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;

  private driftNoise: AudioBufferSourceNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;

  private spatialChannels: SpatialChannel[] = [];
  private playerWooferChannels: SpatialChannel[] = [];
  private playerWooferTrack = -1;
  private spatialUnlocked = false;

  private muted = false;
  private station: RadioStation = 'off';
  private radioTimer: number | null = null;
  private radioStep = 0;

  constructor() {
    if (typeof Audio !== 'undefined') {
      const makeChannel = (song: StreetSongDef): SpatialChannel => {
        const el = new Audio(song.url);
        el.loop = true;
        el.preload = 'auto';
        el.volume = 1;
        return { audio: el, source: null, gain: null, lastGain: 0 };
      };
      this.spatialChannels = STREET_SONGS.map(makeChannel);
      this.playerWooferChannels = STREET_SONGS.map(makeChannel);
    }
  }

  public unlock(): void {
    this.spatialUnlocked = true;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.wireSpatialChannels();
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.42;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Continuous engine hum (initially silent)
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 180;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 52;
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 104;

    osc1.connect(engineFilter);
    osc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    osc1.start();
    osc2.start();

    this.engineOsc1 = osc1;
    this.engineOsc2 = osc2;
    this.engineFilter = engineFilter;
    this.engineGain = engineGain;

    // Continuous police siren (modulated in update)
    const sirenOsc = ctx.createOscillator();
    sirenOsc.type = 'triangle';
    sirenOsc.frequency.value = 660;
    const sirenGain = ctx.createGain();
    sirenGain.gain.value = 0;
    sirenOsc.connect(sirenGain);
    sirenGain.connect(master);
    sirenOsc.start();
    this.sirenOsc = sirenOsc;
    this.sirenGain = sirenGain;

    // Drift tire screech noise loop
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const driftFilter = ctx.createBiquadFilter();
    driftFilter.type = 'bandpass';
    driftFilter.frequency.value = 1350;
    driftFilter.Q.value = 4.2;

    const driftGain = ctx.createGain();
    driftGain.gain.value = 0;

    noise.connect(driftFilter);
    driftFilter.connect(driftGain);
    driftGain.connect(master);
    noise.start();

    this.driftNoise = noise;
    this.driftFilter = driftFilter;
    this.driftGain = driftGain;

    this.wireSpatialChannels();

    if (this.station !== 'off') {
      this.startRadioLoop();
    }
  }

  private wireSpatialChannels(): void {
    if (!this.ctx) return;
    for (const ch of [...this.spatialChannels, ...this.playerWooferChannels]) {
      if (ch.source) continue;
      try {
        const src = this.ctx.createMediaElementSource(ch.audio);
        const gain = this.ctx.createGain();
        gain.gain.value = 0;
        src.connect(gain);
        gain.connect(this.ctx.destination);
        ch.source = src;
        ch.gain = gain;
      } catch {
        // Fallback to HTMLAudioElement.volume if MediaElementSource cannot attach
      }
    }
  }

  public setPlayerWooferTrack(trackIndex: number): void {
    this.playerWooferTrack = trackIndex;
    this.syncPlayerWooferPlayback();
  }

  private syncPlayerWooferPlayback(): void {
    for (let i = 0; i < this.playerWooferChannels.length; i++) {
      const ch = this.playerWooferChannels[i];
      const active = !this.muted && i === this.playerWooferTrack;
      const targetGain = active ? 0.88 : 0;
      if (ch.gain && this.ctx) {
        ch.audio.volume = 1;
        ch.gain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.04);
      } else {
        ch.audio.volume = targetGain;
      }
      if (active) {
        if (this.spatialUnlocked && ch.audio.paused) {
          ch.audio.currentTime = 0;
          void ch.audio.play().catch(() => {});
        }
      } else if (!ch.audio.paused) {
        ch.audio.pause();
      }
    }
  }

  public updateSpatialMusic(
    listenerX: number,
    listenerY: number,
    listenerZ: number,
    sources: SpatialSourceState[],
  ): { title: string; volumePct: number } | null {
    const fullVolDist = 4.5;
    const silenceDist = 42.0;

    // Keep personal Woofer active if selected & unlocked
    this.syncPlayerWooferPlayback();
    const wooferDucksStreet = this.playerWooferTrack >= 0 && !this.muted;

    let bestTrack: { title: string; volumePct: number } | null = null;
    let bestGain = 0;

    for (let i = 0; i < this.spatialChannels.length; i++) {
      const ch = this.spatialChannels[i];
      let targetGain = 0;

      for (const s of sources) {
        if (!s.active || s.trackIndex !== i) continue;
        const dist = Math.hypot(listenerX - s.x, listenerY - s.y, listenerZ - s.z);
        if (dist < silenceDist) {
          let g = 1.0;
          if (dist > fullVolDist) {
            const t = 1 - (dist - fullVolDist) / (silenceDist - fullVolDist);
            g = Math.pow(Math.max(0, t), 1.85);
          }
          if (g > targetGain) targetGain = g;
        }
      }

      if (this.muted || wooferDucksStreet) {
        targetGain = 0;
      }

      ch.lastGain = targetGain;

      if (ch.gain && this.ctx) {
        ch.audio.volume = 1;
        ch.gain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.05);
      } else {
        ch.audio.volume = Math.max(0, Math.min(1, targetGain));
      }

      if (targetGain > 0.005) {
        if (this.spatialUnlocked && ch.audio.paused) {
          void ch.audio.play().catch(() => {});
        }
        if (targetGain > bestGain) {
          bestGain = targetGain;
          bestTrack = {
            title: STREET_SONGS[i]?.title ?? 'Street Music',
            volumePct: Math.round(targetGain * 100),
          };
        }
      } else if (!ch.audio.paused) {
        ch.audio.pause();
      }
    }

    return bestTrack;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.05);
    }
    this.syncPlayerWooferPlayback();
    if (muted) {
      for (const ch of this.spatialChannels) {
        if (ch.gain && this.ctx) {
          ch.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
        }
        if (!ch.audio.paused) ch.audio.pause();
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setRadioStation(station: RadioStation): void {
    this.station = station;
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (station !== 'off') {
      this.unlock();
      this.startRadioLoop();
    }
  }

  private startRadioLoop(): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
    }

    const waveBass = [55, 55, 65.41, 65.41, 73.42, 73.42, 61.74, 49];
    const waveLead = [220, 261.63, 329.63, 293.66, 392, 329.63, 293.66, 261.63];

    const miamiBass = [43.65, 0, 43.65, 51.91, 49, 0, 58.27, 43.65];
    const miamiStab = [174.61, 207.65, 261.63, 233.08];

    const breezePad = [130.81, 164.81, 196, 246.94, 146.83, 174.61, 220, 261.63];

    const stepMs = this.station === 'bass' ? 145 : this.station === 'wave' ? 165 : 260;

    this.radioTimer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted || this.station === 'off' || this.ctx.state !== 'running') {
        return;
      }

      const now = this.ctx.currentTime;
      const step = this.radioStep++;

      if (this.station === 'wave') {
        const bassFreq = waveBass[Math.floor(step / 2) % waveBass.length];
        this.playSynthNote(bassFreq, 'sawtooth', 0.14, 0.08, 420, now);
        if (step % 2 === 0) {
          const leadFreq = waveLead[(step / 2) % waveLead.length];
          this.playSynthNote(leadFreq, 'triangle', 0.12, 0.055, 1800, now);
        }
        if (step % 4 === 0) this.playKick(now, 0.11);
        if (step % 4 === 2) this.playHat(now, 0.04);
      } else if (this.station === 'bass') {
        const freq = miamiBass[step % miamiBass.length];
        if (freq > 0) {
          this.playSynthNote(freq, 'sawtooth', 0.12, 0.11, 360, now);
        }
        if (step % 4 === 0) this.playKick(now, 0.14);
        if (step % 2 === 1) this.playHat(now, 0.05);
        if (step % 8 === 6) {
          const stab = miamiStab[Math.floor(step / 8) % miamiStab.length];
          this.playSynthNote(stab, 'square', 0.1, 0.045, 1400, now);
        }
      } else if (this.station === 'breeze') {
        if (step % 2 === 0) {
          const pad = breezePad[(step / 2) % breezePad.length];
          this.playSynthNote(pad, 'sine', 0.36, 0.06, 950, now);
        }
        if (step % 4 === 0) {
          const arp = breezePad[step % breezePad.length] * 2;
          this.playSynthNote(arp, 'triangle', 0.18, 0.03, 1400, now);
        }
      }
    }, stepMs);
  }

  private playSynthNote(
    freq: number,
    type: OscillatorType,
    dur: number,
    vol: number,
    cutoff: number,
    when: number,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(vol, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  private playKick(when: number, vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, when);
    osc.frequency.exponentialRampToValueAtTime(42, when + 0.11);
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(when);
    osc.stop(when + 0.15);
  }

  private playHat(when: number, vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(4200, when);
    filter.type = 'highpass';
    filter.frequency.value = 3200;
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(when);
    osc.stop(when + 0.05);
  }

  public updateVehicleTelemetry(
    inVehicle: boolean,
    speedNorm: number,
    drifting: boolean,
    wantedLevel: number,
    elapsedTime: number,
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (this.engineOsc1 && this.engineOsc2 && this.engineFilter && this.engineGain) {
      if (inVehicle) {
        const rpmFreq = 48 + speedNorm * 115;
        this.engineOsc1.frequency.setTargetAtTime(rpmFreq, now, 0.06);
        this.engineOsc2.frequency.setTargetAtTime(rpmFreq * 2.01, now, 0.06);
        this.engineFilter.frequency.setTargetAtTime(190 + speedNorm * 620, now, 0.06);
        this.engineGain.gain.setTargetAtTime(0.09 + speedNorm * 0.08, now, 0.08);
      } else {
        this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }

    if (this.driftGain && this.driftFilter) {
      const targetScreech = inVehicle && drifting && speedNorm > 0.2 ? 0.065 * speedNorm : 0;
      this.driftGain.gain.setTargetAtTime(targetScreech, now, 0.05);
      this.driftFilter.frequency.setTargetAtTime(1250 + speedNorm * 450, now, 0.05);
    }

    if (this.sirenOsc && this.sirenGain) {
      if (wantedLevel > 0) {
        const wail = Math.sin(elapsedTime * 5.5) > 0 ? 780 : 590;
        this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.04);
        this.sirenGain.gain.setTargetAtTime(0.028 + Math.min(wantedLevel, 3) * 0.008, now, 0.12);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, now, 0.12);
      }
    }
  }

  public playCrash(intensity: number): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.28, 0.06 + intensity * 0.18);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playCashPickup(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playSynthNote(587.33, 'triangle', 0.12, 0.14, 3000, now);
    this.playSynthNote(880, 'triangle', 0.22, 0.16, 3600, now + 0.07);
  }

  public playMissionSuccess(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playSynthNote(523.25, 'triangle', 0.18, 0.14, 2800, now);
    this.playSynthNote(659.25, 'triangle', 0.18, 0.14, 2800, now + 0.09);
    this.playSynthNote(783.99, 'triangle', 0.22, 0.15, 2800, now + 0.18);
    this.playSynthNote(1046.5, 'triangle', 0.42, 0.18, 3200, now + 0.27);
  }

  public playDoorSlam(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playKick(now, 0.15);
  }

  public playWeaponFire(weapon: WeaponId): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (weapon === 'fists') {
      this.playKick(now, 0.14);
      return;
    }

    const dur =
      weapon === 'shotgun' || weapon === 'sniper'
        ? 0.21
        : weapon === 'gold_deagle'
        ? 0.14
        : weapon === 'carbine'
        ? 0.11
        : weapon === 'minigun'
        ? 0.065
        : 0.085;
    const cutoff =
      weapon === 'shotgun'
        ? 1400
        : weapon === 'sniper'
        ? 3200
        : weapon === 'smg' || weapon === 'minigun'
        ? 2800
        : 2100;
    const vol =
      weapon === 'shotgun' || weapon === 'sniper'
        ? 0.25
        : weapon === 'gold_deagle'
        ? 0.22
        : weapon === 'smg' || weapon === 'minigun'
        ? 0.11
        : 0.18;

    // Punchy low-end transient
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(
      weapon === 'shotgun' || weapon === 'sniper' ? 160 : weapon === 'gold_deagle' ? 210 : 260,
      now,
    );
    osc.frequency.exponentialRampToValueAtTime(42, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);

    // Crisp noise crack
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(cutoff, now);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(vol * 1.1, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filt);
    filt.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now);
  }

  public playExplosion(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const dur = 0.85;

    // Sub-bass shockwave thump
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.68);

    // Filtered debris roar noise
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.34));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(920, now);
    filt.frequency.exponentialRampToValueAtTime(160, now + dur);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.38, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filt);
    filt.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now);
  }

  public playTankFire(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.32);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);

    const len = Math.floor(this.ctx.sampleRate * 0.28);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.26));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1400, now);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(filt);
    filt.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now);
  }

  public playMonsterRoar(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'square';
    osc.frequency.setValueAtTime(88, now);
    osc.frequency.linearRampToValueAtTime(52, now + 0.9);
    osc2.frequency.setValueAtTime(131, now);
    osc2.frequency.linearRampToValueAtTime(76, now + 0.9);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(420, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(filt);
    osc2.connect(filt);
    filt.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.0);
    osc2.stop(now + 1.0);
  }

  public playHeroPower(power: 'spiderman' | 'superman' | 'hulk' | 'ironman' | 'strange'): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (power === 'hulk') {
      this.playExplosion();
      return;
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    if (power === 'spiderman') {
      // Crisp web-shooter thwip + zip
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (power === 'ironman') {
      // Twin repulsor plasma charge-zap
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(1480, now + 0.12);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.28);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.31);
    } else if (power === 'superman') {
      // Searing high-energy heat vision beam
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.linearRampToValueAtTime(520, now + 0.26);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.29);
    } else {
      // Doctor Strange crystalline eldritch chime
      osc.type = 'sine';
      osc.frequency.setValueAtTime(528, now);
      osc.frequency.exponentialRampToValueAtTime(1056, now + 0.25);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.33);
    }
  }

  public dispose(): void {
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    for (const ch of [...this.spatialChannels, ...this.playerWooferChannels]) {
      try {
        ch.audio.pause();
        ch.audio.src = '';
        ch.source?.disconnect();
        ch.gain?.disconnect();
      } catch {
        // ignore cleanup error
      }
    }
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.sirenOsc?.stop();
      this.driftNoise?.stop();
    } catch {
      // ignore already stopped
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
