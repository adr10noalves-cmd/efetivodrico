const THEME_COOKIE = 'efetivo2026_theme';
const PALETTE = [
  '#f5b93e','#4896f0','#2ed8b4','#f26f7a','#9b77f5',
  '#ff8c42','#54c6eb','#a8e063','#f7b2bd','#c77dff',
  '#e63946','#06d6a0','#118ab2','#ffd166','#ef476f',
  '#3a86ff','#fb5607','#8338ec','#38b000','#ff006e'
];
const MESES = ['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];
const STATUS_CFG = {
  ativa: { dot: '#2ed8b4', lbl: 'Ativa', bg: 'rgba(46,216,180,.1)', bd: 'rgba(46,216,180,.25)' },
  pausada: { dot: '#f5b93e', lbl: 'Pausada', bg: 'rgba(245,185,62,.1)', bd: 'rgba(245,185,62,.25)' },
  encerrada: { dot: '#6b7490', lbl: 'Encerrada', bg: 'rgba(107,116,144,.1)', bd: 'rgba(107,116,144,.25)' },
};

const state = {
  obras: [],
  lans: [],
  sync: { checksum: null, updatedAt: null },
  filter: '',
  editLancId: null,
  editingObraId: null,
  selectedColor: '#f5b93e',
  charts: {},
  syncTimer: null,
  syncBusy: false,
};

function setCookie(name, value, days = 365) {
  const expires = new Date(Date.now() + days * 86400000).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

function getCookie(name) {
  const found = document.cookie
    .split('; ')
    .find((part) => part.startsWith(`${name}=`));
  return found ? decodeURIComponent(found.split('=').slice(1).join('=')) : null;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sl(text) {
  const safe = String(text || '');
  return safe.length > 13 ? `${safe.slice(0, 12)}…` : safe;
}

function hexToRgb(hex) {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex || '')) return '107,116,144';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r},${g},${b}`;
}

function hexAlpha(hex, alpha) {
  return `rgba(${hexToRgb(hex)},${alpha})`;
}

function isDark() {
  return document.documentElement.getAttribute('data-theme') === 'dark';
}

function chartColors() {
  const dark = isDark();
  return {
    grid: dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)',
    tick: dark ? '#6b7490' : '#8890a8',
    tooltipBg: dark ? '#12151e' : '#ffffff',
    tooltipTitle: dark ? '#e2e6f0' : '#1a1d2e',
    tooltipBody: dark ? '#9199b0' : '#5a6280',
    tooltipBorder: dark ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.12)',
  };
}

function applyTheme(theme) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  setCookie(THEME_COOKIE, next);
  if (document.getElementById('dashboard')?.classList.contains('active')) {
    setTimeout(renderDB, 50);
  }
}

function toggleTheme() {
  applyTheme(isDark() ? 'light' : 'dark');
}

(function initTheme() {
  const saved = getCookie(THEME_COOKIE) || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
})();

async function request(url, options = {}) {
  const config = { ...options };
  const headers = { Accept: 'application/json', ...(options.headers || {}) };
  if (config.body && typeof config.body !== 'string') {
    headers['Content-Type'] = 'application/json';
    config.body = JSON.stringify(config.body);
  }
  config.headers = headers;

  const response = await fetch(url, config);
  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }
  if (!response.ok) {
    throw new Error(data.error || data.message || `Erro HTTP ${response.status}`);
  }
  return data;
}

function getObraById(id) {
  return state.obras.find((obra) => obra.id === id) || null;
}

function obraColorById(id) {
  return getObraById(id)?.color || '#6b7490';
}

function obraDisplayName(id, fallback = '') {
  return getObraById(id)?.nome || fallback || '—';
}

function dynPill(color, text) {
  const rgb = hexToRgb(color);
  return `<span style="display:inline-flex;align-items:center;padding:2px 9px;border-radius:20px;font-size:.62rem;font-family:'JetBrains Mono',monospace;background:rgba(${rgb},.12);color:${color};border:1px solid rgba(${rgb},.28)">${escapeHtml(text)}</span>`;
}

function buildColorGrid() {
  const grid = document.getElementById('color-grid');
  if (!grid) return;
  grid.innerHTML = PALETTE.map((color) => (
    `<div class="color-swatch ${color === state.selectedColor ? 'selected' : ''}" style="background:${color}" onclick="selectSwatch('${color}')" title="${color}"></div>`
  )).join('');
}

function selectSwatch(color) {
  state.selectedColor = color;
  document.getElementById('mo-color').value = color;
  document.getElementById('mo-color-picker').value = color;
  document.getElementById('mo-color-hex').value = color;
  buildColorGrid();
}

function setCustomColor(color) {
  if (!/^#[0-9A-Fa-f]{6}$/.test(color || '')) return;
  state.selectedColor = color;
  document.getElementById('mo-color').value = color;
  document.getElementById('mo-color-hex').value = color;
  buildColorGrid();
}

function onHexInput(value) {
  if (/^#[0-9A-Fa-f]{6}$/.test(value || '')) {
    setCustomColor(value);
  }
}

function applyStatusButtons(status) {
  document.querySelectorAll('.stog-btn').forEach((button) => {
    button.className = 'stog-btn';
  });
  const map = {
    ativa: '.status-toggle .stog-btn:nth-child(1)',
    pausada: '.status-toggle .stog-btn:nth-child(2)',
    encerrada: '.status-toggle .stog-btn:nth-child(3)',
  };
  const activeButton = document.querySelector(map[status] || map.ativa);
  if (activeButton) {
    activeButton.classList.add(`${status}-st`);
  }
}

function setStatus(status) {
  document.getElementById('mo-status').value = status;
  applyStatusButtons(status);
}

function abrirModal(obraId = null) {
  state.editingObraId = obraId;
  document.getElementById('modal-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';

  if (obraId) {
    const obra = getObraById(obraId);
    if (!obra) return;
    document.getElementById('modal-title').textContent = 'Editar Obra';
    document.getElementById('mo-nome').value = obra.nome || '';
    document.getElementById('mo-cod').value = obra.cod || '';
    document.getElementById('mo-resp').value = obra.resp || '';
    document.getElementById('mo-local').value = obra.local || '';
    document.getElementById('mo-obs').value = obra.obs || '';
    document.getElementById('mo-status').value = obra.status || 'ativa';
    state.selectedColor = obra.color || '#f5b93e';
    applyStatusButtons(obra.status || 'ativa');
  } else {
    document.getElementById('modal-title').textContent = 'Nova Obra';
    ['mo-nome', 'mo-cod', 'mo-resp', 'mo-local', 'mo-obs'].forEach((id) => {
      document.getElementById(id).value = '';
    });
    document.getElementById('mo-status').value = 'ativa';
    state.selectedColor = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    applyStatusButtons('ativa');
  }

  document.getElementById('mo-color').value = state.selectedColor;
  document.getElementById('mo-color-picker').value = state.selectedColor;
  document.getElementById('mo-color-hex').value = state.selectedColor;
  buildColorGrid();
}

function fecharModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  document.body.style.overflow = '';
  state.editingObraId = null;
}

function closeModal(event) {
  if (event.target === document.getElementById('modal-overlay')) {
    fecharModal();
  }
}

async function salvarObra() {
  const isEditing = Boolean(state.editingObraId);
  const nome = document.getElementById('mo-nome').value.trim().toUpperCase();
  if (!nome) {
    toast('⚠ Informe o nome da obra.', true);
    return;
  }

  const payload = {
    nome,
    cod: document.getElementById('mo-cod').value.trim(),
    resp: document.getElementById('mo-resp').value.trim(),
    local: document.getElementById('mo-local').value.trim(),
    status: document.getElementById('mo-status').value || 'ativa',
    color: document.getElementById('mo-color').value || '#f5b93e',
    obs: document.getElementById('mo-obs').value.trim(),
  };

  try {
    if (state.editingObraId) {
      await request(`/api/obras/${state.editingObraId}`, { method: 'PUT', body: payload });
    } else {
      await request('/api/obras', { method: 'POST', body: payload });
    }
    await loadDashboard();
    fecharModal();
    toast(isEditing ? '✓ Obra atualizada!' : '✓ Obra cadastrada com sucesso!');
    state.editingObraId = null;
  } catch (error) {
    toast(`⚠ ${error.message}`, true);
  }
}

async function excluirObra(id) {
  const obra = getObraById(id);
  if (!obra) return;
  const possuiLancamentos = state.lans.some((item) => item.obra_id === id || item.obra === obra.nome);
  const msg = possuiLancamentos
    ? `A obra \"${obra.nome}\" possui lançamentos. Deseja excluí-la mesmo assim?\n\nOs lançamentos associados permanecerão no sistema.`
    : `Confirma exclusão da obra \"${obra.nome}\"?`;
  if (!window.confirm(msg)) return;

  try {
    await request(`/api/obras/${id}`, { method: 'DELETE' });
    await loadDashboard();
    toast('✓ Obra removida.');
  } catch (error) {
    toast(`⚠ ${error.message}`, true);
  }
}

