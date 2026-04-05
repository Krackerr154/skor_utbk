// ============================================================
// UTBK 2025 Score Dashboard — Main Entry Point
// Initializes charts, filters, data table
// ============================================================

import './index.css';
import {
    Chart,
    BarController,
    LineController,
    ScatterController,
    RadarController,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    RadialLinearScale,
    Tooltip,
    Legend,
    Filler,
} from 'chart.js';

Chart.register(
    BarController, LineController, ScatterController, RadarController,
    CategoryScale, LinearScale, PointElement, LineElement, BarElement,
    RadialLinearScale, Tooltip, Legend, Filler
);

import {
    allRecords, validRecords, globalStats, universityList,
    universityNames, uniStats, programList,
    getTopPrograms, getScoreDistribution, filterRecords,
} from './data.js';

// ============================================================
// Chart.js defaults for dark theme
// ============================================================
Chart.defaults.color = '#94a3b8';
Chart.defaults.borderColor = 'rgba(255,255,255,0.06)';
Chart.defaults.font.family = "'Inter', sans-serif";
Chart.defaults.font.size = 12;
Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(15, 23, 42, 0.95)';
Chart.defaults.plugins.tooltip.titleColor = '#f1f5f9';
Chart.defaults.plugins.tooltip.bodyColor = '#94a3b8';
Chart.defaults.plugins.tooltip.borderColor = 'rgba(255,255,255,0.1)';
Chart.defaults.plugins.tooltip.borderWidth = 1;
Chart.defaults.plugins.tooltip.cornerRadius = 8;
Chart.defaults.plugins.tooltip.padding = 12;
Chart.defaults.plugins.legend.labels.usePointStyle = true;
Chart.defaults.plugins.legend.labels.pointStyle = 'circle';
Chart.defaults.plugins.legend.labels.padding = 16;

const COLORS = [
    '#06b6d4', '#8b5cf6', '#f43f5e', '#10b981', '#f59e0b',
    '#ec4899', '#3b82f6', '#14b8a6', '#f97316',
];

// Per-university unique colors
const UNI_COLORS = {};
universityList.forEach((code, i) => { UNI_COLORS[code] = COLORS[i % COLORS.length]; });

// ============================================================
// State
// ============================================================
let activeUniversities = [...universityList];
let focusedUni = null; // null = global view, string = focused university
let currentFiltered = [...allRecords];
let sortColumn = 'skor';
let sortDirection = 'desc';
let currentPage = 1;
const PAGE_SIZE = 50;

// Chart instances
let charts = {};
let profileChart = null;

// Search autocomplete state
let searchFocusIndex = -1;
let searchSuggestions = [];

// ============================================================
// 1. KPI Cards
// ============================================================
function renderKPIs(records) {
    const valid = records.filter(r => r.skor !== null);
    const scores = valid.map(r => r.skor);
    const accepted = valid.filter(r => r.hasil === 'Diterima');
    const highest = scores.length ? Math.max(...scores) : 0;
    const avgScore = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
    const acceptRate = valid.length ? (accepted.length / valid.length * 100) : 0;
    const uniquePrograms = new Set(records.map(r => r.jurusan)).size;

    const kpis = [
        { label: 'Total Data', value: records.length.toLocaleString('id-ID'), detail: `${new Set(records.map(r => r.kode)).size} universitas` },
        { label: 'Skor Tertinggi', value: highest.toFixed(1), detail: findRecordWithScore(records, highest) },
        { label: 'Rata-rata Skor', value: avgScore.toFixed(1), detail: `Median: ${globalStats.median.toFixed(1)}` },
        { label: 'Tingkat Masuk', value: `${acceptRate.toFixed(1)}%`, detail: `${accepted.length} diterima` },
        { label: 'Program Studi', value: uniquePrograms.toLocaleString('id-ID'), detail: 'Program unik' },
        { label: 'Skor Min. Diterima', value: globalStats.minAccepted.toFixed(1), detail: 'Skor terendah yang diterima' },
    ];

    const grid = document.getElementById('kpi-grid');
    grid.innerHTML = kpis.map((k, i) => `
    <div class="kpi-card animate-in delay-${i + 1}">
      <div class="kpi-card__label">${k.label}</div>
      <div class="kpi-card__value gradient-text">${k.value}</div>
      <div class="kpi-card__detail">${k.detail}</div>
    </div>
  `).join('');
}

function findRecordWithScore(records, score) {
    const r = records.find(rec => rec.skor === score);
    return r ? `${r.kode} — ${r.jurusan}` : '';
}

