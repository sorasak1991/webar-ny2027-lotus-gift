/**
 * Synthesized Web Audio API Sound Engine & Android Haptics
 * 100% self-contained (zero external MP3 links), iOS Safari & Android Chrome safe.
 */
(function (global) {
  'use strict';

  class GiftAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.muted = false;
      this.unlocked = false;
    }

    _ensureContext() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.85;
        this.masterGain.connect(this.ctx.destination);
      }
      return this.ctx;
    }

    /**
     * Must be called inside a user gesture (click/touchstart) to unlock audio on iOS/Android.
     */
    unlock() {
      const ctx = this._ensureContext();
      if (!ctx) return false;
      try {
        if (ctx.state === 'suspended') {
          ctx.resume();
        }
        // Play a 1-sample silent buffer to firmly unlock iOS Safari audio output
        const buffer = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(ctx.destination);
        src.start(0);
        this.unlocked = true;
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
        // Ignore on unsupported browsers (e.g., iOS Safari)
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
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, now, 0.03);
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
     * Soft chime helper (bell / sparkle tone)
     */
    _tone(freq, startTime, duration, options = {}) {
      const ctx = this._ensureContext();
      if (!ctx || !this.masterGain) return;

      const {
        type = 'sine',
        gain = 0.2,
        attack = 0.012,
        endFreq = null,
        filterFreq = null
      } = options;

      const osc = ctx.createOscillator();
      const env = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
      }

      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(gain, startTime + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      if (filterFreq) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(filterFreq, startTime);
        osc.connect(filter);
        filter.connect(env);
      } else {
        osc.connect(env);
      }

      env.connect(this.masterGain);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.04);
    }

    /**
     * Filtered white-noise burst for crisp gift-lid pop / confetti cannon feel
     */
    _noiseBurst(startTime, duration, { gain = 0.22, filterFreq = 1800, q = 1.2 } = {}) {
      const ctx = this._ensureContext();
      if (!ctx || !this.masterGain) return;

      const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / sampleCount, 1.5);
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
      env.connect(this.masterGain);
      src.start(startTime);
      src.stop(startTime + duration + 0.02);
    }

    playButtonClick() {
      const ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      if (ctx.state === 'suspended') ctx.resume();
      const t = ctx.currentTime;
      this._tone(880, t, 0.09, { type: 'sine', gain: 0.14, attack: 0.005 });
      this._tone(1320, t + 0.03, 0.11, { type: 'triangle', gain: 0.1, attack: 0.005 });
    }

    /**
     * Phase 1: Magical shimmer when gift box appears on card
     */
    playBoxAppear() {
      this.vibrate([25]);
      const ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      if (ctx.state === 'suspended') ctx.resume();

      const t = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]; // C5 E5 G5 C6 E6
      notes.forEach((freq, idx) => {
        const st = t + idx * 0.065;
        this._tone(freq, st, 0.42, { type: 'sine', gain: 0.16, attack: 0.01 });
        this._tone(freq * 2, st + 0.01, 0.28, { type: 'triangle', gain: 0.05, attack: 0.01 });
      });
    }

    /**
     * Phase 1: Gentle playful tick/rattle as box wobbles
     */
    playWobbleTick(step = 0) {
      this.vibrate(16);
      const ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      if (ctx.state === 'suspended') ctx.resume();

      const t = ctx.currentTime;
      const base = step % 2 === 0 ? 587.33 : 659.25; // D5 / E5
      this._tone(base, t, 0.09, { type: 'triangle', gain: 0.1, attack: 0.004, endFreq: base * 1.15 });
      this._tone(base * 2, t + 0.01, 0.07, { type: 'sine', gain: 0.045, attack: 0.004 });
    }

    /**
     * Phase 2: Box lid pop + sparkle burst + ~3.4s celebratory New Year Fanfare
     * Cleanly fades to silence before Phase 4 settles so it won't disturb the party.
     */
    playOpenFanfare() {
      this.vibrate([45, 35, 95]);
      const ctx = this._ensureContext();
      if (!ctx || this.muted) return;
      if (ctx.state === 'suspended') ctx.resume();

      const t = ctx.currentTime;

      // 1. Crisp gift-lid POP + confetti cannon burst
      this._tone(420, t, 0.14, { type: 'sine', gain: 0.34, attack: 0.004, endFreq: 88 });
      this._tone(210, t, 0.16, { type: 'triangle', gain: 0.22, attack: 0.004, endFreq: 65 });
      this._noiseBurst(t + 0.01, 0.24, { gain: 0.28, filterFreq: 2100, q: 0.9 });

      // 2. Rising golden sparkle glissando
      const sparkles = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0, 2637.02];
      sparkles.forEach((f, i) => {
        this._tone(f, t + 0.06 + i * 0.048, 0.38, {
          type: 'sine',
          gain: 0.11,
          attack: 0.008
        });
      });

      // 3. Triumphant New Year Fanfare melody (~3.4s total)
      // Notes: C5 - G4 - C5 - E5 - G5 - E5 - G5 - C6!
      const melody = [
        { f: 523.25, at: 0.16, dur: 0.22, g: 0.19 }, // C5
        { f: 392.00, at: 0.36, dur: 0.18, g: 0.16 }, // G4
        { f: 523.25, at: 0.52, dur: 0.22, g: 0.20 }, // C5
        { f: 659.25, at: 0.72, dur: 0.22, g: 0.21 }, // E5
        { f: 783.99, at: 0.94, dur: 0.32, g: 0.23 }, // G5
        { f: 659.25, at: 1.24, dur: 0.18, g: 0.19 }, // E5
        { f: 783.99, at: 1.42, dur: 0.24, g: 0.21 }, // G5
        { f: 1046.50, at: 1.66, dur: 1.55, g: 0.24 } // C6 finale!
      ];

      melody.forEach((n) => {
        const st = t + n.at;
        // Warm brassy sawtooth layer through lowpass filter
        this._tone(n.f, st, n.dur, {
          type: 'sawtooth',
          gain: n.g * 0.55,
          attack: 0.02,
          filterFreq: 2200
        });
        // Bright festive bell overtone layer
        this._tone(n.f, st, n.dur * 1.15, {
          type: 'triangle',
          gain: n.g * 0.75,
          attack: 0.01
        });
      });

      // Warm sustained C major celebratory chord under the final C6 note
      const chordStart = t + 1.66;
      const chordFreqs = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
      chordFreqs.forEach((f, idx) => {
        this._tone(f, chordStart + idx * 0.015, 1.65, {
          type: idx < 2 ? 'triangle' : 'sine',
          gain: 0.085,
          attack: 0.04,
          filterFreq: 1800
        });
      });

      // Final gentle shimmer tail at 2.15s
      [1567.98, 2093.0, 2637.02].forEach((f, i) => {
        this._tone(f, t + 2.15 + i * 0.09, 0.9, {
          type: 'sine',
          gain: 0.065,
          attack: 0.02
        });
      });
    }
  }

  global.GiftAudioEngine = GiftAudioEngine;
})(window);
