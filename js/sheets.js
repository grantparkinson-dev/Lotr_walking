console.log('[sheets.js] Script loaded');

/**
 * Google Sheets Integration
 * Fetches step data from a public Google Sheet with multiple tabs
 */

const SheetsAPI = {
    // Configuration for each walker's sheet
    // Using direct published CSV URLs (File -> Share -> Publish to web -> CSV)
    walkerConfigs: {
        joely: {
            name: 'Joely',
            csvUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQvJLPuO1QDECi8Qxf95e0VslciqamZTaypJeP_vWPKD0BrGJ8UEbb6xMXjeu8Hqw/pub?output=csv'
        },
        kylie: {
            name: 'Kylie',
            csvUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTImu1nQsgkEnhMDrkirMmmkothjWvqCAq4Ev4WsPp11qVW7IveO0kJEWJM5mvIM6KpeSEBtIdGSyxv/pub?output=csv'
        },
    },

    // Currently selected walker (default to joely)
    selectedWalker: 'joely',

    // Outcome of the most recent fetchAllProgress() call, so the UI can tell
    // the user when it's showing stale/offline data instead of live data.
    lastFetchStatus: { live: 0, cached: 0, total: 0, allFresh: true },

    // Network timeout for sheet fetches (ms) before we fall back to cache.
    fetchTimeoutMs: 10000,

    /**
     * Safe localStorage access. Private mode / disabled storage / quota errors
     * must never crash the app, so every access is wrapped.
     */
    safeGet(key) {
        try {
            return localStorage.getItem(key);
        } catch (e) {
            console.warn(`[Storage] Read failed for ${key}:`, e.message);
            return null;
        }
    },

    safeSet(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (e) {
            console.warn(`[Storage] Write failed for ${key}:`, e.message);
        }
    },

    /**
     * Set the selected walker
     * @param {string} walkerId - 'joely' or 'kylie'
     */
    setSelectedWalker(walkerId) {
        if (this.walkerConfigs[walkerId]) {
            this.selectedWalker = walkerId;
            this.safeSet('selectedWalker', walkerId);
        }
    },

    /**
     * Get the saved walker selection from localStorage
     * @returns {string}
     */
    getSavedWalker() {
        return this.safeGet('selectedWalker') || 'joely';
    },

    /**
     * Save walker data to localStorage
     */
    saveToCache(walkerId, data) {
        const cacheKey = `walkerData_${walkerId}`;
        const cacheData = {
            ...data,
            cachedAt: new Date().toISOString()
        };
        this.safeSet(cacheKey, JSON.stringify(cacheData));
        console.log(`[Cache] Saved ${walkerId} data:`, cacheData);
    },

    /**
     * Load walker data from localStorage
     */
    loadFromCache(walkerId) {
        const cacheKey = `walkerData_${walkerId}`;
        const cached = this.safeGet(cacheKey);
        if (cached) {
            try {
                const data = JSON.parse(cached);
                console.log(`[Cache] Loaded ${walkerId} data from cache:`, data);
                return data;
            } catch (e) {
                console.warn(`[Cache] Corrupt cache for ${walkerId}, ignoring:`, e.message);
                return null;
            }
        }
        console.log(`[Cache] No cached data for ${walkerId}`);
        return null;
    },

    /**
     * Fetches progress for ALL walkers (for 3D view showing both)
     * @returns {Promise<Array<{name: string, miles: number, steps: number}>>}
     */
    async fetchAllProgress() {
        const results = [];
        const status = { live: 0, cached: 0, total: 0, allFresh: true };

        for (const walkerId of Object.keys(this.walkerConfigs)) {
            const walker = this.walkerConfigs[walkerId];
            status.total++;
            console.log(`[Fetch] Fetching ${walkerId}...`);

            try {
                const data = await this.fetchFromUrl(walker.csvUrl);
                if (data.totalMiles > 0) {
                    const walkerData = {
                        name: walker.name,
                        miles: data.totalMiles,
                        steps: Math.round(data.totalMiles * 2000),
                        history: data.history || []
                    };
                    results.push(walkerData);
                    this.saveToCache(walkerId, walkerData);
                    status.live++;
                    console.log(`[Fetch] Success! ${walker.name}: ${data.totalMiles} miles`);
                } else {
                    // Try cache
                    const cached = this.loadFromCache(walkerId);
                    if (cached) { results.push(cached); status.cached++; status.allFresh = false; }
                }
            } catch (error) {
                console.warn(`[Fetch] Failed for ${walker.name}:`, error.message);
                const cached = this.loadFromCache(walkerId);
                if (cached) { results.push(cached); status.cached++; status.allFresh = false; }
            }
        }

        this.lastFetchStatus = status;
        return results;
    },

    /**
     * Fetches progress for the selected walker
     * @returns {Promise<Array<{name: string, miles: number, steps: number}>>}
     */
    async fetchProgress() {
        const results = [];
        const walker = this.walkerConfigs[this.selectedWalker];
        const walkerId = this.selectedWalker;

        console.log(`[Fetch] Starting fetch for ${walkerId}...`);
        console.log(`[Fetch] URL: ${walker?.csvUrl}`);

        if (!walker || !walker.csvUrl) {
            console.error(`[Fetch] No config found for walker: ${walkerId}`);
            return this.getFromCacheOrEmpty(walkerId, walker?.name);
        }

        try {
            const data = await this.fetchFromUrl(walker.csvUrl);
            console.log(`[Fetch] Parsed data:`, data);

            if (data.totalMiles > 0) {
                const walkerData = {
                    name: walker.name,
                    miles: data.totalMiles,
                    steps: Math.round(data.totalMiles * 2000),
                    history: data.history || []
                };
                results.push(walkerData);
                // Cache successful fetch
                this.saveToCache(walkerId, walkerData);
                console.log(`[Fetch] Success! ${walker.name}: ${data.totalMiles} miles`);
            } else {
                console.warn(`[Fetch] Got 0 miles, falling back to cache`);
                return this.getFromCacheOrEmpty(walkerId, walker.name);
            }
        } catch (error) {
            console.error(`[Fetch] Failed for ${walker.name}:`, error);
            return this.getFromCacheOrEmpty(walkerId, walker.name);
        }

        return results;
    },

    /**
     * Get cached data or return empty array
     */
    getFromCacheOrEmpty(walkerId, walkerName) {
        const cached = this.loadFromCache(walkerId);
        if (cached) {
            console.log(`[Fetch] Using cached data for ${walkerName}`);
            return [cached];
        }
        console.warn(`[Fetch] No cached data available for ${walkerName}`);
        return [];
    },

    /**
     * Fetches and parses CSV from a direct URL
     * @param {string} url - The published CSV URL
     * @returns {Promise<{totalMiles: number}>}
     */
    async fetchFromUrl(url) {
        // Add cache-busting parameter to ensure fresh data
        const cacheBuster = `_cb=${Date.now()}`;
        const separator = url.includes('?') ? '&' : '?';
        let fetchUrl = `${url}${separator}${cacheBuster}`;

        console.log(`[Fetch] Attempting direct fetch: ${fetchUrl}`);

        // Fetch with a timeout so a hung connection can't stall the whole app.
        const fetchWithTimeout = (u) => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), this.fetchTimeoutMs);
            return fetch(u, { signal: controller.signal }).finally(() => clearTimeout(timer));
        };

        // Try direct fetch first
        let response;
        try {
            response = await fetchWithTimeout(fetchUrl);
            console.log(`[Fetch] Direct fetch response status: ${response.status}`);
        } catch (e) {
            // If CORS error or timeout, try with a proxy
            console.log(`[Fetch] Direct fetch failed with error:`, e.message);
            console.log(`[Fetch] Trying CORS proxy...`);
            fetchUrl = `https://corsproxy.io/?${encodeURIComponent(url)}`;
            response = await fetchWithTimeout(fetchUrl);
            console.log(`[Fetch] Proxy fetch response status: ${response.status}`);
        }

        if (!response.ok) {
            throw new Error(`Failed to fetch sheet: ${response.status}`);
        }

        const csvText = await response.text();
        console.log(`[Fetch] CSV text length: ${csvText.length} chars`);
        console.log(`[Fetch] CSV first 500 chars:`, csvText.substring(0, 500));

        return this.parseWalkToMordorCSV(csvText);
    },

    /**
     * Parses the Walk to Mordor spreadsheet format
     * The sheet has a config section at the top, then a header row with "Total",
     * followed by daily data rows. We need the last value in the Total column.
     * @param {string} csvText
     * @returns {{totalMiles: number}}
     */
    parseWalkToMordorCSV(csvText) {
        const lines = csvText.trim().split('\n');
        console.log(`[Parse] Total lines: ${lines.length}`);

        // Find the header row that contains "Total" as a column header
        let totalColumnIndex = -1;
        let dataStartRow = -1;
        let headerColumns = null;

        for (let i = 0; i < lines.length; i++) {
            const columns = this.parseCSVLine(lines[i]);
            const totalIdx = columns.findIndex((col, idx) =>
                col.toLowerCase().trim() === 'total' && idx >= 3
            );

            if (totalIdx !== -1) {
                totalColumnIndex = totalIdx;
                dataStartRow = i + 1;
                headerColumns = columns;
                console.log(`[Parse] Found "Total" header at row ${i}, column ${totalIdx}`);
                console.log(`[Parse] Header row:`, columns);
                break;
            }
        }

        if (totalColumnIndex === -1) {
            console.error(`[Parse] Could not find "Total" column header!`);
            console.log(`[Parse] First 10 lines:`);
            lines.slice(0, 10).forEach((line, i) => {
                console.log(`  Line ${i}:`, this.parseCSVLine(line));
            });
            return { totalMiles: 0 };
        }

        // Locate the daily columns by header name. The Walk to Mordor sheet's
        // layout is: Date (month label) | Challenge ("Day N") | Steps | Miles | Total.
        // We use the sheet's own per-day Miles/Steps and the "Day N" counter
        // rather than fragile calendar-date parsing.
        const cols = this.locateColumns(headerColumns, totalColumnIndex);

        const history = [];
        let lastTotal = 0;
        let lastValidRow = -1;

        for (let i = dataStartRow; i < lines.length; i++) {
            const c = this.parseCSVLine(lines[i]);
            if (c.length <= totalColumnIndex) continue;

            const total = parseFloat((c[totalColumnIndex] || '').replace(/[, ]/g, ''));
            if (isNaN(total) || total <= 0) continue; // skip blank / non-data rows
            lastTotal = total;
            lastValidRow = i;

            // Day number from a "Day 33" style cell (Challenge column).
            let day = null;
            if (cols.day >= 0) {
                const m = /(\d+)/.exec(c[cols.day] || '');
                if (m) day = parseInt(m[1], 10);
            }

            const miles = cols.miles >= 0 ? parseFloat((c[cols.miles] || '').replace(/[, ]/g, '')) : NaN;
            const steps = cols.steps >= 0 ? parseFloat((c[cols.steps] || '').replace(/[, ]/g, '')) : NaN;
            const month = cols.date >= 0 ? (c[cols.date] || '').trim() : null;

            // A "day" row needs both a day number and a daily-miles figure.
            // Milestone divider rows (e.g. "Bree") have a total but no day.
            if (day !== null && !isNaN(miles)) {
                history.push({
                    day,
                    miles,
                    steps: isNaN(steps) ? null : steps,
                    total,
                    month: month || null
                });
            }
        }

        console.log(`[Parse] Last total: ${lastTotal} (row ${lastValidRow}); ` +
            `${history.length} day-rows; cols=${JSON.stringify(cols)}`);
        return { totalMiles: lastTotal, history };
    },

    /**
     * Map the sheet's columns to roles by header name, with sensible fallbacks
     * relative to the Total column for the standard Walk to Mordor layout.
     * @returns {{date:number, day:number, steps:number, miles:number}}
     */
    locateColumns(headerColumns, totalColumnIndex) {
        const find = (re) => headerColumns
            ? headerColumns.findIndex(h => re.test((h || '').toLowerCase().trim()))
            : -1;

        let date = find(/^date$/);
        let day = find(/challenge|^day$/);
        let steps = find(/step/);
        let miles = find(/^miles?$/);

        // Fallback to the canonical layout (Date | Challenge | Steps | Miles | Total).
        if (miles === -1 && totalColumnIndex >= 1) miles = totalColumnIndex - 1;
        if (steps === -1 && totalColumnIndex >= 2) steps = totalColumnIndex - 2;
        if (day === -1 && totalColumnIndex >= 3) day = totalColumnIndex - 3;
        if (date === -1 && totalColumnIndex >= 4) date = totalColumnIndex - 4;

        return { date, day, steps, miles };
    },

    /**
     * Parse a CSV line handling quoted values
     * @param {string} line
     * @returns {string[]}
     */
    parseCSVLine(line) {
        const result = [];
        let current = '';
        let inQuotes = false;

        for (let i = 0; i < line.length; i++) {
            const char = line[i];

            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
                result.push(current.trim());
                current = '';
            } else {
                current += char;
            }
        }
        result.push(current.trim());

        return result;
    },

    /**
     * Validates the sheet URL is configured
     * @returns {boolean}
     */
    isConfigured() {
        const walker = this.walkerConfigs[this.selectedWalker];
        return walker &&
               walker.csvUrl &&
               walker.csvUrl.includes('docs.google.com');
    }
};