// ============================================================
// 2. University Selector Cards (NEW — replaces old toggles)
// ============================================================
function renderUniSelector() {
    const container = document.getElementById('uni-selector');

    // "Semua" card
    let html = `
    <div class="uni-card uni-card--all ${focusedUni === null ? 'active' : ''}"
         data-uni="__all__" style="--uni-color: #94a3b8;">
      <div class="uni-card__code">🏛️</div>
      <div class="uni-card__name">Semua Universitas</div>
      <div class="uni-card__stats">
        <div class="uni-card__stat">
          <span class="uni-card__stat-value">${allRecords.length}</span>
          <span class="uni-card__stat-label">Data</span>
        </div>
        <div class="uni-card__stat">
          <span class="uni-card__stat-value">9</span>
          <span class="uni-card__stat-label">PTN</span>
        </div>
      </div>
    </div>`;

    // Per-university cards
    html += universityList.map(code => {
        const stats = uniStats[code];
        const color = UNI_COLORS[code];
        const isActive = focusedUni === code;
        return `
    <div class="uni-card ${isActive ? 'active' : ''}"
         data-uni="${code}" style="--uni-color: ${color};">
      <div class="uni-card__code">${code}</div>
      <div class="uni-card__name">${universityNames[code]}</div>
      <div class="uni-card__stats">
        <div class="uni-card__stat">
          <span class="uni-card__stat-value">${stats.count}</span>
          <span class="uni-card__stat-label">Data</span>
        </div>
        <div class="uni-card__stat">
          <span class="uni-card__stat-value">${stats.mean.toFixed(0)}</span>
          <span class="uni-card__stat-label">Avg</span>
        </div>
        <div class="uni-card__stat">
          <span class="uni-card__stat-value">${stats.acceptanceRate.toFixed(0)}%</span>
          <span class="uni-card__stat-label">Masuk</span>
        </div>
      </div>
    </div>`;
    }).join('');

    container.innerHTML = html;

    // Click handler
    container.addEventListener('click', e => {
        const card = e.target.closest('.uni-card');
        if (!card) return;
        const code = card.dataset.uni;

        if (code === '__all__') {
            // Reset to global view
            focusedUni = null;
            activeUniversities = [...universityList];
            hideUniProfile();
        } else {
            // Focus on this university
            focusedUni = code;
            activeUniversities = [code];
            showUniProfile(code);
        }

        // Update active state visually
        container.querySelectorAll('.uni-card').forEach(c => c.classList.remove('active'));
        card.classList.add('active');

        applyFilters();
    });
}

