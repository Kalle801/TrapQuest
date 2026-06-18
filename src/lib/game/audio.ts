// ===========================================================================
// TRAP QUEST - Procedural audio engine (Web Audio API)
// Chiptune-style background music + retro SFX generated on the fly.
// No external assets required.
// ===========================================================================

type Waveform = OscillatorType;

interface ActiveNode {
  stop: () => void;
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicOn = true;
  private sfxOn = true;
  private musicVol = 0.4;
  private sfxVol = 0.7;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;
  private currentSong: 'menu' | 'game' | 'victory' | 'gameover' = 'menu';

  // ----- Initialize lazily (after user gesture, to satisfy autoplay policy) -----
  init() {
    if (this.ctx) return;
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 1;
      this.master.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicOn ? this.musicVol : 0;
      this.musicGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxOn ? this.sfxVol : 0;
      this.sfxGain.connect(this.master);
    } catch (e) {
      console.warn('AudioContext init failed', e);
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMusicVolume(v: number) {
    this.musicVol = v;
    if (this.musicGain) this.musicGain.gain.value = this.musicOn ? v : 0;
  }
  setSfxVolume(v: number) {
    this.sfxVol = v;
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxOn ? v : 0;
  }
  setMusicOn(on: boolean) {
    this.musicOn = on;
    if (this.musicGain) this.musicGain.gain.value = on ? this.musicVol : 0;
    if (on && !this.musicPlaying) this.startMusic(this.currentSong);
    if (!on) this.stopMusic();
  }
  setSfxOn(on: boolean) {
    this.sfxOn = on;
    if (this.sfxGain) this.sfxGain.gain.value = on ? this.sfxVol : 0;
  }

  // ----- Low-level tone helper -----
  private playTone(
    freq: number,
    duration: number,
    type: Waveform = 'square',
    when: number = 0,
    volume: number = 0.3,
    target: GainNode | null = null,
    freqEnd?: number,
  ): ActiveNode | null {
    if (!this.ctx || !target) return null;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + duration);
    }
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(volume, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(target);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
    return { stop: () => { try { osc.stop(); } catch {} } };
  }

  // ----- Noise burst (for explosions, hits) -----
  private playNoise(
    duration: number,
    volume: number = 0.4,
    when: number = 0,
    filterFreq: number = 1200,
  ) {
    if (!this.ctx || !this.sfxGain) return;
    const t0 = this.ctx.currentTime + when;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * duration, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(t0);
    src.stop(t0 + duration);
  }