function populateSelect() {
  const select = document.getElementById('f-obra');
  if (!select) return;
  const current = select.value;
  select.innerHTML = '<option value="">Selecione a obra</option>';
  state.obras
    .filter((obra) => obra.status !== 'encerrada')
    .forEach((obra) => {
      const option = document.createElement('option');
      option.value = obra.id;
      option.textContent = obra.nome + (obra.cod ? ` (${obra.cod})` : '');
      select.appendChild(option);
    });
  if (current && [...select.options].some((option) => option.value === current)) {
    select.value = current;
  }
}

function byObra() {
  const grouped = {};

  state.obras.forEach((obra) => {
    grouped[obra.nome] = { mc: 0, ec: 0, ct: 0, eg: 0, ptSum: 0, pt: 0, n: 0, obra };
  });

  state.lans.forEach((lanc) => {
    const key = lanc.obra;
    if (!grouped[key]) {
      grouped[key] = { mc: 0, ec: 0, ct: 0, eg: 0, ptSum: 0, pt: 0, n: 0, obra: null };
    }
    grouped[key].mc += lanc.mc || 0;
    grouped[key].ec += lanc.ec || 0;
    grouped[key].ct += lanc.ct || 0;
    grouped[key].eg += lanc.eg || 0;
    grouped[key].ptSum += lanc.pt || 0;
    grouped[key].n += 1;
  });

  Object.keys(grouped).forEach((key) => {
    const item = grouped[key];
    const n = item.n || 1;
    item.mc = Math.round(item.mc / n);
    item.ec = Math.round(item.ec / n);
    item.ct = Math.round(item.ct / n);
    item.eg = Math.round(item.eg / n);
    item.pt = item.ptSum / n;
  });

  return grouped;
}