// ============================================================
// 2b. University Profile Panel (NEW)
// ============================================================
function showUniProfile(code) {
    const section = document.getElementById('uni-profile-section');
    const panel = document.getElementById('uni-profile');
    const stats = uniStats[code];
    const color = UNI_COLORS[code];

    // Gather program-level data
    const uniRecords = allRecords.filter(r => r.kode === code);
    const programMap = {};
    uniRecords.forEach(r => {
        if (!programMap[r.jurusan]) programMap[r.jurusan] = { accepted: [], rejected: [], all: [] };
        programMap[r.jurusan].all.push(r);
        if (r.hasil === 'Diterima') programMap[r.jurusan].accepted.push(r);
        else programMap[r.jurusan].rejected.push(r);
    });

    const programs = Object.keys(programMap).map(name => {
        const p = programMap[name];
        const acceptedScores = p.accepted.filter(r => r.skor !== null).map(r => r.skor);
        const allScores = p.all.filter(r => r.skor !== null).map(r => r.skor);
        return {
            name,
            count: p.all.length,
            accepted: p.accepted.length,
            rejected: p.rejected.length,
            minAccepted: acceptedScores.length ? Math.min(...acceptedScores) : null,
            avg: allScores.length ? (allScores.reduce((a, b) => a + b, 0) / allScores.length) : 0,
        };
    }).sort((a, b) => (b.minAccepted || 0) - (a.minAccepted || 0));

    // Find most competitive program
    const topProgram = programs.find(p => p.minAccepted !== null);

    panel.style.setProperty('--uni-color', color);
    panel.innerHTML = `
    <div class="uni-profile__header">
      <div class="uni-profile__header-content">
        <h2 class="uni-profile__title">
          <span class="uni-profile__code">${code}</span>${universityNames[code]}
        </h2>
        <button class="uni-profile__close" id="profile-close">✕ Kembali ke Semua</button>
      </div>
    </div>
    <div class="uni-profile__kpis">
      <div class="uni-profile__kpi">
        <div class="uni-profile__kpi-value gradient-text">${stats.max.toFixed(1)}</div>
        <div class="uni-profile__kpi-label">Skor Tertinggi</div>
      </div>
      <div class="uni-profile__kpi">
        <div class="uni-profile__kpi-value gradient-text">${stats.minAccepted.toFixed(1)}</div>
        <div class="uni-profile__kpi-label">Min. Diterima</div>
      </div>
      <div class="uni-profile__kpi">
        <div class="uni-profile__kpi-value gradient-text">${stats.mean.toFixed(1)}</div>
        <div class="uni-profile__kpi-label">Rata-rata</div>
      </div>
      <div class="uni-profile__kpi">
        <div class="uni-profile__kpi-value gradient-text">${stats.acceptanceRate.toFixed(1)}%</div>
        <div class="uni-profile__kpi-label">Tingkat Masuk</div>
      </div>
      <div class="uni-profile__kpi">
        <div class="uni-profile__kpi-value gradient-text">${programs.length}</div>
        <div class="uni-profile__kpi-label">Program Studi</div>
      </div>
      <div class="uni-profile__kpi">
        <div class="uni-profile__kpi-value" style="color: var(--uni-color);">${topProgram ? topProgram.name.substring(0, 20) : '—'}</div>
        <div class="uni-profile__kpi-label">Paling Kompetitif</div>
      </div>
    </div>
    <div class="uni-profile__body">
      <div>
        <h4 style="font-size: var(--text-sm); color: var(--text-muted); margin-bottom: var(--space-sm); text-transform: uppercase; letter-spacing: 0.06em;">Distribusi Skor</h4>
        <div class="uni-profile__chart-wrapper">
          <canvas id="profile-chart"></canvas>
        </div>
      </div>
      <div>
        <h4 style="font-size: var(--text-sm); color: var(--text-muted); margin-bottom: var(--space-sm); text-transform: uppercase; letter-spacing: 0.06em;">Program Studi (${programs.length})</h4>
        <div class="uni-profile__programs">
          <table class="uni-profile__programs-table">
            <thead>
              <tr>
                <th>Program</th>
                <th>Min Diterima</th>
                <th>Rata-rata</th>
                <th>Data</th>
              </tr>
            </thead>
            <tbody>
              ${programs.map(p => `
              <tr>
                <td>${p.name}</td>
                <td>${p.minAccepted !== null ? `<span style="color: #10b981; font-weight: 600;">${p.minAccepted.toFixed(1)}</span>` : '<span style="color: var(--text-muted);">—</span>'}</td>
                <td>${p.avg.toFixed(1)}</td>
                <td>${p.count}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;

    section.style.display = '';

    // Render mini histogram for this university
    if (profileChart) { profileChart.destroy(); profileChart = null; }
    const uniValidRecords = uniRecords.filter(r => r.skor !== null);
    const { labels, counts } = getScoreDistribution(uniValidRecords, 15);

    profileChart = new Chart(document.getElementById('profile-chart'), {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Frekuensi',
                data: counts,
                backgroundColor: color + '66',
                borderColor: color,
                borderWidth: 1,
                borderRadius: 4,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.04)' } },
                x: { grid: { display: false }, ticks: { font: { size: 10 } } },
            },
        },
    });

    // Close button handler
    document.getElementById('profile-close').addEventListener('click', () => {
        focusedUni = null;
        activeUniversities = [...universityList];
        hideUniProfile();
        // Reset card active state
        document.querySelectorAll('.uni-card').forEach(c => c.classList.remove('active'));
        document.querySelector('.uni-card--all')?.classList.add('active');
        applyFilters();
    });

    // Smooth scroll to profile
    section.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function hideUniProfile() {
    document.getElementById('uni-profile-section').style.display = 'none';
    if (profileChart) { profileChart.destroy(); profileChart = null; }
}

// ============================================================
// 3. Filters
// ============================================================
function getFilterState() {
    return {
        universities: activeUniversities,
        search: document.getElementById('filter-search').value,
        minScore: parseInt(document.getElementById('filter-min-score').value),
        maxScore: parseInt(document.getElementById('filter-max-score').value),
        outcome: document.getElementById('filter-outcome').value,
    };
}

function applyFilters() {
    const state = getFilterState();
    currentFiltered = filterRecords(allRecords, state);
    currentPage = 1;
    renderKPIs(currentFiltered);
    updateCharts(currentFiltered);
    renderTable(currentFiltered);
}

