(function (AD) {
  'use strict';

  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  // =========================================================================
  // DYNAMIC SCI-FI SOUNDTRACK DEFINITIONS (8-bar / 128-step compositions)
  // =========================================================================
  const TRACKS = {
    title: {
      id: 'title',
      name: '深空启航 · Aether Horizon',
      bpm: 86,
      stepsPerBar: 16,
      bars: 8,
      padCutoff: 960,
      padGain: 0.16,
      bassGain: 0.22,
      arpGain: 0.11,
      leadGain: 0.13,
      leadStyle: 'glass',
      drumGain: 0.18,
      // Dm9 -> Bbmaj7 -> Gm9 -> Asus4 -> Dm9 -> Fmaj7 -> Csus2 -> A7sus4
      chords: [
        [50, 57, 60, 64, 69],
        [46, 53, 57, 62, 65],
        [43, 50, 53, 58, 62],
        [45, 52, 57, 62, 64],
        [50, 57, 60, 64, 69],
        [41, 48, 53, 57, 64],
        [48, 55, 60, 62, 67],
        [45, 52, 55, 62, 64]
      ],
      bassRoots: [38, 34, 31, 33, 38, 29, 36, 33],
      arpSteps: [0, 2, 4, 6, 8, 10, 12, 14],
      arpPattern: [0, 2, 3, 4, 3, 2, 1, 4],
      kickSteps: [0, 10],
      snareSteps: [],
      hatSteps: [4, 12],
      // Expressive floating space melody (bars 2-7)
      leadNotes: [
        // Bar 0-1: spacious breathy intro
        { bar: 1, step: 8, note: 74, dur: 6 },
        { bar: 1, step: 14, note: 76, dur: 2 },
        // Bar 2
        { bar: 2, step: 0, note: 77, dur: 6 },
        { bar: 2, step: 6, note: 76, dur: 4 },
        { bar: 2, step: 10, note: 74, dur: 6 },
        // Bar 3
        { bar: 3, step: 0, note: 72, dur: 6 },
        { bar: 3, step: 8, note: 69, dur: 8 },
        // Bar 4
        { bar: 4, step: 0, note: 74, dur: 4 },
        { bar: 4, step: 4, note: 77, dur: 4 },
        { bar: 4, step: 8, note: 81, dur: 6 },
        { bar: 4, step: 14, note: 79, dur: 2 },
        // Bar 5
        { bar: 5, step: 0, note: 77, dur: 6 },
        { bar: 5, step: 6, note: 76, dur: 4 },
        { bar: 5, step: 10, note: 72, dur: 6 },
        // Bar 6
        { bar: 6, step: 0, note: 74, dur: 6 },
        { bar: 6, step: 6, note: 76, dur: 4 },
        { bar: 6, step: 10, note: 79, dur: 6 },
        // Bar 7
        { bar: 7, step: 0, note: 76, dur: 8 },
        { bar: 7, step: 8, note: 74, dur: 6 }
      ]
    },

    map: {
      id: 'map',
      name: '星图漫游 · Starlight Drift',
      bpm: 96,
      stepsPerBar: 16,
      bars: 8,
      padCutoff: 1050,
      padGain: 0.135,
      bassGain: 0.21,
      arpGain: 0.125,
      leadGain: 0.125,
      leadStyle: 'glass',
      drumGain: 0.22,
      // Am9 -> Fmaj7 -> Cmaj7 -> Em7 -> Dm9 -> Fmaj7 -> G6 -> E7sus4
      chords: [
        [45, 52, 55, 59, 64],
        [41, 48, 52, 57, 60],
        [48, 55, 59, 64, 67],
        [40, 47, 50, 55, 59],
        [50, 57, 60, 64, 69],
        [41, 48, 53, 57, 64],
        [43, 50, 55, 59, 64],
        [40, 47, 52, 57, 59]
      ],
      bassRoots: [33, 29, 36, 28, 38, 29, 31, 28],
      bassPattern: [0, 3, 6, 8, 11, 14],
      arpSteps: [0, 2, 4, 6, 8, 10, 12, 14],
      arpPattern: [0, 1, 3, 4, 2, 4, 3, 1],
      kickSteps: [0, 6, 10],
      snareSteps: [8],
      hatSteps: [2, 4, 6, 10, 12, 14],
      leadNotes: [
        { bar: 0, step: 0, note: 76, dur: 4 },
        { bar: 0, step: 6, note: 72, dur: 4 },
        { bar: 0, step: 10, note: 74, dur: 6 },
        { bar: 1, step: 0, note: 72, dur: 6 },
        { bar: 1, step: 8, note: 69, dur: 6 },
        { bar: 2, step: 0, note: 76, dur: 4 },
        { bar: 2, step: 4, note: 79, dur: 4 },
        { bar: 2, step: 8, note: 76, dur: 6 },
        { bar: 3, step: 0, note: 74, dur: 6 },
        { bar: 3, step: 8, note: 71, dur: 6 },
        { bar: 4, step: 0, note: 77, dur: 4 },
        { bar: 4, step: 4, note: 76, dur: 4 },
        { bar: 4, step: 8, note: 74, dur: 4 },
        { bar: 4, step: 12, note: 72, dur: 4 },
        { bar: 5, step: 0, note: 76, dur: 6 },
        { bar: 5, step: 8, note: 72, dur: 6 },
        { bar: 6, step: 0, note: 74, dur: 6 },
        { bar: 6, step: 6, note: 76, dur: 4 },
        { bar: 6, step: 10, note: 79, dur: 6 },
        { bar: 7, step: 0, note: 76, dur: 10 }
      ]
    },

    combat: {
      id: 'combat',
      name: '超频交火 · Hyperdrive Clash',
      bpm: 122,
      stepsPerBar: 16,
      bars: 8,
      padCutoff: 1250,
      padGain: 0.12,
      bassGain: 0.27,
      arpGain: 0.115,
      leadGain: 0.15,
      leadStyle: 'synth',
      drumGain: 0.34,
      // Em -> C -> G -> D -> Em -> C -> Am -> B7
      chords: [
        [52, 55, 59, 64],
        [48, 52, 55, 60],
        [43, 47, 50, 55],
        [50, 54, 57, 62],
        [52, 55, 59, 64],
        [48, 52, 55, 60],
        [45, 48, 52, 57],
        [47, 51, 54, 59]
      ],
      bassRoots: [40, 36, 31, 38, 40, 36, 33, 35],
      // Driving synthwave 16th-note groove
      bassRolling: [0, 2, 4, 6, 8, 10, 12, 14, 15],
      arpSteps: [0, 2, 4, 6, 8, 10, 12, 14],
      arpPattern: [0, 1, 2, 3, 2, 1, 3, 2],
      kickSteps: [0, 4, 8, 10, 12],
      snareSteps: [4, 12],
      hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
      openHatSteps: [6, 14],
      leadNotes: [
        // A section (Bars 0-3): crisp tactical combat hook
        { bar: 0, step: 0, note: 76, dur: 3 },
        { bar: 0, step: 4, note: 79, dur: 2 },
        { bar: 0, step: 6, note: 78, dur: 2 },
        { bar: 0, step: 8, note: 76, dur: 4 },
        { bar: 0, step: 12, note: 71, dur: 4 },

        { bar: 1, step: 0, note: 72, dur: 3 },
        { bar: 1, step: 4, note: 76, dur: 2 },
        { bar: 1, step: 6, note: 74, dur: 2 },
        { bar: 1, step: 8, note: 72, dur: 6 },

        { bar: 2, step: 0, note: 74, dur: 3 },
        { bar: 2, step: 4, note: 79, dur: 3 },
        { bar: 2, step: 8, note: 78, dur: 4 },
        { bar: 2, step: 12, note: 74, dur: 4 },

        { bar: 3, step: 0, note: 78, dur: 6 },
        { bar: 3, step: 8, note: 76, dur: 3 },
        { bar: 3, step: 12, note: 74, dur: 4 },

        // B section (Bars 4-7): soaring chorus lift
        { bar: 4, step: 0, note: 83, dur: 3 },
        { bar: 4, step: 4, note: 81, dur: 2 },
        { bar: 4, step: 6, note: 79, dur: 2 },
        { bar: 4, step: 8, note: 76, dur: 4 },
        { bar: 4, step: 12, note: 79, dur: 4 },

        { bar: 5, step: 0, note: 84, dur: 4 },
        { bar: 5, step: 4, note: 83, dur: 2 },
        { bar: 5, step: 6, note: 79, dur: 2 },
        { bar: 5, step: 8, note: 76, dur: 6 },

        { bar: 6, step: 0, note: 81, dur: 3 },
        { bar: 6, step: 4, note: 79, dur: 2 },
        { bar: 6, step: 6, note: 76, dur: 2 },
        { bar: 6, step: 8, note: 74, dur: 4 },
        { bar: 6, step: 12, note: 76, dur: 4 },

        { bar: 7, step: 0, note: 78, dur: 6 },
        { bar: 7, step: 6, note: 81, dur: 2 },
        { bar: 7, step: 8, note: 83, dur: 6 }
      ]
    },

    boss: {
      id: 'boss',
      name: '星渊主宰 · Sovereign of the Abyss',
      bpm: 132,
      stepsPerBar: 16,
      bars: 8,
      padCutoff: 1450,
      padGain: 0.145,
      bassGain: 0.30,
      arpGain: 0.125,
      leadGain: 0.165,
      leadStyle: 'synth',
      drumGain: 0.38,
      hasBrass: true,
      // Epic D Harmonic Minor Boss Progression: Dm -> Bb -> Gm -> A7 -> Dm -> C -> Bb -> A7
      chords: [
        [50, 53, 57, 62],
        [46, 50, 53, 58],
        [43, 46, 50, 55],
        [45, 49, 52, 57],
        [50, 53, 57, 62],
        [48, 52, 55, 60],
        [46, 50, 53, 58],
        [45, 49, 55, 57]
      ],
      bassRoots: [38, 34, 31, 33, 38, 36, 34, 33],
      bassRolling: [0, 1, 2, 4, 6, 8, 9, 10, 12, 14, 15],
      arpSteps: [0, 2, 4, 6, 8, 10, 12, 14],
      arpPattern: [0, 2, 3, 1, 3, 2, 0, 3],
      kickSteps: [0, 3, 4, 8, 10, 12, 14],
      snareSteps: [4, 12],
      hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
      openHatSteps: [6, 14],
      leadNotes: [
        { bar: 0, step: 0, note: 74, dur: 4 },
        { bar: 0, step: 4, note: 77, dur: 2 },
        { bar: 0, step: 6, note: 76, dur: 2 },
        { bar: 0, step: 8, note: 74, dur: 4 },
        { bar: 0, step: 12, note: 73, dur: 4 },

        { bar: 1, step: 0, note: 74, dur: 6 },
        { bar: 1, step: 6, note: 77, dur: 2 },
        { bar: 1, step: 8, note: 81, dur: 6 },

        { bar: 2, step: 0, note: 79, dur: 4 },
        { bar: 2, step: 4, note: 77, dur: 2 },
        { bar: 2, step: 6, note: 74, dur: 2 },
        { bar: 2, step: 8, note: 70, dur: 4 },
        { bar: 2, step: 12, note: 74, dur: 4 },

        { bar: 3, step: 0, note: 73, dur: 6 },
        { bar: 3, step: 6, note: 76, dur: 2 },
        { bar: 3, step: 8, note: 81, dur: 6 },

        { bar: 4, step: 0, note: 86, dur: 4 },
        { bar: 4, step: 4, note: 84, dur: 2 },
        { bar: 4, step: 6, note: 81, dur: 2 },
        { bar: 4, step: 8, note: 77, dur: 4 },
        { bar: 4, step: 12, note: 81, dur: 4 },

        { bar: 5, step: 0, note: 84, dur: 4 },
        { bar: 5, step: 4, note: 82, dur: 2 },
        { bar: 5, step: 6, note: 79, dur: 2 },
        { bar: 5, step: 8, note: 76, dur: 6 },

        { bar: 6, step: 0, note: 82, dur: 4 },
        { bar: 6, step: 4, note: 81, dur: 2 },
        { bar: 6, step: 6, note: 77, dur: 2 },
        { bar: 6, step: 8, note: 74, dur: 4 },
        { bar: 6, step: 12, note: 77, dur: 4 },

        { bar: 7, step: 0, note: 81, dur: 6 },
        { bar: 7, step: 6, note: 85, dur: 2 },
        { bar: 7, step: 8, note: 88, dur: 8 }
      ]
    },

    victory: {
      id: 'victory',
      name: '星海凯旋 · Nova Triumph',
      bpm: 100,
      stepsPerBar: 16,
      bars: 4,
      padCutoff: 1350,
      padGain: 0.16,
      bassGain: 0.20,
      arpGain: 0.13,
      leadGain: 0.145,
      leadStyle: 'glass',
      drumGain: 0.20,
      // Fmaj7 -> G6 -> Em7 -> Am9 (uplifting heroic resolution)
      chords: [
        [53, 57, 60, 64, 67],
        [55, 59, 62, 64, 69],
        [52, 55, 59, 62, 67],
        [57, 60, 64, 67, 71]
      ],
      bassRoots: [41, 43, 40, 45],
      arpSteps: [0, 2, 4, 6, 8, 10, 12, 14],
      arpPattern: [0, 1, 2, 3, 4, 3, 2, 4],
      kickSteps: [0, 8],
      snareSteps: [],
      hatSteps: [4, 12],
      leadNotes: [
        { bar: 0, step: 0, note: 76, dur: 4 },
        { bar: 0, step: 4, note: 79, dur: 4 },
        { bar: 0, step: 8, note: 81, dur: 8 },
        { bar: 1, step: 0, note: 83, dur: 6 },
        { bar: 1, step: 6, note: 81, dur: 4 },
        { bar: 1, step: 10, note: 79, dur: 6 },
        { bar: 2, step: 0, note: 76, dur: 6 },
        { bar: 2, step: 6, note: 79, dur: 4 },
        { bar: 2, step: 10, note: 83, dur: 6 },
        { bar: 3, step: 0, note: 84, dur: 12 }
      ]
    },

    defeat: {
      id: 'defeat',
      name: '深空挽歌 · Adrift in Stardust',
      bpm: 72,
      stepsPerBar: 16,
      bars: 4,
      padCutoff: 680,
      padGain: 0.15,
      bassGain: 0.16,
      arpGain: 0.08,
      leadGain: 0.11,
      leadStyle: 'glass',
      drumGain: 0,
      chords: [
        [50, 53, 57, 62],
        [48, 52, 55, 60],
        [46, 50, 53, 58],
        [45, 50, 52, 57]
      ],
      bassRoots: [38, 36, 34, 33],
      arpSteps: [0, 6, 12],
      arpPattern: [0, 2, 3],
      kickSteps: [],
      snareSteps: [],
      hatSteps: [],
      leadNotes: [
        { bar: 0, step: 0, note: 74, dur: 8 },
        { bar: 0, step: 8, note: 72, dur: 8 },
        { bar: 1, step: 0, note: 69, dur: 12 },
        { bar: 2, step: 0, note: 70, dur: 8 },
        { bar: 2, step: 8, note: 69, dur: 8 },
        { bar: 3, step: 0, note: 64, dur: 14 }
      ]
    }
  };

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.bgmBus = null;
      this.bgmFadeGain = null;
      this.sfxBus = null;
      this.reverbSend = null;
      this.delaySend = null;
      this.bgmRevGate = null;
      this.bgmDelGate = null;
      this.sfxRevGate = null;
      this.sfxDelGate = null;
      this.whiteNoiseBuf = null;
      this.pinkNoiseBuf = null;

      this.muted = false;
      this.bgmMuted = false;
      this.sfxMuted = false;
      this.bgmVolume = 0.62;
      this.sfxVolume = 0.84;
      this.volume = 0.84; // backward compat alias

      // Dynamic BGM scheduler state
      this.currentTrackId = null;
      this.desiredTrackId = 'title';
      this.actNumber = 1;
      this.intensity = 0; // 0 = normal, 1 = elite / omega boost
      this._stepIndex = 0;
      this._nextStepTime = 0;
      this._timerId = null;
      this._isPlayingBgm = false;
      this._bgSuspended = false;
      this._duckTimeout = null;
      this._unlockBound = false;

      this._loadPrefs();
      this._bindBrowserLifecycle();
    }

    _loadPrefs() {
      try {
        const legacyMuted = localStorage.getItem('aether_deck_muted');
        const bgmM = localStorage.getItem('aether_deck_bgm_muted');
        const sfxM = localStorage.getItem('aether_deck_sfx_muted');
        const bgmV = parseFloat(localStorage.getItem('aether_deck_bgm_vol'));
        const sfxV = parseFloat(localStorage.getItem('aether_deck_sfx_vol'));

        if (bgmM !== null) this.bgmMuted = bgmM === '1';
        else if (legacyMuted === '1') this.bgmMuted = true;

        if (sfxM !== null) this.sfxMuted = sfxM === '1';
        else if (legacyMuted === '1') this.sfxMuted = true;

        if (!isNaN(bgmV)) this.bgmVolume = clamp(bgmV, 0, 1);
        if (!isNaN(sfxV)) this.sfxVolume = clamp(sfxV, 0, 1);
        this.muted = this.bgmMuted && this.sfxMuted;
      } catch (e) {}
    }

    _savePrefs() {
      this.muted = this.bgmMuted && this.sfxMuted;
      try {
        localStorage.setItem('aether_deck_muted', this.muted ? '1' : '0');
        localStorage.setItem('aether_deck_bgm_muted', this.bgmMuted ? '1' : '0');
        localStorage.setItem('aether_deck_sfx_muted', this.sfxMuted ? '1' : '0');
        localStorage.setItem('aether_deck_bgm_vol', String(Math.round(this.bgmVolume * 100) / 100));
        localStorage.setItem('aether_deck_sfx_vol', String(Math.round(this.sfxVolume * 100) / 100));
      } catch (e) {}
    }

    _bindBrowserLifecycle() {
      if (typeof window === 'undefined' || typeof document === 'undefined' || this._unlockBound) return;
      this._unlockBound = true;

      const unlock = () => {
        if (this.bgmMuted && this.sfxMuted) return;
        const ctx = this.ensure();
        if (!ctx) return;
        if (ctx.state === 'suspended') {
          ctx.resume().then(() => {
            if (!this.bgmMuted && !this._isPlayingBgm && this.desiredTrackId) {
              this.setTrack(this.desiredTrackId, this.actNumber, this.intensity);
            }
          }).catch(() => {});
        } else if (!this.bgmMuted && !this._isPlayingBgm && this.desiredTrackId) {
          this.setTrack(this.desiredTrackId, this.actNumber, this.intensity);
        }
      };

      ['pointerdown', 'touchstart', 'mousedown', 'keydown'].forEach(evt => {
        window.addEventListener(evt, unlock, { passive: true });
      });
      // WeChat WebView early audio unlock hook (safe no-op elsewhere)
      document.addEventListener('WeixinJSBridgeReady', unlock, false);

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          this.suspendForBackground();
        } else {
          this.resumeFromBackground();
        }
      });
      window.addEventListener('pagehide', () => this.suspendForBackground());
    }

    ensure() {
      if (this.bgmMuted && this.sfxMuted) return null;
      if (typeof window === 'undefined') return null;
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        try {
          this.ctx = new Ctx();
          this._buildGraph();
        } catch (e) {
          return null;
        }
      }
      if (this.ctx.state === 'suspended' && !this._bgSuspended) {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    _buildGraph() {
      const ctx = this.ctx;

      // Master high-shelf warmth (prevents harsh mobile speaker piercing highs)
      const warmth = ctx.createBiquadFilter();
      warmth.type = 'highshelf';
      warmth.frequency.value = 6200;
      warmth.gain.value = -2.8;

      // Master bus compressor (glues BGM + SFX cleanly with zero clipping)
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4.2;
      comp.attack.value = 0.006;
      comp.release.value = 0.18;

      const master = ctx.createGain();
      master.gain.value = 0.88;

      warmth.connect(comp);
      comp.connect(master);
      master.connect(ctx.destination);

      this.compressor = comp;
      this.masterGain = master;
      this._busInput = warmth;

      // BGM Sub-Bus (volume + crossfade/ducking)
      this.bgmFadeGain = ctx.createGain();
      this.bgmFadeGain.gain.value = 1.0;
      this.bgmBus = ctx.createGain();
      this.bgmBus.gain.value = this.bgmMuted ? 0 : this.bgmVolume * 0.85;
      this.bgmFadeGain.connect(this.bgmBus);
      this.bgmBus.connect(this._busInput);

      // SFX Sub-Bus
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = this.sfxMuted ? 0 : this.sfxVolume * 0.92;
      this.sfxBus.connect(this._busInput);

      // Shared Pre-generated Noise Buffers (Zero GC stutter on mobile!)
      this.whiteNoiseBuf = this._createNoiseBuffer(1.2, false);
      this.pinkNoiseBuf = this._createNoiseBuffer(1.2, true);

      // Lush Cosmic Space Hall Reverb (procedural warm stereo IR)
      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 1.0;
      try {
        const convolver = ctx.createConvolver();
        convolver.buffer = this._createReverbIR(2.15, 2.7);
        const revHp = ctx.createBiquadFilter();
        revHp.type = 'highpass';
        revHp.frequency.value = 210;
        const revLp = ctx.createBiquadFilter();
        revLp.type = 'lowpass';
        revLp.frequency.value = 3600;
        const revRet = ctx.createGain();
        revRet.gain.value = 0.34;

        this.reverbSend.connect(convolver);
        convolver.connect(revHp);
        revHp.connect(revLp);
        revLp.connect(revRet);
        revRet.connect(this._busInput);
      } catch (e) {}

      // Cosmic Stereo Feedback Delay (for arps, space bells, leads & buffs)
      this.delaySend = ctx.createGain();
      this.delaySend.gain.value = 1.0;
      try {
        const dL = ctx.createDelay(1.0);
        const dR = ctx.createDelay(1.0);
        dL.delayTime.value = 0.36;
        dR.delayTime.value = 0.54;
        const fb = ctx.createGain();
        fb.gain.value = 0.26;
        const dFilter = ctx.createBiquadFilter();
        dFilter.type = 'bandpass';
        dFilter.frequency.value = 1550;
        dFilter.Q.value = 0.85;
        const dRet = ctx.createGain();
        dRet.gain.value = 0.22;

        this.delaySend.connect(dFilter);
        dFilter.connect(dL);
        dL.connect(dR);
        dR.connect(fb);
        fb.connect(dFilter);
        dL.connect(dRet);
        dR.connect(dRet);
        dRet.connect(this._busInput);
      } catch (e) {}
      // Separate Wet Send Gates so BGM and SFX volumes/mutes scale their own reverb & delay cleanly
      this.bgmRevGate = ctx.createGain();
      this.bgmDelGate = ctx.createGain();
      this.sfxRevGate = ctx.createGain();
      this.sfxDelGate = ctx.createGain();
      const bgmInit = this.bgmMuted ? 0 : this.bgmVolume * 0.85;
      const sfxInit = this.sfxMuted ? 0 : this.sfxVolume * 0.92;
      this.bgmRevGate.gain.value = bgmInit;
      this.bgmDelGate.gain.value = bgmInit;
      this.sfxRevGate.gain.value = sfxInit;
      this.sfxDelGate.gain.value = sfxInit;
      this.bgmRevGate.connect(this.reverbSend);
      this.bgmDelGate.connect(this.delaySend);
      this.sfxRevGate.connect(this.reverbSend);
      this.sfxDelGate.connect(this.delaySend);
    }

    _createNoiseBuffer(durationSec, pink) {
      const ctx = this.ctx;
      const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
      const buf = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buf.getChannelData(0);
      if (!pink) {
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      } else {
        // Paul Kellet pink noise filter for rich, non-harsh explosions & sweeps
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = clamp((b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11, -1, 1);
          b6 = white * 0.115926;
        }
      }
      return buf;
    }

    _createReverbIR(seconds, decay) {
      const ctx = this.ctx;
      const rate = ctx.sampleRate;
      const len = Math.floor(rate * seconds);
      const preDelay = Math.floor(rate * 0.018);
      const ir = ctx.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        let lp = 0;
        for (let i = preDelay; i < len; i++) {
          const t = (i - preDelay) / (len - preDelay);
          const env = Math.pow(1 - t, decay) * Math.min(1, (i - preDelay) / (rate * 0.03));
          const raw = Math.random() * 2 - 1;
          lp = lp * 0.72 + raw * 0.28; // warm velvet hall damping
          d[i] = lp * env;
        }
      }
      return ir;
    }

    // === PUBLIC CONTROLS (Backward compatible + Independent BGM/SFX) ===
    _applyBusGains(rampSec = 0.12) {
      if (!this.ctx || !this.bgmBus || !this.sfxBus) return;
      const now = this.ctx.currentTime;
      const bgmVal = this.bgmMuted ? 0 : Math.max(0.0001, this.bgmVolume * 0.85);
      const sfxVal = this.sfxMuted ? 0 : Math.max(0.0001, this.sfxVolume * 0.92);
      const setSmooth = (node, val, tau) => {
        if (!node) return;
        try {
          node.gain.cancelScheduledValues(now);
          node.gain.setTargetAtTime(val, now, tau);
        } catch (e) {
          node.gain.value = val;
        }
      };
      setSmooth(this.bgmBus, bgmVal, rampSec);
      setSmooth(this.bgmRevGate, bgmVal, rampSec);
      setSmooth(this.bgmDelGate, bgmVal, rampSec);
      setSmooth(this.sfxBus, sfxVal, 0.04);
      setSmooth(this.sfxRevGate, sfxVal, 0.04);
      setSmooth(this.sfxDelGate, sfxVal, 0.04);
    }

    toggleMute() {
      const next = !(this.bgmMuted && this.sfxMuted);
      this.bgmMuted = next;
      this.sfxMuted = next;
      this._savePrefs();
      if (next) {
        this._stopScheduler();
        this._applyBusGains(0.08);
      } else {
        const ctx = this.ensure();
        this._applyBusGains(0.15);
        if (ctx && this.desiredTrackId) {
          this.setTrack(this.desiredTrackId, this.actNumber, this.intensity);
        }
      }
      return this.muted;
    }

    toggleBgm() {
      this.bgmMuted = !this.bgmMuted;
      this._savePrefs();
      if (this.bgmMuted) {
        this._stopScheduler();
        this._applyBusGains(0.08);
      } else {
        const ctx = this.ensure();
        this._applyBusGains(0.16);
        if (ctx && this.desiredTrackId) {
          this.setTrack(this.desiredTrackId, this.actNumber, this.intensity);
        }
      }
      return this.bgmMuted;
    }

    toggleSfx() {
      this.sfxMuted = !this.sfxMuted;
      this._savePrefs();
      if (!this.sfxMuted) this.ensure();
      this._applyBusGains(0.05);
      if (!this.sfxMuted) this.play('click');
      return this.sfxMuted;
    }

    setBgmVolume(val) {
      this.bgmVolume = clamp(parseFloat(val) || 0, 0, 1);
      if (this.bgmVolume > 0.01 && this.bgmMuted) {
        this.bgmMuted = false;
        this.ensure();
        if (this.desiredTrackId && !this._isPlayingBgm) {
          this.setTrack(this.desiredTrackId, this.actNumber, this.intensity);
        }
      } else if (this.bgmVolume <= 0.01) {
        this.bgmMuted = true;
        this._stopScheduler();
      }
      this._savePrefs();
      this._applyBusGains(0.06);
    }

    setSfxVolume(val) {
      this.sfxVolume = clamp(parseFloat(val) || 0, 0, 1);
      this.volume = this.sfxVolume;
      if (this.sfxVolume > 0.01 && this.sfxMuted) {
        this.sfxMuted = false;
        this.ensure();
      } else if (this.sfxVolume <= 0.01) {
        this.sfxMuted = true;
      }
      this._savePrefs();
      this._applyBusGains(0.04);
    }

    getCurrentTrackLabel() {
      const id = this.currentTrackId || this.desiredTrackId || 'title';
      const t = TRACKS[id] || TRACKS.title;
      return t.name;
    }

    suspendForBackground() {
      this._bgSuspended = true;
      this._stopScheduler();
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }

    resumeFromBackground() {
      this._bgSuspended = false;
      if (this.bgmMuted && this.sfxMuted) return;
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().then(() => {
          if (!this.bgmMuted && this.desiredTrackId) {
            this._startScheduler();
          }
        }).catch(() => {});
      } else if (this.ctx && !this.bgmMuted && this.desiredTrackId && !this._isPlayingBgm) {
        this._startScheduler();
      }
    }

    // Duck BGM briefly during epic ultimate / boss clear stingers
    _duckBgm(amount = 0.55, holdMs = 550) {
      if (!this.ctx || !this.bgmFadeGain || this.bgmMuted) return;
      const now = this.ctx.currentTime;
      clearTimeout(this._duckTimeout);
      try {
        this.bgmFadeGain.gain.cancelScheduledValues(now);
        this.bgmFadeGain.gain.setTargetAtTime(amount, now, 0.04);
        this._duckTimeout = setTimeout(() => {
          if (!this.ctx || !this.bgmFadeGain) return;
          this.bgmFadeGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.22);
        }, holdMs);
      } catch (e) {}
    }

    // === DYNAMIC SCENE SYNCHRONIZATION ===
    syncScene(screen, run, combat) {
      const act = (run && run.act) ? run.act : 1;
      let target = 'title';
      let intensity = 0;

      if (screen === 'title') {
        target = 'title';
      } else if (screen === 'combat' && combat) {
        const nt = combat.node ? combat.node.type : 'combat';
        if (nt === 'boss') {
          target = 'boss';
          intensity = act >= 4 ? 1 : 0;
        } else {
          target = 'combat';
          intensity = nt === 'elite' ? 1 : 0;
        }
      } else if (screen === 'victory' || screen === 'act_clear') {
        target = 'victory';
      } else if (screen === 'defeat') {
        target = 'defeat';
      } else {
        // map, shop, rest, event, reward
        target = 'map';
      }

      this.setTrack(target, act, intensity);
    }

    setTrack(trackId, actNum = 1, intensity = 0) {
      if (!TRACKS[trackId]) trackId = 'title';
      const changed = (this.currentTrackId !== trackId) || (this.actNumber !== actNum) || (this.intensity !== intensity);
      this.desiredTrackId = trackId;
      this.actNumber = actNum || 1;
      this.intensity = intensity || 0;

      if (this.bgmMuted) {
        this._stopScheduler();
        return;
      }

      if (!this.ctx) {
        // Wait for first user gesture to unlock AudioContext cleanly
        return;
      }

      if (!changed && this._isPlayingBgm) return;

      const isNewTrack = this.currentTrackId !== trackId;
      this.currentTrackId = trackId;

      if (isNewTrack && this.bgmFadeGain) {
        // Smooth cinematic crossfade into new musical mood
        const now = this.ctx.currentTime;
        try {
          this.bgmFadeGain.gain.cancelScheduledValues(now);
          this.bgmFadeGain.gain.setValueAtTime(0.08, now);
          this.bgmFadeGain.gain.linearRampToValueAtTime(1.0, now + 0.75);
        } catch (e) {}
        this._stepIndex = 0;
      }

      if (!this._isPlayingBgm) {
        this._startScheduler();
      }
    }

    _startScheduler() {
      if (this._isPlayingBgm || this.bgmMuted || !this.ctx) return;
      if (!this.currentTrackId) this.currentTrackId = this.desiredTrackId || 'title';
      this._isPlayingBgm = true;
      this._nextStepTime = this.ctx.currentTime + 0.08;
      this._timerId = setInterval(() => this._schedulerTick(), 45);
    }

    _stopScheduler() {
      this._isPlayingBgm = false;
      if (this._timerId) {
        clearInterval(this._timerId);
        this._timerId = null;
      }
    }

    _getTranspose() {
      // Subtle modal shift per Act so each sector feels musically distinct!
      if (this.currentTrackId === 'map') {
        const shifts = { 1: 0, 2: 2, 3: -2, 4: -1 };
        return shifts[this.actNumber] || 0;
      }
      if (this.currentTrackId === 'combat') {
        const shifts = { 1: 0, 2: 2, 3: -2, 4: 0 };
        return shifts[this.actNumber] || 0;
      }
      if (this.currentTrackId === 'boss') {
        const shifts = { 1: 0, 2: 1, 3: -1, 4: 0 };
        return shifts[this.actNumber] || 0;
      }
      return 0;
    }

    _schedulerTick() {
      if (!this._isPlayingBgm || this.bgmMuted || !this.ctx || this.ctx.state !== 'running') return;
      const track = TRACKS[this.currentTrackId] || TRACKS.title;
      const bpm = track.bpm + (track.id === 'boss' && this.intensity ? 6 : (track.id === 'combat' && this.intensity ? 4 : 0));
      const stepDur = (60 / bpm) / 4; // 16th note duration
      const now = this.ctx.currentTime;

      // Guard against browser timer throttling / wake-from-sleep burst
      if (this._nextStepTime < now - 0.35) {
        this._nextStepTime = now + 0.06;
      }

      const lookAhead = 0.16;
      while (this._nextStepTime < now + lookAhead) {
        this._scheduleStep(track, this._stepIndex, this._nextStepTime, stepDur);
        this._stepIndex = (this._stepIndex + 1) % (track.bars * track.stepsPerBar);
        this._nextStepTime += stepDur;
      }
    }

    _scheduleStep(track, globalStep, time, stepDur) {
      const bar = Math.floor(globalStep / track.stepsPerBar);
      const step = globalStep % track.stepsPerBar;
      const shift = this._getTranspose();
      const chord = track.chords[bar % track.chords.length];
      const rootMidi = track.bassRoots[bar % track.bassRoots.length] + shift;

      // 1. Lush Space Pad on every bar downbeat
      if (step === 0) {
        const padFreqs = chord.map(n => midiToFreq(n + shift));
        const barDur = stepDur * track.stepsPerBar;
        this._synthPad(padFreqs, time, barDur * 1.08, track.padGain, track.padCutoff);

        // Act 4 Omega Boss angelic high choir shimmer pad
        if (track.id === 'boss' && this.intensity) {
          const choirFreqs = [chord[0] + 12 + shift, chord[2] + 12 + shift, chord[3] + 12 + shift].map(midiToFreq);
          this._synthPad(choirFreqs, time, barDur * 1.05, 0.065, 1950);
        }

        // Boss Cinematic Low Brass Swell on bar 0 & 4
        if (track.hasBrass && (bar === 0 || bar === 4 || bar === 6)) {
          this._synthBrass(midiToFreq(rootMidi), time, barDur * 0.72, 0.22);
        }
      }

      // 2. Warm Punchy Synth Bassline
      if (track.bassRolling) {
        if (track.bassRolling.indexOf(step) !== -1) {
          // Subtle octave bounce on upbeat steps for pro Synthwave groove
          const octBump = (step === 6 || step === 14 || step === 15) ? 12 : 0;
          const accent = (step === 0 || step === 8) ? 1.0 : 0.76;
          this._synthBass(midiToFreq(rootMidi + octBump), time, stepDur * 1.65, track.bassGain * accent, octBump ? 1350 : 950);
        }
      } else if (track.bassPattern) {
        if (track.bassPattern.indexOf(step) !== -1) {
          const octBump = (step === 14) ? 12 : 0;
          this._synthBass(midiToFreq(rootMidi + octBump), time, stepDur * 2.4, track.bassGain * (step === 0 ? 1.0 : 0.78), 720);
        }
      } else if (step === 0 || step === 8) {
        // Deep cinematic sustained sub-bass (title / victory / defeat)
        this._synthBass(midiToFreq(rootMidi), time, stepDur * 7.6, track.bassGain * (step === 0 ? 1.0 : 0.75), 480);
      }

      // 3. Crystalline Space Arpeggiator
      const arpIdx = track.arpSteps ? track.arpSteps.indexOf(step) : -1;
      if (arpIdx !== -1) {
        const pat = track.arpPattern[arpIdx % track.arpPattern.length];
        const arpMidi = chord[pat % chord.length] + 12 + shift;
        const vel = (step % 4 === 0) ? 1.0 : 0.72;
        this._synthArp(midiToFreq(arpMidi), time, stepDur * 2.2, track.arpGain * vel);
      } else if (this.intensity && track.id === 'combat' && step % 2 === 1) {
        // Elite combat: adds urgent 16th shimmering off-beat pulse!
        const arpMidi = chord[(step >> 1) % chord.length] + 24 + shift;
        this._synthArp(midiToFreq(arpMidi), time, stepDur * 1.1, track.arpGain * 0.42);
      }

      // 4. Expressive Lead Melody
      if (track.leadNotes) {
        for (let i = 0; i < track.leadNotes.length; i++) {
          const ln = track.leadNotes[i];
          if (ln.bar === bar && ln.step === step) {
            this._synthLead(
              midiToFreq(ln.note + shift),
              time,
              stepDur * ln.dur * 0.94,
              track.leadGain,
              track.leadStyle || 'glass'
            );
          }
        }
      }

      // 5. Modern Electronic / Cinematic Drums
      if (track.drumGain > 0) {
        const dg = track.drumGain;
        if (track.kickSteps && track.kickSteps.indexOf(step) !== -1) {
          this._synthKick(time, dg * 1.05, track.id === 'boss' ? 1.25 : 1.0);
        }
        if (track.snareSteps && track.snareSteps.indexOf(step) !== -1) {
          this._synthSnare(time, dg * 0.78);
        }
        if (track.hatSteps && track.hatSteps.indexOf(step) !== -1) {
          const isOpen = track.openHatSteps && track.openHatSteps.indexOf(step) !== -1;
          this._synthHat(time, dg * (isOpen ? 0.34 : 0.22), isOpen);
        }
        // Cinematic tom fill on final bar turnaround (bar 7, steps 12-15)
        if ((track.id === 'combat' || track.id === 'boss') && bar === track.bars - 1) {
          if (step === 12) this._synthTom(time, 145, dg * 0.65);
          if (step === 14) this._synthTom(time, 118, dg * 0.72);
          if (step === 15) this._synthTom(time, 94, dg * 0.80);
        }
      }
    }

    // =========================================================================
    // WARM SYNTHESIZER INSTRUMENTS (BGM)
    // =========================================================================
    _synthPad(freqs, time, dur, gainVal, cutoff = 1000) {
      const ctx = this.ctx;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.7;
      filter.frequency.setValueAtTime(cutoff * 0.55, time);
      filter.frequency.linearRampToValueAtTime(cutoff, time + dur * 0.42);
      filter.frequency.linearRampToValueAtTime(cutoff * 0.65, time + dur);

      const env = ctx.createGain();
      const atk = Math.min(0.45, dur * 0.25);
      const rel = Math.min(0.75, dur * 0.35);
      const peak = gainVal / Math.sqrt(Math.max(1, freqs.length));
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(peak, time + atk);
      env.gain.setValueAtTime(peak * 0.88, time + Math.max(atk, dur - rel));
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.12);

      // Dry + Rich Space Reverb Send
      const revAmt = ctx.createGain();
      revAmt.gain.value = 0.65;
      filter.connect(env);
      env.connect(this.bgmFadeGain);
      env.connect(revAmt);
      revAmt.connect(this.bgmRevGate || this.reverbSend);

      for (let i = 0; i < freqs.length; i++) {
        const f = freqs[i];
        // Detuned warm saw pair + soft triangle body (limit to 4 voices for crisp mobile CPU)
        if (i >= 4) break;
        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        o1.type = 'sawtooth';
        o2.type = 'triangle';
        o1.frequency.setValueAtTime(f, time);
        o2.frequency.setValueAtTime(f, time);
        o1.detune.setValueAtTime(-6 + i * 2, time);
        o2.detune.setValueAtTime(7 - i * 1.5, time);
        o1.connect(filter);
        o2.connect(filter);
        o1.start(time);
        o2.start(time);
        o1.stop(time + dur + 0.16);
        o2.stop(time + dur + 0.16);
      }
    }

    _synthBass(freq, time, dur, gainVal, bright = 900) {
      const ctx = this.ctx;
      // Layer 1: Pure deep sub sine (clean punch on phone speakers & headphones)
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(freq, time);
      const subG = ctx.createGain();
      subG.gain.setValueAtTime(0.0001, time);
      subG.gain.linearRampToValueAtTime(gainVal * 0.72, time + 0.012);
      subG.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      sub.connect(subG);
      subG.connect(this.bgmFadeGain);
      sub.start(time);
      sub.stop(time + dur + 0.03);

      // Layer 2: Filtered resonant analog sawtooth pluck
      const saw = ctx.createOscillator();
      saw.type = 'sawtooth';
      saw.frequency.setValueAtTime(freq, time);
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.Q.value = 2.4;
      lpf.frequency.setValueAtTime(bright, time);
      lpf.frequency.exponentialRampToValueAtTime(165, time + Math.min(0.16, dur * 0.6));

      const sawG = ctx.createGain();
      sawG.gain.setValueAtTime(0.0001, time);
      sawG.gain.linearRampToValueAtTime(gainVal * 0.48, time + 0.008);
      sawG.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      saw.connect(lpf);
      lpf.connect(sawG);
      sawG.connect(this.bgmFadeGain);
      saw.start(time);
      saw.stop(time + dur + 0.03);
    }

    _synthArp(freq, time, dur, gainVal) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);

      // Gentle bell-like harmonic shimmer
      const shimmer = ctx.createOscillator();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(freq * 2, time);
      const shimG = ctx.createGain();
      shimG.gain.value = 0.24;

      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(Math.min(5200, freq * 5), time);
      lpf.frequency.exponentialRampToValueAtTime(Math.max(520, freq * 1.4), time + dur);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(gainVal, time + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      const delSend = ctx.createGain();
      delSend.gain.value = 0.42;
      const revSend = ctx.createGain();
      revSend.gain.value = 0.36;

      osc.connect(lpf);
      shimmer.connect(shimG);
      shimG.connect(lpf);
      lpf.connect(env);
      env.connect(this.bgmFadeGain);
      env.connect(delSend);
      delSend.connect(this.bgmDelGate || this.delaySend);
      env.connect(revSend);
      revSend.connect(this.bgmRevGate || this.reverbSend);

      osc.start(time);
      shimmer.start(time);
      osc.stop(time + dur + 0.04);
      shimmer.stop(time + dur + 0.04);
    }

    _synthLead(freq, time, dur, gainVal, style) {
      const ctx = this.ctx;
      const env = ctx.createGain();
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';

      if (style === 'glass') {
        // Warm FM Stellar Piano / Crystal Harp Lead
        const carrier = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const modG = ctx.createGain();
        carrier.type = 'triangle';
        carrier.frequency.setValueAtTime(freq, time);
        mod.type = 'sine';
        mod.frequency.setValueAtTime(freq * 2, time);
        modG.gain.setValueAtTime(freq * 0.45, time);
        modG.gain.exponentialRampToValueAtTime(1.0, time + Math.min(0.45, dur * 0.7));

        mod.connect(modG);
        modG.connect(carrier.frequency);

        lpf.frequency.setValueAtTime(3400, time);
        lpf.frequency.exponentialRampToValueAtTime(1100, time + dur);

        env.gain.setValueAtTime(0.0001, time);
        env.gain.linearRampToValueAtTime(gainVal, time + 0.018);
        env.gain.exponentialRampToValueAtTime(gainVal * 0.35, time + dur * 0.55);
        env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.14);

        carrier.connect(lpf);
        carrier.start(time);
        mod.start(time);
        carrier.stop(time + dur + 0.18);
        mod.stop(time + dur + 0.18);
      } else {
        // Singing Heroic Sci-Fi Synth Lead (detuned dual saw + subtle vibrato)
        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        o1.type = 'sawtooth';
        o2.type = 'triangle';
        o1.frequency.setValueAtTime(freq, time);
        o2.frequency.setValueAtTime(freq, time);
        o1.detune.setValueAtTime(-7, time);
        o2.detune.setValueAtTime(7, time);

        // Gentle vibrato for expressive sustain
        const vib = ctx.createOscillator();
        const vibG = ctx.createGain();
        vib.frequency.value = 5.4;
        vibG.gain.setValueAtTime(0.0, time);
        vibG.gain.linearRampToValueAtTime(6.5, time + Math.min(0.25, dur * 0.5));
        vib.connect(vibG);
        vibG.connect(o1.detune);
        vibG.connect(o2.detune);

        lpf.Q.value = 1.6;
        lpf.frequency.setValueAtTime(2900, time);
        lpf.frequency.exponentialRampToValueAtTime(1350, time + dur);

        env.gain.setValueAtTime(0.0001, time);
        env.gain.linearRampToValueAtTime(gainVal * 0.88, time + 0.025);
        env.gain.setValueAtTime(gainVal * 0.72, time + Math.max(0.03, dur - 0.08));
        env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.1);

        o1.connect(lpf);
        o2.connect(lpf);
        o1.start(time);
        o2.start(time);
        vib.start(time);
        o1.stop(time + dur + 0.14);
        o2.stop(time + dur + 0.14);
        vib.stop(time + dur + 0.14);
      }

      const delS = ctx.createGain();
      delS.gain.value = 0.45;
      const revS = ctx.createGain();
      revS.gain.value = 0.48;

      lpf.connect(env);
      env.connect(this.bgmFadeGain);
      env.connect(delS);
      delS.connect(this.bgmDelGate || this.delaySend);
      env.connect(revS);
      revS.connect(this.bgmRevGate || this.reverbSend);
    }

    _synthBrass(freq, time, dur, gainVal) {
      const ctx = this.ctx;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 1.8;
      filter.frequency.setValueAtTime(180, time);
      filter.frequency.exponentialRampToValueAtTime(1250, time + 0.22);
      filter.frequency.exponentialRampToValueAtTime(290, time + dur);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(gainVal, time + 0.09);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.1);

      const revS = ctx.createGain();
      revS.gain.value = 0.52;
      filter.connect(env);
      env.connect(this.bgmFadeGain);
      env.connect(revS);
      revS.connect(this.bgmRevGate || this.reverbSend);

      [-10, 0, 11].forEach(det => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, time);
        osc.detune.setValueAtTime(det, time);
        osc.connect(filter);
        osc.start(time);
        osc.stop(time + dur + 0.14);
      });
    }

    _synthKick(time, gainVal, punch = 1.0) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(142 * punch, time);
      osc.frequency.exponentialRampToValueAtTime(52, time + 0.045);
      osc.frequency.exponentialRampToValueAtTime(34, time + 0.19);

      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal, time);
      g.gain.exponentialRampToValueAtTime(0.0008, time + 0.22);

      osc.connect(g);
      g.connect(this.bgmFadeGain);
      osc.start(time);
      osc.stop(time + 0.24);
    }

    _synthSnare(time, gainVal) {
      const ctx = this.ctx;
      // Snare drum body
      const body = ctx.createOscillator();
      body.type = 'triangle';
      body.frequency.setValueAtTime(210, time);
      body.frequency.exponentialRampToValueAtTime(128, time + 0.08);
      const bG = ctx.createGain();
      bG.gain.setValueAtTime(gainVal * 0.55, time);
      bG.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
      body.connect(bG);
      bG.connect(this.bgmFadeGain);
      body.start(time);
      body.stop(time + 0.12);

      // Filtered crisp snare wire noise
      if (this.whiteNoiseBuf) {
        const src = ctx.createBufferSource();
        src.buffer = this.whiteNoiseBuf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1150;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 5400;
        const nG = ctx.createGain();
        nG.gain.setValueAtTime(gainVal * 0.65, time);
        nG.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

        const revS = ctx.createGain();
        revS.gain.value = 0.22;

        src.connect(hp);
        hp.connect(lp);
        lp.connect(nG);
        nG.connect(this.bgmFadeGain);
        nG.connect(revS);
        revS.connect(this.bgmRevGate || this.reverbSend);
        src.start(time, Math.random() * 0.5, 0.17);
      }
    }

    _synthHat(time, gainVal, open = false) {
      const ctx = this.ctx;
      if (!this.whiteNoiseBuf) return;
      const src = ctx.createBufferSource();
      src.buffer = this.whiteNoiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 7200;
      const dur = open ? 0.14 : 0.042;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal, time);
      g.gain.exponentialRampToValueAtTime(0.0005, time + dur);

      src.connect(hp);
      hp.connect(g);
      g.connect(this.bgmFadeGain);
      src.start(time, Math.random() * 0.6, dur + 0.02);
    }

    _synthTom(time, freq, gainVal) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 1.45, time);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, time + 0.16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.20);
      const revS = ctx.createGain();
      revS.gain.value = 0.25;
      osc.connect(g);
      g.connect(this.bgmFadeGain);
      g.connect(revS);
      revS.connect(this.bgmRevGate || this.reverbSend);
      osc.start(time);
      osc.stop(time + 0.22);
    }

    // =========================================================================
    // LAYERED CINEMATIC SCI-FI SFX (No more harsh 8-bit "diu~ pa~"!)
    // =========================================================================
    _sfxNoise(now, dur, type, freqStart, freqEnd, Q, gainVal, usePink = true, revAmt = 0.15) {
      const ctx = this.ctx;
      const buf = usePink ? this.pinkNoiseBuf : this.whiteNoiseBuf;
      if (!buf) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.Q.value = Q;
      filter.frequency.setValueAtTime(freqStart, now);
      if (freqEnd && freqEnd !== freqStart) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
      }

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.012, dur * 0.15));
      g.gain.exponentialRampToValueAtTime(0.0006, now + dur);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxBus);

      if (revAmt > 0 && (this.sfxRevGate || this.reverbSend)) {
        const r = ctx.createGain();
        r.gain.value = revAmt;
        g.connect(r);
        r.connect(this.sfxRevGate || this.reverbSend);
      }

      src.start(now, Math.random() * 0.45, dur + 0.03);
    }

    _sfxTone(now, wave, fStart, fEnd, dur, gainVal, lpFreq = 4500, revAmt = 0.12, delayAmt = 0) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(fStart, now);
      if (fEnd && fEnd !== fStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(22, fEnd), now + dur);
      }

      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(lpFreq, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.01, dur * 0.15));
      g.gain.exponentialRampToValueAtTime(0.0006, now + dur);

      osc.connect(lpf);
      lpf.connect(g);
      g.connect(this.sfxBus);

      if (revAmt > 0 && (this.sfxRevGate || this.reverbSend)) {
        const r = ctx.createGain();
        r.gain.value = revAmt;
        g.connect(r);
        r.connect(this.sfxRevGate || this.reverbSend);
      }
      if (delayAmt > 0 && (this.sfxDelGate || this.delaySend)) {
        const d = ctx.createGain();
        d.gain.value = delayAmt;
        g.connect(d);
        d.connect(this.sfxDelGate || this.delaySend);
      }

      osc.start(now);
      osc.stop(now + dur + 0.03);
    }

    play(name) {
      if (this.sfxMuted) return;
      const ctx = this.ensure();
      if (!ctx || !this.sfxBus) return;
      const now = ctx.currentTime;
      // Subtle ±3.5% pitch randomization so combos sound organic and alive
      const jit = 0.965 + Math.random() * 0.07;

      switch (name) {
        case 'hover': {
          // Soft holographic glass tick
          this._sfxTone(now, 'sine', 920 * jit, 1180 * jit, 0.038, 0.045, 2800, 0.08);
          break;
        }
        case 'click': {
          // Tactile starship console mechanical switch
          this._sfxNoise(now, 0.025, 'bandpass', 2400, 1400, 1.8, 0.10, false, 0.05);
          this._sfxTone(now, 'triangle', 580 * jit, 320 * jit, 0.055, 0.14, 2400, 0.08);
          break;
        }
        case 'draw': {
          // Silky holographic card swoosh + crystalline glint
          this._sfxNoise(now, 0.09, 'bandpass', 1400, 3600, 1.4, 0.14, true, 0.12);
          this._sfxTone(now + 0.015, 'sine', 520 * jit, 860 * jit, 0.075, 0.07, 3200, 0.16);
          break;
        }
        case 'laser': {
          // Layered Plasma Particle Cannon (Punchy sub kick + resonant plasma sweep, NOT "diu~")
          this._sfxTone(now, 'sine', 165 * jit, 48, 0.14, 0.28, 800, 0.08);
          this._sfxTone(now, 'sawtooth', 760 * jit, 210 * jit, 0.14, 0.14, 2400, 0.18, 0.12);
          this._sfxNoise(now, 0.11, 'bandpass', 3200 * jit, 850, 2.2, 0.16, true, 0.16);
          break;
        }
        case 'slash': {
          // High-energy photonic blade slice (metallic harmonic + air shear)
          this._sfxNoise(now, 0.13, 'bandpass', 4200 * jit, 1100, 1.5, 0.24, false, 0.20);
          this._sfxTone(now, 'triangle', 1280 * jit, 380 * jit, 0.12, 0.15, 3600, 0.22);
          this._sfxTone(now + 0.02, 'sine', 210 * jit, 78, 0.10, 0.18, 900, 0.08);
          break;
        }
        case 'heavy': {
          // Orbital Railgun / Fusion Impact (Cinema sub-drop + filtered rumble + steel crack)
          this._sfxTone(now, 'sine', 155, 32, 0.36, 0.42, 600, 0.14);
          this._sfxTone(now, 'sawtooth', 260 * jit, 58, 0.28, 0.22, 1100, 0.22);
          this._sfxNoise(now, 0.32, 'lowpass', 1800, 240, 1.2, 0.36, true, 0.28);
          break;
        }
        case 'shield': {
          // Hexagonal Energy Forcefield Deployment (warm harmonic bloom)
          [392, 587.33, 783.99].forEach((f, i) => {
            this._sfxTone(now + i * 0.032, 'triangle', f * jit, f * 1.03 * jit, 0.26, 0.12, 2600, 0.30, 0.15);
          });
          this._sfxTone(now, 'sine', 196, 293.66, 0.22, 0.15, 900, 0.20);
          break;
        }
        case 'blockHit': {
          // Crystalline Energy Shield Deflection (clean metallic chime + damped thud)
          this._sfxTone(now, 'triangle', 640 * jit, 980 * jit, 0.11, 0.16, 3200, 0.26);
          this._sfxTone(now, 'sine', 1280 * jit, 1420 * jit, 0.09, 0.09, 4200, 0.24);
          this._sfxTone(now, 'sine', 180, 95, 0.08, 0.15, 600, 0.06);
          break;
        }
        case 'hit': {
          // Hull Armor Impact (deep solid thump + metallic crunch)
          this._sfxTone(now, 'sine', 140 * jit, 42, 0.18, 0.34, 700, 0.10);
          this._sfxNoise(now, 0.15, 'lowpass', 1450, 320, 1.3, 0.28, true, 0.18);
          break;
        }
        case 'buff': {
          // Tactical Overclock Shimmer (airy maj9 chord sweep)
          [440, 554.37, 659.25, 880].forEach((f, i) => {
            this._sfxTone(now + i * 0.045, 'triangle', f, f * 1.01, 0.30, 0.12, 3200, 0.32, 0.25);
          });
          break;
        }
        case 'heal': {
          // Nanobot Restoration Harp Bloom
          [523.25, 659.25, 783.99, 1046.5, 1174.66].forEach((f, i) => {
            this._sfxTone(now + i * 0.055, 'sine', f, f, 0.36, 0.11, 3600, 0.38, 0.28);
          });
          break;
        }
        case 'burn': {
          // Plasma Thermal Ignition (warm roaring sweep + crackle)
          this._sfxNoise(now, 0.24, 'bandpass', 650, 2200, 1.2, 0.24, true, 0.22);
          this._sfxTone(now, 'sawtooth', 240 * jit, 92, 0.22, 0.15, 1200, 0.16);
          break;
        }
        case 'resonance': {
          // Starlight Resonance Burst (deep sub bloom + sparkling harmonic chord)
          this._sfxTone(now, 'sine', 130.81, 65.41, 0.35, 0.26, 700, 0.20);
          [523.25, 659.25, 783.99, 987.77, 1318.5].forEach((f, i) => {
            this._sfxTone(now + i * 0.036, 'triangle', f, f * 1.005, 0.48, 0.13, 3800, 0.38, 0.32);
          });
          break;
        }
        case 'ultimate': {
          // Flagship 10-Kill Ultimate Release (Cinematic rise + Bass Drop + Celestial Chord)
          this._duckBgm(0.42, 950);
          this._sfxNoise(now, 0.18, 'bandpass', 420, 3600, 1.6, 0.24, true, 0.30);
          this._sfxTone(now + 0.10, 'sine', 180, 30, 0.58, 0.48, 550, 0.25);
          this._sfxNoise(now + 0.10, 0.48, 'lowpass', 2400, 220, 1.0, 0.38, true, 0.35);
          [293.66, 440, 587.33, 739.99, 880, 1174.66].forEach((f, i) => {
            this._sfxTone(now + 0.11 + i * 0.032, 'triangle', f, f * 1.01, 0.72, 0.13, 3800, 0.45, 0.36);
          });
          break;
        }
        case 'explode': {
          // Starship Core Detonation (Layered shockwave + rolling low-end collapse)
          this._sfxTone(now, 'sine', 145, 26, 0.52, 0.45, 500, 0.22);
          this._sfxNoise(now, 0.55, 'lowpass', 2200, 160, 0.9, 0.42, true, 0.34);
          this._sfxTone(now + 0.03, 'sawtooth', 180, 38, 0.34, 0.18, 850, 0.20);
          break;
        }
        case 'error': {
          // Soft warm low-pass tactical rejection pulse (gentle, never harsh)
          this._sfxTone(now, 'triangle', 220, 196, 0.09, 0.15, 900, 0.08);
          this._sfxTone(now + 0.08, 'triangle', 174.61, 146.83, 0.12, 0.15, 850, 0.08);
          break;
        }
        case 'victory': {
          // Warm Orchestral Synth Fanfare
          this._duckBgm(0.55, 850);
          [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
            this._sfxTone(now + i * 0.085, 'triangle', f, f, 0.62, 0.15, 3600, 0.42, 0.30);
          });
          this._sfxTone(now + 0.34, 'sine', 220, 220, 0.68, 0.20, 900, 0.30);
          break;
        }
        case 'defeat': {
          // Solemn Space Elegy Descent
          this._duckBgm(0.5, 900);
          [329.63, 293.66, 261.63, 220].forEach((f, i) => {
            this._sfxTone(now + i * 0.16, 'triangle', f, f * 0.985, 0.55, 0.14, 1400, 0.40, 0.22);
          });
          break;
        }
        // === 5-CLASS EXCLUSIVE SIGNATURE SFX (v12) ===
        case 'aegis_star': {
          // Crystalline Hyper-Orbit Star Blade Shimmer
          this._sfxTone(now, 'triangle', 660 * jit, 1320 * jit, 0.16, 0.15, 4200, 0.34, 0.26);
          this._sfxTone(now + 0.04, 'sine', 987.77 * jit, 1480 * jit, 0.22, 0.12, 4600, 0.36, 0.28);
          this._sfxNoise(now, 0.12, 'bandpass', 3600, 1400, 1.8, 0.16, false, 0.22);
          break;
        }
        case 'bastion_ram': {
          // Heavy Hex-Shield Wall Kinetic Slam + Crystalline Resonance
          this._sfxTone(now, 'sine', 150 * jit, 38, 0.32, 0.40, 620, 0.18);
          this._sfxNoise(now, 0.24, 'lowpass', 1750, 260, 1.3, 0.34, true, 0.24);
          this._sfxTone(now + 0.02, 'triangle', 493.88 * jit, 739.99 * jit, 0.24, 0.13, 2800, 0.30, 0.14);
          break;
        }
        case 'spectre_exec': {
          // Cinema "Issen" Shadow Execution Draw + Sub-Bass Snap
          this._sfxNoise(now, 0.18, 'bandpass', 5200 * jit, 920, 2.2, 0.28, false, 0.28);
          this._sfxTone(now, 'triangle', 1760 * jit, 420 * jit, 0.16, 0.16, 4400, 0.32, 0.20);
          this._sfxTone(now + 0.03, 'sine', 160, 34, 0.26, 0.36, 650, 0.18);
          break;
        }
        case 'nexus_chrono': {
          // Psionic Time-Warp Deep Fold + Emerald Harmonic Bloom
          this._sfxTone(now, 'sine', 240, 68, 0.44, 0.30, 900, 0.32);
          [523.25, 659.25, 783.99, 1174.66].forEach((f, i) => {
            this._sfxTone(now + i * 0.04, 'sine', f, f * 0.992, 0.42, 0.11, 3600, 0.40, 0.32);
          });
          break;
        }
        case 'nexus_drone': {
          // Multi-Pod Autonomous Wingman Synchronized Pulse Volley
          [0, 0.045, 0.09].forEach((off, i) => {
            this._sfxTone(now + off, 'triangle', (840 + i * 110) * jit, (360 + i * 50) * jit, 0.09, 0.12, 3200, 0.18, 0.14);
          });
          this._sfxTone(now, 'sine', 175 * jit, 72, 0.11, 0.18, 800, 0.08);
          break;
        }
      }
    }
  }

  AD.Audio = new SoundEngine();
})(window.AD = window.AD || {});
