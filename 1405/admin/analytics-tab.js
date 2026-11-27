(() => {
  'use strict';
  // Only runs inside the admin-gated 1405 dashboard. SQL separately enforces gol_admins.
  const root = document.getElementById('tab-analytics');
  if (!root) return;
  const $ = id => document.getElementById('ka-' + id);
  const nf = new Intl.NumberFormat('fa-IR');
  const nf1 = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 });
  const faDate = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric'
  });
  const faDateLong = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric'
  });
  const state = { data: null, from: '', to: '', range: '30', busy: false };
  const K = window.KaligaGol;

  const number = x => nf.format(Number(x) || 0);
  const dateObject = iso => new Date(`${iso}T12:00:00Z`);
  const labelDate = (iso, long = false) => (long ? faDateLong : faDate).format(dateObject(iso));
  function dateTodayTehran() {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const item = key => parts.find(p => p.type === key).value;
    return `${item('year')}-${item('month')}-${item('day')}`;
  }
  function offsetDate(dateIso, days) {
    const d = new Date(`${dateIso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }
  function daysInclusive(from, to) {
    return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;
  }
  function setStatus(message, type = '') {
    $('status').textContent = message;
    $('status').dataset.type = type;
  }
  function syncButtons() {
    document.querySelectorAll('#tab-analytics [data-ka-range]').forEach(btn => {
      const active = btn.dataset.kaRange === state.range;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    $('custom-range').classList.toggle('hidden', state.range !== 'custom');
  }
  async function chooseRange(range) {
    if (state.busy) return;
    state.range = range;
    syncButtons();
    if (range === 'custom') {
      $('date-from').value = state.from || offsetDate(dateTodayTehran(), -29);
      $('date-to').value = state.to || dateTodayTehran();
      return;
    }
    const today = dateTodayTehran();
    state.to = today;
    state.from = offsetDate(today, -(Number(range) - 1));
    await loadReport();
  }
  async function applyCustom() {
    if (state.busy) return;
    const from = $('date-from').value;
    const to = $('date-to').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      return setStatus('هر دو تاریخ را انتخاب کنید.', 'error');
    }
    const days = daysInclusive(from, to);
    if (days < 1 || days > 730) return setStatus('بازه باید بین ۱ و ۷۳۰ روز باشد.', 'error');
    state.from = from;
    state.to = to;
    await loadReport();
  }
  async function loadReport() {
    if (state.busy) return;
    state.busy = true;
    setStatus('در حال دریافت آمار...');
    ['refresh', 'export-csv', 'export-pdf', 'apply-range', 'date-from', 'date-to'].forEach(id => $(id).disabled = true);
    document.querySelectorAll('#tab-analytics [data-ka-range]').forEach(btn => btn.disabled = true);
    try {
      const { data, error } = await K.client.rpc('kaliga_admin_analytics', {
        p_from: state.from, p_to: state.to
      });
      if (error) throw error;
      if (!data || !data.totals || !Array.isArray(data.daily)) throw new Error('ساختار گزارش دریافتی معتبر نیست.');
      state.data = data;
      render(data);
      setStatus(`آخرین دریافت: ${new Intl.DateTimeFormat('fa-IR', {
        timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit'
      }).format(new Date())} به وقت ایران`, 'success');
    } catch (error) {
      console.error('Analytics RPC:', error);
      setStatus(/Could not find the function|PGRST202/i.test(error.message || '')
        ? 'تابع گزارش‌گیری هنوز در سوپابیس ایجاد نشده است؛ فایل SQL را اجرا کنید.'
        : 'دریافت آمار ناموفق بود: ' + (error.message || 'اتصال یا دسترسی را بررسی کنید.'), 'error');
    } finally {
      state.busy = false;
      ['refresh', 'export-csv', 'export-pdf', 'apply-range', 'date-from', 'date-to'].forEach(id => $(id).disabled = false);
      document.querySelectorAll('#tab-analytics [data-ka-range]').forEach(btn => btn.disabled = false);
    }
  }
  function render(data) {
    const totals = data.totals;
    $('kpi-views').textContent = number(totals.views);
    $('kpi-visitors').textContent = number(totals.visitors);
    $('kpi-average').textContent = nf1.format(Number(totals.daily_average) || 0);
    $('kpi-days').textContent = number(totals.days);
    $('report-subtitle').textContent = `${labelDate(data.from, true)} تا ${labelDate(data.to, true)} · ساعت ایران`;
    renderTrend(data.daily);
    ranked('pages-list', data.pages, prettifyPage);
    ranked('sources-list', data.sources, prettifySource);
    renderDevices(data.devices, totals.views);
    renderHours(data.hours);
  }
  function prettifyPage(path) {
    if (path === '/') return 'صفحه اصلی /';
    if (path === '/1405/' || path === '/1405') return 'فصل ۱۴۰۵';
    if (path === '/1404/' || path === '/1404') return 'آرشیو فصل ۱۴۰۴';
    if (path === '/gol-koochik/' || path === '/gol-koochik') return 'گل کوچک';
    return path || '(نامشخص)';
  }
  function prettifySource(source) {
    const s = String(source || '');
    if (s === 'kaliga.ir (داخلی)') return 'جابه‌جایی داخلی سایت';
    if (/^(www\.)?google\./i.test(s)) return 'گوگل (' + s + ')';
    if (s === 't.me' || s === 'telegram.me') return 'تلگرام';
    return s;
  }
  function ranked(id, items = [], nameFn = s => s) {
    const wrap = $(id);
    wrap.replaceChildren();
    if (!items.length) return wrap.appendChild(empty('داده‌ای برای این بازه موجود نیست.'));
    const max = Math.max(...items.map(x => Number(x.views) || 0), 1);
    items.forEach((item, index) => {
      const row = document.createElement('div'); row.className = 'rank-row';
      const header = document.createElement('div'); header.className = 'rank-header';
      const name = document.createElement('span'); name.className = 'rank-name';
      name.textContent = `${number(index + 1)}. ${nameFn(item.name)}`;
      name.title = String(item.name || '');
      const count = document.createElement('b'); count.textContent = number(item.views);
      header.append(name, count);
      const track = document.createElement('div'); track.className = 'track';
      const fill = document.createElement('span'); fill.style.width = `${Math.max(0, Math.min(100, (Number(item.views) || 0) * 100 / max))}%`;
      track.appendChild(fill); row.append(header, track); wrap.appendChild(row);
    });
  }
  function empty(message) {
    const p = document.createElement('p'); p.className = 'muted empty-text'; p.textContent = message; return p;
  }
  function renderDevices(items = [], total = 0) {
    const wrap = $('devices-list'); wrap.replaceChildren();
    if (!items.length) return wrap.appendChild(empty('داده‌ای وجود ندارد.'));
    items.forEach(item => {
      const percent = total ? Number(item.views) * 100 / total : 0;
      const el = document.createElement('div'); el.className = 'device-item';
      const line = document.createElement('div'); line.className = 'device-line';
      const label = document.createElement('span'); label.textContent = item.name;
      const value = document.createElement('b'); value.textContent = `${number(item.views)} · ${nf1.format(percent)}٪`;
      line.append(label, value);
      const track = document.createElement('div'); track.className = 'track device-track';
      const fill = document.createElement('span'); fill.style.width = `${Math.min(100, percent)}%`;
      track.appendChild(fill); el.append(line, track); wrap.appendChild(el);
    });
  }
  function renderHours(items = []) {
    const wrap = $('hours-chart'); wrap.replaceChildren();
    if (!items.length) return wrap.appendChild(empty('داده‌ای وجود ندارد.'));
    const max = Math.max(...items.map(x => Number(x.views) || 0), 1);
    items.forEach(item => {
      const h = Number(item.hour);
      const col = document.createElement('div'); col.className = 'hour-col';
      const val = Number(item.views) || 0;
      col.title = `ساعت ${number(h)} تا ${number(h + 1)}: ${number(val)} بازدید`;
      col.setAttribute('aria-label', col.title);
      const bar = document.createElement('span'); bar.className = 'hour-bar';
      bar.style.height = `${val === 0 ? 0 : Math.max(3, val * 100 / max)}%`;
      const txt = document.createElement('small'); txt.textContent = h % 6 === 0 ? number(h) : '';
      col.append(bar, txt); wrap.appendChild(col);
    });
  }
  const svgNS = 'http://www.w3.org/2000/svg';
  function svgNode(tag, attrs = {}, text) {
    const node = document.createElementNS(svgNS, tag);
    Object.entries(attrs).forEach(([key, val]) => node.setAttribute(key, String(val)));
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function renderTrend(items = []) {
    const wrap = $('trend-chart'); wrap.replaceChildren();
    const detail = $('day-detail');
    if (!items.length) { wrap.appendChild(empty('داده‌ای وجود ندارد.')); detail.textContent = ''; return; }
    const width = 960, height = 306, left = 56, right = 19, top = 22, bottom = 47;
    const plotW = width - left - right, plotH = height - top - bottom;
    const max = Math.max(1, ...items.map(x => Number(x.views) || 0));
    const x = i => left + (items.length === 1 ? plotW / 2 : i * plotW / (items.length - 1));
    const y = v => top + plotH - Math.max(0, Number(v)) * plotH / max;
    const svg = svgNode('svg', {
      viewBox: `0 0 ${width} ${height}`, role: 'img',
      'aria-label': 'نمودار روند بازدید روزانه؛ برای جزئیات روی نقاط کلیک کنید',
      preserveAspectRatio: 'none'
    });
    const defs = svgNode('defs');
    const gradient = svgNode('linearGradient', { id: 'trend-grad', x1: '0', x2: '0', y1: '0', y2: '1' });
    gradient.append(svgNode('stop', { offset: '0%', 'stop-color': '#31dca7', 'stop-opacity': '.32' }),
      svgNode('stop', { offset: '100%', 'stop-color': '#31dca7', 'stop-opacity': '0' }));
    defs.appendChild(gradient); svg.appendChild(defs);
    for (let i = 0; i <= 4; i++) {
      const val = max * i / 4, yy = y(val);
      svg.append(svgNode('line', { x1: left, y1: yy, x2: width - right, y2: yy, class: 'grid-line' }),
        svgNode('text', { x: left - 11, y: yy + 4, 'text-anchor': 'end', class: 'chart-label' }, number(Math.round(val))));
    }
    const tickCount = Math.min(6, items.length);
    const tickIndices = [...new Set(Array.from({ length: tickCount }, (_, i) =>
      Math.round(i * (items.length - 1) / (tickCount - 1 || 1))))];
    tickIndices.forEach(i => svg.append(svgNode('text', {
      x: x(i), y: height - 11, 'text-anchor': 'middle', class: 'chart-label'
    }, labelDate(items[i].date))));
    const coords = items.map((r, i) => `${x(i).toFixed(2)},${y(r.views).toFixed(2)}`);
    const line = coords.map((c, i) => `${i ? 'L' : 'M'}${c}`).join(' ');
    const area = `${line} L${x(items.length - 1)},${top + plotH} L${x(0)},${top + plotH} Z`;
    svg.append(svgNode('path', { d: area, fill: 'url(#trend-grad)' }),
      svgNode('path', { d: line, class: 'trend-line' }));
    function selectDay(item, circle) {
      svg.querySelectorAll('.point-active').forEach(e => e.classList.remove('point-active'));
      if (circle) circle.classList.add('point-active');
      detail.textContent = `${labelDate(item.date, true)}: ${number(item.views)} بازدید · ${number(item.visitors)} بازدیدکننده یکتا`;
    }
    items.forEach((item, i) => {
      const visible = svgNode('circle', { cx: x(i), cy: y(item.views), r: items.length > 120 ? 1.4 : 2.6, class: 'trend-point' });
      const hit = svgNode('circle', {
        cx: x(i), cy: y(item.views), r: 9, class: 'point-hit', tabindex: 0,
        role: 'button', 'aria-label': `${labelDate(item.date, true)}، ${number(item.views)} بازدید`
      });
      hit.addEventListener('click', () => selectDay(item, visible));
      hit.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectDay(item, visible); }
      });
      svg.append(visible, hit);
    });
    wrap.appendChild(svg);
    selectDay(items[items.length - 1]);
  }
  function csvCell(value) {
    let text = String(value ?? '');
    // Protect spreadsheet consumers from formula injection in untrusted referrer/page strings.
    if (/^[\s]*[=+\-@]/.test(text)) text = "'" + text;
    return `"${text.replace(/"/g, '""')}"`;
  }
  function exportCsv() {
    const d = state.data;
    if (!d) return setStatus('ابتدا گزارش را دریافت کنید.', 'error');
    const rows = [['بخش', 'عنوان/تاریخ', 'بازدید', 'بازدیدکننده یکتا']];
    rows.push(['خلاصه', `از ${d.from} تا ${d.to}`, d.totals.views, d.totals.visitors]);
    d.daily.forEach(row => rows.push(['روزانه', row.date, row.views, row.visitors]));
    d.pages.forEach(row => rows.push(['صفحات', row.name, row.views, '']));
    d.sources.forEach(row => rows.push(['منابع', row.name, row.views, '']));
    d.devices.forEach(row => rows.push(['دستگاه‌ها', row.name, row.views, '']));
    d.hours.forEach(row => rows.push(['ساعت ایران', `${String(row.hour).padStart(2, '0')}:00`, row.views, '']));
    const csv = '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `kaliga-analytics-${d.from}-to-${d.to}.csv`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function exportPdf() {
    if (!state.data) return setStatus('ابتدا گزارش را دریافت کنید.', 'error');
    window.print(); // Browser: select 'Save as PDF'; keeps Persian fonts and SVG chart.
  }

  let initialized = false;
  async function initReport() {
    if (initialized) return;
    initialized = true;
    if (!K?.client) {
      setStatus('اتصال مدیریت به سوپابیس در دسترس نیست.', 'error');
      return;
    }
    root.querySelectorAll('[data-ka-range]').forEach(btn =>
      btn.addEventListener('click', () => chooseRange(btn.dataset.kaRange)));
    $('apply-range').addEventListener('click', applyCustom);
    $('refresh').addEventListener('click', () => state.range === 'custom' ? applyCustom() : chooseRange(state.range));
    $('export-csv').addEventListener('click', exportCsv);
    $('export-pdf').addEventListener('click', exportPdf);
    // The admin page itself has already checked currentSession and gol_admins.
    // The analytics RPC does a second, server-side admin check.
    await chooseRange('30');
  }
  const button = document.querySelector('#app [data-tab="analytics"]');
  if (button) button.addEventListener('click', () => {
    // The other tabs are already wired up by the original admin panel.
    document.querySelectorAll('#app [data-tab]').forEach(x => x.classList.toggle('active', x === button));
    document.querySelectorAll('#app .tab-panel').forEach(p => p.hidden = p !== root);
    initReport();
  });
})();