function initFilters() {
    // Search input with autocomplete
    const searchInput = document.getElementById('filter-search');
    const searchDropdown = document.getElementById('search-dropdown');

    searchInput.addEventListener('input', () => {
        const query = searchInput.value.trim();
        if (query.length >= 2) {
            renderSearchSuggestions(query);
        } else {
            closeSearchDropdown();
        }
        debounce(applyFilters, 300)();
    });

    searchInput.addEventListener('keydown', e => {
        if (!searchDropdown.classList.contains('open')) return;
        const items = searchDropdown.querySelectorAll('.search-suggestion');
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            searchFocusIndex = Math.min(searchFocusIndex + 1, items.length - 1);
            updateSearchFocus(items);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            searchFocusIndex = Math.max(searchFocusIndex - 1, 0);
            updateSearchFocus(items);
        } else if (e.key === 'Enter' && searchFocusIndex >= 0) {
            e.preventDefault();
            const selected = searchSuggestions[searchFocusIndex];
            if (selected) {
                searchInput.value = selected.name;
                closeSearchDropdown();
                applyFilters();
            }
        } else if (e.key === 'Escape') {
            closeSearchDropdown();
        }
    });

    searchInput.addEventListener('focus', () => {
        const query = searchInput.value.trim();
        if (query.length >= 2) renderSearchSuggestions(query);
    });

    // Close dropdown when clicking outside
    document.addEventListener('click', e => {
        if (!e.target.closest('.filter-group')) closeSearchDropdown();
    });

    document.getElementById('filter-outcome').addEventListener('change', applyFilters);

    const minSlider = document.getElementById('filter-min-score');
    const maxSlider = document.getElementById('filter-max-score');
    const minLabel = document.getElementById('min-score-val');
    const maxLabel = document.getElementById('max-score-val');

    minSlider.addEventListener('input', () => {
        minLabel.textContent = minSlider.value;
        if (parseInt(minSlider.value) > parseInt(maxSlider.value)) {
            maxSlider.value = minSlider.value;
            maxLabel.textContent = maxSlider.value;
        }
        debounce(applyFilters, 200)();
    });

    maxSlider.addEventListener('input', () => {
        maxLabel.textContent = maxSlider.value;
        if (parseInt(maxSlider.value) < parseInt(minSlider.value)) {
            minSlider.value = maxSlider.value;
            minLabel.textContent = minSlider.value;
        }
        debounce(applyFilters, 200)();
    });
}

// ============================================================
// 3b. Search Autocomplete (NEW)
// ============================================================
function renderSearchSuggestions(query) {
    const dropdown = document.getElementById('search-dropdown');
    const lowerQuery = query.toLowerCase();

    // Find unique program names matching the query
    const matchSet = new Map();
    allRecords.forEach(r => {
        if (r.jurusan.toLowerCase().includes(lowerQuery)) {
            if (!matchSet.has(r.jurusan)) {
                matchSet.set(r.jurusan, new Set());
            }
            matchSet.get(r.jurusan).add(r.kode);
        }
    });

    searchSuggestions = [...matchSet.entries()].slice(0, 15).map(([name, unis]) => ({
        name,
        unis: [...unis],
    }));

    searchFocusIndex = -1;

    if (searchSuggestions.length === 0) {
        dropdown.innerHTML = '<div class="search-no-results">Tidak ditemukan program studi</div>';
    } else {
        dropdown.innerHTML = searchSuggestions.map((s, i) => {
            // Highlight matched text
            const idx = s.name.toLowerCase().indexOf(lowerQuery);
            const before = s.name.substring(0, idx);
            const match = s.name.substring(idx, idx + query.length);
            const after = s.name.substring(idx + query.length);
            const highlighted = `${before}<mark>${match}</mark>${after}`;

            const uniBadges = s.unis.map(u =>
                `<span class="search-suggestion__uni-badge" style="border-color: ${UNI_COLORS[u]}40; color: ${UNI_COLORS[u]};">${u}</span>`
            ).join('');

            return `
            <div class="search-suggestion" data-index="${i}">
              <span class="search-suggestion__name">${highlighted}</span>
              <div class="search-suggestion__unis">${uniBadges}</div>
            </div>`;
        }).join('');
    }

    dropdown.classList.add('open');

    // Click handler for suggestions
    dropdown.querySelectorAll('.search-suggestion').forEach(el => {
        el.addEventListener('click', () => {
            const idx = parseInt(el.dataset.index);
            const selected = searchSuggestions[idx];
            if (selected) {
                document.getElementById('filter-search').value = selected.name;
                closeSearchDropdown();
                applyFilters();
            }
        });
    });
}

function updateSearchFocus(items) {
    items.forEach((el, i) => {
        el.classList.toggle('focused', i === searchFocusIndex);
        if (i === searchFocusIndex) el.scrollIntoView({ block: 'nearest' });
    });
}

function closeSearchDropdown() {
    document.getElementById('search-dropdown').classList.remove('open');
    searchFocusIndex = -1;
    searchSuggestions = [];
}

// ============================================================
// 4. Charts
// ============================================================
function initCharts() {
    createUniChart();
    createDistChart();
    createAcceptanceChart();
    createSpreadChart();
    createTopProgramsChart();
    createScatterChart();
    createRadarChart();
}

