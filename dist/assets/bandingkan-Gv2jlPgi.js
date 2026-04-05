import{h as k,u as h,b}from"./data-BYH5LygK.js";const _={ITB:"#06b6d4",UI:"#22c55e",UGM:"#ef4444",ITS:"#10b981",UNPAD:"#f59e0b",UNDIP:"#a855f7",UB:"#ec4899",UNAIR:"#14b8a6",IPB:"#f97316"};let i=[null,null,null],u=null,v=[];function x(){v=k(),E(),w(),I()}function E(){const t=document.getElementById("compare-uni-filter");h.forEach(a=>{const s=document.createElement("option");s.value=a,s.textContent=`${a} — ${b[a]}`,t.appendChild(s)}),t.addEventListener("change",()=>{const a=document.getElementById("compare-search-input");p(a.value)})}function w(){for(let t=0;t<3;t++)document.getElementById(`slot-${t}`).addEventListener("click",()=>{i[t]||$(t)})}function g(){for(let t=0;t<3;t++){const a=document.getElementById(`slot-${t}`),s=i[t];if(!s)a.className="compare-slot compare-slot--empty",a.innerHTML=`
        <div class="compare-slot__placeholder">
          <span class="compare-slot__plus">+</span>
          <span>Tambah Program</span>
        </div>`,a.onclick=()=>$(t);else{const o=_[s.kode]||"#94a3b8";a.className="compare-slot compare-slot--filled",a.style.borderColor=o+"60",a.innerHTML=`
        <button class="compare-slot__remove" data-slot="${t}">✕</button>
        <div class="compare-slot__uni" style="color: ${o};">${s.kode}</div>
        <div class="compare-slot__name">${s.jurusan}</div>
        <div class="compare-slot__stats-grid">
          <div class="compare-slot__stat">
            <div class="compare-slot__stat-value" style="color: #10b981;">${s.min.toFixed(1)}</div>
            <div class="compare-slot__stat-label">Min Diterima</div>
          </div>
          <div class="compare-slot__stat">
            <div class="compare-slot__stat-value">${s.avg.toFixed(1)}</div>
            <div class="compare-slot__stat-label">Rata-rata</div>
          </div>
          <div class="compare-slot__stat">
            <div class="compare-slot__stat-value">${s.median.toFixed(1)}</div>
            <div class="compare-slot__stat-label">Median</div>
          </div>
          <div class="compare-slot__stat">
            <div class="compare-slot__stat-value">${s.max.toFixed(1)}</div>
            <div class="compare-slot__stat-label">Max Diterima</div>
          </div>
          <div class="compare-slot__stat">
            <div class="compare-slot__stat-value">${s.count}</div>
            <div class="compare-slot__stat-label">Jumlah Data</div>
          </div>
        </div>`,a.onclick=null,a.querySelector(".compare-slot__remove").addEventListener("click",m=>{m.stopPropagation(),i[t]=null,g(),y()})}}}function $(t){u=t;const a=document.getElementById("search-panel"),s=document.getElementById("compare-search-input");a.style.display="",s.value="",s.focus(),p("")}function f(){document.getElementById("search-panel").style.display="none",u=null}function I(){const t=document.getElementById("compare-search-input"),a=document.getElementById("search-close");t.addEventListener("input",()=>{p(t.value)}),a.addEventListener("click",f)}function p(t){const a=document.getElementById("search-results"),s=document.getElementById("compare-uni-filter").value;let o=v;if(s&&(o=o.filter(e=>e.kode===s)),t.trim()){const e=t.toLowerCase();o=o.filter(n=>n.jurusan.toLowerCase().includes(e)||n.kode.toLowerCase().includes(e))}const m=new Set(i.filter(Boolean).map(e=>`${e.kode}|${e.jurusan}`));o=o.filter(e=>!m.has(`${e.kode}|${e.jurusan}`));const r=o.slice(0,50);if(r.length===0){a.innerHTML='<div class="compare-search__empty">Tidak ditemukan program yang cocok.</div>';return}a.innerHTML=r.map(e=>{const n=_[e.kode]||"#94a3b8",l=t.trim()?e.jurusan.replace(new RegExp(`(${t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")})`,"gi"),"<mark>$1</mark>"):e.jurusan;return`
      <button class="compare-search__item" data-kode="${e.kode}" data-jurusan="${e.jurusan}">
        <span class="compare-search__item-uni" style="color: ${n}; border-color: ${n}40;">${e.kode}</span>
        <span class="compare-search__item-name">${l}</span>
        <span class="compare-search__item-stats">Min ${e.min.toFixed(1)} · Avg ${e.avg.toFixed(1)}</span>
      </button>`}).join(""),a.querySelectorAll(".compare-search__item").forEach(e=>{e.addEventListener("click",()=>{const n=e.dataset.kode,l=e.dataset.jurusan,c=v.find(d=>d.kode===n&&d.jurusan===l);c&&u!==null&&(i[u]=c,f(),g(),y())})})}function y(){const t=document.getElementById("range-section"),a=document.getElementById("range-viz"),s=i.filter(Boolean);if(s.length<2){t.style.display="none";return}t.style.display="";const o=Math.min(...s.map(e=>e.min))-10,r=Math.max(...s.map(e=>e.max))+10-o;a.innerHTML=s.map(e=>{const n=_[e.kode]||"#94a3b8",l=(e.min-o)/r*100,c=(e.max-o)/r*100,d=(e.avg-o)/r*100;return`
      <div class="range-row">
        <div class="range-row__label">
          <span class="range-row__uni" style="color: ${n};">${e.kode}</span>
          <span class="range-row__name">${e.jurusan}</span>
        </div>
        <div class="range-row__bar">
          <div class="range-row__track">
            <div class="range-row__range" style="left: ${l}%; width: ${c-l}%; background: ${n}30; border: 1px solid ${n}60;"></div>
            <div class="range-row__marker range-row__marker--min" style="left: ${l}%; background: ${n};" title="Min: ${e.min.toFixed(1)}"></div>
            <div class="range-row__marker range-row__marker--avg" style="left: ${d}%; background: ${n}; opacity: 0.6;" title="Avg: ${e.avg.toFixed(1)}"></div>
            <div class="range-row__marker range-row__marker--max" style="left: ${c}%; background: ${n};" title="Max: ${e.max.toFixed(1)}"></div>
          </div>
          <div class="range-row__labels">
            <span style="left: ${l}%;">${e.min.toFixed(1)}</span>
            <span style="left: ${d}%;">${e.avg.toFixed(1)}</span>
            <span style="left: ${c}%;">${e.max.toFixed(1)}</span>
          </div>
        </div>
      </div>`}).join("")}x();
