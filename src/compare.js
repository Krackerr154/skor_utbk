// ============================================================
// UTBK 2025 — Program Comparison Page
// Entry point for bandingkan.html
// ============================================================

import './index.css';
import {
    universityList, universityNames, getProgramAcceptedStats,
} from './data.js';

// University colors (same as main dashboard)
const UNI_COLORS = {
    ITB: '#06b6d4', UI: '#22c55e', UGM: '#ef4444',
    ITS: '#10b981', UNPAD: '#f59e0b', UNDIP: '#a855f7',
    UB: '#ec4899', UNAIR: '#14b8a6', IPB: '#f97316',
};

// ============================================================
// State
// ============================================================
let slots = [null, null, null]; // { kode, jurusan, min, avg, max, median, count }
let activeSlotIndex = null;
let allPrograms = [];

// ============================================================
// Init
// ============================================================
function init() {
    allPrograms = getProgramAcceptedStats();
    populateUniFilter();
    wireSlots();
    wireSearch();
}

function populateUniFilter() {
    const select = document.getElementById('compare-uni-filter');
    universityList.forEach(code => {
        const opt = document.createElement('option');
        opt.value = code;
        opt.textContent = `${code} — ${universityNames[code]}`;
        select.appendChild(opt);
    });

    select.addEventListener('change', () => {
        const input = document.getElementById('compare-search-input');
        renderSearchResults(input.value);
    });
}

// ============================================================
// Slot management
// ============================================================
function wireSlots() {
    for (let i = 0; i < 3; i++) {
        const slot = document.getElementById(`slot-${i}`);
        slot.addEventListener('click', () => {
            if (slots[i]) return; // Already filled — use remove button
            openSearch(i);
        });
    }
}

function renderSlots() {
    for (let i = 0; i < 3; i++) {
        const slotEl = document.getElementById(`slot-${i}`);
        const data = slots[i];

        if (!data) {
            slotEl.className = 'compare-slot compare-slot--empty';
            slotEl.innerHTML = `
        <div class="compare-slot__placeholder">
          <span class="compare-slot__plus">+</span>
          <span>Tambah Program</span>
        </div>`;
            slotEl.onclick = () => openSearch(i);
        } else {
            const color = UNI_COLORS[data.kode] || '#94a3b8';
            slotEl.className = 'compare-slot compare-slot--filled';
            slotEl.style.borderColor = color + '60';
            slotEl.innerHTML = `
        <button class="compare-slot__remove" data-slot="${i}">✕</button>
        <div class="compare-slot__uni" style="color: ${color};">${data.kode}</div>
        <div class="compare-slot__name">${data.jurusan}</div>
        <div class="compare-slot__stats-grid">
          <div class="compare-slot__stat">
            <div class="compare-slot__stat-value" style="color: #10b981;">${data.min.toFixed(1)}</div>
            <div class="compare-slot__stat-label">Min Diterima</div>
          </div>
          <div class="compare-slot__stat">
            <div class="compare-slot__stat-value">${data.avg.toFixed(1)}</div>
            <div class="compare-slot__stat-label">Rata-rata</div>
          </div>
          <div class="compare-slot__stat">
            <div class="compare-slot__stat-value">${data.median.toFixed(1)}</div>
            <div class="compare-slot__stat-label">Median</div>
          </div>
          <div class="compare-slot__stat">
            <div class="compare-slot__stat-value">${data.max.toFixed(1)}</div>
            <div class="compare-slot__stat-label">Max Diterima</div>
          </div>
          <div class="compare-slot__stat">
            <div class="compare-slot__stat-value">${data.count}</div>
            <div class="compare-slot__stat-label">Jumlah Data</div>
          </div>
        </div>`;
            slotEl.onclick = null;

            // Wire remove
            slotEl.querySelector('.compare-slot__remove').addEventListener('click', e => {
                e.stopPropagation();
                slots[i] = null;
                renderSlots();
                renderRangeViz();
            });
        }
    }
}

// ============================================================
// Search Panel
// ============================================================
function openSearch(slotIndex) {
    activeSlotIndex = slotIndex;
    const panel = document.getElementById('search-panel');
    const input = document.getElementById('compare-search-input');
    panel.style.display = '';
    input.value = '';
    input.focus();
    renderSearchResults('');
}

function closeSearch() {
    document.getElementById('search-panel').style.display = 'none';
    activeSlotIndex = null;
}