function updateCharts(records) {
    updateUniChart(records);
    updateDistChart(records);
    updateAcceptanceChart(records);
    updateSpreadChart(records);
    updateScatterChart(records);
    updateRadarChart(records);
    // Top programs stays static
}

// --- University Mean Scores ---
function createUniChart() {
    const labels = universityList.map(c => c);
    const data = universityList.map(c => uniStats[c].mean);

    charts.uni = new Chart(document.getElementById('chart-uni'), {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Rata-rata Skor',
                data,
                backgroundColor: COLORS.map(c => c + '99'),
                borderColor: COLORS,
                borderWidth: 1,
                borderRadius: 6,
                barPercentage: 0.7,
            }],
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: ctx => `Rata-rata: ${ctx.raw.toFixed(1)} | Data: ${uniStats[ctx.label]?.validCount || 0}`,
                    },
                },
            },
            scales: {
                x: { beginAtZero: false, min: 600, grid: { color: 'rgba(255,255,255,0.04)' } },
                y: { grid: { display: false } },
            },
        },
    });
}

function updateUniChart(records) {
    const unis = activeUniversities;
    const data = unis.map(code => {
        const recs = records.filter(r => r.kode === code && r.skor !== null);
        return recs.length ? recs.reduce((s, r) => s + r.skor, 0) / recs.length : 0;
    });
    charts.uni.data.labels = unis;
    charts.uni.data.datasets[0].data = data;
    charts.uni.data.datasets[0].backgroundColor = unis.map((_, i) => COLORS[i % COLORS.length] + '99');
    charts.uni.data.datasets[0].borderColor = unis.map((_, i) => COLORS[i % COLORS.length]);
    charts.uni.update('none');
}

// --- Score Distribution Histogram ---
function createDistChart() {
    const { labels, counts } = getScoreDistribution(validRecords, 20);

    charts.dist = new Chart(document.getElementById('chart-dist'), {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Frekuensi',
                data: counts,
                backgroundColor: '#06b6d466',
                borderColor: '#06b6d4',
                borderWidth: 1,
                borderRadius: 4,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        title: ctx => `Rentang Skor: ${ctx[0].label}`,
                        label: ctx => `${ctx.raw} peserta`,
                    },
                },
            },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.04)' } },
                x: { grid: { display: false } },
            },
        },
    });
}

function updateDistChart(records) {
    const { labels, counts } = getScoreDistribution(records, 20);
    charts.dist.data.labels = labels;
    charts.dist.data.datasets[0].data = counts;
    charts.dist.update('none');
}

// --- Acceptance Rate ---
function createAcceptanceChart() {
    const labels = universityList;
    const accepted = labels.map(c => allRecords.filter(r => r.kode === c && r.hasil === 'Diterima').length);
    const rejected = labels.map(c => allRecords.filter(r => r.kode === c && r.hasil === 'Ditolak').length);

    charts.acceptance = new Chart(document.getElementById('chart-acceptance'), {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'Diterima',
                    data: accepted,
                    backgroundColor: '#10b98199',
                    borderColor: '#10b981',
                    borderWidth: 1,
                    borderRadius: 4,
                },
                {
                    label: 'Ditolak',
                    data: rejected,
                    backgroundColor: '#f43f5e99',
                    borderColor: '#f43f5e',
                    borderWidth: 1,
                    borderRadius: 4,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top' },
            },
            scales: {
                x: { stacked: true, grid: { display: false } },
                y: { stacked: true, beginAtZero: true, grid: { color: 'rgba(255,255,255,0.04)' } },
            },
        },
    });
}

function updateAcceptanceChart(records) {
    const unis = activeUniversities;
    const accepted = unis.map(c => records.filter(r => r.kode === c && r.hasil === 'Diterima').length);
    const rejected = unis.map(c => records.filter(r => r.kode === c && r.hasil === 'Ditolak').length);
    charts.acceptance.data.labels = unis;
    charts.acceptance.data.datasets[0].data = accepted;
    charts.acceptance.data.datasets[1].data = rejected;
    charts.acceptance.update('none');
}

