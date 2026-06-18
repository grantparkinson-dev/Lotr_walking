console.log('[audio.js] Script loaded');

/**
 * AmbientAudio
 * A gentle, evolving ambient drone generated entirely with the Web Audio API —
 * no audio file, so nothing copyrighted ships with the app. A slow low-pass
 * sweep over a soft minor-ish chord gives a "wandering through Middle-earth"
 * mood. Must be started from a user gesture (the toggle button click).
 *
 * To use a real track instead, set AmbientAudio.trackUrl to an audio file and
 * it will play that on a loop instead of the synth.
 */
const AmbientAudio = {
    ctx: null,
    master: null,
    voices: [],
    lfo: null,
    audioEl: null,
    trackUrl: null, // set to a file path to use a recorded loop instead
    playing: false,

    toggle() {
        if (this.playing) this.stop(); else this.start();
        return this.playing;
    },

    start() {
        if (this.trackUrl) { this._startFile(); this.playing = true; return; }
        const ctx = this._ensureCtx();
        if (!ctx) { console.warn('[audio] Web Audio API not supported'); return; }
        // Flush any graph still lingering from a recent stop so rapid toggling
        // can't stack overlapping oscillators.
        this._teardown();
        this._startSynth(ctx);
        this.playing = true;
    },

    stop() {
        if (this.audioEl) this.audioEl.pause();
        // Guard against double-stop (no live graph, or already fading out).
        if (this.ctx && this.master && !this._stopping) {
            this._stopping = true;
            const now = this.ctx.currentTime;
            this.master.gain.cancelScheduledValues(now);
            this.master.gain.setValueAtTime(this.master.gain.value, now);
            this.master.gain.linearRampToValueAtTime(0.0001, now + 1.2);
            this._stopTimer = setTimeout(() => this._teardown(), 1300);
        }
        this.playing = false;
    },

    /** Immediately stop & disconnect the current graph; cancels a pending fade. */
    _teardown() {
        if (this._stopTimer) { clearTimeout(this._stopTimer); this._stopTimer = null; }
        this.voices.forEach(v => {
            try { v.osc.stop(); } catch (e) {}
            try { v.osc.disconnect(); } catch (e) {}
        });
        if (this.lfo) { try { this.lfo.stop(); } catch (e) {} }
        if (this.master) { try { this.master.disconnect(); } catch (e) {} }
        this.voices = [];
        this.lfo = null;
        this.master = null;
        this._stopping = false;
    },

    _ensureCtx() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null; // browser without Web Audio support
            this.ctx = new AC();
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return this.ctx;
    },

    _startSynth(ctx) {
        const master = ctx.createGain();
        master.gain.value = 0.0001;
        master.connect(ctx.destination);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 500;
        filter.Q.value = 4;
        filter.connect(master);

        // A soft, open chord (A minor-ish) for a wistful, wandering feel.
        const freqs = [110, 164.81, 220, 329.63];
        this.voices = freqs.map((f, i) => {
            const osc = ctx.createOscillator();
            osc.type = i % 2 === 0 ? 'triangle' : 'sine';
            osc.frequency.value = f;
            osc.detune.value = (i - 1.5) * 4; // slight detune = warmth
            const g = ctx.createGain();
            g.gain.value = 0.18 / freqs.length;
            osc.connect(g);
            g.connect(filter);
            osc.start();
            return { osc, gain: g };
        });

        // Slow filter sweep so the texture keeps moving.
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.05;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 320;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();

        this.master = master;
        this.lfo = lfo;

        // Fade in.
        const now = ctx.currentTime;
        master.gain.linearRampToValueAtTime(0.5, now + 3);
    },

    _startFile() {
        if (!this.audioEl) {
            this.audioEl = new Audio(this.trackUrl);
            this.audioEl.loop = true;
            this.audioEl.volume = 0.5;
        }
        this.audioEl.play().catch(() => {});
    }
};