function wireSearch() {
    const input = document.getElementById('compare-search-input');
    const closeBtn = document.getElementById('search-close');

    input.addEventListener('input', () => {
        renderSearchResults(input.value);
    });

    closeBtn.addEventListener('click', closeSearch);
}

function renderSearchResults(query) {
    const container = document.getElementById('search-results');
    const uniFilter = document.getElementById('compare-uni-filter').value;

    let filtered = allPrograms;

    if (uniFilter) {
        filtered = filtered.filter(p => p.kode === uniFilter);
    }

    if (query.trim()) {
        const q = query.toLowerCase();
        filtered = filtered.filter(p =>
            p.jurusan.toLowerCase().includes(q) ||
            p.kode.toLowerCase().includes(q)
        );
    }

    // Exclude already-selected programs
    const selectedKeys = new Set(
        slots.filter(Boolean).map(s => `${s.kode}|${s.jurusan}`)
    );
    filtered = filtered.filter(p => !selectedKeys.has(`${p.kode}|${p.jurusan}`));

    // Limit to 50
    const limited = filtered.slice(0, 50);

    if (limited.length === 0) {
        container.innerHTML = '<div class="compare-search__empty">Tidak ditemukan program yang cocok.</div>';
        return;
    }

    container.innerHTML = limited.map(p => {
        const color = UNI_COLORS[p.kode] || '#94a3b8';
        const nameHtml = query.trim()
            ? p.jurusan.replace(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'), '<mark>$1</mark>')
            : p.jurusan;

        return `
      <button class="compare-search__item" data-kode="${p.kode}" data-jurusan="${p.jurusan}">
        <span class="compare-search__item-uni" style="color: ${color}; border-color: ${color}40;">${p.kode}</span>
        <span class="compare-search__item-name">${nameHtml}</span>
        <span class="compare-search__item-stats">Min ${p.min.toFixed(1)} · Avg ${p.avg.toFixed(1)}</span>
      </button>`;
    }).join('');

    // Wire selection
    container.querySelectorAll('.compare-search__item').forEach(btn => {
        btn.addEventListener('click', () => {
            const kode = btn.dataset.kode;
            const jurusan = btn.dataset.jurusan;
            const program = allPrograms.find(p => p.kode === kode && p.jurusan === jurusan);
            if (program && activeSlotIndex !== null) {
                slots[activeSlotIndex] = program;
                closeSearch();
                renderSlots();
                renderRangeViz();
            }
        });
    });
}

// ============================================================
// Score Range Visualization
// ============================================================
function renderRangeViz() {
    const section = document.getElementById('range-section');
    const container = document.getElementById('range-viz');
    const filled = slots.filter(Boolean);

    if (filled.length < 2) {
        section.style.display = 'none';
        return;
    }

    section.style.display = '';

    const globalMin = Math.min(...filled.map(p => p.min)) - 10;
    const globalMax = Math.max(...filled.map(p => p.max)) + 10;
    const range = globalMax - globalMin;

    container.innerHTML = filled.map(p => {
        const color = UNI_COLORS[p.kode] || '#94a3b8';
        const minPos = ((p.min - globalMin) / range) * 100;
        const maxPos = ((p.max - globalMin) / range) * 100;
        const avgPos = ((p.avg - globalMin) / range) * 100;

        return `
      <div class="range-row">
        <div class="range-row__label">
          <span class="range-row__uni" style="color: ${color};">${p.kode}</span>
          <span class="range-row__name">${p.jurusan}</span>
        </div>
        <div class="range-row__bar">
          <div class="range-row__track">
            <div class="range-row__range" style="left: ${minPos}%; width: ${maxPos - minPos}%; background: ${color}30; border: 1px solid ${color}60;"></div>
            <div class="range-row__marker range-row__marker--min" style="left: ${minPos}%; background: ${color};" title="Min: ${p.min.toFixed(1)}"></div>
            <div class="range-row__marker range-row__marker--avg" style="left: ${avgPos}%; background: ${color}; opacity: 0.6;" title="Avg: ${p.avg.toFixed(1)}"></div>
            <div class="range-row__marker range-row__marker--max" style="left: ${maxPos}%; background: ${color};" title="Max: ${p.max.toFixed(1)}"></div>
          </div>
          <div class="range-row__labels">
            <span style="left: ${minPos}%;">${p.min.toFixed(1)}</span>
            <span style="left: ${avgPos}%;">${p.avg.toFixed(1)}</span>
            <span style="left: ${maxPos}%;">${p.max.toFixed(1)}</span>
          </div>
        </div>
      </div>`;
    }).join('');
}

// ============================================================
init();