// --- Score Spread (simulated box plot with floating bars) ---
function createSpreadChart() {
    const labels = universityList;
    const stats = labels.map(c => {
        const scores = validRecords.filter(r => r.kode === c && r.hasil === 'Diterima').map(r => r.skor).sort((a, b) => a - b);
        if (!scores.length) return { min: 0, q1: 0, med: 0, q3: 0, max: 0 };
        return {
            min: scores[0],
            q1: scores[Math.floor(scores.length * 0.25)],
            med: scores[Math.floor(scores.length * 0.5)],
            q3: scores[Math.floor(scores.length * 0.75)],
            max: scores[scores.length - 1],
        };
    });

    charts.spread = new Chart(document.getElementById('chart-spread'), {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'Min→Q1',
                    data: stats.map(s => [s.min, s.q1]),
                    backgroundColor: '#8b5cf633',
                    borderColor: '#8b5cf6',
                    borderWidth: 1,
                    borderSkipped: false,
                    barPercentage: 0.5,
                },
                {
                    label: 'Q1→Median',
                    data: stats.map(s => [s.q1, s.med]),
                    backgroundColor: '#06b6d466',
                    borderColor: '#06b6d4',
                    borderWidth: 1,
                    borderSkipped: false,
                    barPercentage: 0.5,
                },
                {
                    label: 'Median→Q3',
                    data: stats.map(s => [s.med, s.q3]),
                    backgroundColor: '#10b98166',
                    borderColor: '#10b981',
                    borderWidth: 1,
                    borderSkipped: false,
                    barPercentage: 0.5,
                },
                {
                    label: 'Q3→Max',
                    data: stats.map(s => [s.q3, s.max]),
                    backgroundColor: '#f59e0b33',
                    borderColor: '#f59e0b',
                    borderWidth: 1,
                    borderSkipped: false,
                    barPercentage: 0.5,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top' },
                tooltip: {
                    callbacks: {
                        label: ctx => {
                            const s = stats[ctx.dataIndex];
                            return `Min: ${s.min.toFixed(0)} | Q1: ${s.q1.toFixed(0)} | Med: ${s.med.toFixed(0)} | Q3: ${s.q3.toFixed(0)} | Max: ${s.max.toFixed(0)}`;
                        },
                    },
                },
            },
            scales: {
                y: { beginAtZero: false, min: 500, grid: { color: 'rgba(255,255,255,0.04)' } },
                x: { grid: { display: false } },
            },
        },
    });
}

function updateSpreadChart(records) {
    const unis = activeUniversities;
    const stats = unis.map(c => {
        const scores = records.filter(r => r.kode === c && r.hasil === 'Diterima' && r.skor !== null).map(r => r.skor).sort((a, b) => a - b);
        if (!scores.length) return { min: 0, q1: 0, med: 0, q3: 0, max: 0 };
        return {
            min: scores[0],
            q1: scores[Math.floor(scores.length * 0.25)],
            med: scores[Math.floor(scores.length * 0.5)],
            q3: scores[Math.floor(scores.length * 0.75)],
            max: scores[scores.length - 1],
        };
    });
    charts.spread.data.labels = unis;
    charts.spread.data.datasets[0].data = stats.map(s => [s.min, s.q1]);
    charts.spread.data.datasets[1].data = stats.map(s => [s.q1, s.med]);
    charts.spread.data.datasets[2].data = stats.map(s => [s.med, s.q3]);
    charts.spread.data.datasets[3].data = stats.map(s => [s.q3, s.max]);
    charts.spread.update('none');
}

// --- Top Programs ---
function createTopProgramsChart() {
    const top = getTopPrograms(20);
    const labels = top.map(p => `${p.kode} — ${p.jurusan}`);
    const data = top.map(p => p.minAccepted);

    charts.topPrograms = new Chart(document.getElementById('chart-top-programs'), {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Skor Min. Diterima',
                data,
                backgroundColor: data.map((_, i) => {
                    const ratio = i / data.length;
                    return `rgba(${6 + ratio * 130}, ${182 - ratio * 90}, ${212 - ratio * 50}, 0.6)`;
                }),
                borderWidth: 0,
                borderRadius: 4,
                barPercentage: 0.7,
            }],
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: ctx => {
                            const p = top[ctx.dataIndex];
                            return `Min: ${p.minAccepted.toFixed(1)} | Avg: ${p.mean.toFixed(1)} | Data: ${p.count}`;
                        },
                    },
                },
            },
            scales: {
                x: { beginAtZero: false, min: 700, grid: { color: 'rgba(255,255,255,0.04)' } },
                y: { grid: { display: false }, ticks: { font: { size: 11 } } },
            },
        },
    });
}

// --- Scatter: Score vs No ---
function createScatterChart() {
    const datasets = universityList.map((code, i) => ({
        label: code,
        data: validRecords.filter(r => r.kode === code).map(r => ({ x: r.no, y: r.skor })),
        backgroundColor: COLORS[i % COLORS.length] + '88',
        borderColor: COLORS[i % COLORS.length],
        pointRadius: 3,
        pointHoverRadius: 6,
    }));

    charts.scatter = new Chart(document.getElementById('chart-scatter'), {
        type: 'scatter',
        data: { datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top' },
                tooltip: {
                    callbacks: {
                        label: ctx => `${ctx.dataset.label} #${ctx.raw.x}: ${ctx.raw.y.toFixed(1)}`,
                    },
                },
            },
            scales: {
                x: { title: { display: true, text: 'No. Urut', color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.04)' } },
                y: { title: { display: true, text: 'Skor UTBK', color: '#64748b' }, beginAtZero: false, min: 500, grid: { color: 'rgba(255,255,255,0.04)' } },
            },
        },
    });
}