function destroyChart(id) {
  if (state.charts[id]) {
    state.charts[id].destroy();
    delete state.charts[id];
  }
}

function setIndicator(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value ?? '—';
}

function renderDB() {
  if (!window.Chart) return;

  const grouped = byObra();
  const obraNames = Object.keys(grouped).length
    ? Object.keys(grouped)
    : state.obras.map((obra) => obra.nome);
  const totalEfetivo = state.lans.reduce((sum, lanc) => sum + (lanc.eg || 0), 0);
  const mediaEfetivo = state.lans.length ? Math.round(totalEfetivo / state.lans.length) : 0;
  const mediaTecnicos = state.lans.length
    ? Math.round(state.lans.reduce((sum, lanc) => sum + (lanc.ct || 0), 0) / state.lans.length)
    : 0;

  setIndicator('k-total', totalEfetivo);
  setIndicator('k-media', mediaEfetivo);
  setIndicator('k-obras', state.obras.length);
  setIndicator('k-tec', mediaTecnicos);
  setIndicator('tper', `${state.lans.length} registro${state.lans.length !== 1 ? 's' : ''}`);

  const labels = obraNames.map(sl);
  const labelsComp = obraNames.map((nome) => {
    const data = grouped[nome] || { ec: 0, mc: 0 };
    const total = (data.ec || 0) + (data.mc || 0);
    const pct = total > 0 ? Math.round((data.ec / total) * 100) : 0;
    return [sl(nome), `${pct}% Casa`];
  });
  const mc = obraNames.map((nome) => (grouped[nome] || { mc: 0 }).mc);
  const ec = obraNames.map((nome) => (grouped[nome] || { ec: 0 }).ec);
  const ct = obraNames.map((nome) => (grouped[nome] || { ct: 0 }).ct);
  const eg = obraNames.map((nome) => (grouped[nome] || { eg: 0 }).eg);
  const pt = obraNames.map((nome) => Math.round(((grouped[nome] || { pt: 0 }).pt || 0) * 100));
  const palette = obraNames.map((nome) => grouped[nome]?.obra?.color || '#6b7490');

  setIndicator('ind-civil-val', mc.reduce((a, b) => a + b, 0));
  setIndicator('ind-comp-ec', ec.reduce((a, b) => a + b, 0));
  setIndicator('ind-comp-mc', mc.reduce((a, b) => a + b, 0));
  setIndicator('ind-geral-val', eg.reduce((a, b) => a + b, 0));
  setIndicator('ind-donut-val', ct.reduce((a, b) => a + b, 0));
  setIndicator('ind-pct-val', pt.length ? Math.round(pt.reduce((a, b) => a + b, 0) / pt.length) : 0);

  const chartH = Math.max(160, obraNames.length * 44 + 60);
  const civilWrap = document.getElementById('cw-civil');
  if (civilWrap) civilWrap.style.height = `${chartH}px`;

  const CC = chartColors();
  const BF = { family: "'JetBrains Mono',monospace", size: 10 };
  const TT = {
    backgroundColor: CC.tooltipBg,
    titleColor: CC.tooltipTitle,
    bodyColor: CC.tooltipBody,
    borderColor: CC.tooltipBorder,
    borderWidth: 1,
  };

  Chart.register(ChartDataLabels);
  const DL = {
    color: isDark() ? '#e2e6f0' : '#1a1d2e',
    anchor: 'end',
    align: 'end',
    offset: 4,
    font: { ...BF, weight: 'bold', size: 10 },
    formatter: (value) => value || '',
  };

  destroyChart('civil');
  state.charts.civil = new Chart(document.getElementById('c-civil'), {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Média Civil', data: mc, backgroundColor: palette, borderColor: palette, borderWidth: 0, borderRadius: 5, borderSkipped: false }] },
    options: {
      indexAxis: 'y', responsive: true, maintainAspectRatio: false,
      layout: { padding: { right: 35 } },
      plugins: {
        legend: { display: false },
        tooltip: { ...TT, callbacks: { label: (ctx) => ` ${ctx.raw} func.` } },
        datalabels: { ...DL, align: 'right', anchor: 'end' },
      },
      scales: {
        x: { grid: { color: CC.grid }, ticks: { color: CC.tick, font: BF }, border: { color: 'transparent' } },
        y: { grid: { display: false }, ticks: { color: isDark() ? '#9199b0' : '#5a6280', font: { ...BF, size: 11 } }, border: { color: 'transparent' } },
      },
    },
  });

  destroyChart('comp');
  state.charts.comp = new Chart(document.getElementById('c-comp'), {
    type: 'bar',
    data: {
      labels: labelsComp,
      datasets: [
        { label: 'Equipe da Casa', data: ec, backgroundColor: isDark() ? 'rgba(72,150,240,.8)' : 'rgba(43,114,208,.75)', borderRadius: 4, borderSkipped: false },
        { label: 'Média Civil', data: mc, backgroundColor: isDark() ? 'rgba(245,185,62,.8)' : 'rgba(212,148,10,.75)', borderRadius: 4, borderSkipped: false },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      layout: { padding: { top: 25 } },
      plugins: {
        legend: { display: false },
        tooltip: TT,
        datalabels: { ...DL, anchor: 'end', align: 'top', formatter: (value) => value || '' },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: CC.tick, font: BF }, border: { color: 'transparent' } },
        y: { grid: { color: CC.grid }, ticks: { color: CC.tick, font: BF }, border: { color: 'transparent' } },
      },
    },
  });

  destroyChart('geral');
  state.charts.geral = new Chart(document.getElementById('c-geral'), {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Efetivo Geral', data: eg, backgroundColor: palette.map((color) => `${color}cc`), borderColor: palette, borderWidth: 1.5, borderRadius: 6, borderSkipped: false }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      layout: { padding: { top: 25 } },
      plugins: {
        legend: { display: false },
        tooltip: { ...TT, callbacks: { label: (ctx) => ` ${ctx.raw} func.` } },
        datalabels: { ...DL, anchor: 'end', align: 'top' },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: CC.tick, font: BF }, border: { color: 'transparent' } },
        y: { grid: { color: CC.grid }, ticks: { color: CC.tick, font: BF }, border: { color: 'transparent' } },
      },
    },
  });

  const totalCT = ct.reduce((a, b) => a + b, 0);
  setIndicator('dv', totalCT);
  destroyChart('donut');
  state.charts.donut = new Chart(document.getElementById('c-donut'), {
    type: 'doughnut',
    data: { labels, datasets: [{ data: ct, backgroundColor: palette.map((color) => `${color}cc`), borderColor: isDark() ? '#12151e' : '#ffffff', borderWidth: 2, hoverOffset: 6 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: { ...TT, callbacks: { label: (ctx) => ` ${ctx.label}: ${ctx.raw}` } },
        datalabels: {
          color: isDark() ? '#e2e6f0' : '#1a1d2e',
          font: { ...BF, weight: 'bold', size: 9 },
          formatter: (value, ctx) => {
            if (value === 0) return '';
            return `${ctx.chart.data.labels[ctx.dataIndex]}\n${value}`;
          },
          textAlign: 'center',
        },
      },
    },
  });

  destroyChart('pct');
  state.charts.pct = new Chart(document.getElementById('c-pct'), {
    type: 'bar',
    data: { labels, datasets: [{ label: '% Técnico', data: pt, backgroundColor: palette.map((color) => `${color}99`), borderColor: palette, borderWidth: 1.5, borderRadius: 5, borderSkipped: false }] },
    options: {
      indexAxis: 'y', responsive: true, maintainAspectRatio: false,
      layout: { padding: { right: 45 } },
      plugins: {
        legend: { display: false },
        tooltip: { ...TT, callbacks: { label: (ctx) => ` ${ctx.raw}%` } },
        datalabels: { ...DL, align: 'right', anchor: 'end', formatter: (value) => `${value}%` },
      },
      scales: {
        x: { max: 100, grid: { color: CC.grid }, ticks: { color: CC.tick, font: BF, callback: (value) => `${value}%` }, border: { color: 'transparent' } },
        y: { grid: { display: false }, ticks: { color: isDark() ? '#9199b0' : '#5a6280', font: { ...BF, size: 11 } }, border: { color: 'transparent' } },
      },
    },
  });

  const tbody = document.getElementById('rtbody');
  if (!tbody) return;
  tbody.innerHTML = state.obras.map((obra) => {
    const data = grouped[obra.nome] || { mc: 0, ec: 0, ct: 0, eg: 0, pt: 0 };
    const registros = state.lans.filter((lanc) => lanc.obra_id === obra.id || lanc.obra === obra.nome).length;
    const cobertura = Math.round((registros / 12) * 100);
    const cfg = STATUS_CFG[obra.status] || STATUS_CFG.ativa;
    return `<tr>
      <td class="tdb" style="color:${obra.color}">${escapeHtml(obra.nome)}${obra.cod ? `<span style="font-family:'JetBrains Mono',monospace;font-size:.6rem;color:var(--muted);margin-left:6px;font-weight:400">${escapeHtml(obra.cod)}</span>` : ''}</td>
      <td><span style="display:inline-flex;align-items:center;gap:4px;font-size:.65rem;font-family:'JetBrains Mono',monospace;color:${cfg.dot}"><span style="width:6px;height:6px;border-radius:50%;background:${cfg.dot};display:inline-block"></span>${cfg.lbl}</span></td>
      <td>${dynPill(obra.color, `${registros} / 12`)}</td>
      <td class="tdr">${data.mc}</td>
      <td class="tdr">${data.ec}</td>
      <td class="tdr">${data.ct}</td>
      <td class="tdr tdb" style="color:${obra.color};font-family:'Fira Code','Space Mono','JetBrains Mono',monospace;font-weight:700">${data.eg}</td>
      <td class="tdr">${Math.round((data.pt || 0) * 100)}%</td>
      <td><div style="display:flex;align-items:center;gap:6px"><div style="flex:1;background:var(--surf2);border-radius:3px;height:4px;overflow:hidden"><div style="width:${cobertura}%;height:100%;background:${obra.color};border-radius:3px"></div></div><span style="font-family:'Fira Code','Space Mono','JetBrains Mono',monospace;font-variant-numeric:tabular-nums;font-size:.65rem;color:${obra.color}">${cobertura}%</span></div></td>
    </tr>`;
  }).join('');
}

