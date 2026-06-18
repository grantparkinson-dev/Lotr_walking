console.log('[stats.js] Script loaded');

/**
 * JourneyStats
 * Pure helpers over a walker's daily history. The Walk to Mordor sheet tracks
 * progress by a "Day N" challenge counter (not calendar dates) and gives us the
 * miles walked each day directly, so everything here is indexed by day number.
 *
 * Input `history` is an array of:
 *   { day: number, miles: number, steps: number|null, total: number, month: string|null }
 * ordered roughly chronologically. All functions are side-effect free and
 * return empty/null when there's nothing to work with.
 */
const JourneyStats = {
    /** Valid day-rows, de-duplicated by day (last wins), sorted ascending. */
    dailySeries(history) {
        if (!Array.isArray(history)) return [];
        const byDay = new Map();
        for (const h of history) {
            if (h && typeof h.day === 'number' && !isNaN(h.miles)) byDay.set(h.day, h);
        }
        return [...byDay.values()].sort((a, b) => a.day - b.day);
    },

    /**
     * Fill gaps between the first and last logged day with 0-mile days so
     * streaks and rolling windows are correct.
     * @returns {Array<{day:number, miles:number}>}
     */
    filledByDay(series) {
        if (!series.length) return [];
        const byDay = new Map(series.map(s => [s.day, s.miles]));
        const first = series[0].day, last = series[series.length - 1].day;
        const out = [];
        for (let d = first; d <= last; d++) out.push({ day: d, miles: byDay.get(d) || 0 });
        return out;
    },

    /** Best single day. @returns {{day, miles, month}|null} */
    bestDay(series) {
        if (!series.length) return null;
        return series.reduce((best, d) => (d.miles > best.miles ? d : best), series[0]);
    },

    /**
     * Best 7-consecutive-day window.
     * @returns {{miles:number, startDay:number, endDay:number}|null}
     */
    bestWeek(filled) {
        if (!filled.length) return null;
        let best = { miles: -1, startDay: filled[0].day, endDay: filled[0].day };
        let sum = 0;
        for (let i = 0; i < filled.length; i++) {
            sum += filled[i].miles;
            if (i >= 7) sum -= filled[i - 7].miles;
            if (i >= 6 && sum > best.miles) {
                best = { miles: sum, startDay: filled[i - 6].day, endDay: filled[i].day };
            }
        }
        if (best.miles < 0) {
            best = {
                miles: filled.reduce((s, d) => s + d.miles, 0),
                startDay: filled[0].day,
                endDay: filled[filled.length - 1].day
            };
        }
        return best;
    },

    /** Longest run of consecutive active (>0 mile) days. */
    longestStreak(filled) {
        let best = 0, run = 0;
        for (const d of filled) {
            run = d.miles > 0 ? run + 1 : 0;
            if (run > best) best = run;
        }
        return best;
    },

    /** Active-day run ending on the most recent logged day. */
    currentStreak(filled) {
        let run = 0;
        for (let i = filled.length - 1; i >= 0; i--) {
            if (filled[i].miles > 0) run++; else break;
        }
        return run;
    },

    /** Total miles over the last `n` logged days (recent-pace window). */
    recentMiles(series, n = 7) {
        if (!series.length) return 0;
        return series.slice(-n).reduce((s, d) => s + d.miles, 0);
    }
};