function updateScatterChart(records) {
    const unis = activeUniversities;
    charts.scatter.data.datasets = unis.map((code, i) => ({
        label: code,
        data: records.filter(r => r.kode === code && r.skor !== null).map(r => ({ x: r.no, y: r.skor })),
        backgroundColor: COLORS[i % COLORS.length] + '88',
        borderColor: COLORS[i % COLORS.length],
        pointRadius: 3,
        pointHoverRadius: 6,
    }));
    charts.scatter.update('none');
}

// --- Radar: Category profiles ---
function createRadarChart() {
    const categories = {
        'Teknik': ['Teknik', 'Informatika', 'Komputer', 'Sistem Informasi', 'Elektro', 'Mesin', 'Sipil', 'Industri'],
        'Kedokteran': ['Kedokteran', 'Dokter', 'Farmasi', 'Gigi', 'Keperawatan', 'Gizi'],
        'Bisnis': ['Akuntansi', 'Manajemen', 'Ekonomi', 'Bisnis', 'Perpajakan'],
        'Sains': ['FMIPA', 'Matematika', 'Fisika', 'Kimia', 'Biologi', 'Statistika'],
        'Sosial': ['Hukum', 'Psikologi', 'Komunikasi', 'Politik', 'Sosiologi', 'Hubungan'],
    };

    function categoryMean(records, keywords) {
        const matched = records.filter(r =>
            r.skor !== null && keywords.some(kw => r.jurusan.toLowerCase().includes(kw.toLowerCase()))
        );
        if (!matched.length) return 0;
        return matched.reduce((s, r) => s + r.skor, 0) / matched.length;
    }

    const labels = Object.keys(categories);
    const topUnis = universityList.slice(0, 4);

    const datasets = topUnis.map((code, i) => {
        const recs = validRecords.filter(r => r.kode === code);
        return {
            label: code,
            data: labels.map(cat => categoryMean(recs, categories[cat])),
            borderColor: COLORS[i],
            backgroundColor: COLORS[i] + '22',
            borderWidth: 2,
            pointBackgroundColor: COLORS[i],
            fill: true,
        };
    });

    charts.radar = new Chart(document.getElementById('chart-radar'), {
        type: 'radar',
        data: { labels, datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top' },
                tooltip: {
                    callbacks: {
                        label: ctx => `${ctx.dataset.label}: ${ctx.raw.toFixed(1)}`,
                    },
                },
            },
            scales: {
                r: {
                    beginAtZero: false,
                    min: 600,
                    grid: { color: 'rgba(255,255,255,0.06)' },
                    pointLabels: { color: '#94a3b8', font: { size: 12 } },
                    ticks: { color: '#64748b', backdropColor: 'transparent' },
                },
            },
        },
    });
}

function updateRadarChart(records) {
    const categories = {
        'Teknik': ['Teknik', 'Informatika', 'Komputer', 'Sistem Informasi', 'Elektro', 'Mesin', 'Sipil', 'Industri'],
        'Kedokteran': ['Kedokteran', 'Dokter', 'Farmasi', 'Gigi', 'Keperawatan', 'Gizi'],
        'Bisnis': ['Akuntansi', 'Manajemen', 'Ekonomi', 'Bisnis', 'Perpajakan'],
        'Sains': ['FMIPA', 'Matematika', 'Fisika', 'Kimia', 'Biologi', 'Statistika'],
        'Sosial': ['Hukum', 'Psikologi', 'Komunikasi', 'Politik', 'Sosiologi', 'Hubungan'],
    };

    function categoryMean(recs, keywords) {
        const matched = recs.filter(r =>
            r.skor !== null && keywords.some(kw => r.jurusan.toLowerCase().includes(kw.toLowerCase()))
        );
        if (!matched.length) return 0;
        return matched.reduce((s, r) => s + r.skor, 0) / matched.length;
    }

    const labels = Object.keys(categories);
    const topUnis = activeUniversities.slice(0, 4);

    charts.radar.data.datasets = topUnis.map((code, i) => {
        const recs = records.filter(r => r.kode === code);
        return {
            label: code,
            data: labels.map(cat => categoryMean(recs, categories[cat])),
            borderColor: COLORS[i],
            backgroundColor: COLORS[i] + '22',
            borderWidth: 2,
            pointBackgroundColor: COLORS[i],
            fill: true,
        };
    });
    charts.radar.update('none');
}