function intValue(id) {
  return parseInt(document.getElementById(id).value, 10) || 0;
}

function calc() {
  const total = intValue('f-mc') + intValue('f-ec') + intValue('f-ct');
  const eg = document.getElementById('f-eg');
  if (!eg.dataset.manual) eg.value = total || '';
  onFC();
}

function onManual() {
  document.getElementById('f-eg').dataset.manual = '1';
  onFC();
}

function onFC() {
  const obraId = document.getElementById('f-obra').value;
  const mes = document.getElementById('f-mes').value;
  const mc = intValue('f-mc');
  const ec = intValue('f-ec');
  const ct = intValue('f-ct');
  const eg = parseInt(document.getElementById('f-eg').value, 10) || 0;
  const pt = parseFloat(document.getElementById('f-pt').value) || 0;

  setIndicator('s-obra', obraDisplayName(obraId));
  setIndicator('s-mes', mes || '—');
  setIndicator('s-mc', mc || '—');
  setIndicator('s-ec', ec || '—');
  setIndicator('s-ct', ct || '—');
  setIndicator('s-pt', pt ? `${(pt * 100).toFixed(0)}%` : '—');
  setIndicator('s-total', eg);
  atualizaMeses();
}

function atualizaMeses() {
  const obraId = document.getElementById('f-obra').value;
  const container = document.getElementById('mcon');
  if (!obraId) {
    container.innerHTML = '<p style="font-size:.75rem;color:var(--muted);text-align:center">Selecione uma obra</p>';
    return;
  }

  const obra = getObraById(obraId);
  const color = obra?.color || '#6b7490';
  const filtered = state.lans.filter((lanc) => lanc.obra_id === obraId);
  const filled = filtered.map((lanc) => lanc.mes);

  container.innerHTML = `<div class="mgrid">${MESES.map((mes) => {
    const found = filtered.find((item) => item.mes === mes);
    const ok = Boolean(found);
    const val = ok ? (found?.eg ?? '✓') : '';
    return `<div class="mc ${ok ? 'ok' : ''}" style="${ok ? `background:${hexAlpha(color, .08)};border-color:${hexAlpha(color, .3)}` : ''}"><span class="mcn">${mes}</span><span class="mcv" style="color:${ok ? color : 'var(--muted)'}">${val || '—'}</span></div>`;
  }).join('')}</div>`;
}

