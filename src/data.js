// ============================================================
// UTBK 2025 Score Dashboard — Data Processing Layer
// Parses CSV and provides statistical analysis functions
// ============================================================

import csvText from '../data_skor_utbk_2025.csv?raw';

/**
 * Parse the CSV text into an array of objects.
 */
function parseCSV(text) {
    const lines = text.trim().split('\n');
    const headers = lines[0].split(',');

    return lines.slice(1)
        .map(line => {
            // Handle commas inside quoted fields (e.g., "Administrasi Keuangan & Perbankan")
            const values = [];
            let current = '';
            let inQuotes = false;
            for (const char of line) {
                if (char === '"') {
                    inQuotes = !inQuotes;
                } else if (char === ',' && !inQuotes) {
                    values.push(current.trim());
                    current = '';
                } else {
                    current += char;
                }
            }
            values.push(current.trim());

            const obj = {};
            headers.forEach((h, i) => {
                obj[h.trim()] = values[i] || '';
            });
            return obj;
        })
        .filter(row => row.Kode_Universitas && row.Universitas)
        .map(row => ({
            kode: row.Kode_Universitas,
            universitas: row.Universitas,
            tahun: parseInt(row.Tahun) || 2025,
            no: parseInt(row.No) || 0,
            jurusan: row.Jurusan,
            skor: parseFloat(row.Skor_UTBK) || null,
            hasil: row.Hasil,
            link: row.Link,
        }));
}

/** All parsed records */
export const allRecords = parseCSV(csvText);

/** Records with valid scores only */
export const validRecords = allRecords.filter(r => r.skor !== null);

// ============================================================
// Statistical helpers
// ============================================================

function mean(arr) {
    if (!arr.length) return 0;
    return arr.reduce((s, v) => s + v, 0) / arr.length;
}

function median(arr) {
    if (!arr.length) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function stddev(arr) {
    if (arr.length < 2) return 0;
    const m = mean(arr);
    return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / (arr.length - 1));
}