// For demo/testing when no sheet is configured or fetch fails
const DemoData = {
    // Hardcoded walker data as fallback
    hardcodedWalkers: {
        joely: { name: 'Joely', miles: 843.7, steps: 1687400 },
        kylie: { name: 'Kylie', miles: 571.3, steps: 1142600 }
    },

    /**
     * Build a plausible daily history (cumulative miles ending today) so the
     * calendar/records/heatmap features have something to render in demo mode.
     * Deterministic shape (no Math.random) so it's stable across reloads.
     */
    generateHistory(totalMiles, days = 150) {
        const raw = [];
        let sum = 0;
        for (let i = 0; i < days; i++) {
            const dow = i % 7;
            const weekend = (dow === 5 || dow === 6) ? 1.5 : 1;        // walk more on weekends
            const wobble = 0.5 + (Math.sin(i * 1.7) + 1) / 2;          // 0.5..1.5 variation
            const rest = (i % 9 === 4) ? 0 : 1;                        // a rest day every ~9 days
            const v = weekend * wobble * rest;
            raw.push(v);
            sum += v;
        }
        const scale = totalMiles / (sum || 1);
        let cum = 0;
        return raw.map((v, i) => {
            const miles = Math.round(v * scale * 100) / 100;
            cum += miles;
            return { day: i + 1, miles, steps: Math.round(miles * 2000), total: Math.round(cum * 10) / 10, month: null };
        });
    },

    withHistory(walker) {
        return { ...walker, history: this.generateHistory(walker.miles) };
    },

    getWalkers() {
        const selectedWalker = SheetsAPI.selectedWalker;
        if (selectedWalker === 'kylie') {
            return [this.withHistory(this.hardcodedWalkers.kylie)];
        }
        return [this.withHistory(this.hardcodedWalkers.joely)];
    },

    // Get both walkers for views that show everyone
    getAllWalkers() {
        return [
            this.withHistory(this.hardcodedWalkers.joely),
            this.withHistory(this.hardcodedWalkers.kylie)
        ];
    }
};