async function salvarLanc() {
  const obraId = document.getElementById('f-obra').value;
  const mes = document.getElementById('f-mes').value;
  if (!obraId || !mes) {
    toast('⚠ Selecione Obra e Mês.', true);
    return;
  }

  const payload = {
    obraId,
    mes,
    mc: intValue('f-mc'),
    tf: intValue('f-tf'),
    ec: intValue('f-ec'),
    ct: intValue('f-ct'),
    pt: parseFloat(document.getElementById('f-pt').value) || 0,
    eg: parseInt(document.getElementById('f-eg').value, 10) || 0,
    obs: document.getElementById('f-obs').value.trim(),
  };

  try {
    if (state.editLancId) {
      await request(`/api/lancamentos/${state.editLancId}`, { method: 'PUT', body: payload });
    } else {
      await request('/api/lancamentos', { method: 'POST', body: payload });
    }
    await loadDashboard();
    limparForm();
    toast('✓ Lançamento salvo!');
  } catch (error) {
    toast(`⚠ ${error.message}`, true);
  }
}

function limparForm() {
  ['f-obra','f-mes','f-mc','f-tf','f-ec','f-ct','f-pt','f-eg','f-obs'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = '';
    delete el.dataset.manual;
  });
  state.editLancId = null;
  document.getElementById('fmt').textContent = 'Novo Lançamento';
  document.getElementById('ebadge').style.display = 'none';
  document.getElementById('bcanel').style.display = 'none';
  ['s-obra','s-mes','s-mc','s-ec','s-ct','s-pt'].forEach((id) => setIndicator(id, '—'));
  setIndicator('s-total', 0);
  document.getElementById('mcon').innerHTML = '<p style="font-size:.75rem;color:var(--muted);text-align:center">Selecione uma obra</p>';
}