  // ==================== SFX ====================
  sfxJump() {
    if (!this.sfxOn) return;
    this.playTone(440, 0.12, 'square', 0, 0.25, this.sfxGain, 720);
  }
  sfxDoubleJump() {
    if (!this.sfxOn) return;
    this.playTone(660, 0.10, 'square', 0, 0.25, this.sfxGain, 990);
    this.playTone(880, 0.10, 'square', 0.08, 0.2, this.sfxGain, 1100);
  }
  sfxLand() {
    if (!this.sfxOn) return;
    this.playTone(180, 0.06, 'triangle', 0, 0.2, this.sfxGain, 90);
  }
  sfxDeath() {
    if (!this.sfxOn) return;
    this.playTone(440, 0.1, 'square', 0,    0.3, this.sfxGain, 220);
    this.playTone(220, 0.15, 'square', 0.10, 0.3, this.sfxGain, 80);
    this.playNoise(0.3, 0.3, 0.05, 800);
  }
  sfxCoin() {
    if (!this.sfxOn) return;
    this.playTone(880, 0.05, 'square', 0,    0.25, this.sfxGain);
    this.playTone(1320, 0.08, 'square', 0.05, 0.25, this.sfxGain);
  }
  sfxGem() {
    if (!this.sfxOn) return;
    this.playTone(660, 0.06, 'triangle', 0,    0.3, this.sfxGain);
    this.playTone(880, 0.06, 'triangle', 0.05, 0.3, this.sfxGain);
    this.playTone(1320, 0.1, 'triangle', 0.10, 0.3, this.sfxGain);
  }
  sfxPowerup() {
    if (!this.sfxOn) return;
    this.playTone(440, 0.06, 'square', 0,    0.3, this.sfxGain, 660);
    this.playTone(660, 0.06, 'square', 0.06, 0.3, this.sfxGain, 880);
    this.playTone(880, 0.10, 'square', 0.12, 0.3, this.sfxGain, 1320);
  }
  sfxExplosion() {
    if (!this.sfxOn) return;
    this.playNoise(0.5, 0.5, 0, 400);
    this.playTone(110, 0.4, 'sawtooth', 0, 0.3, this.sfxGain, 40);
  }
  sfxHurt() {
    if (!this.sfxOn) return;
    this.playTone(220, 0.12, 'sawtooth', 0, 0.3, this.sfxGain, 110);
  }
  sfxGoal() {
    if (!this.sfxOn) return;
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => {
      this.playTone(n, 0.15, 'square', i * 0.10, 0.3, this.sfxGain);
    });
  }
  sfxClick() {
    if (!this.sfxOn) return;
    this.playTone(880, 0.03, 'square', 0, 0.15, this.sfxGain);
  }
  sfxHover() {
    if (!this.sfxOn) return;
    this.playTone(660, 0.02, 'sine', 0, 0.07, this.sfxGain);
  }
  sfxAchievement() {
    if (!this.sfxOn) return;
    const notes = [784, 988, 1319, 1568];
    notes.forEach((n, i) => {
      this.playTone(n, 0.12, 'triangle', i * 0.08, 0.3, this.sfxGain);
    });
  }
  sfxLaser() {
    if (!this.sfxOn) return;
    this.playTone(120, 0.15, 'sawtooth', 0, 0.15, this.sfxGain, 800);
  }
  sfxArrow() {
    if (!this.sfxOn) return;
    this.playNoise(0.08, 0.2, 0, 2000);
  }
  sfxShieldHit() {
    if (!this.sfxOn) return;
    this.playTone(220, 0.10, 'sine', 0, 0.25, this.sfxGain, 660);
    this.playTone(440, 0.10, 'sine', 0.02, 0.25, this.sfxGain, 1320);
  }
  sfxSlowmo() {
    if (!this.sfxOn) return;
    this.playTone(880, 0.6, 'sine', 0, 0.2, this.sfxGain, 220);
  }
  sfxCheat() {
    if (!this.sfxOn) return;
    const notes = [523, 659, 784, 1047, 1319, 1568];
    notes.forEach((n, i) => {
      this.playTone(n, 0.08, 'square', i * 0.05, 0.25, this.sfxGain);
    });
  }

  // ==================== MUSIC ====================
  // Simple chiptune: bass + lead arpeggios over a 16-step pattern
  private songs: Record<string, {
    bpm: number;
    bass: number[];
    lead: number[];
    leadType: Waveform;
    bassType: Waveform;
  }> = {
    menu: {
      bpm: 110,
      bass: [55, 0, 55, 0, 73, 0, 73, 0, 65, 0, 65, 0, 49, 0, 49, 0],
      lead: [220, 0, 277, 0, 330, 0, 277, 0, 220, 0, 330, 0, 392, 0, 330, 0],
      leadType: 'square',
      bassType: 'triangle',
    },
    game: {
      bpm: 140,
      bass: [110, 0, 110, 0, 146, 0, 146, 0, 130, 0, 130, 0, 98, 0, 98, 0],
      lead: [440, 0, 523, 587, 523, 0, 440, 392, 440, 523, 587, 0, 659, 0, 523, 0],
      leadType: 'square',
      bassType: 'sawtooth',
    },
    victory: {
      bpm: 120,
      bass: [65, 0, 65, 0, 87, 0, 87, 0, 98, 0, 98, 0, 130, 0, 130, 0],
      lead: [392, 523, 659, 784, 659, 523, 392, 523, 659, 784, 988, 784, 659, 523, 392, 0],
      leadType: 'triangle',
      bassType: 'triangle',
    },
    gameover: {
      bpm: 80,
      bass: [110, 0, 98, 0, 87, 0, 73, 0, 65, 0, 55, 0, 49, 0, 0, 0],
      lead: [220, 0, 196, 0, 175, 0, 147, 0, 131, 0, 110, 0, 98, 0, 0, 0],
      leadType: 'sawtooth',
      bassType: 'sawtooth',
    },
  };

  startMusic(song: 'menu' | 'game' | 'victory' | 'gameover' = 'menu') {
    this.init();
    if (!this.ctx || !this.musicOn) return;
    if (this.musicPlaying && this.currentSong === song) return;
    this.stopMusic();
    this.currentSong = song;
    this.musicPlaying = true;
    this.musicStep = 0;
    const s = this.songs[song];
    const stepDur = 60 / s.bpm / 2; // eighth note
    const tick = () => {
      if (!this.musicPlaying || !this.ctx || !this.musicGain) return;
      const step = this.musicStep % 16;
      const bassNote = s.bass[step];
      const leadNote = s.lead[step];
      if (bassNote > 0) {
        this.playTone(bassNote, stepDur * 0.9, s.bassType, 0, 0.18, this.musicGain);
      }
      if (leadNote > 0) {
        this.playTone(leadNote, stepDur * 0.9, s.leadType, 0, 0.10, this.musicGain);
      }
      this.musicStep++;
      this.musicTimer = window.setTimeout(tick, stepDur * 1000);
    };
    tick();
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

// Singleton
export const audio = new AudioEngine();
