/**
 * Luxury Synthesized Web Audio API Sound & Continuous Festive Music Engine
 * Features:
 *  - Procedural Stereo Hall Reverb (ConvolverNode) for concert-hall warmth
 *  - Continuous seamless looping New Year Celesta + Warm Pad + Sleigh-Bell BGM
 *  - Crisp Champagne Pop + Harp Glissando + Orchestral Fanfare on gift reveal
 *  - Automatic pause on background tab (`visibilitychange`) & Android Haptics
 *  - 100% self-contained (zero external MP3 links), iOS Safari & Android Chrome safe
 */
(function (global) {
  'use strict';

  class GiftAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.dryBus = null;
      this.reverbBus = null;
      this.bgmBus = null;
      this.muted = false;
      this.unlocked = false;

      // Continuous BGM loop scheduler state
      this.bgmActive = false;
      this.bgmTimer = null;
      this.bgmStep = 0;
      this.bgmNextTime = 0;
      this.bgmTargetGain = 0.55;
      this.beatListeners = [];

      this._bindVisibilityHandler();
    }

    onBeat(fn) {
      if (typeof fn === 'function') {
        this.beatListeners.push(fn);
      }
    }

    _scheduleBeatNotify(atAudioTime, info) {
      if (!this.ctx || !this.beatListeners.length) return;
      const delayMs = Math.max(0, Math.round((atAudioTime - this.ctx.currentTime) * 1000));
      setTimeout(() => {
        if (!this.bgmActive) return;
        this.beatListeners.forEach((fn) => {
          try {
            fn(info);
          } catch (_) {
            // Safe guard
          }
        });
      }, delayMs);
    }

    _bindVisibilityHandler() {
      if (typeof document === 'undefined') return;
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          this.ctx.suspend().catch(() => {});
        } else if (this.unlocked && !this.muted) {
          this.ensureRunning();
        }
      });
    }

    /**
     * Ensures AudioContext is actively running (handles iOS Safari 'interrupted' state
     * after camera permission prompts or MindAR initialization) without restarting music.
     */
    ensureRunning() {
      const ctx = this._ensureContext();
      if (!ctx) return false;
      try {
        if (ctx.state !== 'running') {
          ctx.resume().catch(() => {});
        }
        if (this.bgmActive && this.bgmNextTime < ctx.currentTime - 0.12) {
          this.bgmNextTime = ctx.currentTime + 0.05;
        }
        return true;
      } catch (_) {
        return false;
      }
    }

    /**
     * Generates a lush stereo concert-hall impulse response procedurally
     */
    _createReverbImpulse(ctx, seconds = 1.9, decay = 2.6) {
      const rate = ctx.sampleRate;
      const length = Math.floor(rate * seconds);
      const impulse = ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const channel = impulse.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          const env = Math.pow(1 - i / length, decay);
          // Smooth gentle stereo diffusion
          channel[i] = (Math.random() * 2 - 1) * env * 0.6;
        }
      }
      return impulse;
    }

    _ensureContext() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        const ctx = new AudioCtx();
        this.ctx = ctx;

        // Master output bus with gentle dynamics compressor for rich luxury polish
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 4;
        comp.attack.value = 0.006;
        comp.release.value = 0.18;

        this.masterGain = ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.88;
        this.masterGain.connect(comp);
        comp.connect(ctx.destination);

        // Dry bus
        this.dryBus = ctx.createGain();
        this.dryBus.gain.value = 0.82;
        this.dryBus.connect(this.masterGain);

        // Lush stereo reverb send bus
        const convolver = ctx.createConvolver();
        convolver.buffer = this._createReverbImpulse(ctx, 1.85, 2.7);
        const reverbFilter = ctx.createBiquadFilter();
        reverbFilter.type = 'lowpass';
        reverbFilter.frequency.value = 4200;

        this.reverbBus = ctx.createGain();
        this.reverbBus.gain.value = 0.42;
        this.reverbBus.connect(convolver);
        convolver.connect(reverbFilter);
        reverbFilter.connect(this.masterGain);

        // Dedicated BGM gain bus (allows graceful ducking during Fanfare!)
        this.bgmBus = ctx.createGain();
        this.bgmBus.gain.value = this.bgmTargetGain;
        this.bgmBus.connect(this.dryBus);
        this.bgmBus.connect(this.reverbBus);
      }
      return this.ctx;
    }

    unlock() {
      const ctx = this._ensureContext();
      if (!ctx) return false;
      try {
        if (ctx.state !== 'running') {
          ctx.resume().catch(() => {});
        }
        const buffer = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(ctx.destination);
        src.start(0);
        this.unlocked = true;
        if (this.bgmActive && this.bgmNextTime < ctx.currentTime - 0.12) {
          this.bgmNextTime = ctx.currentTime + 0.05;
        }
        return true;
      } catch (_) {
        return false;
      }
    }

    vibrate(pattern) {
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(pattern);
        }
      } catch (_) {
        // Ignore on iOS Safari
      }
    }

    isMuted() {
      return this.muted;
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      if (this.masterGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.88, now, 0.04);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      if (!this.muted) {
        this.playButtonClick();
      }
      return this.muted;
    }

    /**
     * Warm crystal celesta / music-box / harp voice routed into dry + stereo reverb
     */
    _voice(freq, startTime, duration, options = {}) {
      const ctx = this._ensureContext();
      if (!ctx) return;

      const {
        type = 'sine',
        gain = 0.16,
        attack = 0.014,
        endFreq = null,
        filterFreq = 4500,
        wet = 0.55,
        bus = null,
        overtone = 0
      } = options;

      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
      }

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, startTime);

      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(gain, startTime + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(filter);
      filter.connect(env);

      if (bus) {
        env.connect(bus);
      } else {
        env.connect(this.dryBus);
        if (wet > 0) {
          const wetGain = ctx.createGain();
          wetGain.gain.value = wet;
          env.connect(wetGain);
          wetGain.connect(this.reverbBus);
        }
      }

      osc.start(startTime);
      osc.stop(startTime + duration + 0.05);

      // Optional crystalline bell harmonic overtone (2x or 3x)
      if (overtone > 0) {
        const osc2 = ctx.createOscillator();
        const env2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, startTime);
        env2.gain.setValueAtTime(0.0001, startTime);
        env2.gain.linearRampToValueAtTime(gain * overtone, startTime + 0.006);
        env2.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.48);
        osc2.connect(env2);
        env2.connect(bus || this.reverbBus);
        osc2.start(startTime);
        osc2.stop(startTime + duration * 0.55);
      }
    }

    /**
     * Delicate golden sleigh-bell / sparkle shimmer
     */
    _sleighShimmer(startTime, gain = 0.032, bus = null) {
      const ctx = this._ensureContext();
      if (!ctx) return;

      const dur = 0.16;
      const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / sampleCount, 2.2);
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(6800, startTime);
      hp.Q.setValueAtTime(2.6, startTime);

      const env = ctx.createGain();
      env.gain.setValueAtTime(gain, startTime);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

      src.connect(hp);
      hp.connect(env);
      env.connect(bus || this.reverbBus);
      src.start(startTime);
      src.stop(startTime + dur + 0.02);
    }

    /**
     * Crisp champagne cork / gift-lid pop burst
     */
    _noisePop(startTime, duration, { gain = 0.24, filterFreq = 1900, q = 1.0 } = {}) {
      const ctx = this._ensureContext();
      if (!ctx) return;

      const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / sampleCount, 1.6);
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(filterFreq, startTime);
      filter.Q.setValueAtTime(q, startTime);

      const env = ctx.createGain();
      env.gain.setValueAtTime(gain, startTime);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      src.connect(filter);
      filter.connect(env);
      env.connect(this.dryBus);
      env.connect(this.reverbBus);
      src.start(startTime);
      src.stop(startTime + duration + 0.02);
    }

    /* ======================================================================
       Continuous Luxury Festive New Year BGM Loop (8 Bars • Warm Celesta + Harp + Pad)
       ====================================================================== */
    setBGMLevel(level, rampSeconds = 0.5) {
      this.bgmTargetGain = level;
      if (this.bgmBus && this.ctx) {
        const now = this.ctx.currentTime;
        this.bgmBus.gain.cancelScheduledValues(now);
        this.bgmBus.gain.setTargetAtTime(level, now, Math.max(0.05, rampSeconds * 0.35));
      }
    }

    startBGM(level = 0.55) {
      const ctx = this._ensureContext();
      if (!ctx) return;
      if (ctx.state !== 'running') {
        ctx.resume().catch(() => {});
      }

      this.setBGMLevel(level, 0.6);
      if (this.bgmActive) {
        if (this.bgmNextTime < ctx.currentTime - 0.12) {
          this.bgmNextTime = ctx.currentTime + 0.05;
        }
        return;
      }

      this.bgmActive = true;
      this.bgmStep = 0;
      this.bgmNextTime = ctx.currentTime + 0.1;

      const beatSec = 0.46; // Graceful ~130 BPM 8th-note luxury waltz/festive groove

      // 8-bar upscale holiday progression (2 beats per chord = 16 eighth-steps per 2 bars, 32 steps total)
      const chords = [
        // Bar 1: Cmaj9
        [261.63, 329.63, 392.00, 493.88, 587.33],
        // Bar 2: Am9
        [220.00, 261.63, 329.63, 392.00, 493.88],
        // Bar 3: Fmaj9
        [174.61, 220.00, 261.63, 329.63, 392.00],
        // Bar 4: G13sus4 -> G9
        [196.00, 246.94, 293.66, 349.23, 440.00],
        // Bar 5: Em7
        [164.81, 246.94, 293.66, 392.00, 493.88],
        // Bar 6: A7add9
        [220.00, 277.18, 329.63, 392.00, 493.88],
        // Bar 7: Dm9
        [146.83, 220.00, 261.63, 329.63, 392.00],
        // Bar 8: G13 resolution
        [196.00, 246.94, 329.63, 392.00, 440.00]
      ];

      // Sparkling luxury celesta melody (32 steps = 8 bars × 4 quarter-beats)
      const melody = [
        // Bar 1 (Cmaj9)
        1046.50, 987.77, 1046.50, 1318.51,
        // Bar 2 (Am9)
        1174.66, 1046.50, 987.77, 783.99,
        // Bar 3 (Fmaj9)
        880.00, 1046.50, 1318.51, 1174.66,
        // Bar 4 (G13)
        1046.50, 987.77, 783.99, null,
        // Bar 5 (Em7)
        987.77, 1174.66, 1318.51, 1567.98,
        // Bar 6 (A7)
        1479.98, 1318.51, 1174.66, 1046.50,
        // Bar 7 (Dm9)
        1174.66, 1046.50, 880.00, 1046.50,
        // Bar 8 (G13)
        987.77, 1174.66, 1318.51, 1567.98
      ];

      const scheduleLoop = () => {
        if (!this.bgmActive || !this.ctx) return;
        if (this.ctx.state !== 'running') return;

        // Guard against drift/burst after camera init or temporary OS suspension
        if (this.bgmNextTime < this.ctx.currentTime - 0.12) {
          this.bgmNextTime = this.ctx.currentTime + 0.05;
        }

        // Schedule ~0.35s ahead for rock-solid timing on mobile Safari/Chrome
        while (this.bgmNextTime < this.ctx.currentTime + 0.35) {
          const step = this.bgmStep % 32;
          const bar = Math.floor(step / 4);
          const beatInBar = step % 4;
          const t = this.bgmNextTime;
          const chord = chords[bar];

          // On beat 0 of every bar: warm velvet pad chord + soft harp arpeggio
          if (beatInBar === 0) {
            chord.forEach((f, idx) => {
              // Warm mellow pad bed
              this._voice(f, t, beatSec * 3.9, {
                type: idx === 0 ? 'triangle' : 'sine',
                gain: idx === 0 ? 0.065 : 0.036,
                attack: 0.16,
                filterFreq: 1350,
                bus: this.bgmBus
              });
              // Soft rolled golden harp pluck
              this._voice(f * 2, t + idx * 0.045, 1.05, {
                type: 'sine',
                gain: 0.028,
                attack: 0.008,
                filterFreq: 3400,
                bus: this.bgmBus
              });
            });
          }

          // Gentle celesta / luxury music-box melody note
          const melFreq = melody[step];
          if (melFreq) {
            this._voice(melFreq, t, beatSec * 1.85, {
              type: 'sine',
              gain: 0.062,
              attack: 0.008,
              filterFreq: 4600,
              overtone: 0.28,
              bus: this.bgmBus
            });
          }

          // Subtle festive sleigh-bell sparkle on beats 1 and 3
          if (beatInBar === 1 || beatInBar === 3) {
            this._sleighShimmer(t, 0.022, this.bgmBus);
          }

          // Notify visual scene on every beat for audio-reactive shimmer & aura pulse
          this._scheduleBeatNotify(t, {
            step,
            bar,
            beatInBar,
            isDownbeat: beatInBar === 0
          });

          this.bgmNextTime += beatSec;
          this.bgmStep += 1;
        }
      };

      scheduleLoop();
      this.bgmTimer = setInterval(scheduleLoop, 120);
    }

    stopBGM() {
      this.bgmActive = false;
      if (this.bgmTimer) {
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }

    /* ======================================================================
       Interactive Luxury SFX
       ====================================================================== */
    playButtonClick() {
      const ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      const t = ctx.currentTime;
      this._voice(1046.5, t, 0.16, { type: 'sine', gain: 0.11, attack: 0.005, overtone: 0.25 });
      this._voice(1567.98, t + 0.035, 0.22, { type: 'sine', gain: 0.08, attack: 0.005 });
    }

    playPortalUnlock() {
      this.vibrate([30, 25, 45]);
      const ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      if (ctx.state !== 'running') ctx.resume().catch(() => {});

      const t = ctx.currentTime;
      // Magical ascending shimmer sweep
      this._voice(392.0, t, 0.42, { type: 'sine', gain: 0.12, attack: 0.04, endFreq: 783.99, wet: 0.7 });
      const notes = [659.25, 783.99, 987.77, 1318.51, 1567.98, 1975.53];
      notes.forEach((f, idx) => {
        this._voice(f, t + 0.05 + idx * 0.05, 0.75, {
          type: 'sine',
          gain: 0.11,
          attack: 0.008,
          overtone: 0.35
        });
      });
      this._sleighShimmer(t + 0.14, 0.055);
      this._sleighShimmer(t + 0.34, 0.042);
    }

    playBoxAppear() {
      this.vibrate([25]);
      const ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      if (ctx.state !== 'running') ctx.resume().catch(() => {});

      const t = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 987.77, 1318.51, 1567.98];
      notes.forEach((freq, idx) => {
        this._voice(freq, t + idx * 0.06, 0.65, {
          type: 'sine',
          gain: 0.13,
          attack: 0.01,
          overtone: 0.3
        });
      });
      this._sleighShimmer(t + 0.18, 0.045);
    }

    playBoxCharge(level = 1) {
      this.vibrate(level >= 2 ? [25, 20, 35] : [22]);
      const ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      if (ctx.state !== 'running') ctx.resume().catch(() => {});

      const t = ctx.currentTime;
      const roots = [587.33, 698.46, 880.0];
      const base = roots[Math.min(roots.length - 1, Math.max(0, level - 1))];
      this._voice(base, t, 0.28, { type: 'triangle', gain: 0.13, attack: 0.006, endFreq: base * 1.12, overtone: 0.3 });
      this._voice(base * 1.5, t + 0.05, 0.34, { type: 'sine', gain: 0.11, attack: 0.008, overtone: 0.3 });
      this._sleighShimmer(t + 0.03, 0.045);
    }

    playWobbleTick(step = 0) {
      this.vibrate(16);
      const ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      if (ctx.state !== 'running') ctx.resume().catch(() => {});

      const t = ctx.currentTime;
      const base = step % 2 === 0 ? 783.99 : 880.0;
      this._voice(base, t, 0.14, { type: 'triangle', gain: 0.075, attack: 0.004, endFreq: base * 1.08 });
      this._sleighShimmer(t + 0.01, 0.03);
    }

    playMysteryPeel() {
      this.vibrate([30, 25, 70]);
      const ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      if (ctx.state !== 'running') ctx.resume().catch(() => {});

      const t = ctx.currentTime;
      // Golden shimmer sweep + bright sparkling reveal chord!
      this._noisePop(t, 0.16, { gain: 0.14, filterFreq: 3800, q: 1.4 });
      const sparkleNotes = [783.99, 987.77, 1174.66, 1567.98, 2093.0];
      sparkleNotes.forEach((f, idx) => {
        this._voice(f, t + idx * 0.045, 0.9, {
          type: 'sine',
          gain: 0.12,
          attack: 0.006,
          overtone: 0.35
        });
      });
      this._sleighShimmer(t + 0.08, 0.065);
      this._sleighShimmer(t + 0.28, 0.045);
    }

    playFireworkBurst() {
      this.vibrate([18, 30, 25]);
      const ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      if (ctx.state !== 'running') ctx.resume().catch(() => {});

      const t = ctx.currentTime;
      // Soft rising whoosh
      this._voice(480, t, 0.24, { type: 'sine', gain: 0.07, attack: 0.02, endFreq: 1420, wet: 0.45 });
      // Crisp celebratory bloom pop
      this._voice(180, t + 0.22, 0.18, { type: 'sine', gain: 0.22, attack: 0.004, endFreq: 55, wet: 0.5 });
      this._noisePop(t + 0.22, 0.36, { gain: 0.18, filterFreq: 1650, q: 0.7 });
      // Sparkling crackles
      this._sleighShimmer(t + 0.27, 0.065);
      this._sleighShimmer(t + 0.39, 0.05);
      this._sleighShimmer(t + 0.52, 0.036);
      this._voice(1567.98, t + 0.26, 0.55, { type: 'sine', gain: 0.065, attack: 0.006, overtone: 0.25 });
    }

    playCameraShutter() {
      this.vibrate(20);
      const ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      if (ctx.state !== 'running') ctx.resume().catch(() => {});

      const t = ctx.currentTime;
      this._noisePop(t, 0.055, { gain: 0.2, filterFreq: 3200, q: 1.2 });
      this._noisePop(t + 0.065, 0.07, { gain: 0.15, filterFreq: 2100, q: 1.0 });
      this._voice(1318.51, t + 0.09, 0.22, { type: 'sine', gain: 0.08, attack: 0.005 });
    }

    playOpenFanfare() {
      this.vibrate([45, 35, 95]);
      const ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      if (ctx.state !== 'running') ctx.resume().catch(() => {});

      const t = ctx.currentTime;

      // Temporarily duck BGM slightly while Fanfare blooms, then swell BGM luxuriously!
      this.setBGMLevel(0.24, 0.25);
      setTimeout(() => {
        if (this.bgmActive) this.setBGMLevel(0.68, 1.1);
      }, 2500);

      // 1. Crisp champagne pop + velvet sparkle burst
      this._voice(440, t, 0.14, { type: 'sine', gain: 0.3, attack: 0.003, endFreq: 85, wet: 0.25 });
      this._noisePop(t + 0.01, 0.22, { gain: 0.22, filterFreq: 2200, q: 0.9 });

      // 2. Lush ascending golden harp glissando
      const harp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98, 1975.53, 2093.0];
      harp.forEach((f, i) => {
        this._voice(f, t + 0.05 + i * 0.042, 0.85, {
          type: 'sine',
          gain: 0.095,
          attack: 0.008,
          overtone: 0.25
        });
      });

      // 3. Classy Concert-Hall Celebration Fanfare
      const fanfare = [
        { f: 523.25, at: 0.16, dur: 0.24, g: 0.15 },
        { f: 659.25, at: 0.38, dur: 0.22, g: 0.16 },
        { f: 783.99, at: 0.58, dur: 0.30, g: 0.18 },
        { f: 1046.50, at: 0.88, dur: 1.75, g: 0.20 }
      ];

      fanfare.forEach((n) => {
        const st = t + n.at;
        this._voice(n.f, st, n.dur, {
          type: 'triangle',
          gain: n.g,
          attack: 0.018,
          filterFreq: 2800,
          overtone: 0.32
        });
        this._voice(n.f * 0.5, st, n.dur * 0.95, {
          type: 'sine',
          gain: n.g * 0.45,
          attack: 0.03,
          filterFreq: 1600
        });
      });

      // Lush Cmaj9 luxury resolution chord
      const chordStart = t + 0.88;
      [261.63, 329.63, 392.0, 493.88, 587.33, 783.99].forEach((f, idx) => {
        this._voice(f, chordStart + idx * 0.018, 2.0, {
          type: 'sine',
          gain: 0.075,
          attack: 0.05,
          filterFreq: 2200
        });
      });

      this._sleighShimmer(t + 0.88, 0.055);
      this._sleighShimmer(t + 1.35, 0.04);
    }
  }

  global.GiftAudioEngine = GiftAudioEngine;
})(window);