function renderObras() {
  const grouped = byObra();
  setIndicator('obras-count', `(${state.obras.length})`);

  const grid = document.getElementById('ogrid');
  if (!grid) return;

  if (!state.obras.length) {
    grid.innerHTML = `<div class="empty-obras"><div class="ico">🏗</div><p>Nenhuma obra cadastrada.</p><button class="btn-p" style="width:auto;padding:10px 28px" onclick="abrirModal()">+ Cadastrar Primeira Obra</button></div>`;
    return;
  }

  grid.innerHTML = state.obras.map((obra) => {
    const data = grouped[obra.nome] || { mc: 0, ec: 0, ct: 0, eg: 0 };
    const obraLancs = state.lans.filter((lanc) => lanc.obra_id === obra.id || lanc.obra === obra.nome);
    const count = obraLancs.length;
    const cfg = STATUS_CFG[obra.status] || STATUS_CFG.ativa;
    return `<div class="ocard">
      <div class="ocard-actions">
        <button class="ocard-btn" onclick="abrirModal('${obra.id}')">✎ Editar</button>
        <button class="ocard-btn del-ob" onclick="excluirObra('${obra.id}')">✕ Excluir</button>
      </div>
      <div class="on" style="color:${obra.color}">${escapeHtml(obra.nome)}${obra.cod ? `<span style="font-size:.65rem;font-family:'JetBrains Mono',monospace;color:var(--muted);font-weight:400;margin-left:8px">${escapeHtml(obra.cod)}</span>` : ''}</div>
      <div class="on-desc">${escapeHtml([obra.local, obra.resp].filter(Boolean).join(' · ') || 'Sem detalhes adicionais')}</div>
      <div style="margin-bottom:1rem"><span style="display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:20px;font-size:.62rem;font-family:'JetBrains Mono',monospace;background:${cfg.bg};color:${cfg.dot};border:1px solid ${cfg.bd}"><span style="width:5px;height:5px;border-radius:50%;background:${cfg.dot}"></span>${cfg.lbl}</span></div>
      <div class="ometrics">
        <div class="om"><span class="omv" style="color:${obra.color}">${data.mc}</span><span class="oml">Méd. Civil</span></div>
        <div class="om"><span class="omv" style="color:${obra.color}">${data.ct}</span><span class="oml">Corpo Téc.</span></div>
        <div class="om"><span class="omv" style="color:${obra.color}">${data.eg}</span><span class="oml">Ef. Geral</span></div>
      </div>
      <div class="prow"><span>Cobertura Anual</span><span>${count}/12</span></div>
      <div class="pt2"><div class="pf" style="width:${Math.round((count / 12) * 100)}%;background:${obra.color}"></div></div>
      <div style="font-size:.6rem;font-family:'JetBrains Mono',monospace;color:var(--muted);letter-spacing:.07em;text-transform:uppercase;margin-bottom:6px">Meses</div>
      <div class="mps">${MESES.map((mes) => {
        const ok = obraLancs.some((lanc) => lanc.mes === mes);
        return `<span class="mp" style="background:${ok ? hexAlpha(obra.color, .12) : 'rgba(255,255,255,.04)'};color:${ok ? obra.color : 'var(--muted)'};border:1px solid ${ok ? hexAlpha(obra.color, .3) : 'var(--border)'}">${mes}</span>`;
      }).join('')}</div>
      ${obra.obs ? `<div style="margin-top:1rem;font-size:.72rem;color:var(--muted);font-style:italic;border-top:1px solid var(--border);padding-top:.75rem">${escapeHtml(obra.obs)}</div>` : ''}
    </div>`;
  }).join('');
}

