console.log('[replay.js] Script loaded');

/**
 * Journey Replay
 * Animates the selected walker sweeping along the route from Hobbiton to their
 * current position, with a play/pause control and a draggable scrubber.
 *
 * Works on the 2D map (the bar is hidden in 3D mode). Drives MapRenderer's
 * lightweight setReplayPosition() each frame so the trail fills in as the
 * walker moves.
 */
const JourneyReplay = {
    // How long a full 1800-mile journey takes to replay at 1x (ms). A walker
    // who has covered less replays proportionally faster.
    fullDurationMs: 16000,

    targetMiles: 0,     // the walker's real, current progress
    currentMiles: 0,    // where the replay playhead is
    playing: false,
    rafId: null,
    lastTs: null,
    sliderMax: 1000,    // slider granularity

    els: {},

    /**
     * Wire up DOM elements and listeners. Safe to call once on load.
     */
    init() {
        this.els.bar = document.getElementById('replayBar');
        this.els.playBtn = document.getElementById('replayPlayBtn');
        this.els.slider = document.getElementById('replaySlider');
        this.els.readout = document.getElementById('replayReadout');
        if (!this.els.bar) return;

        this.els.playBtn.addEventListener('click', () => this.toggle());

        // Scrubbing pauses playback and jumps the playhead.
        this.els.slider.addEventListener('input', () => {
            this.pause();
            const frac = Number(this.els.slider.value) / this.sliderMax;
            this.currentMiles = frac * this.targetMiles;
            this.render(this.currentMiles);
        });

        this.render(this.targetMiles);
    },

    /**
     * Update the live target (the walker's real miles). Called whenever data
     * loads or the selected walker changes. Keeps the playhead pinned to live
     * unless a replay is actively in progress.
     */
    setTarget(miles) {
        const wasAtLive = !this.playing && this.currentMiles >= this.targetMiles - 0.001;
        this.targetMiles = Math.max(0, miles || 0);
        if (wasAtLive) {
            this.currentMiles = this.targetMiles;
            this.render(this.currentMiles);
        }
    },

    /** Show/hide the whole control bar (hidden in 3D mode). */
    setVisible(visible) {
        if (!this.els.bar) return;
        this.els.bar.style.display = visible ? 'flex' : 'none';
        if (!visible) this.pause();
    },

    /** Snap the playhead back to the live position (e.g. when leaving replay). */
    reset() {
        this.pause();
        this.currentMiles = this.targetMiles;
        this.render(this.currentMiles);
    },

    toggle() {
        this.playing ? this.pause() : this.play();
    },

    play() {
        if (this.targetMiles <= 0) return; // nothing to replay yet
        // Restart from the beginning if we're already at (or past) the end.
        if (this.currentMiles >= this.targetMiles - 0.001) {
            this.currentMiles = 0;
        }
        this.playing = true;
        this.lastTs = null;
        this.els.playBtn.innerHTML = '&#10073;&#10073;'; // pause glyph
        this.els.playBtn.setAttribute('aria-label', 'Pause journey replay');
        this.rafId = requestAnimationFrame((ts) => this.tick(ts));
    },

    pause() {
        this.playing = false;
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        if (this.els.playBtn) {
            this.els.playBtn.innerHTML = '&#9654;'; // play glyph
            this.els.playBtn.setAttribute('aria-label', 'Play journey replay');
        }
    },

    tick(ts) {
        if (!this.playing) return;
        if (this.lastTs === null) this.lastTs = ts;
        const dt = ts - this.lastTs;
        this.lastTs = ts;

        const pace = JourneyRoute.totalMiles / this.fullDurationMs; // miles per ms
        this.currentMiles += pace * dt;

        if (this.currentMiles >= this.targetMiles) {
            this.currentMiles = this.targetMiles;
            this.render(this.currentMiles);
            this.pause();
            return;
        }

        this.render(this.currentMiles);
        this.rafId = requestAnimationFrame((t) => this.tick(t));
    },

    /**
     * Draw the walker + trail at a given mile marker and update the scrubber
     * and readout. Pure presentation — no side effects beyond the DOM.
     */
    render(miles) {
        if (typeof MapRenderer === 'undefined') return;
        MapRenderer.setReplayPosition(miles);

        // Sync slider (guard divide-by-zero before any data loads).
        if (this.els.slider) {
            const frac = this.targetMiles > 0 ? miles / this.targetMiles : 1;
            this.els.slider.value = Math.round(frac * this.sliderMax);
        }

        // Readout: current waypoint + miles + percent of full journey.
        if (this.els.readout) {
            const wp = JourneyRoute.getCurrentWaypoint(miles);
            const pct = ((miles / JourneyRoute.totalMiles) * 100).toFixed(0);
            this.els.readout.textContent = `${wp.name} · ${miles.toFixed(0)} mi · ${pct}%`;
        }
    }
};
