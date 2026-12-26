(function (AD) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.volume = 0.42;
      try {
        const saved = localStorage.getItem('aether_deck_muted');
        if (saved === '1') this.muted = true;
      } catch (e) {}
    }

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        this.ctx = new Ctx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      try { localStorage.setItem('aether_deck_muted', this.muted ? '1' : '0'); } catch (e) {}
      return this.muted;
    }

    _gain(val = 0.25) {
      const g = this.ctx.createGain();
      g.gain.value = val * this.volume;
      g.connect(this.ctx.destination);
      return g;
    }

    _noise(duration, filterFreq = 1200, gainVal = 0.18) {
      const ctx = this.ctx;
      const sampleCount = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 1.1;

      const gain = ctx.createGain();
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(gainVal * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + duration);
    }

    play(name) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;

      switch (name) {
        case 'hover': {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(680, now);
          osc.frequency.exponentialRampToValueAtTime(920, now + 0.04);
          g.gain.setValueAtTime(0.05 * this.volume, now);
          g.gain.exponentialRampToValueAtTime(0.0005, now + 0.045);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(now); osc.stop(now + 0.05);
          break;
        }
        case 'click': {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(520, now);
          osc.frequency.exponentialRampToValueAtTime(280, now + 0.06);
          g.gain.setValueAtTime(0.16 * this.volume, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(now); osc.stop(now + 0.07);
          break;
        }
        case 'draw': {
          this._noise(0.07, 2600, 0.14);
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(320, now);
          osc.frequency.exponentialRampToValueAtTime(640, now + 0.07);
          g.gain.setValueAtTime(0.06 * this.volume, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(now); osc.stop(now + 0.08);
          break;
        }
        case 'laser': {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(980, now);
          osc.frequency.exponentialRampToValueAtTime(190, now + 0.16);
          g.gain.setValueAtTime(0.22 * this.volume, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(now); osc.stop(now + 0.18);
          break;
        }
        case 'slash': {
          this._noise(0.11, 3400, 0.22);
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(1400, now);
          osc.frequency.exponentialRampToValueAtTime(320, now + 0.11);
          g.gain.setValueAtTime(0.18 * this.volume, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(now); osc.stop(now + 0.13);
          break;
        }
        case 'heavy': {
          this._noise(0.28, 420, 0.36);
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(220, now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.32);
          g.gain.setValueAtTime(0.32 * this.volume, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(now); osc.stop(now + 0.35);
          break;
        }
        case 'shield': {
          [440, 660, 880].forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + i * 0.035);
            g.gain.setValueAtTime(0.12 * this.volume, now + i * 0.035);
            g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.035 + 0.18);
            osc.connect(g); g.connect(ctx.destination);
            osc.start(now + i * 0.035); osc.stop(now + i * 0.035 + 0.2);
          });
          break;
        }
        case 'blockHit': {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(580, now);
          osc.frequency.exponentialRampToValueAtTime(980, now + 0.08);
          g.gain.setValueAtTime(0.13 * this.volume, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(now); osc.stop(now + 0.1);
          break;
        }
        case 'hit': {
          this._noise(0.14, 650, 0.28);
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(150, now);
          osc.frequency.exponentialRampToValueAtTime(55, now + 0.15);
          g.gain.setValueAtTime(0.24 * this.volume, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(now); osc.stop(now + 0.17);
          break;
        }
        case 'buff': {
          [330, 440, 554.37, 659.25].forEach((f, i) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, now + i * 0.045);
            g.gain.setValueAtTime(0.14 * this.volume, now + i * 0.045);
            g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.22);
            osc.connect(g); g.connect(ctx.destination);
            osc.start(now + i * 0.045); osc.stop(now + i * 0.045 + 0.24);
          });
          break;
        }
        case 'heal': {
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, now + i * 0.055);
            g.gain.setValueAtTime(0.13 * this.volume, now + i * 0.055);
            g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.28);
            osc.connect(g); g.connect(ctx.destination);
            osc.start(now + i * 0.055); osc.stop(now + i * 0.055 + 0.3);
          });
          break;
        }
        case 'burn': {
          this._noise(0.18, 1800, 0.22);
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(360, now);
          osc.frequency.exponentialRampToValueAtTime(140, now + 0.18);
          g.gain.setValueAtTime(0.14 * this.volume, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(now); osc.stop(now + 0.2);
          break;
        }
        case 'resonance': {
          [523.25, 659.25, 783.99, 987.77, 1318.5].forEach((f, i) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, now + i * 0.04);
            g.gain.setValueAtTime(0.16 * this.volume, now + i * 0.04);
            g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.42);
            osc.connect(g); g.connect(ctx.destination);
            osc.start(now + i * 0.04); osc.stop(now + i * 0.04 + 0.45);
          });
          break;
        }
        case 'explode': {
          this._noise(0.45, 320, 0.42);
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(130, now);
          osc.frequency.exponentialRampToValueAtTime(28, now + 0.45);
          g.gain.setValueAtTime(0.35 * this.volume, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(now); osc.stop(now + 0.5);
          break;
        }
        case 'error': {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(180, now);
          osc.frequency.setValueAtTime(140, now + 0.07);
          g.gain.setValueAtTime(0.14 * this.volume, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(now); osc.stop(now + 0.17);
          break;
        }
        case 'victory': {
          [440, 554.37, 659.25, 880].forEach((f, i) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, now + i * 0.09);
            g.gain.setValueAtTime(0.18 * this.volume, now + i * 0.09);
            g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.45);
            osc.connect(g); g.connect(ctx.destination);
            osc.start(now + i * 0.09); osc.stop(now + i * 0.09 + 0.48);
          });
          break;
        }
        case 'defeat': {
          [320, 260, 200, 140].forEach((f, i) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(f, now + i * 0.14);
            g.gain.setValueAtTime(0.16 * this.volume, now + i * 0.14);
            g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.35);
            osc.connect(g); g.connect(ctx.destination);
            osc.start(now + i * 0.14); osc.stop(now + i * 0.14 + 0.38);
          });
          break;
        }
      }
    }
  }

  AD.Audio = new SoundEngine();
})(window.AD = window.AD || {});