function filtro(value) {
  state.filter = value;
  renderRegs();
}

function renderRegs() {
  const list = state.filter
    ? state.lans.filter((item) => item.obra.toLowerCase().includes(state.filter.toLowerCase()) || item.mes.toLowerCase().includes(state.filter.toLowerCase()))
    : state.lans;
  setIndicator('rcount', `(${list.length})`);

  const tbody = document.getElementById('rtbody2');
  if (!tbody) return;

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="9"><div class="empty"><div class="ico">📋</div><p>Nenhum lançamento encontrado.</p></div></td></tr>';
    return;
  }

  tbody.innerHTML = list.map((lanc, index) => {
    const color = obraColorById(lanc.obra_id) || '#6b7490';
    return `<tr>
      <td style="font-family:'Fira Code','JetBrains Mono',monospace;font-variant-numeric:tabular-nums;font-size:.65rem;color:var(--muted)">${String(index + 1).padStart(2, '0')}</td>
      <td class="tdb" style="color:${color}">${escapeHtml(lanc.obra)}</td>
      <td>${dynPill(color, lanc.mes)}</td>
      <td class="tdr">${lanc.mc}</td>
      <td class="tdr">${lanc.ec}</td>
      <td class="tdr">${lanc.ct}</td>
      <td class="tdr">${((lanc.pt || 0) * 100).toFixed(0)}%</td>
      <td class="tdr tdb" style="color:${color};font-family:'Fira Code','Space Mono','JetBrains Mono',monospace;font-weight:700">${lanc.eg}</td>
      <td><button class="ab e" onclick="editLan('${lanc.id}')">✎ Editar</button><button class="ab d" onclick="delLan('${lanc.id}')">✕</button></td>
    </tr>`;
  }).join('');
}

function editLan(id) {
  const lanc = state.lans.find((item) => item.id === id);
  if (!lanc) return;

  state.editLancId = id;
  populateSelect();
  document.getElementById('f-obra').value = lanc.obra_id || '';
  document.getElementById('f-mes').value = lanc.mes;
  document.getElementById('f-mc').value = lanc.mc;
  document.getElementById('f-tf').value = lanc.tf;
  document.getElementById('f-ec').value = lanc.ec;
  document.getElementById('f-ct').value = lanc.ct;
  document.getElementById('f-pt').value = lanc.pt;
  const eg = document.getElementById('f-eg');
  eg.value = lanc.eg;
  eg.dataset.manual = '1';
  document.getElementById('f-obs').value = lanc.obs || '';
  document.getElementById('fmt').textContent = 'Editar Lançamento';
  document.getElementById('ebadge').style.display = 'inline-flex';
  document.getElementById('bcanel').style.display = 'block';
  onFC();
  mudarAba('lancamento', document.querySelectorAll('.tab')[1]);
}