function percentile(arr, p) {
    if (!arr.length) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    const idx = (p / 100) * (sorted.length - 1);
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function computeStats(records) {
    const scores = records.filter(r => r.skor !== null).map(r => r.skor);
    const accepted = records.filter(r => r.hasil === 'Diterima');
    const rejected = records.filter(r => r.hasil === 'Ditolak');
    const acceptedScores = accepted.filter(r => r.skor !== null).map(r => r.skor);

    return {
        count: records.length,
        validCount: scores.length,
        mean: mean(scores),
        median: median(scores),
        min: scores.length ? Math.min(...scores) : 0,
        max: scores.length ? Math.max(...scores) : 0,
        stddev: stddev(scores),
        p25: percentile(scores, 25),
        p75: percentile(scores, 75),
        p90: percentile(scores, 90),
        acceptedCount: accepted.length,
        rejectedCount: rejected.length,
        acceptanceRate: records.length ? (accepted.length / records.length * 100) : 0,
        minAccepted: acceptedScores.length ? Math.min(...acceptedScores) : 0,
        maxAccepted: acceptedScores.length ? Math.max(...acceptedScores) : 0,
    };
}

// ============================================================
// Aggregated data exports
// ============================================================

/** Global stats across all records */
export const globalStats = computeStats(validRecords);

/** Unique university codes in order */
export const universityList = [...new Set(allRecords.map(r => r.kode))];

/** Full university name map */
export const universityNames = {};
allRecords.forEach(r => { universityNames[r.kode] = r.universitas; });

/** Stats per university */
export const uniStats = {};
universityList.forEach(code => {
    uniStats[code] = computeStats(allRecords.filter(r => r.kode === code));
});

/** Unique programs for autocomplete */
export const programList = [...new Set(allRecords.map(r => r.jurusan))].sort();

/**
 * Get stats for a specific program across all universities.
 */
export function getProgramStats(jurusan) {
    const records = validRecords.filter(r => r.jurusan === jurusan);
    const byUni = {};
    records.forEach(r => {
        if (!byUni[r.kode]) byUni[r.kode] = [];
        byUni[r.kode].push(r);
    });

    return {
        overall: computeStats(records),
        byUniversity: Object.fromEntries(
            Object.entries(byUni).map(([code, recs]) => [code, computeStats(recs)])
        ),
    };
}

/**
 * Top N most competitive programs by minimum accepted score.
 */
export function getTopPrograms(n = 20) {
    const programMap = {};
    validRecords
        .filter(r => r.hasil === 'Diterima')
        .forEach(r => {
            const key = `${r.kode}|${r.jurusan}`;
            if (!programMap[key]) {
                programMap[key] = { kode: r.kode, jurusan: r.jurusan, scores: [] };
            }
            programMap[key].scores.push(r.skor);
        });

    return Object.values(programMap)
        .map(p => ({
            kode: p.kode,
            jurusan: p.jurusan,
            minAccepted: Math.min(...p.scores),
            maxAccepted: Math.max(...p.scores),
            mean: mean(p.scores),
            count: p.scores.length,
        }))
        .sort((a, b) => b.minAccepted - a.minAccepted)
        .slice(0, n);
}

/**
 * Score distribution histogram data.
 * Returns { labels, counts } for bins of given width.
 */
export function getScoreDistribution(records = validRecords, binWidth = 20) {
    const scores = records.filter(r => r.skor !== null).map(r => r.skor);
    if (!scores.length) return { labels: [], counts: [] };

    const minScore = Math.floor(Math.min(...scores) / binWidth) * binWidth;
    const maxScore = Math.ceil(Math.max(...scores) / binWidth) * binWidth;

    const bins = [];
    for (let start = minScore; start < maxScore; start += binWidth) {
        bins.push({
            label: `${start}-${start + binWidth}`,
            start,
            end: start + binWidth,
            count: 0,
        });
    }

    scores.forEach(s => {
        const bin = bins.find(b => s >= b.start && s < b.end);
        if (bin) bin.count++;
        else if (bins.length) bins[bins.length - 1].count++; // edge: max score
    });

    return {
        labels: bins.map(b => b.label),
        counts: bins.map(b => b.count),
    };
}

/**
 * Filter records based on filter state.
 */
export function filterRecords(records, { universities, search, minScore, maxScore, outcome }) {
    return records.filter(r => {
        if (universities && universities.length && !universities.includes(r.kode)) return false;
        if (search && !r.jurusan.toLowerCase().includes(search.toLowerCase())) return false;
        if (minScore != null && r.skor !== null && r.skor < minScore) return false;
        if (maxScore != null && r.skor !== null && r.skor > maxScore) return false;
        if (outcome && outcome !== 'all' && r.hasil !== outcome) return false;
        return true;
    });
}

/**
 * Precomputed per-program accepted score stats.
 * Returns array of { kode, jurusan, min, avg, max, median, count }
 * sorted by min accepted score (highest first).
 */
export function getProgramAcceptedStats(filterUnis = null) {
    const accepted = validRecords.filter(r => r.hasil === 'Diterima');
    const programMap = {};

    accepted.forEach(r => {
        if (filterUnis && !filterUnis.includes(r.kode)) return;
        const key = `${r.kode}|${r.jurusan}`;
        if (!programMap[key]) {
            programMap[key] = { kode: r.kode, jurusan: r.jurusan, scores: [] };
        }
        programMap[key].scores.push(r.skor);
    });

    return Object.values(programMap)
        .filter(p => p.scores.length > 0)
        .map(p => ({
            kode: p.kode,
            jurusan: p.jurusan,
            min: Math.min(...p.scores),
            max: Math.max(...p.scores),
            avg: mean(p.scores),
            median: median(p.scores),
            count: p.scores.length,
        }))
        .sort((a, b) => b.min - a.min);
}