// ============================================================
// 5. Data Table
// ============================================================
function renderTable(records) {
    const sorted = sortRecords(records);
    const total = sorted.length;
    const totalPages = Math.ceil(total / PAGE_SIZE);
    if (currentPage > totalPages) currentPage = totalPages || 1;

    const start = (currentPage - 1) * PAGE_SIZE;
    const page = sorted.slice(start, start + PAGE_SIZE);

    // Update count info
    document.getElementById('table-count-info').textContent =
        `Menampilkan ${start + 1}–${Math.min(start + PAGE_SIZE, total)} dari ${total.toLocaleString('id-ID')} data`;

    // Render rows
    const tbody = document.getElementById('table-body');
    const maxScore = 850;
    tbody.innerHTML = page.map(r => {
        const scorePct = r.skor ? Math.min(((r.skor - 500) / (maxScore - 500)) * 100, 100) : 0;
        const badgeClass = r.hasil === 'Diterima' ? 'badge--accepted' : 'badge--rejected';
        return `<tr>
      <td><strong>${r.kode}</strong></td>
      <td>${r.jurusan}</td>
      <td>
        <div class="score-bar">
          <span>${r.skor !== null ? r.skor.toFixed(1) : '—'}</span>
          <div class="score-bar__fill">
            <div class="score-bar__fill-inner" style="width: ${scorePct}%"></div>
          </div>
        </div>
      </td>
      <td><span class="badge ${badgeClass}">${r.hasil}</span></td>
      <td>${r.link ? `<a href="${r.link}" target="_blank" rel="noopener" class="link-icon" title="Sumber">🔗</a>` : ''}</td>
    </tr>`;
    }).join('');

    // Pagination
    renderPagination(totalPages);

    // Update sort indicators
    document.querySelectorAll('.data-table th').forEach(th => {
        th.classList.remove('sorted-asc', 'sorted-desc');
        if (th.dataset.sort === sortColumn) {
            th.classList.add(sortDirection === 'asc' ? 'sorted-asc' : 'sorted-desc');
        }
    });
}

function sortRecords(records) {
    return [...records].sort((a, b) => {
        let va = a[sortColumn];
        let vb = b[sortColumn];
        if (sortColumn === 'skor') {
            va = va ?? -Infinity;
            vb = vb ?? -Infinity;
        }
        if (typeof va === 'string') va = va.toLowerCase();
        if (typeof vb === 'string') vb = vb.toLowerCase();
        if (va < vb) return sortDirection === 'asc' ? -1 : 1;
        if (va > vb) return sortDirection === 'asc' ? 1 : -1;
        return 0;
    });
}

function renderPagination(totalPages) {
    const container = document.getElementById('pagination');
    if (totalPages <= 1) { container.innerHTML = ''; return; }

    const pages = [];
    const maxVisible = 5;
    let startP = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let endP = Math.min(totalPages, startP + maxVisible - 1);
    if (endP - startP < maxVisible - 1) startP = Math.max(1, endP - maxVisible + 1);

    for (let i = startP; i <= endP; i++) pages.push(i);

    container.innerHTML = `
    <span class="pagination__info">Halaman ${currentPage} dari ${totalPages}</span>
    <div class="pagination__controls">
      <button class="pagination__btn" ${currentPage === 1 ? 'disabled' : ''} data-page="prev">‹</button>
      ${pages.map(p => `<button class="pagination__btn ${p === currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`).join('')}
      <button class="pagination__btn" ${currentPage === totalPages ? 'disabled' : ''} data-page="next">›</button>
    </div>
  `;

    container.addEventListener('click', e => {
        const btn = e.target.closest('[data-page]');
        if (!btn || btn.disabled) return;
        const val = btn.dataset.page;
        if (val === 'prev') currentPage--;
        else if (val === 'next') currentPage++;
        else currentPage = parseInt(val);
        renderTable(currentFiltered);
    });
}

function initTableSort() {
    document.querySelectorAll('.data-table th[data-sort]').forEach(th => {
        th.addEventListener('click', () => {
            const col = th.dataset.sort;
            if (sortColumn === col) {
                sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
            } else {
                sortColumn = col;
                sortDirection = col === 'skor' ? 'desc' : 'asc';
            }
            renderTable(currentFiltered);
        });
    });
}

// ============================================================
// Utilities
// ============================================================
function debounce(fn, delay) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

// ============================================================
// Init
// ============================================================
function init() {
    renderKPIs(allRecords);
    renderUniSelector();
    initFilters();
    initCharts();
    renderTable(allRecords);
    initTableSort();
}

init();