async function delLan(id) {
  if (!window.confirm('Confirma exclusão?')) return;
  try {
    await request(`/api/lancamentos/${id}`, { method: 'DELETE' });
    await loadDashboard();
    toast('✓ Registro excluído.');
  } catch (error) {
    toast(`⚠ ${error.message}`, true);
  }
}

function downloadFile(url, filename) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || '';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function exportarDados() {
  const input = window.prompt('Formato de exportação: json, csv, xlsx ou pdf', 'json');
  if (!input) return;
  const format = input.trim().toLowerCase();
  if (!['json', 'csv', 'xlsx', 'pdf'].includes(format)) {
    toast('⚠ Formato inválido. Use json, csv, xlsx ou pdf.', true);
    return;
  }
  downloadFile(`/api/export?format=${encodeURIComponent(format)}`, `efetivo_medio_2026.${format}`);
  toast('✓ Exportação iniciada.');
}

function toast(message, error = false) {
  const el = document.getElementById('toastEl');
  el.textContent = message;
  el.className = `toast${error ? ' err' : ''}`;
  requestAnimationFrame(() => {
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 3200);
  });
}

function getActiveTabId() {
  return document.querySelector('.section.active')?.id || 'dashboard';
}

function restoreActiveTab(activeId) {
  const button = [...document.querySelectorAll('.tab')].find((tab) => {
    const onclick = tab.getAttribute('onclick') || '';
    return onclick.includes(`'${activeId}'`);
  });
  mudarAba(activeId, button || document.querySelector('.tab'));
}

function mudarAba(aba, button) {
  document.querySelectorAll('.section').forEach((section) => section.classList.remove('active'));
  document.querySelectorAll('.tab').forEach((tab) => tab.classList.remove('active'));
  document.getElementById(aba)?.classList.add('active');
  if (button) button.classList.add('active');
  if (aba === 'dashboard') setTimeout(renderDB, 0);
  if (aba === 'obras') renderObras();
  if (aba === 'registros') renderRegs();
  if (aba === 'lancamento') {
    populateSelect();
    onFC();
  }
}

async function loadDashboard(silent = false) {
  const active = getActiveTabId();
  const response = await request('/api/dashboard', { headers: { 'Cache-Control': 'no-cache' } });
  state.obras = response.data.obras || [];
  state.lans = response.data.lancamentos || [];
  state.sync = response.data.sync || state.sync;
  populateSelect();
  renderObras();
  renderRegs();
  restoreActiveTab(active);
  if (!silent) renderDB();
}

async function checkSync() {
  if (state.syncBusy || document.hidden) return;
  state.syncBusy = true;
  try {
    const response = await request('/api/sync', { headers: { 'Cache-Control': 'no-cache' } });
    const next = response.data || {};
    if (state.sync.checksum && next.checksum && next.checksum !== state.sync.checksum) {
      await loadDashboard(true);
      toast('✓ Dados sincronizados automaticamente.');
    }
    state.sync = next;
  } catch {
    // silêncio intencional para polling resiliente
  } finally {
    state.syncBusy = false;
  }
}

function setupSync() {
  if (state.syncTimer) clearInterval(state.syncTimer);
  state.syncTimer = setInterval(checkSync, 5000);
}

async function boot() {
  buildColorGrid();
  applyStatusButtons('ativa');
  limparForm();
  try {
    await loadDashboard();
    setupSync();
  } catch (error) {
    toast(`⚠ ${error.message}`, true);
  }
}

window.toggleTheme = toggleTheme;
window.mudarAba = mudarAba;
window.abrirModal = abrirModal;
window.fecharModal = fecharModal;
window.closeModal = closeModal;
window.salvarObra = salvarObra;
window.excluirObra = excluirObra;
window.setStatus = setStatus;
window.selectSwatch = selectSwatch;
window.setCustomColor = setCustomColor;
window.onHexInput = onHexInput;
window.calc = calc;
window.onManual = onManual;
window.onFC = onFC;
window.salvarLanc = salvarLanc;
window.limparForm = limparForm;
window.filtro = filtro;
window.editLan = editLan;
window.delLan = delLan;
window.exportarDados = exportarDados;

window.addEventListener('DOMContentLoaded', boot);
