console.log('[app.js] Script loaded');

/**
 * Walk to Mordor - Main Application
 * Ties together all modules and manages UI state
 */

const App = {
    walkers: [],
    allWalkers: [], // Both walkers for 3D view
    isLoading: true,
    is3DMode: false,
    map3dInitialized: false,

    // Loading quotes
    loadingQuotes: [
        '"Not all those who wander are lost."',
        '"Even the smallest person can change the course of the future."',
        '"All we have to decide is what to do with the time that is given us."',
        '"There is some good in this world, and it\'s worth fighting for."',
        '"The road goes ever on and on."',
        '"Faithless is he that says farewell when the road darkens."',
    ],
    loadingQuoteIndex: 0,

    // Fun distance comparisons (sorted by distance)
    distanceComparisons: [
        { name: 'a marathon', miles: 26.2 },
        { name: 'London to Paris', miles: 213 },
        { name: 'NYC to Washington DC', miles: 225 },
        { name: 'across England', miles: 300 },
        { name: 'across New Zealand', miles: 990 },
        { name: 'the Appalachian Trail', miles: 2190 },
    ],

    /**
     * Get the best real-world distance comparison for a given mileage
     */
    getBestComparison(miles) {
        if (miles < 10) return null;
        // Find the largest comparison that's been completed at least once
        for (let i = this.distanceComparisons.length - 1; i >= 0; i--) {
            const c = this.distanceComparisons[i];
            if (miles >= c.miles) {
                const times = miles / c.miles;
                if (times >= 1.8) {
                    return `That's like walking ${c.name}... ${Math.floor(times)} times!`;
                }
                return `That's further than ${c.name}!`;
            }
        }
        return null;
    },

    // Bottom sheet state
    bottomSheetEnabled: false,
    bottomSheetCollapsed: true,
    sheetDragStart: 0,
    sheetDragStartTranslate: 0,

    /**
     * Initialize the application
     */
    async init() {
        // Set up enhanced loading experience
        this.setupLoadingExperience();
        this.updateLoadingProgress(10, 'Preparing the journey...');

        // Restore saved walker selection
        const savedWalker = SheetsAPI.getSavedWalker();
        SheetsAPI.setSelectedWalker(savedWalker);
        this.updateToggleUI(savedWalker);

        // Set up toggle buttons
        this.setupToggle();
        this.setup3DToggle();
        this.setupMapLayers();
        this.setupPoiInfoPanel();
        this.setupBottomSheet();
        this.setupDayNightTheme();
        this.setupElevationToggle();
        this.setupTrophyCaseToggle();
        this.setupStatsPanels();
        this.setupGoalCalculator();
        this.setupShareCardModal();

        this.updateLoadingProgress(30, 'Loading the map of Middle-earth...');

        // Initialize map renderer
        MapRenderer.init();

        // Initialize journey replay controls
        if (typeof JourneyReplay !== 'undefined') JourneyReplay.init();

        this.updateLoadingProgress(60, 'Fetching journey data...');

        // Load walker data
        await this.loadData();

        this.updateLoadingProgress(90, 'Rendering the path...');

        // Check for milestones
        this.checkMilestones();

        // Hide loading overlay
        setTimeout(() => {
            this.updateLoadingProgress(100, 'The road awaits!');
            setTimeout(() => this.hideLoading(), 300);
        }, 200);

        // Set up auto-refresh (every 5 minutes)
        setInterval(() => this.loadData(), 5 * 60 * 1000);
    },

    /**
     * Set up enhanced loading experience with rotating quotes and progress bar
     */
    setupLoadingExperience() {
        const overlay = document.getElementById('loadingOverlay');
        const existingP = overlay.querySelector('p');

        // Add progress bar
        const progressContainer = document.createElement('div');
        progressContainer.className = 'loading-progress';
        progressContainer.innerHTML = '<div class="loading-progress-bar" id="loadingProgressBar"></div>';
        overlay.insertBefore(progressContainer, existingP.nextSibling);

        // Add quote element
        const quoteEl = document.createElement('div');
        quoteEl.className = 'loading-quote';
        quoteEl.id = 'loadingQuote';
        quoteEl.textContent = this.loadingQuotes[0];
        overlay.appendChild(quoteEl);

        // Rotate quotes
        this.loadingQuoteInterval = setInterval(() => {
            this.loadingQuoteIndex = (this.loadingQuoteIndex + 1) % this.loadingQuotes.length;
            const el = document.getElementById('loadingQuote');
            if (el) el.textContent = this.loadingQuotes[this.loadingQuoteIndex];
        }, 3000);
    },

    /**
     * Update loading progress bar
     */
    updateLoadingProgress(percent, text) {
        const bar = document.getElementById('loadingProgressBar');
        const label = document.querySelector('.loading-overlay p');
        if (bar) bar.style.width = percent + '%';
        if (label && text) label.textContent = text;
    },

    /**
     * Set up the mobile bottom sheet for stats panel
     */
    setupBottomSheet() {
        const panel = document.getElementById('statsPanel');
        const handle = document.getElementById('statsDragHandle');
        if (!panel || !handle) return;

        const mq = window.matchMedia('(max-width: 600px)');

        const enableBottomSheet = () => {
            if (mq.matches) {
                panel.classList.add('bottom-sheet', 'collapsed');
                this.bottomSheetEnabled = true;
                this.bottomSheetCollapsed = true;
            } else {
                panel.classList.remove('bottom-sheet', 'collapsed');
                this.bottomSheetEnabled = false;
            }
        };

        enableBottomSheet();
        mq.addEventListener('change', enableBottomSheet);

        // Tap handle to toggle
        handle.addEventListener('click', () => {
            if (!this.bottomSheetEnabled) return;
            this.bottomSheetCollapsed = !this.bottomSheetCollapsed;
            panel.classList.toggle('collapsed', this.bottomSheetCollapsed);
        });

        // Swipe/drag on handle
        handle.addEventListener('touchstart', (e) => {
            if (!this.bottomSheetEnabled) return;
            this.sheetDragStart = e.touches[0].clientY;
            panel.style.transition = 'none';
        }, { passive: true });

        handle.addEventListener('touchmove', (e) => {
            if (!this.bottomSheetEnabled || !this.sheetDragStart) return;
            const dy = e.touches[0].clientY - this.sheetDragStart;
            // If collapsed, only allow pulling up (negative dy)
            // If expanded, only allow pushing down (positive dy)
            if (this.bottomSheetCollapsed && dy < 0) {
                panel.style.transform = `translateY(calc(100% - 80px + ${dy}px))`;
            } else if (!this.bottomSheetCollapsed && dy > 0) {
                panel.style.transform = `translateY(${dy}px)`;
            }
        }, { passive: true });

        handle.addEventListener('touchend', (e) => {
            if (!this.bottomSheetEnabled) return;
            panel.style.transition = '';
            panel.style.transform = '';
            const dy = (e.changedTouches[0] || {}).clientY - this.sheetDragStart;
            // Threshold: 50px of swipe to toggle
            if (this.bottomSheetCollapsed && dy < -50) {
                this.bottomSheetCollapsed = false;
                panel.classList.remove('collapsed');
            } else if (!this.bottomSheetCollapsed && dy > 50) {
                this.bottomSheetCollapsed = true;
                panel.classList.add('collapsed');
            }
            this.sheetDragStart = 0;
        });
    },

    /**
     * Set up the unified POI info panel
     */
    setupPoiInfoPanel() {
        const panel = document.getElementById('poiInfoPanel');
        const closeBtn = document.getElementById('poiInfoClose');
        if (!panel) return;

        // Close on button click
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this.hidePoiInfoPanel());
        }

        // Close on backdrop click
        panel.addEventListener('click', (e) => {
            if (e.target === panel) this.hidePoiInfoPanel();
        });

        // Close on Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.hidePoiInfoPanel();
        });
    },

    /**
     * Show the unified POI info panel for a location
     */
    showPoiInfoPanel(name) {
        const panel = document.getElementById('poiInfoPanel');
        if (!panel) return;

        const waypoint = JourneyRoute.waypoints.find(w => w.name === name);
        const landmark = JourneyRoute.landmarks ? JourneyRoute.landmarks.find(l => l.name === name) : null;
        const lore = JourneyRoute.poiLore[name] || 'A mysterious location along the journey.';
        const detailedInfo = JourneyRoute.poiDetailedInfo[name] || {};
        const quote = JourneyRoute.poiQuotes[name] || '';
        const imageUrl = JourneyRoute.poiImages[name] || '';
        const miles = waypoint ? waypoint.miles : null;
        const description = waypoint ? waypoint.description : '';

        // Image
        const imageContainer = document.getElementById('poiInfoImage');
        if (imageUrl) {
            imageContainer.innerHTML = `<img src="${this.escapeHtml(imageUrl)}" alt="${this.escapeHtml(name)}" loading="lazy">`;
            imageContainer.classList.add('has-image');
        } else {
            imageContainer.innerHTML = '';
            imageContainer.classList.remove('has-image');
        }

        // Name
        document.getElementById('poiInfoName').textContent = name;

        // Meta (miles, region)
        const metaEl = document.getElementById('poiInfoMeta');
        let metaHtml = '';
        if (miles !== null) {
            metaHtml += `<div class="meta-item"><div class="meta-value">${miles}</div><div class="meta-label">Miles from Shire</div></div>`;
        }
        if (detailedInfo.region) {
            metaHtml += `<div class="meta-item"><div class="meta-value" style="font-size:1rem;">${this.escapeHtml(detailedInfo.region)}</div><div class="meta-label">Region</div></div>`;
        }
        metaEl.innerHTML = metaHtml;

        // Description
        const descEl = document.getElementById('poiInfoDescription');
        descEl.textContent = description ? `"${description}"` : '';

        // Lore
        const loreEl = document.getElementById('poiInfoLore');
        loreEl.innerHTML = `<h4>The Story</h4><p>${this.escapeHtml(lore)}</p>`;

        // Quote
        const quoteEl = document.getElementById('poiInfoQuote');
        quoteEl.textContent = quote;

        // Fun fact
        const factEl = document.getElementById('poiInfoFact');
        if (detailedInfo.funFact) {
            factEl.innerHTML = `<strong>Did you know?</strong> ${this.escapeHtml(detailedInfo.funFact)}`;
        } else {
            factEl.innerHTML = '';
        }

        // Walker context (3.4 - "Journey So Far")
        const walkersEl = document.getElementById('poiInfoWalkers');
        if (miles !== null && this.allWalkers.length > 0) {
            let walkerHtml = '';
            this.allWalkers.forEach(walker => {
                const walkerMiles = walker.miles || JourneyRoute.stepsToMiles(walker.steps);
                const diff = walkerMiles - miles;
                let status;
                if (diff > 5) {
                    status = `${this.escapeHtml(walker.name)} passed here ${diff.toFixed(0)} miles ago`;
                } else if (diff < -5) {
                    status = `${this.escapeHtml(walker.name)} is ${Math.abs(diff).toFixed(0)} miles away`;
                } else {
                    status = `${this.escapeHtml(walker.name)} is near here!`;
                }
                walkerHtml += `<div class="poi-info-walker-status">${status}</div>`;
            });
            walkersEl.innerHTML = walkerHtml;
        } else {
            walkersEl.innerHTML = '';
        }

        panel.classList.add('visible');
    },

    /**
     * Hide the POI info panel
     */
    hidePoiInfoPanel() {
        const panel = document.getElementById('poiInfoPanel');
        if (panel) panel.classList.remove('visible');
    },

    /**
     * Set up walker toggle buttons
     */
    setupToggle() {
        const toggleBtns = document.querySelectorAll('.toggle-btn');
        toggleBtns.forEach(btn => {
            btn.addEventListener('click', async () => {
                const walkerId = btn.dataset.walker;
                if (walkerId === SheetsAPI.selectedWalker) return;

                // Update selection
                SheetsAPI.setSelectedWalker(walkerId);
                this.updateToggleUI(walkerId);

                // Clear existing walker icons and reset centering flag
                MapRenderer.walkersGroup.innerHTML = '';
                MapRenderer.hasInitialCentered = false;
                await this.loadData();
            });
        });
    },

    /**
     * Update toggle button active state
     */
    updateToggleUI(activeWalker) {
        const toggleBtns = document.querySelectorAll('.toggle-btn');
        toggleBtns.forEach(btn => {
            if (btn.dataset.walker === activeWalker) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    },

    /**
     * Set up 3D mode toggle with cross-fade transition
     */
    setup3DToggle() {
        const toggle3DBtn = document.getElementById('toggle3D');
        if (!toggle3DBtn) return;

        // If the 3D stack can't run (Three.js CDN blocked, WebGL unavailable),
        // hide the toggle entirely rather than crashing on click.
        if (!this.is3DAvailable()) {
            toggle3DBtn.style.display = 'none';
            console.warn('[App] 3D view unavailable (no Three.js or WebGL) - hiding toggle');
            return;
        }

        toggle3DBtn.addEventListener('click', async () => {
            this.is3DMode = !this.is3DMode;

            const map2D = document.getElementById('mapViewport');
            const map3D = document.getElementById('map3dContainer');
            const navControls = document.getElementById('map3dNavControls');
            const hint2D = document.getElementById('mapHint');
            const hint3D = document.getElementById('map3dHint');

            if (this.is3DMode) {
                // Cross-fade: fade out 2D
                map2D.classList.add('view-fade-out');
                setTimeout(() => {
                    map2D.style.display = 'none';
                    map2D.classList.remove('view-fade-out');
                    map3D.style.display = 'block';
                }, 300);

                toggle3DBtn.classList.add('active');

                // Replay is a 2D feature — snap to live and hide its bar.
                if (typeof JourneyReplay !== 'undefined') {
                    JourneyReplay.reset();
                    JourneyReplay.setVisible(false);
                }

                // Map-layer toggles are 2D overlays.
                const layers = document.getElementById('mapLayers');
                if (layers) layers.style.display = 'none';

                // Show 3D navigation controls and hint
                if (navControls) navControls.style.display = 'flex';
                if (hint2D) hint2D.style.display = 'none';
                if (hint3D) {
                    hint3D.style.display = 'block';
                    if ('ontouchstart' in window) {
                        hint3D.textContent = 'Touch to orbit \u2022 Pinch to zoom \u2022 Tap a location for info';
                    }
                }

                // Initialize 3D map if not already done - show both walkers
                if (!this.map3dInitialized && typeof Map3D !== 'undefined') {
                    await Map3D.init(this.allWalkers);
                    Map3D.update(this.allWalkers);
                    this.map3dInitialized = true;
                } else if (typeof Map3D !== 'undefined') {
                    if (Map3D.resume) Map3D.resume();
                    Map3D.update(this.allWalkers);
                }
            } else {
                // Cross-fade: fade out 3D
                map3D.classList.add('view-fade-out');
                setTimeout(() => {
                    map3D.style.display = 'none';
                    map3D.classList.remove('view-fade-out');
                    map2D.style.display = 'block';
                }, 300);

                toggle3DBtn.classList.remove('active');

                // Stop the 3D render loop while hidden to save battery/CPU.
                if (typeof Map3D !== 'undefined' && Map3D.pause) Map3D.pause();

                // Restore the 2D replay bar.
                if (typeof JourneyReplay !== 'undefined') JourneyReplay.setVisible(true);

                // Restore the 2D map-layer toggles.
                const layers = document.getElementById('mapLayers');
                if (layers) layers.style.display = 'flex';

                // Hide 3D navigation controls and show 2D hint
                if (navControls) navControls.style.display = 'none';
                if (hint2D) hint2D.style.display = 'block';
                if (hint3D) hint3D.style.display = 'none';
            }
        });
    },

    /**
     * Wire the map-layer toggle buttons (fog of war, pace heatmap, ambient music).
     */
    setupMapLayers() {
        const fogBtn = document.getElementById('toggleFog');
        const heatBtn = document.getElementById('toggleHeatmap');
        const musicBtn = document.getElementById('toggleMusic');

        if (fogBtn) {
            fogBtn.addEventListener('click', () => {
                const on = fogBtn.classList.toggle('active');
                fogBtn.setAttribute('aria-pressed', String(on));
                MapRenderer.setFogVisible(on);
            });
        }

        if (heatBtn) {
            heatBtn.addEventListener('click', () => {
                const on = heatBtn.classList.toggle('active');
                heatBtn.setAttribute('aria-pressed', String(on));
                MapRenderer.setHeatmapVisible(on);
                if (on && !MapRenderer.hasPaceData) {
                    this.showToast('No daily history yet — the pace heatmap needs dated rows.');
                }
            });
        }

        if (musicBtn) {
            musicBtn.addEventListener('click', () => {
                if (typeof AmbientAudio === 'undefined') return;
                const on = AmbientAudio.toggle();
                musicBtn.classList.toggle('active', on);
                musicBtn.setAttribute('aria-pressed', String(on));
            });
        }
    },

    /**
     * Detect whether the 3D view can actually run: Three.js must have loaded
     * (CDN not blocked) and the browser must support a WebGL context.
     */
    is3DAvailable() {
        if (typeof THREE === 'undefined' || typeof Map3D === 'undefined') return false;
        try {
            const canvas = document.createElement('canvas');
            return !!(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
        } catch (e) {
            return false;
        }
    },

    /**
     * Load data from Google Sheets or demo data
     */
    async loadData() {
        console.log('[App] Loading data...');
        try {
            // Try to fetch both walkers from sheets
            if (SheetsAPI.isConfigured()) {
                this.allWalkers = await SheetsAPI.fetchAllProgress();
                console.log('[App] Fetched all walkers:', this.allWalkers);

                // Tell the user once if we're serving stale data because the
                // live fetch failed (don't nag on every 5-min auto-refresh).
                const status = SheetsAPI.lastFetchStatus;
                if (status && !status.allFresh && !this._staleToastShown) {
                    this.showToast('Couldn\'t reach live data — showing last saved progress.');
                    this._staleToastShown = true;
                }
            }

            // Fall back to demo data if sheets didn't return anything
            if (!this.allWalkers || this.allWalkers.length === 0) {
                console.log('[App] Using demo data fallback');
                this.allWalkers = DemoData.getAllWalkers();
            }

            // Set walkers to selected walker for backward compatibility
            this.walkers = this.allWalkers;

            this.updateUI();

            // Filter to only the selected walker for 2D map
            const selectedWalker = this.allWalkers.find(w => w.name.toLowerCase() === SheetsAPI.selectedWalker);
            const walkersFor2D = selectedWalker ? [selectedWalker] : this.allWalkers;
            MapRenderer.update(walkersFor2D);
            this.syncReplayTarget(walkersFor2D);

            // Update 3D map if initialized - show both walkers
            if (this.is3DMode && this.map3dInitialized && typeof Map3D !== 'undefined') {
                Map3D.update(this.allWalkers);
            }

            this.updateLastUpdated();

        } catch (error) {
            console.error('[App] Error loading data:', error);
            // Fall back to demo data on error
            this.walkers = DemoData.getAllWalkers();
            this.allWalkers = DemoData.getAllWalkers();
            this.updateUI();

            // Filter to only the selected walker for 2D map
            const selectedWalker = this.allWalkers.find(w => w.name.toLowerCase() === SheetsAPI.selectedWalker);
            const walkersFor2D = selectedWalker ? [selectedWalker] : this.allWalkers;
            MapRenderer.update(walkersFor2D);
            this.syncReplayTarget(walkersFor2D);

            if (this.is3DMode && this.map3dInitialized && typeof Map3D !== 'undefined') {
                Map3D.update(this.allWalkers);
            }
        }
    },

    /**
     * Keep the journey replay's live target in sync with the walker shown on
     * the 2D map.
     */
    syncReplayTarget(walkersFor2D) {
        if (typeof JourneyReplay === 'undefined') return;
        const walker = walkersFor2D && walkersFor2D[0];
        if (!walker) return;
        const miles = walker.miles || JourneyRoute.stepsToMiles(walker.steps);
        JourneyReplay.setTarget(miles);
    },

    /**
     * Update all UI elements with current data
     */
    updateUI() {
        this.renderWalkerCards();
        this.updateCurrentLocation();
        this.renderTimeline();
        this.renderElevationProfile();
        this.renderTrophyCase();
        this.renderWeeklyChallenge();
        this.renderPersonalRecords();
        this.renderActivityCalendar();
        this.updateGoalResult();
    },

    /** The walker currently selected in the toggle (with their history). */
    getSelectedWalker() {
        if (!this.allWalkers || !this.allWalkers.length) return null;
        return this.allWalkers.find(w => w.name.toLowerCase() === SheetsAPI.selectedWalker)
            || this.allWalkers[0];
    },

    /** Collapsible toggles for the weekly / records / calendar sections. */
    setupStatsPanels() {
        ['weekly', 'records', 'calendar'].forEach(id => {
            const toggle = document.getElementById(id + 'Toggle');
            const section = document.getElementById(id + 'Section');
            if (toggle && section) {
                toggle.addEventListener('click', () => section.classList.toggle('collapsed'));
            }
        });
    },

    /**
     * Weekly Challenge — miles over the last 7 logged days vs the distance
     * still needed to reach the next waypoint.
     */
    renderWeeklyChallenge() {
        const el = document.getElementById('weeklyContent');
        if (!el) return;
        const walker = this.getSelectedWalker();
        if (!walker) { el.innerHTML = '<p class="panel-empty">No walker data yet.</p>'; return; }

        const series = (typeof JourneyStats !== 'undefined') ? JourneyStats.dailySeries(walker.history) : [];
        const currentMiles = walker.miles || JourneyRoute.stepsToMiles(walker.steps);
        const nextWp = JourneyRoute.getNextWaypoint(currentMiles);
        if (!nextWp) {
            el.innerHTML = '<p class="panel-empty">The journey is complete — rest, Ring-bearer.</p>';
            return;
        }

        const goal = Math.max(1, nextWp.miles - currentMiles);
        const recent = series.length ? JourneyStats.recentMiles(series, 7) : 0;
        const pct = Math.min(100, (recent / goal) * 100);

        let status;
        if (!series.length) {
            status = `Walk ${goal.toFixed(0)} miles to get there.`;
        } else if (recent >= goal) {
            status = `At this pace you'll reach ${this.escapeHtml(nextWp.name)} within a week! 🎉`;
        } else {
            const weeksOut = Math.ceil(goal / Math.max(recent, 0.1));
            status = `${(goal - recent).toFixed(1)} mi to go · ~${weeksOut} week${weeksOut === 1 ? '' : 's'} at your recent pace`;
        }

        el.innerHTML = `
            <div class="weekly-target">
                <strong>${goal.toFixed(1)} mi</strong> to ${this.escapeHtml(nextWp.name)}
                &middot; ${recent.toFixed(1)} mi in the last 7 days
            </div>
            <div class="weekly-bar"><div class="weekly-bar-fill" style="width:${pct}%"></div></div>
            <div class="weekly-status">${status}</div>
        `;
    },

    /** Personal records — best day, best 7-day window, longest & current streak. */
    renderPersonalRecords() {
        const el = document.getElementById('recordsContent');
        if (!el) return;
        const walker = this.getSelectedWalker();
        const series = (walker && typeof JourneyStats !== 'undefined')
            ? JourneyStats.dailySeries(walker.history) : [];

        if (!series.length) {
            el.innerHTML = '<p class="panel-empty">Daily records appear once your sheet logs daily miles.</p>';
            return;
        }

        const filled = JourneyStats.filledByDay(series);
        const best = JourneyStats.bestDay(series);
        const week = JourneyStats.bestWeek(filled);
        const longest = JourneyStats.longestStreak(filled);
        const current = JourneyStats.currentStreak(filled);

        el.innerHTML = `
            <div class="records-grid">
                <div class="record-card">
                    <span class="record-value">${best.miles.toFixed(1)}</span>
                    <span class="record-label">Best Day</span>
                    <span class="record-sub">Day ${best.day}</span>
                </div>
                <div class="record-card">
                    <span class="record-value">${week.miles.toFixed(0)}</span>
                    <span class="record-label">Best Week</span>
                    <span class="record-sub">7-day high</span>
                </div>
                <div class="record-card">
                    <span class="record-value">${longest}</span>
                    <span class="record-label">Longest Streak</span>
                    <span class="record-sub">days</span>
                </div>
                <div class="record-card">
                    <span class="record-value">${current}</span>
                    <span class="record-label">Current Streak</span>
                    <span class="record-sub">days</span>
                </div>
            </div>
        `;
    },

    /** GitHub-style activity grid — one cell per challenge day, 7 per column. */
    renderActivityCalendar() {
        const el = document.getElementById('calendarContent');
        if (!el) return;
        const walker = this.getSelectedWalker();
        const series = (walker && typeof JourneyStats !== 'undefined')
            ? JourneyStats.dailySeries(walker.history) : [];

        if (!series.length) {
            el.innerHTML = '<p class="panel-empty">The calendar fills in once your sheet logs daily miles.</p>';
            return;
        }

        const filled = JourneyStats.filledByDay(series);
        const maxMiles = Math.max(...series.map(s => s.miles), 1);

        const level = (m) => {
            if (m <= 0) return 'rgba(44,24,16,0.12)';
            const t = Math.min(1, m / maxMiles);
            if (t < 0.25) return 'rgba(201,162,39,0.35)';
            if (t < 0.5) return 'rgba(201,162,39,0.6)';
            if (t < 0.75) return '#c9a227';
            return '#ffd700';
        };

        const cells = filled.map(d =>
            `<div class="cal-cell" style="background:${level(d.miles)}" title="Day ${d.day}: ${d.miles.toFixed(1)} mi"></div>`
        ).join('');

        el.innerHTML = `
            <div class="calendar-grid">${cells}</div>
            <div class="calendar-legend">
                Less
                <span class="cal-cell" style="background:rgba(44,24,16,0.12)"></span>
                <span class="cal-cell" style="background:rgba(201,162,39,0.35)"></span>
                <span class="cal-cell" style="background:rgba(201,162,39,0.6)"></span>
                <span class="cal-cell" style="background:#c9a227"></span>
                <span class="cal-cell" style="background:#ffd700"></span>
                More
            </div>
        `;
    },

    /**
     * Render the journey timeline strip (5.4)
     */
    renderTimeline() {
        const container = document.getElementById('journeyTimeline');
        if (!container) return;

        const waypoints = JourneyRoute.waypoints;
        const maxMiles = waypoints[waypoints.length - 1].miles;

        // Determine which waypoints each walker has reached
        const walkerMiles = this.allWalkers.map(w => w.miles || JourneyRoute.stepsToMiles(w.steps));
        const furthestMiles = Math.max(...walkerMiles, 0);

        const track = document.createElement('div');
        track.className = 'timeline-track';

        waypoints.forEach((wp, i) => {
            // Add segment before this node (except first)
            if (i > 0) {
                const prevWp = waypoints[i - 1];
                const segmentWidth = Math.max(30, ((wp.miles - prevWp.miles) / maxMiles) * 600);
                const segment = document.createElement('div');
                segment.className = 'timeline-segment' + (furthestMiles >= wp.miles ? ' reached' : '');
                segment.style.width = segmentWidth + 'px';
                track.appendChild(segment);
            }

            // Add node
            const node = document.createElement('div');
            node.className = 'timeline-node' + (furthestMiles >= wp.miles ? ' reached' : '');
            node.title = wp.name;

            // Label
            const label = document.createElement('span');
            label.className = 'timeline-node-label';
            label.textContent = wp.name;
            node.appendChild(label);

            // Click to pan map to location
            node.addEventListener('click', () => {
                if (this.is3DMode && this.map3dInitialized && typeof Map3D !== 'undefined') {
                    const pos = Map3D.mapToWorld(wp.x, wp.y);
                    Map3D.smoothFocusOn(pos.x, pos.z, false);
                } else {
                    // Center 2D map on this waypoint
                    MapRenderer.centerOnWalker(wp.miles);
                }
            });

            track.appendChild(node);
        });

        container.innerHTML = '';
        container.appendChild(track);

        // Add walker position markers on the timeline
        this.allWalkers.forEach((walker, index) => {
            const miles = walker.miles || JourneyRoute.stepsToMiles(walker.steps);
            const percent = miles / maxMiles;

            // Calculate pixel position along the track
            const trackWidth = track.scrollWidth;
            const marker = document.createElement('div');
            marker.className = `timeline-walker-marker walker-${index + 1}`;
            marker.title = walker.name;
            marker.style.left = (percent * trackWidth) + 'px';
            track.appendChild(marker);
        });
    },

    /**
     * Set up elevation profile collapsible toggle
     */
    setupElevationToggle() {
        const toggle = document.getElementById('elevationToggle');
        const body = document.getElementById('elevationBody');
        const section = document.getElementById('elevationSection');
        if (!toggle || !body) return;

        toggle.addEventListener('click', () => {
            section.classList.toggle('collapsed');
        });
    },

    /**
     * Render the elevation profile SVG chart
     */
    renderElevationProfile() {
        const svg = document.getElementById('elevationSvg');
        if (!svg) return;

        const waypoints = JourneyRoute.waypoints;
        const totalMiles = JourneyRoute.totalMiles;
        const svgW = 600;
        const svgH = 160;
        const padTop = 20;
        const padBottom = 30;
        const padLeft = 5;
        const padRight = 5;
        const chartW = svgW - padLeft - padRight;
        const chartH = svgH - padTop - padBottom;

        // Find max elevation for scaling
        const maxElev = Math.max(...waypoints.map(w => w.elevation || 0));

        // Build points for the profile curve
        const points = waypoints.map(wp => ({
            x: padLeft + (wp.miles / totalMiles) * chartW,
            y: padTop + chartH - ((wp.elevation || 0) / maxElev) * chartH,
            name: wp.name,
            miles: wp.miles,
            elevation: wp.elevation || 0
        }));

        // Create smooth bezier path through points
        let pathD = `M ${points[0].x} ${points[0].y}`;
        for (let i = 0; i < points.length - 1; i++) {
            const p0 = points[i];
            const p1 = points[i + 1];
            const cpx = (p0.x + p1.x) / 2;
            pathD += ` C ${cpx} ${p0.y}, ${cpx} ${p1.y}, ${p1.x} ${p1.y}`;
        }

        // Fill path (closes to bottom)
        const fillD = pathD + ` L ${points[points.length - 1].x} ${padTop + chartH} L ${points[0].x} ${padTop + chartH} Z`;

        let svgContent = `
            <defs>
                <linearGradient id="elevFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="rgba(139, 119, 85, 0.6)"/>
                    <stop offset="50%" stop-color="rgba(76, 112, 60, 0.4)"/>
                    <stop offset="100%" stop-color="rgba(76, 112, 60, 0.1)"/>
                </linearGradient>
            </defs>
            <path d="${fillD}" fill="url(#elevFill)" stroke="none"/>
            <path d="${pathD}" fill="none" stroke="#c9a227" stroke-width="2" stroke-linejoin="round"/>
        `;

        // Add waypoint dots and labels (only show a subset to avoid crowding)
        const labelIndices = [0, 2, 3, 5, 7, 10, 12, 13]; // key waypoints
        points.forEach((p, i) => {
            svgContent += `<circle cx="${p.x}" cy="${p.y}" r="3" fill="#ffd700" stroke="#1a1209" stroke-width="1"/>`;
            if (labelIndices.includes(i)) {
                const shortName = p.name.replace('West Gate of ', '').replace('Exit of ', '');
                svgContent += `<text x="${p.x}" y="${p.y - 7}" text-anchor="middle" fill="#c9a227" font-size="7" font-family="'Cinzel', serif">${this.escapeHtml(shortName)}</text>`;
            }
        });

        // Elevation axis labels
        svgContent += `<text x="${padLeft}" y="${padTop + chartH + 12}" fill="#8b7355" font-size="7" font-family="sans-serif">0 ft</text>`;
        svgContent += `<text x="${padLeft}" y="${padTop + 8}" fill="#8b7355" font-size="7" font-family="sans-serif">${maxElev.toLocaleString()} ft</text>`;

        // Add walker position markers
        if (this.allWalkers && this.allWalkers.length > 0) {
            this.allWalkers.forEach((walker, index) => {
                const miles = walker.miles || JourneyRoute.stepsToMiles(walker.steps);
                const wxRatio = miles / totalMiles;
                const wx = padLeft + wxRatio * chartW;

                // Interpolate elevation at walker position
                let walkerElev = 0;
                for (let i = 0; i < waypoints.length - 1; i++) {
                    if (miles >= waypoints[i].miles && miles <= waypoints[i + 1].miles) {
                        const segRatio = (miles - waypoints[i].miles) / (waypoints[i + 1].miles - waypoints[i].miles);
                        walkerElev = (waypoints[i].elevation || 0) + segRatio * ((waypoints[i + 1].elevation || 0) - (waypoints[i].elevation || 0));
                        break;
                    }
                }
                if (miles >= waypoints[waypoints.length - 1].miles) {
                    walkerElev = waypoints[waypoints.length - 1].elevation || 0;
                }

                const wy = padTop + chartH - (walkerElev / maxElev) * chartH;
                const color = index === 0 ? '#4a90a4' : '#a44a6c';
                svgContent += `<circle cx="${wx}" cy="${wy}" r="5" fill="${color}" stroke="#fff" stroke-width="1.5"/>`;
                svgContent += `<line x1="${wx}" y1="${wy + 5}" x2="${wx}" y2="${padTop + chartH}" stroke="${color}" stroke-width="1" stroke-dasharray="3,3" opacity="0.5"/>`;
            });
        }

        svg.innerHTML = svgContent;
    },

    /**
     * Render walker stat cards with enhanced stats
     */
    renderWalkerCards() {
        const container = document.getElementById('walkersContainer');
        container.innerHTML = '';

        // Always show both walkers
        const walkersToShow = this.allWalkers.length > 0 ? this.allWalkers : this.walkers;

        walkersToShow.forEach((walker, index) => {
            // Use miles directly if available, otherwise calculate from steps
            const miles = walker.miles || JourneyRoute.stepsToMiles(walker.steps);
            const percent = (miles / JourneyRoute.totalMiles) * 100;
            const currentLocation = JourneyRoute.getCurrentWaypoint(miles);
            const nextLocation = JourneyRoute.getNextWaypoint(miles);
            const milesRemaining = JourneyRoute.totalMiles - miles;

            // Calculate enhanced stats (5.7)
            const startDate = walker.startDate || new Date('2024-10-01'); // fallback
            const daysOnRoad = Math.max(1, Math.floor((Date.now() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24)));
            const avgPace = (miles / daysOnRoad).toFixed(1);
            const estDaysLeft = avgPace > 0 ? Math.ceil(milesRemaining / avgPace) : '?';

            // Comparison with other walkers
            let comparisonHtml = '';
            const otherWalker = walkersToShow.find((w, i) => i !== index);
            if (otherWalker) {
                const otherMiles = otherWalker.miles || JourneyRoute.stepsToMiles(otherWalker.steps);
                const diff = miles - otherMiles;
                if (Math.abs(diff) > 1) {
                    const aheadBehind = diff > 0 ? 'ahead of' : 'behind';
                    comparisonHtml = `
                    <div class="stat-row stat-row-extra">
                        <span class="label">${Math.abs(diff).toFixed(0)} mi ${aheadBehind} ${this.escapeHtml(otherWalker.name)}</span>
                    </div>`;
                }
            }

            const card = document.createElement('div');
            card.className = 'walker-card';
            card.innerHTML = `
                <div class="walker-card-header">
                    <div class="walker-avatar walker-${index + 1}">
                        <svg viewBox="0 0 24 24">
                            <path d="M12 2C9 7 4 9 4 14c0 4 3.5 8 8 8s8-4 8-8c0-5-5-7-8-12z" fill="currentColor" opacity="0.3"/>
                            <path d="M12 3c-2.5 4.5-6.5 6-6.5 10.5c0 3.5 3 6.5 6.5 6.5s6.5-3 6.5-6.5c0-4.5-4-6-6.5-10.5z" fill="none" stroke="currentColor" stroke-width="1.5"/>
                            <path d="M12 7v11M9 12c1.5 1 4.5 1 6 0M9.5 15.5c1.2.8 3.8.8 5 0" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round"/>
                        </svg>
                    </div>
                    <span class="walker-name">${this.escapeHtml(walker.name)}</span>
                </div>
                <div class="walker-stats">
                    <div class="stat-row">
                        <span class="label">Steps</span>
                        <span class="value">${this.formatNumber(walker.steps)}</span>
                    </div>
                    <div class="stat-row">
                        <span class="label">Miles</span>
                        <span class="value">${miles.toFixed(1)}</span>
                    </div>
                    <div class="stat-row">
                        <span class="label">Location</span>
                        <span class="value">${currentLocation.name}</span>
                    </div>
                    ${nextLocation ? `
                    <div class="stat-row">
                        <span class="label">Next Stop</span>
                        <span class="value">${nextLocation.name}</span>
                    </div>
                    <div class="stat-row stat-row-highlight">
                        <span class="label">Distance</span>
                        <span class="value">${(nextLocation.miles - miles).toFixed(1)} miles to go</span>
                    </div>
                    ` : `
                    <div class="stat-row stat-row-highlight">
                        <span class="label">Status</span>
                        <span class="value">Journey Complete!</span>
                    </div>
                    `}
                    <div class="stat-row stat-row-extra">
                        <span class="label">Avg. Pace</span>
                        <span class="value">${avgPace} mi/day</span>
                    </div>
                    <div class="stat-row stat-row-extra">
                        <span class="label">Days on Road</span>
                        <span class="value">${daysOnRoad}</span>
                    </div>
                    ${estDaysLeft !== '?' ? `
                    <div class="stat-row stat-row-extra">
                        <span class="label">Est. Days Left</span>
                        <span class="value">${estDaysLeft}</span>
                    </div>
                    ` : ''}
                    ${comparisonHtml}
                </div>
                <div class="progress-bar-container">
                    <div class="progress-bar">
                        <div class="progress-bar-fill walker-${index + 1}" style="width: ${percent}%"></div>
                    </div>
                    <div class="progress-text">${percent.toFixed(1)}% complete</div>
                </div>
                ${this.getBestComparison(miles) ? `
                <div class="fun-fact-row">
                    <span>${this.getBestComparison(miles)}</span>
                </div>
                ` : ''}
            `;

            container.appendChild(card);
        });

        // "By the Numbers" fun stats section
        this.renderFunStats(container, walkersToShow);
    },

    /**
     * Render the "By the Numbers" fun stats section
     */
    renderFunStats(container, walkers) {
        if (!walkers || walkers.length === 0) return;

        const totalMiles = walkers.reduce((sum, w) => sum + (w.miles || JourneyRoute.stepsToMiles(w.steps)), 0);
        const totalSteps = walkers.reduce((sum, w) => sum + (w.steps || 0), 0);
        const footballFields = Math.round(totalMiles * 17.6);
        const marathons = (totalMiles / 26.2).toFixed(1);

        // Days since start for second breakfast calculation
        const startDate = walkers[0].startDate || new Date('2024-10-01');
        const daysOnRoad = Math.max(1, Math.floor((Date.now() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24)));
        const secondBreakfasts = daysOnRoad; // Hobbits have second breakfast every day!

        const statsCard = document.createElement('div');
        statsCard.className = 'fun-stats-card';
        statsCard.innerHTML = `
            <h4>By the Numbers</h4>
            <div class="fun-stats-grid">
                <div class="fun-stat">
                    <span class="fun-stat-value">${totalMiles.toFixed(0)}</span>
                    <span class="fun-stat-label">Combined miles</span>
                </div>
                <div class="fun-stat">
                    <span class="fun-stat-value">${marathons}</span>
                    <span class="fun-stat-label">Marathons completed</span>
                </div>
                <div class="fun-stat">
                    <span class="fun-stat-value">${footballFields.toLocaleString()}</span>
                    <span class="fun-stat-label">Football fields</span>
                </div>
                <div class="fun-stat">
                    <span class="fun-stat-value">${secondBreakfasts}</span>
                    <span class="fun-stat-label">Second breakfasts enjoyed</span>
                </div>
            </div>
        `;
        container.appendChild(statsCard);
    },

    /**
     * Update the current location display showing furthest progress
     */
    updateCurrentLocation() {
        const container = document.getElementById('currentLocation');

        if (!this.walkers || this.walkers.length === 0) {
            container.innerHTML = `
                <h4>Loading Data...</h4>
                <p style="font-size: 0.85rem;">Check browser console for details</p>
            `;
            return;
        }

        // Find the walker who is furthest along
        const furthestWalker = this.walkers.reduce((max, walker) => {
            const walkerMiles = walker.miles || JourneyRoute.stepsToMiles(walker.steps);
            const maxMiles = max.miles || JourneyRoute.stepsToMiles(max.steps);
            return walkerMiles > maxMiles ? walker : max;
        });

        const miles = furthestWalker.miles || JourneyRoute.stepsToMiles(furthestWalker.steps);
        const location = JourneyRoute.getCurrentWaypoint(miles);

        container.innerHTML = `
            <h4>Leading the Fellowship</h4>
            <p class="location-name">${this.escapeHtml(furthestWalker.name)}</p>
            <p style="font-size: 0.85rem; margin-top: 0.5rem; font-style: italic;">
                "${location.description}"
            </p>
            <button class="share-btn" id="shareBtn" title="Share Progress">Share Progress</button>
            <button class="share-btn" id="shareCardBtn" title="Create Share Card" style="margin-top: 0.5rem;">Create Share Card</button>
        `;

        // Set up share button (5.6)
        const shareBtn = document.getElementById('shareBtn');
        if (shareBtn) {
            shareBtn.addEventListener('click', () => this.shareProgress());
        }

        // Set up share card button
        const shareCardBtn = document.getElementById('shareCardBtn');
        if (shareCardBtn) {
            shareCardBtn.addEventListener('click', () => this.openShareCard());
        }
    },

    /**
     * Share progress via Web Share API or clipboard (5.6)
     */
    shareProgress() {
        if (!this.allWalkers || this.allWalkers.length === 0) return;

        const furthestWalker = this.allWalkers.reduce((max, w) => {
            return (w.miles || 0) > (max.miles || 0) ? w : max;
        });

        const miles = furthestWalker.miles || JourneyRoute.stepsToMiles(furthestWalker.steps);
        const percent = ((miles / JourneyRoute.totalMiles) * 100).toFixed(1);
        const text = `On our Walk to Mordor, ${furthestWalker.name} has traveled ${miles.toFixed(1)} miles! (${percent}% to Mount Doom)`;

        if (navigator.share) {
            navigator.share({ title: 'Walk to Mordor', text }).catch(() => {});
        } else {
            navigator.clipboard.writeText(text).then(() => {
                this.showToast('Progress copied to clipboard!');
            }).catch(() => {});
        }
    },

    /**
     * Check and show milestone achievements (5.3)
     */
    checkMilestones() {
        if (!this.allWalkers || this.allWalkers.length === 0) return;

        let stored;
        try {
            stored = JSON.parse(SheetsAPI.safeGet('reachedLandmarks') || '{}');
        } catch (e) {
            stored = {};
        }

        this.allWalkers.forEach(walker => {
            const miles = walker.miles || JourneyRoute.stepsToMiles(walker.steps);
            const walkerKey = walker.name.toLowerCase();

            JourneyRoute.waypoints.forEach(wp => {
                const landmarkKey = `${walkerKey}_${wp.name}`;
                if (miles >= wp.miles && !stored[landmarkKey]) {
                    stored[landmarkKey] = Date.now();
                    // Show toast for significant locations (not the starting point)
                    if (wp.miles > 0) {
                        this.showToast(`${walker.name} has reached ${wp.name}!`);
                    }
                }
            });
        });

        SheetsAPI.safeSet('reachedLandmarks', JSON.stringify(stored));
    },

    /**
     * Show a gold-themed toast notification
     */
    showToast(message) {
        // Remove existing toast
        const existing = document.querySelector('.milestone-toast');
        if (existing) existing.remove();

        const toast = document.createElement('div');
        toast.className = 'milestone-toast';
        toast.innerHTML = `<span class="toast-icon">&#10022;</span> ${this.escapeHtml(message)}`;
        document.body.appendChild(toast);

        requestAnimationFrame(() => {
            toast.classList.add('visible');
        });

        setTimeout(() => {
            toast.classList.remove('visible');
            setTimeout(() => toast.remove(), 500);
        }, 4000);
    },

    /**
     * Set up day/night ambient theme (5.5)
     */
    setupDayNightTheme() {
        const applyTheme = () => {
            const hour = new Date().getHours();
            const body = document.body;
            body.classList.remove('theme-dawn', 'theme-day', 'theme-dusk', 'theme-night');

            if (hour >= 5 && hour < 8) {
                body.classList.add('theme-dawn');
            } else if (hour >= 8 && hour < 17) {
                body.classList.add('theme-day');
            } else if (hour >= 17 && hour < 20) {
                body.classList.add('theme-dusk');
            } else {
                body.classList.add('theme-night');
            }

        };

        applyTheme();
        // Check every 10 minutes
        setInterval(applyTheme, 10 * 60 * 1000);
    },

    /**
     * Update the last updated timestamp
     */
    updateLastUpdated() {
        const element = document.getElementById('updateTime');
        if (!element) return;
        const status = SheetsAPI.lastFetchStatus;
        const now = new Date();
        if (status && !status.allFresh && status.live === 0) {
            // Couldn't reach live data at all — be honest that this is cached.
            element.textContent = `${now.toLocaleString()} (offline — showing last saved)`;
        } else {
            element.textContent = now.toLocaleString();
        }
    },

    /**
     * Hide the loading overlay
     */
    hideLoading() {
        if (this.loadingQuoteInterval) clearInterval(this.loadingQuoteInterval);
        const overlay = document.getElementById('loadingOverlay');
        overlay.classList.add('hidden');
        this.isLoading = false;
    },

    /**
     * Format a number with commas
     */
    formatNumber(num) {
        return num.toLocaleString();
    },

    /**
     * Set up trophy case collapsible toggle
     */
    setupTrophyCaseToggle() {
        const toggle = document.getElementById('trophyCaseToggle');
        const section = document.getElementById('trophyCaseSection');
        if (!toggle || !section) return;

        toggle.addEventListener('click', () => {
            section.classList.toggle('collapsed');
        });
    },

    /**
     * Render the trophy case badges
     */
    renderTrophyCase() {
        const grid = document.getElementById('badgeGrid');
        if (!grid || !JourneyRoute.badges) return;

        // Find furthest walker
        const walkerMiles = (this.allWalkers || []).map(w => w.miles || JourneyRoute.stepsToMiles(w.steps));
        const furthestMiles = Math.max(...walkerMiles, 0);

        grid.innerHTML = '';
        JourneyRoute.badges.forEach(badge => {
            const unlocked = furthestMiles >= badge.milesRequired;
            const item = document.createElement('div');
            item.className = `badge-item ${unlocked ? 'unlocked' : 'locked'}`;
            item.innerHTML = `
                <div class="badge-icon">${badge.icon}</div>
                <span class="badge-name">${this.escapeHtml(badge.name)}</span>
            `;
            item.addEventListener('click', () => {
                const status = unlocked ? 'Unlocked!' : `${badge.milesRequired} miles needed`;
                this.showToast(`${badge.name}: ${badge.description} (${status})`);
            });
            grid.appendChild(item);
        });
    },

    /**
     * Set up goal calculator with collapsible toggle and form listeners
     */
    setupGoalCalculator() {
        // Toggle
        const toggle = document.getElementById('goalCalcToggle');
        const section = document.getElementById('goalCalcSection');
        if (toggle && section) {
            section.classList.add('collapsed');
            toggle.addEventListener('click', () => {
                section.classList.toggle('collapsed');
            });
        }

        // Populate waypoints select
        const select = document.getElementById('goalTarget');
        if (select) {
            JourneyRoute.waypoints.forEach(wp => {
                if (wp.miles > 0) {
                    const option = document.createElement('option');
                    option.value = wp.miles;
                    option.textContent = `${wp.name} (${wp.miles} mi)`;
                    select.appendChild(option);
                }
            });
        }

        // Set default date to 3 months from now
        const dateInput = document.getElementById('goalDate');
        if (dateInput) {
            const defaultDate = new Date();
            defaultDate.setMonth(defaultDate.getMonth() + 3);
            dateInput.value = defaultDate.toISOString().split('T')[0];
        }

        // Listen for changes
        if (select) select.addEventListener('change', () => this.updateGoalResult());
        if (dateInput) dateInput.addEventListener('change', () => this.updateGoalResult());
    },

    /**
     * Update goal calculator result
     */
    updateGoalResult() {
        const resultEl = document.getElementById('goalCalcResult');
        const select = document.getElementById('goalTarget');
        const dateInput = document.getElementById('goalDate');
        if (!resultEl || !select || !dateInput) return;

        // Find furthest walker
        const walkerMiles = (this.allWalkers || []).map(w => w.miles || JourneyRoute.stepsToMiles(w.steps));
        const currentMiles = Math.max(...walkerMiles, 0);
        const targetMiles = parseFloat(select.value);
        const targetDate = new Date(dateInput.value);
        const now = new Date();

        // Select next unvisited waypoint by default
        if (!select.dataset.initialized && this.allWalkers && this.allWalkers.length > 0) {
            const nextWp = JourneyRoute.waypoints.find(wp => wp.miles > currentMiles);
            if (nextWp) {
                select.value = nextWp.miles;
            }
            select.dataset.initialized = 'true';
        }

        if (!targetMiles || !dateInput.value) {
            resultEl.innerHTML = '<span class="goal-warning">Select a target and date</span>';
            return;
        }

        if (currentMiles >= targetMiles) {
            const wpName = JourneyRoute.waypoints.find(w => w.miles === targetMiles)?.name || 'that waypoint';
            resultEl.innerHTML = `Already reached ${this.escapeHtml(wpName)}! Choose a further destination.`;
            return;
        }

        if (targetDate <= now) {
            resultEl.innerHTML = '<span class="goal-warning">Choose a future date</span>';
            return;
        }

        const daysRemaining = Math.max(1, Math.ceil((targetDate - now) / (1000 * 60 * 60 * 24)));
        const milesNeeded = targetMiles - currentMiles;
        const stepsNeeded = milesNeeded * JourneyRoute.stepsPerMile;
        const stepsPerDay = Math.ceil(stepsNeeded / daysRemaining);

        let warning = '';
        if (stepsPerDay > 30000) {
            warning = '<div class="goal-warning">Even Legolas would struggle with that pace!</div>';
        } else if (stepsPerDay > 20000) {
            warning = '<div class="goal-warning">A worthy challenge for any Ranger!</div>';
        } else if (stepsPerDay > 10000) {
            warning = '<div class="goal-warning">A steady hobbit\'s pace.</div>';
        } else {
            warning = '<div class="goal-warning">An easy stroll through the Shire.</div>';
        }

        resultEl.innerHTML = `
            <span class="goal-number">${stepsPerDay.toLocaleString()}</span> steps/day
            <div style="font-size: 0.8rem; color: var(--color-ink-light); margin-top: 0.25rem;">
                ${milesNeeded.toFixed(1)} miles in ${daysRemaining} days
            </div>
            ${warning}
        `;
    },

    /**
     * Set up share card modal
     */
    setupShareCardModal() {
        const modal = document.getElementById('shareCardModal');
        const closeBtn = document.getElementById('shareCardClose');
        const downloadBtn = document.getElementById('shareCardDownload');
        const shareBtn = document.getElementById('shareCardShare');
        if (!modal) return;

        if (closeBtn) closeBtn.addEventListener('click', () => modal.classList.remove('visible'));
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.classList.remove('visible');
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') modal.classList.remove('visible');
        });

        if (downloadBtn) downloadBtn.addEventListener('click', () => this.downloadShareCard());
        if (shareBtn) shareBtn.addEventListener('click', () => this.shareShareCard());
    },

    /**
     * Open and render the share card
     */
    openShareCard() {
        const modal = document.getElementById('shareCardModal');
        const canvas = document.getElementById('shareCardCanvas');
        if (!modal || !canvas) return;

        // Find furthest walker for card data
        const walker = (this.allWalkers || []).reduce((max, w) => {
            return (w.miles || 0) > (max.miles || 0) ? w : max;
        }, this.allWalkers[0] || {});

        // Wait for fonts then render
        document.fonts.ready.then(() => {
            this.renderShareCard(canvas, walker);
            modal.classList.add('visible');
        });
    },

    /**
     * Render the share card on canvas
     */
    renderShareCard(canvas, walker) {
        const ctx = canvas.getContext('2d');
        const W = 600, H = 400;

        // Parchment gradient background
        const bg = ctx.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, '#f4e4bc');
        bg.addColorStop(0.5, '#e8d5a5');
        bg.addColorStop(1, '#d4c4a0');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Gold border
        ctx.strokeStyle = '#b8860b';
        ctx.lineWidth = 6;
        ctx.strokeRect(8, 8, W - 16, H - 16);
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 2;
        ctx.strokeRect(14, 14, W - 28, H - 28);

        // Corner decorations
        const corners = [[20, 20], [W - 20, 20], [20, H - 20], [W - 20, H - 20]];
        corners.forEach(([cx, cy]) => {
            ctx.fillStyle = '#b8860b';
            ctx.font = '16px serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('\u25C6', cx, cy);
        });

        // Title
        ctx.fillStyle = '#2c1810';
        ctx.font = 'bold 28px Cinzel, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('Walk to Mordor', W / 2, 36);

        // Decorative line
        ctx.strokeStyle = '#b8860b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(150, 72);
        ctx.lineTo(450, 72);
        ctx.stroke();

        // Walker info
        const miles = walker.miles || JourneyRoute.stepsToMiles(walker.steps || 0);
        const percent = ((miles / JourneyRoute.totalMiles) * 100).toFixed(1);
        const currentLocation = JourneyRoute.getCurrentWaypoint(miles);

        ctx.fillStyle = '#4a3728';
        ctx.font = '18px Crimson Text, serif';
        ctx.fillText(walker.name || 'Walker', W / 2, 84);

        // Stats
        ctx.font = 'bold 36px Cinzel, serif';
        ctx.fillStyle = '#b8860b';
        ctx.fillText(`${miles.toFixed(1)} miles`, W / 2, 115);

        ctx.font = '16px Crimson Text, serif';
        ctx.fillStyle = '#4a3728';
        ctx.fillText(`${(walker.steps || 0).toLocaleString()} steps | ${percent}% complete`, W / 2, 160);

        // Current location
        ctx.font = 'italic 15px Crimson Text, serif';
        ctx.fillStyle = '#6b5a4c';
        ctx.fillText(`Currently near ${currentLocation.name}`, W / 2, 185);

        // Progress bar
        const barX = 60, barY = 210, barW = W - 120, barH = 20;
        ctx.fillStyle = 'rgba(44, 24, 16, 0.15)';
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, barH, 10);
        ctx.fill();

        const fillW = barW * (miles / JourneyRoute.totalMiles);
        const barGrad = ctx.createLinearGradient(barX, 0, barX + fillW, 0);
        barGrad.addColorStop(0, '#b8860b');
        barGrad.addColorStop(1, '#ffd700');
        ctx.fillStyle = barGrad;
        ctx.beginPath();
        ctx.roundRect(barX, barY, Math.max(fillW, 10), barH, 10);
        ctx.fill();

        // Waypoint markers on progress bar
        ctx.fillStyle = 'rgba(44, 24, 16, 0.3)';
        JourneyRoute.waypoints.forEach(wp => {
            if (wp.miles > 0 && wp.miles < JourneyRoute.totalMiles) {
                const markerX = barX + (wp.miles / JourneyRoute.totalMiles) * barW;
                ctx.fillRect(markerX - 0.5, barY, 1, barH);
            }
        });

        // Start/End labels
        ctx.font = '10px Cinzel, serif';
        ctx.fillStyle = '#6b5a4c';
        ctx.textAlign = 'left';
        ctx.fillText('Hobbiton', barX, barY + barH + 14);
        ctx.textAlign = 'right';
        ctx.fillText('Mt. Doom', barX + barW, barY + barH + 14);

        // Tolkien quote
        ctx.textAlign = 'center';
        ctx.font = 'italic 14px Crimson Text, serif';
        ctx.fillStyle = '#6b5a4c';
        const quote = '"Not all those who wander are lost."';
        ctx.fillText(quote, W / 2, 290);
        ctx.font = '12px Crimson Text, serif';
        ctx.fillText('\u2014 J.R.R. Tolkien', W / 2, 310);

        // Date stamp
        ctx.font = '11px Crimson Text, serif';
        ctx.fillStyle = '#8b7355';
        ctx.fillText(new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }), W / 2, 365);
    },

    /**
     * Download the share card as PNG
     */
    downloadShareCard() {
        const canvas = document.getElementById('shareCardCanvas');
        if (!canvas) return;

        canvas.toBlob((blob) => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'walk-to-mordor-progress.png';
            a.click();
            URL.revokeObjectURL(url);
        }, 'image/png');
    },

    /**
     * Share the card via Web Share API or fall back to download
     */
    async shareShareCard() {
        const canvas = document.getElementById('shareCardCanvas');
        if (!canvas) return;

        if (navigator.share && navigator.canShare) {
            try {
                const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
                const file = new File([blob], 'walk-to-mordor-progress.png', { type: 'image/png' });
                if (navigator.canShare({ files: [file] })) {
                    await navigator.share({
                        title: 'Walk to Mordor Progress',
                        text: 'Check out my Walk to Mordor progress!',
                        files: [file]
                    });
                    return;
                }
            } catch (e) {
                // Fall through to download
            }
        }
        this.downloadShareCard();
    },

    /**
     * Escape HTML to prevent XSS
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => App.init());
