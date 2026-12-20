(() => {
  'use strict';

  // 1 quectosegundo = 1e-30 s. Todo se calcula como BigInt de quectosegundos.
  const Q = 10n ** 30n;
  const MS_Q = 10n ** 27n;
  const p10 = (n) => 10n ** BigInt(n);

  const UNITS = [
    { id: 'milenio',       label: 'Milenios',       short: 'mln', group: 'cal' },
    { id: 'siglo',         label: 'Siglos',         short: 'sig', group: 'cal' },
    { id: 'lustro',        label: 'Lustros',        short: 'lus', group: 'cal' },
    { id: 'anio',          label: 'Años',           short: 'año', group: 'cal' },
    { id: 'semestre',      label: 'Semestres',      short: 'sem', group: 'cal' },
    { id: 'trimestre',     label: 'Trimestres',     short: 'tri', group: 'cal' },
    { id: 'mes',           label: 'Meses',          short: 'mes', group: 'cal' },
    { id: 'semana',        label: 'Semanas',        short: 'sn',  group: 'cal' },
    { id: 'dia',           label: 'Días',           short: 'd',   group: 'cal' },
    { id: 'hora',          label: 'Horas',          short: 'h',   group: 'clock' },
    { id: 'minuto',        label: 'Minutos',        short: 'min', group: 'clock' },
    { id: 'segundo',       label: 'Segundos',       short: 's',   group: 'clock' },
    { id: 'decisegundo',   label: 'Decisegundos',   short: 'ds',  group: 'sub', exp: 1 },
    { id: 'centisegundo',  label: 'Centisegundos',  short: 'cs',  group: 'sub', exp: 2 },
    { id: 'milisegundo',   label: 'Milisegundos',   short: 'ms',  group: 'sub', exp: 3 },
    { id: 'microsegundo',  label: 'Microsegundos',  short: 'µs',  group: 'sub', exp: 6 },
    { id: 'nanosegundo',   label: 'Nanosegundos',   short: 'ns',  group: 'sub', exp: 9 },
    { id: 'picosegundo',   label: 'Picosegundos',   short: 'ps',  group: 'sub', exp: 12 },
    { id: 'femtosegundo',  label: 'Femtosegundos',  short: 'fs',  group: 'sub', exp: 15 },
    { id: 'attosegundo',   label: 'Attosegundos',   short: 'as',  group: 'sub', exp: 18 },
    { id: 'ceptosegundo',  label: 'Ceptosegundos',  short: 'ce',  group: 'sub', exp: 21 },
    { id: 'yoctosegundo',  label: 'Yoctosegundos',  short: 'yo',  group: 'sub', exp: 24 },
    { id: 'rontisegundo',  label: 'Rontisegundos',  short: 'ro',  group: 'sub', exp: 27 },
    { id: 'quectosegundo', label: 'Quectosegundos', short: 'qu',  group: 'sub', exp: 30 }
  ];

  const SUB_UNITS = UNITS.filter((u) => u.group === 'sub');
  const ALL_UNITS = UNITS.map((u) => u.id);
  const factorOf = (u) => p10(30 - u.exp);
  const DAY_Q = 86400000n * MS_Q;
  const YEAR_Q = DAY_Q * 3652425n / 10000n;
  const MONTH_Q = YEAR_Q / 12n;
  const STEP_Q = {
    milenio: YEAR_Q * 1000n, siglo: YEAR_Q * 100n, lustro: YEAR_Q * 5n, anio: YEAR_Q,
    semestre: MONTH_Q * 6n, trimestre: MONTH_Q * 3n, mes: MONTH_Q,
    semana: DAY_Q * 7n, dia: DAY_Q,
    hora: 3600n * Q, minuto: 60n * Q, segundo: Q,
    ...Object.fromEntries(SUB_UNITS.map((u) => [u.id, factorOf(u)]))
  };
  const GROUP_TITLES = { cal: 'Calendario', clock: 'Reloj', sub: 'Fracciones de segundo' };

  const $ = (id) => document.getElementById(id);
  const DESKTOP = new URLSearchParams(location.search).get('desktop') === '1';
  if (DESKTOP) {
    // En la app de escritorio no tiene sentido descargar el ejecutable.
    $('downloadBtn')?.remove();
  }
  const uid = () => 'e_' + Math.random().toString(36).slice(2, 10);
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const parseBig = (v) => {
    const s = String(v == null ? '' : v).trim();
    return /^\d+$/.test(s) ? BigInt(s) : 0n;
  };
  const bigNum = (v) => Math.min(Number(parseBig(v)), 1e9);
  const fmt = (n) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  const fmtDate = (d) => new Intl.DateTimeFormat('es-ES', { dateStyle: 'full', timeStyle: 'medium' }).format(d);
  const fmtShort = (d) => new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
  const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  const LOCAL_ZONE = (() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (_) { return 'UTC'; }
  })();

  /* ---------- Reloj de alta precisión ---------- */
  const buf = new ArrayBuffer(8);
  const dv = new DataView(buf);

  function msToQs(ms) {
    dv.setFloat64(0, ms);
    const hi = dv.getUint32(0, false);
    const lo = dv.getUint32(4, false);
    let mant = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
    const expBits = (hi >>> 20) & 0x7ff;
    let exp;
    if (expBits === 0) exp = -1074;
    else { mant |= 1n << 52n; exp = expBits - 1075; }
    let result = mant * MS_Q;
    if (exp >= 0) result <<= BigInt(exp);
    else result >>= BigInt(-exp);
    return result;
  }

  let anchorMs = Date.now();
  let anchorPerf = performance.now();
  let lastAnchor = anchorPerf;

  function nowQs() {
    const p = performance.now();
    let delta = p - anchorPerf;
    const wall = anchorMs + delta;
    const clock = Date.now();
    if (Math.abs(clock - wall) > 250) {
      anchorMs = clock; anchorPerf = p; delta = 0; lastAnchor = p;
    } else if (p - lastAnchor > 5000) {
      const whole = Math.floor(wall);
      const frac = wall - whole;
      anchorMs = whole; anchorPerf = p - frac; delta = frac; lastAnchor = p;
    }
    return msToQs(anchorMs) + msToQs(delta);
  }

  /* ---------- Calendario y descomposición ---------- */
  const lastDay = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();

  function addYears(d, n) {
    const r = new Date(d.getTime());
    const day = r.getDate();
    r.setDate(1); r.setFullYear(r.getFullYear() + n);
    r.setDate(Math.min(day, lastDay(r)));
    return r;
  }
  function addMonths(d, n) {
    const r = new Date(d.getTime());
    const day = r.getDate();
    r.setDate(1); r.setMonth(r.getMonth() + n);
    r.setDate(Math.min(day, lastDay(r)));
    return r;
  }
  function addDays(d, n) {
    const r = new Date(d.getTime());
    r.setDate(r.getDate() + n);
    return r;
  }
  const utcDay = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());

  function subQs(fields) {
    let total = 0n;
    for (const u of SUB_UNITS) total += parseBig(fields[u.id]) * factorOf(u);
    return total;
  }

  function targetFromConfig(entry) {
    if (!entry) return 0n;
    if (entry.mode === 'christmas') {
      const nowMs = Number(nowQs() / MS_Q);
      const today = new Date(nowMs);
      let t = new Date(today.getFullYear(), 11, 25, 0, 0, 0, 0);
      if (t.getTime() <= nowMs) t = new Date(today.getFullYear() + 1, 11, 25, 0, 0, 0, 0);
      return msToQs(t.getTime());
    }
    if (entry.mode === 'absolute') {
      const [y, m, d] = String(entry.date || '').split('-').map(Number);
      const [hh, mm, ss] = String(entry.time || '00:00:00').split(':').map(Number);
      if (!y || !m || !d) return 0n;
      return msToQs(new Date(y, m - 1, d, hh || 0, mm || 0, ss || 0, 0).getTime()) + subQs(entry.sub || {});
    }
    const anchor = parseBig(entry.anchorQs);
    const anchorMs = Number(anchor / MS_Q);
    const frac = anchor - msToQs(anchorMs);
    const f = entry.duration || {};
    const years = bigNum(f.milenio) * 1000 + bigNum(f.siglo) * 100 + bigNum(f.lustro) * 5 + bigNum(f.anio);
    const months = bigNum(f.semestre) * 6 + bigNum(f.trimestre) * 3 + bigNum(f.mes);
    const days = bigNum(f.semana) * 7 + bigNum(f.dia);
    const seconds = bigNum(f.hora) * 3600 + bigNum(f.minuto) * 60 + bigNum(f.segundo);
    let t = addDays(addMonths(addYears(new Date(anchorMs), years), months), days);
    t = new Date(t.getTime() + seconds * 1000);
    return msToQs(t.getTime()) + frac + subQs(f);
  }

  function decompose(now, target, visible) {
    const parts = Object.fromEntries(UNITS.map((u) => [u.id, 0n]));
    if (target <= now) return parts;
    const show = (id) => !visible || visible.has(id);

    const nowMs = Number(now / MS_Q);
    const targetMs = Number(target / MS_Q);
    const from = new Date(nowMs);
    const to = new Date(targetMs);
    if (to < from) return parts;

    // Calendario: solo se descompone por las unidades visibles.
    // Las ocultas se absorben en la siguiente unidad visible más grande.
    let cursor = new Date(from.getTime());
    const yearLevels = [
      { id: 'milenio', years: 1000 },
      { id: 'siglo', years: 100 },
      { id: 'lustro', years: 5 },
      { id: 'anio', years: 1 }
    ];
    for (const level of yearLevels) {
      if (!show(level.id)) continue;
      let n = 0;
      while (true) {
        const next = addYears(cursor, level.years);
        if (next > to) break;
        cursor = next;
        n++;
        if (n > 2000000) break; // salvaguarda
      }
      parts[level.id] = BigInt(n);
    }

    const monthLevels = [
      { id: 'semestre', months: 6 },
      { id: 'trimestre', months: 3 },
      { id: 'mes', months: 1 }
    ];
    for (const level of monthLevels) {
      if (!show(level.id)) continue;
      let n = 0;
      while (true) {
        const next = addMonths(cursor, level.months);
        if (next > to) break;
        cursor = next;
        n++;
        if (n > 2000000) break;
      }
      parts[level.id] = BigInt(n);
    }

    const dayLevels = [
      { id: 'semana', days: 7 },
      { id: 'dia', days: 1 }
    ];
    for (const level of dayLevels) {
      if (!show(level.id)) continue;
      let n = 0;
      while (true) {
        const next = addDays(cursor, level.days);
        if (next > to) break;
        cursor = next;
        n++;
        if (n > 5000000) break;
      }
      parts[level.id] = BigInt(n);
    }

    const fracNow = now - msToQs(nowMs);
    let rem = target - (msToQs(cursor.getTime()) + fracNow);
    if (rem < 0n) rem = 0n;

    const fixed = [
      { id: 'hora', f: 3600n * Q },
      { id: 'minuto', f: 60n * Q },
      { id: 'segundo', f: Q },
      ...SUB_UNITS.map((u) => ({ id: u.id, f: factorOf(u) }))
    ];
    for (const unit of fixed) {
      if (!show(unit.id)) continue;
      parts[unit.id] = rem / unit.f;
      rem %= unit.f;
    }
    return parts;
  }

  /* ---------- Estado ---------- */
  const STORAGE = 'cuenta-regresiva-clean-v5';
  const LEGACY = ['cuenta-regresiva-clean-v4', 'cuenta-regresiva-clean-v3', 'cuenta-regresiva-clean-v2', 'cuenta-regresiva-clean-v1'];

  function defaultState() {
    // Único contenido inicial: Navidad como cuenta y como evento vinculado.
    const cd = { id: uid(), name: 'Navidad', mode: 'christmas', notified: false };
    const ev = { id: uid(), name: 'Navidad', mode: 'christmas', notified: false, countdownId: cd.id };
    cd.eventId = ev.id;
    return {
      countdowns: [cd],
      activeId: cd.id,
      visible: ALL_UNITS,
      showLabels: false,
      zones: [LOCAL_ZONE],
      alarms: [],
      events: [ev],
      settings: { eventToCountdown: true, countdownToEvent: true, notifications: true },
      sounds: { alarm: null, countdown: null },
      soundNames: { alarm: null, countdown: null }
    };
  }

  function loadState() {
    try {
      let raw = localStorage.getItem(STORAGE);
      const isLegacy = !raw;
      if (isLegacy) raw = LEGACY.map((k) => localStorage.getItem(k)).find(Boolean);
      const s = JSON.parse(raw);
      if (!s || !Array.isArray(s.countdowns) || (isLegacy && !s.countdowns.length)) return null;
      const d = defaultState();
      s.visible = isLegacy || !Array.isArray(s.visible) ? d.visible : s.visible;
      s.showLabels = !isLegacy && s.showLabels === true;
      s.zones = Array.isArray(s.zones) ? s.zones : d.zones;
      s.alarms = Array.isArray(s.alarms) ? s.alarms : [];
      s.events = Array.isArray(s.events) ? s.events : [];
      s.settings = { ...d.settings, ...(s.settings || {}) };
      s.sounds = { ...d.sounds, ...(s.sounds || {}) };
      s.soundNames = { ...d.soundNames, ...(s.soundNames || {}) };
      if (!s.countdowns.some((c) => c.id === s.activeId)) s.activeId = s.countdowns[0]?.id || null;
      return s;
    } catch (_) {
      return null;
    }
  }

  function saveState() {
    try { localStorage.setItem(STORAGE, JSON.stringify(state)); } catch (_) { /* sin almacenamiento */ }
  }

  let state = loadState() || defaultState();
  const active = () => state.countdowns.find((c) => c.id === state.activeId) || state.countdowns[0];
  const visibleSet = () => new Set(state.visible);

  /* ---------- Rejillas de unidades ---------- */
  const values = { countdown: new Map(), sw: new Map() };
  const miniMaps = new Map();

  function buildUnitGrid(container) {
    container.innerHTML = '';
    const map = new Map();
    const visible = visibleSet();
    for (const u of UNITS) {
      if (!visible.has(u.id)) continue;
      const card = document.createElement('div');
      card.className = `unit unit--${u.group}`;
      const value = document.createElement('div');
      value.className = 'value';
      const label = document.createElement('div');
      label.className = 'label';
      label.textContent = u.label;
      card.append(value, label);
      container.append(card);
      map.set(u.id, value);
    }
    container.classList.toggle('labels-hidden', !state.showLabels);
    return map;
  }

  // Reserva el ancho máximo que puede alcanzar cada unidad con las unidades visibles
  // actuales. Así el recuadro no cambia de tamaño cuando el número pierde o gana dígitos.
  function reserveDigits(totalQs, cap) {
    const vis = UNITS.filter((u) => visibleSet().has(u.id));
    const out = new Map();
    vis.forEach((u, i) => {
      const step = STEP_Q[u.id] || Q;
      const bound = i < vis.length - 1 ? step / (STEP_Q[vis[i + 1].id] || Q) : totalQs / step;
      let d = (bound < 1n ? 1n : bound).toString().length + 1;
      if (d > cap) d = cap;
      if (d < 2) d = 2;
      out.set(u.id, d);
    });
    return out;
  }

  function reserveWidths(digits) {
    const sample = $('unitsGrid').querySelector('.value');
    if (!sample) return;
    const cs = getComputedStyle(sample);
    const probe = document.createElement('span');
    probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font-family:${cs.fontFamily};font-size:${cs.fontSize};font-weight:${cs.fontWeight};letter-spacing:${cs.letterSpacing};font-variant-numeric:${cs.fontVariantNumeric}`;
    probe.textContent = '0000000000';
    document.body.append(probe);
    const charW = probe.getBoundingClientRect().width / 10;
    probe.remove();
    for (const map of [values.countdown, values.sw]) {
      for (const [id, el] of map) {
        const d = digits.get(id) || 2;
        el.parentElement.style.setProperty('--unit-w', `${Math.ceil(d * charW + 30)}px`);
      }
    }
  }

  function buildGrids() {
    values.countdown = buildUnitGrid($('unitsGrid'));
    values.sw = buildUnitGrid($('swGrid'));
    const cd = active();
    let remaining = cd ? targetFromConfig(cd) - nowQs() : 0n;
    if (remaining < 0n) remaining = 0n;
    const digits = reserveDigits(remaining, 34);
    const swDigits = reserveDigits(DAY_Q, 12);
    for (const [id, el] of values.sw) digits.set(id, Math.max(digits.get(id) || 2, swDigits.get(id) || 2));
    reserveWidths(digits);
    $('unitCount').textContent = `${values.countdown.size} de ${UNITS.length} unidades visibles`;
  }

  function updateValues(map, parts) {
    for (const [id, el] of map) {
      const text = fmt(parts[id]);
      if (el.textContent === text) continue;
      el.textContent = text;
      const len = parts[id].toString().length;
      el.className = 'value' + (len > 26 ? ' len-xl' : len > 19 ? ' len-lg' : len > 13 ? ' len-md' : '');
    }
  }

  function fillMini(container, key, parts) {
    container.innerHTML = '';
    const map = new Map();
    const visible = visibleSet();
    for (const u of UNITS) {
      if (!visible.has(u.id)) continue;
      const wrap = document.createElement('span');
      wrap.className = 'mini-unit';
      wrap.title = u.label;
      const val = document.createElement('span');
      val.textContent = '0';
      const name = document.createElement('span');
      name.className = 'mini-name';
      name.textContent = ' ' + u.short;
      name.hidden = !state.showLabels;
      wrap.append(val, name);
      container.append(wrap);
      map.set(u.id, val);
    }
    miniMaps.set(key, map);
    if (parts) updateMini(key, parts);
  }

  function updateMini(key, parts) {
    const map = miniMaps.get(key);
    if (!map) return;
    for (const [id, el] of map) {
      const text = fmt(parts[id]);
      if (el.textContent !== text) el.textContent = text;
    }
  }

  function renderLabels() {
    document.querySelectorAll('.grid').forEach((g) => g.classList.toggle('labels-hidden', !state.showLabels));
    const btn = $('labelsBtn');
    if (btn) {
      btn.textContent = state.showLabels ? 'Ocultar nombres' : 'Mostrar nombres';
      btn.setAttribute('aria-pressed', String(state.showLabels));
    }
    renderAlarms();
    renderEventsList();
    renderLaps();
  }

  /* ---------- Hora local y zonas ---------- */
  function zoneOffsetMinutes(zone, date = new Date()) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: zone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      }).formatToParts(date);
      const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
      const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
      return Math.round((asUTC - date.getTime()) / 60000);
    } catch (_) { return 0; }
  }

  function offsetLabel(minutes) {
    const sign = minutes >= 0 ? '+' : '-';
    const abs = Math.abs(minutes);
    return `UTC${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
  }

  const zoneEls = new Map();

  function populateZoneSelect() {
    let zones;
    try { zones = Intl.supportedValuesOf('timeZone'); }
    catch (_) { zones = ['UTC', 'Europe/Madrid', 'America/New_York', 'America/Argentina/Buenos_Aires', 'Asia/Tokyo', 'Australia/Sydney']; }
    if (!zones.includes(LOCAL_ZONE)) zones.unshift(LOCAL_ZONE);
    $('zoneSelect').innerHTML = zones.map((z) => `<option value="${z}">${z.replace(/_/g, ' ')}</option>`).join('');
    if (zones.includes('UTC')) $('zoneSelect').value = 'UTC';
  }

  function renderZones() {
    const grid = $('zonesGrid');
    grid.innerHTML = '';
    zoneEls.clear();
    if (!state.zones.length) {
      const p = document.createElement('p');
      p.className = 'empty-hint';
      p.textContent = 'Ancla una zona horaria para ver su hora aquí.';
      grid.append(p);
      return;
    }
    for (const zone of state.zones) {
      const card = document.createElement('div');
      card.className = 'zone-card';
      const city = document.createElement('div');
      city.className = 'zone-city';
      city.textContent = zone.split('/').pop().replace(/_/g, ' ');
      const name = document.createElement('div');
      name.className = 'zone-name';
      name.textContent = zone;
      const time = document.createElement('div');
      time.className = 'zone-time';
      const date = document.createElement('div');
      date.className = 'zone-date';
      const diff = document.createElement('div');
      diff.className = 'zone-diff';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'zone-remove';
      remove.textContent = '×';
      remove.title = 'Desanclar zona';
      remove.addEventListener('click', () => {
        state.zones = state.zones.filter((z) => z !== zone);
        saveState(); renderZones();
      });
      card.append(city, name, time, date, diff, remove);
      grid.append(card);
      zoneEls.set(zone, { time, date, diff });
    }
    updateZoneTimes();
  }

  function updateZoneTimes() {
    const now = new Date();
    for (const [zone, els] of zoneEls) {
      try {
        els.time.textContent = new Intl.DateTimeFormat('es-ES', {
          timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
        }).format(now);
        els.date.textContent = new Intl.DateTimeFormat('es-ES', {
          timeZone: zone, weekday: 'short', day: '2-digit', month: 'short'
        }).format(now);
        const off = zoneOffsetMinutes(zone, now);
        const delta = off - zoneOffsetMinutes(LOCAL_ZONE, now);
        const abs = Math.abs(delta);
        const hours = Math.floor(abs / 60);
        const minutes = abs % 60;
        const human = `${hours ? hours + ' h ' : ''}${minutes ? minutes + ' min' : ''}`.trim();
        els.diff.textContent = `${offsetLabel(off)} · ${delta === 0 ? 'igual que tu zona' : `${delta > 0 ? '+' : '−'}${human}`}`;
      } catch (_) {
        els.time.textContent = '—';
      }
    }
  }

  /* ---------- Cronómetro ---------- */
  const sw = { running: false, startQs: 0n, accQs: 0n, laps: [], lastTotal: 0n };

  const swElapsed = (now) => sw.running ? now - sw.startQs + sw.accQs : sw.accQs;

  function renderSwControls() {
    $('swStartBtn').textContent = sw.running ? 'Pausar' : 'Iniciar';
    $('swLapBtn').disabled = !sw.running;
    $('swResetBtn').disabled = !sw.running && sw.accQs === 0n && !sw.laps.length;
    const badge = $('swStatus');
    badge.textContent = sw.running ? 'En marcha' : (sw.accQs > 0n ? 'En pausa' : 'Detenido');
    badge.classList.toggle('done', false);
  }

  function renderLaps() {
    const box = $('swLaps');
    box.innerHTML = '';
    miniMaps.delete('laps');
    const visible = visibleSet();
    sw.laps.forEach((lap, i) => {
      const row = document.createElement('div');
      row.className = 'lap';
      const n = document.createElement('span');
      n.className = 'lap-n';
      n.textContent = `Vuelta ${sw.laps.length - i}`;
      const units = document.createElement('div');
      units.className = 'mini-units';
      row.append(n, units);
      box.append(row);
      fillMini(units, 'lap-' + i, decompose(0n, lap.total, visible));
    });
  }

  $('swStartBtn').addEventListener('click', () => {
    const now = nowQs();
    if (sw.running) { sw.accQs = now - sw.startQs; sw.running = false; }
    else { sw.startQs = now; sw.running = true; }
    renderSwControls();
  });
  $('swLapBtn').addEventListener('click', () => {
    const total = swElapsed(nowQs());
    sw.laps.unshift({ total, split: total - sw.lastTotal });
    sw.lastTotal = total;
    renderLaps();
  });
  $('swResetBtn').addEventListener('click', () => {
    sw.running = false; sw.accQs = 0n; sw.startQs = 0n; sw.lastTotal = 0n; sw.laps = [];
    renderSwControls(); renderLaps(); updateValues(values.sw, decompose(0n, 0n, visibleSet()));
  });

  /* ---------- Notificaciones ---------- */
  let toastTimer = null;
  function toast(title, body) {
    const el = $('toast');
    el.innerHTML = '';
    const strong = document.createElement('strong');
    strong.textContent = title;
    const text = document.createElement('span');
    text.textContent = body;
    el.append(strong, text);
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 6500);
  }

  function playSound(kind) {
    const data = state.sounds && state.sounds[kind];
    if (!data) return;
    try {
      const audio = new Audio(data);
      audio.volume = 0.8;
      audio.play().catch(() => { /* el navegador puede bloquear la reproducción automática */ });
    } catch (_) { /* audio no disponible */ }
  }

  function notify(kind, name, sound) {
    toast(kind, name);
    if (state.settings.notifications && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification(kind, { body: name }); } catch (_) { /* sin permiso */ }
    }
    if (sound) playSound(sound);
  }

  function checkDue(now) {
    let changed = false;
    for (const a of state.alarms) {
      if (a.enabled && !a.notified && targetFromConfig(a) <= now) {
        a.notified = true; notify('Alarma', a.name, 'alarm'); changed = true;
      }
    }
    for (const e of state.events) {
      if (!e.notified && targetFromConfig(e) <= now) {
        e.notified = true; notify('Evento', e.name, 'alarm'); changed = true;
      }
    }
    for (const cd of state.countdowns) {
      const target = targetFromConfig(cd);
      if (cd.notified && target > now) { cd.notified = false; changed = true; }
      else if (!cd.notified && target <= now) {
        cd.notified = true; notify('Cuenta regresiva', cd.name, 'countdown'); changed = true;
      }
    }
    if (changed) {
      saveState(); renderTabs(); renderAlarms(); renderEventsList(); renderCalendar();
    }
  }

  function renderSettings() {
    $('setShowLabels').checked = state.showLabels;
    $('setEventToCountdown').checked = state.settings.eventToCountdown;
    $('setCountdownToEvent').checked = state.settings.countdownToEvent;
    $('setNotifications').checked = state.settings.notifications;
    const permission = 'Notification' in window ? Notification.permission : 'unsupported';
    const labels = { granted: 'Notificaciones permitidas', denied: 'Notificaciones bloqueadas en el navegador', default: 'Permiso pendiente', unsupported: 'Este navegador no admite notificaciones' };
    $('notifState').textContent = labels[permission] || '';
    $('alarmSoundName').textContent = state.soundNames.alarm || 'Sonido del navegador';
    $('countdownSoundName').textContent = state.soundNames.countdown || 'Sonido del navegador';
  }

  ['setEventToCountdown', 'setCountdownToEvent', 'setNotifications'].forEach((id) => {
    $(id).addEventListener('change', (e) => {
      const key = id === 'setEventToCountdown' ? 'eventToCountdown' : id === 'setCountdownToEvent' ? 'countdownToEvent' : 'notifications';
      state.settings[key] = e.target.checked;
      saveState();
    });
  });
  $('setShowLabels').addEventListener('change', (e) => {
    state.showLabels = e.target.checked;
    saveState(); renderLabels();
  });

  $('askNotifications').addEventListener('click', async () => {
    if (!('Notification' in window)) { renderSettings(); return; }
    try { await Notification.requestPermission(); } catch (_) { /* ignorado */ }
    renderSettings();
  });

  const settingsDialog = $('settingsDialog');
  $('settingsBtn').addEventListener('click', () => { renderSettings(); settingsDialog.showModal(); });

  function loadSound(kind, input) {
    const file = input.files && input.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast('Sonido demasiado grande', 'Elige un MP3 de menos de 2 MB.');
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      state.sounds[kind] = String(reader.result);
      state.soundNames[kind] = file.name;
      saveState(); renderSettings();
      playSound(kind);
    };
    reader.readAsDataURL(file);
  }

  $('alarmSoundInput').addEventListener('change', (e) => loadSound('alarm', e.target));
  $('countdownSoundInput').addEventListener('change', (e) => loadSound('countdown', e.target));
  for (const [kind, id] of [['alarm', 'alarmSound'], ['countdown', 'countdownSound']]) {
    $(id + 'Play').addEventListener('click', () => {
      if (state.sounds[kind]) playSound(kind);
      else toast('Sonido', 'Sube primero un MP3 para esta categoría.');
    });
    $(id + 'Clear').addEventListener('click', () => {
      state.sounds[kind] = null;
      state.soundNames[kind] = null;
      $(id + 'Input').value = '';
      saveState(); renderSettings();
    });
  }

  /* ---------- Service worker (sin botón de instalación) ---------- */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* sin service worker */ });
  }

  /* ---------- Cuentas, alarmas y eventos ---------- */
  function renderTabs() {
    const tabs = $('tabs');
    tabs.innerHTML = '';
    for (const cd of state.countdowns) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tab' + (cd.id === state.activeId ? ' active' : '');
      const name = document.createElement('span');
      name.className = 'tab-name';
      name.textContent = cd.name;
      const date = document.createElement('span');
      date.className = 'tab-date';
      date.textContent = fmtShort(new Date(Number(targetFromConfig(cd) / MS_Q)));
      btn.append(name, date);
      btn.addEventListener('click', () => {
        state.activeId = cd.id; saveState(); renderTabs(); renderDetailStatic();
      });
      tabs.append(btn);
    }
  }

  function renderDetailStatic() {
    const cd = active();
    $('editBtn').disabled = !cd;
    $('deleteBtn').disabled = !cd;
    if (!cd) {
      $('cdName').textContent = 'Sin cuentas regresivas';
      $('cdTarget').textContent = 'Crea una nueva cuenta para empezar.';
      $('statusBadge').textContent = '—';
      $('statusBadge').classList.remove('done');
      return;
    }
    $('cdName').textContent = cd.name;
    $('cdTarget').textContent = 'Objetivo: ' + fmtDate(new Date(Number(targetFromConfig(cd) / MS_Q)));
  }

  function renderAlarms() {
    const list = $('alarmsList');
    list.innerHTML = '';
    for (const key of [...miniMaps.keys()]) if (key.startsWith('alarm-')) miniMaps.delete(key);
    if (!state.alarms.length) {
      const p = document.createElement('p');
      p.className = 'empty-hint';
      p.textContent = 'No hay alarmas. Crea una para recibir un aviso.';
      list.append(p);
      return;
    }
    for (const a of state.alarms) {
      const card = document.createElement('div');
      card.className = 'item-card' + (a.enabled ? '' : ' off');
      const info = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = a.name;
      const sub = document.createElement('div');
      sub.className = 'item-sub';
      sub.textContent = `${fmtDate(new Date(Number(targetFromConfig(a) / MS_Q)))}${a.notified ? ' · notificada' : ''}`;
      info.append(title, sub);
      const actions = document.createElement('div');
      actions.className = 'item-actions';
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'btn btn-ghost btn-sm';
      toggle.textContent = a.enabled ? 'Pausar' : 'Activar';
      toggle.addEventListener('click', () => {
        a.enabled = !a.enabled; if (a.enabled) a.notified = false;
        saveState(); renderAlarms();
      });
      const edit = document.createElement('button');
      edit.type = 'button'; edit.className = 'btn btn-ghost btn-sm'; edit.textContent = 'Editar';
      edit.addEventListener('click', () => openForm('alarm', a.id));
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'btn btn-danger btn-sm'; del.textContent = 'Eliminar';
      del.addEventListener('click', () => {
        if (!confirm(`¿Eliminar la alarma «${a.name}»?`)) return;
        state.alarms = state.alarms.filter((x) => x.id !== a.id);
        saveState(); renderAlarms();
      });
      actions.append(toggle, edit, del);
      const units = document.createElement('div');
      units.className = 'mini-units item-units';
      card.append(info, actions, units);
      list.append(card);
      fillMini(units, 'alarm-' + a.id, decompose(nowQs(), targetFromConfig(a)));
    }
  }

  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth();
  const calDate = (y, m, d) => { const x = new Date(2000, m, d); x.setFullYear(y); return x; };

  function populateCalendarControls() {
    const fmtMonth = new Intl.DateTimeFormat('es-ES', { month: 'long' });
    $('calMonth').innerHTML = Array.from({ length: 12 }, (_, i) => {
      const name = fmtMonth.format(new Date(2020, i, 1));
      const text = name.charAt(0).toUpperCase() + name.slice(1);
      return `<option value="${i}">${text}</option>`;
    }).join('');
  }

  function renderCalendar() {
    const first = calDate(calYear, calMonth, 1);
    $('calMonth').value = String(calMonth);
    $('calYear').value = String(calYear);
    const grid = $('calendarGrid');
    grid.innerHTML = '';
    const start = (first.getDay() + 6) % 7;
    const daysInMonth = calDate(calYear, calMonth + 1, 0).getDate();
    const daysPrev = calDate(calYear, calMonth, 0).getDate();
    const today = new Date();
    for (let i = 0; i < 42; i++) {
      let y = calYear, m = calMonth, d = i - start + 1, other = false;
      if (d < 1) { m--; if (m < 0) { m = 11; y--; } d += daysPrev; other = true; }
      else if (d > daysInMonth) { d -= daysInMonth; m++; if (m > 11) { m = 0; y++; } other = true; }
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cal-day' + (other ? ' other' : '') +
        (y === today.getFullYear() && m === today.getMonth() && d === today.getDate() ? ' today' : '');
      const num = document.createElement('div');
      num.className = 'cal-num';
      num.textContent = d;
      cell.append(num);
      cell.addEventListener('click', () => openForm('event', null, calDate(y, m, d)));
      const events = state.events.filter((e) => {
        const t = new Date(Number(targetFromConfig(e) / MS_Q));
        return t.getFullYear() === y && t.getMonth() === m && t.getDate() === d;
      });
      const box = document.createElement('div');
      box.className = 'cal-events';
      for (const e of events) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'cal-event';
        chip.textContent = e.name;
        chip.addEventListener('click', (ev) => { ev.stopPropagation(); openForm('event', e.id); });
        box.append(chip);
      }
      cell.append(box);
      grid.append(cell);
    }
    renderEventsList();
  }

  function renderEventsList() {
    const list = $('eventsList');
    if (!list) return;
    list.innerHTML = '';
    for (const key of [...miniMaps.keys()]) if (key.startsWith('event-')) miniMaps.delete(key);
    if (!state.events.length) {
      const p = document.createElement('p');
      p.className = 'empty-hint';
      p.textContent = 'No hay eventos. Añade uno desde el calendario.';
      list.append(p);
      return;
    }
    const sorted = [...state.events].sort((a, b) => Number(targetFromConfig(a) / MS_Q) - Number(targetFromConfig(b) / MS_Q));
    for (const e of sorted) {
      const card = document.createElement('div');
      card.className = 'item-card';
      const info = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = e.name;
      const sub = document.createElement('div');
      sub.className = 'item-sub';
      sub.textContent = `${fmtDate(new Date(Number(targetFromConfig(e) / MS_Q)))}${e.notified ? ' · notificado' : ''}`;
      info.append(title, sub);
      const actions = document.createElement('div');
      actions.className = 'item-actions';
      const edit = document.createElement('button');
      edit.type = 'button'; edit.className = 'btn btn-ghost btn-sm'; edit.textContent = 'Editar';
      edit.addEventListener('click', () => openForm('event', e.id));
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'btn btn-danger btn-sm'; del.textContent = 'Eliminar';
      del.addEventListener('click', () => deleteEntry('event', e.id));
      actions.append(edit, del);
      const units = document.createElement('div');
      units.className = 'mini-units item-units';
      card.append(info, actions, units);
      list.append(card);
      fillMini(units, 'event-' + e.id, decompose(nowQs(), targetFromConfig(e)));
    }
  }

  $('calPrev').addEventListener('click', () => {
    calMonth--; if (calMonth < 0) { calMonth = 11; calYear = Math.max(1, calYear - 1); }
    renderCalendar();
  });
  $('calNext').addEventListener('click', () => {
    calMonth++; if (calMonth > 11) { calMonth = 0; calYear = Math.min(9999, calYear + 1); }
    renderCalendar();
  });
  $('calMonth').addEventListener('change', (e) => { calMonth = Number(e.target.value); renderCalendar(); });
  $('calYear').addEventListener('change', (e) => {
    const y = parseInt(e.target.value, 10);
    calYear = Number.isFinite(y) ? Math.min(9999, Math.max(1, y)) : calYear;
    renderCalendar();
  });

  /* ---------- Formulario compartido ---------- */
  const formDialog = $('formDialog');
  const form = $('entryForm');
  let formContext = 'countdown';
  let editingId = null;
  let editingAnchor = null;
  let formMode = 'absolute';

  function fieldsHtml(ctx, units) {
    let html = '', last = null;
    for (const u of units) {
      if (u.group !== last) { last = u.group; html += `<div class="grid-title">${GROUP_TITLES[u.group]}</div>`; }
      html += `<label class="field"><span>${u.label}</span><input id="f-${ctx}-${u.id}" type="number" min="0" step="1" inputmode="numeric" value="0"></label>`;
    }
    return html;
  }

  $('durFields').innerHTML = fieldsHtml('dur', UNITS);
  $('absFields').innerHTML = fieldsHtml('abs', SUB_UNITS);

  function setMode(mode) {
    formMode = mode;
    for (const b of form.querySelectorAll('[data-mode]')) b.classList.toggle('active', b.dataset.mode === mode);
    for (const pane of ['absolute', 'duration']) {
      const hidden = pane !== mode;
      $('pane-' + pane).hidden = hidden;
      $('pane-' + pane).querySelectorAll('input').forEach((i) => { i.disabled = hidden; });
    }
    updatePreview();
  }

  function readFields(ctx) {
    const out = {};
    for (const u of (ctx === 'dur' ? UNITS : SUB_UNITS)) out[u.id] = $('f-' + ctx + '-' + u.id).value;
    return out;
  }
  function writeFields(ctx, values) {
    for (const u of (ctx === 'dur' ? UNITS : SUB_UNITS)) $('f-' + ctx + '-' + u.id).value = values[u.id] || '0';
  }

  function collectConfig() {
    const name = $('cdNameInput').value.trim() || 'Sin nombre';
    const base = { id: editingId || uid(), name };
    if (formMode === 'christmas') return { ...base, mode: 'christmas' };
    if (formMode === 'absolute') {
      return { ...base, mode: 'absolute', date: $('absDate').value, time: $('absTime').value, sub: readFields('abs') };
    }
    return { ...base, mode: 'duration', anchorQs: editingAnchor || nowQs().toString(), duration: readFields('dur') };
  }

  function updatePreview() {
    const cfg = collectConfig();
    if (cfg.mode === 'absolute' && (!cfg.date || !/^\d{2}:\d{2}/.test(cfg.time))) {
      $('formPreview').textContent = 'Elige una fecha y una hora válidas.';
      return;
    }
    $('formPreview').textContent = 'Objetivo: ' + fmtDate(new Date(Number(targetFromConfig(cfg) / MS_Q)));
  }

  function openForm(context, id, prefillDate) {
    formContext = context;
    const list = context === 'countdown' ? state.countdowns : context === 'alarm' ? state.alarms : state.events;
    const entry = id ? list.find((x) => x.id === id) : null;
    editingId = entry ? entry.id : null;
    editingAnchor = entry && entry.mode === 'duration' ? entry.anchorQs : null;

    const titles = { countdown: 'cuenta regresiva', alarm: 'alarma', event: 'evento' };
    $('formTitle').textContent = `${entry ? 'Editar' : 'Nueva'} ${titles[context]}`;
    $('nameLabel').textContent = context === 'event' ? 'Título' : 'Nombre';
    $('cdNameInput').value = entry ? entry.name : (context === 'countdown' ? 'Nueva cuenta' : '');
    $('formDeleteBtn').hidden = !entry;

    const baseDate = prefillDate || new Date(Date.now() + 86400000);
    let mode = entry ? entry.mode : 'absolute';
    if (mode === 'christmas') {
      // La cuenta/evento inicial de Navidad se edita como fecha concreta.
      const d = new Date(Number(targetFromConfig(entry) / MS_Q));
      $('absDate').value = isoDate(d);
      $('absTime').value = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      mode = 'absolute';
    } else {
      $('absDate').value = entry && mode === 'absolute' ? entry.date : isoDate(baseDate);
      $('absTime').value = entry && mode === 'absolute' ? entry.time : '00:00:00';
    }
    writeFields('abs', entry && entry.mode === 'absolute' ? (entry.sub || {}) : {});
    writeFields('dur', entry && entry.mode === 'duration' ? (entry.duration || { dia: '7' }) : { dia: '7' });

    setMode(prefillDate ? 'absolute' : mode);
    formDialog.showModal();
    $('cdNameInput').focus();
  }

  function deleteEntry(context, id) {
    const list = context === 'countdown' ? state.countdowns : context === 'alarm' ? state.alarms : state.events;
    const entry = list.find((x) => x.id === id);
    if (!entry) return;
    if (!confirm(`¿Eliminar «${entry.name}»?`)) return;
    if (context === 'countdown') {
      state.countdowns = state.countdowns.filter((x) => x.id !== id);
      if (state.settings.countdownToEvent && entry.eventId) {
        state.events = state.events.filter((x) => x.id !== entry.eventId);
      }
      if (state.activeId === id) state.activeId = state.countdowns[0]?.id || null;
    } else if (context === 'event') {
      state.events = state.events.filter((x) => x.id !== id);
      if (state.settings.eventToCountdown && entry.countdownId) {
        state.countdowns = state.countdowns.filter((x) => x.id !== entry.countdownId);
        if (state.activeId === entry.countdownId) state.activeId = state.countdowns[0]?.id || null;
      }
    } else {
      state.alarms = state.alarms.filter((x) => x.id !== id);
    }
    saveState(); renderAll();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const cfg = collectConfig();

    if (formContext === 'countdown') {
      const old = state.countdowns.find((x) => x.id === cfg.id);
      const entry = { ...cfg, eventId: old ? old.eventId : null, notified: false };
      if (old) state.countdowns[state.countdowns.indexOf(old)] = entry;
      else state.countdowns.push(entry);
      state.activeId = entry.id;
      if (!old && state.settings.countdownToEvent && !entry.eventId) {
        const ev = { ...entry, id: uid(), notified: false, countdownId: entry.id };
        state.events.push(ev);
        entry.eventId = ev.id;
      } else if (old && entry.eventId) {
        const ev = state.events.find((x) => x.id === entry.eventId);
        if (ev) Object.assign(ev, entry, { notified: false });
      }
    } else if (formContext === 'alarm') {
      const old = state.alarms.find((x) => x.id === cfg.id);
      const entry = { ...cfg, enabled: old ? old.enabled : true, notified: false };
      if (old) state.alarms[state.alarms.indexOf(old)] = entry;
      else state.alarms.push(entry);
    } else {
      const old = state.events.find((x) => x.id === cfg.id);
      const entry = { ...cfg, notified: false, countdownId: old ? old.countdownId : null };
      if (old) state.events[state.events.indexOf(old)] = entry;
      else state.events.push(entry);
      if (!old && state.settings.eventToCountdown && !entry.countdownId) {
        const cd = { ...entry, id: uid(), eventId: entry.id };
        state.countdowns.push(cd);
        entry.countdownId = cd.id;
      } else if (old && entry.countdownId) {
        const cd = state.countdowns.find((x) => x.id === entry.countdownId);
        if (cd) Object.assign(cd, entry);
      }
    }
    saveState();
    formDialog.close();
    renderAll();
  });

  form.addEventListener('input', updatePreview);
  form.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  $('formDeleteBtn').addEventListener('click', () => {
    const id = editingId;
    const context = formContext;
    formDialog.close();
    if (id) deleteEntry(context, id);
  });

  $('newBtn').addEventListener('click', () => openForm('countdown', null));
  $('editBtn').addEventListener('click', () => { if (active()) openForm('countdown', active().id); });
  $('deleteBtn').addEventListener('click', () => { if (active()) deleteEntry('countdown', active().id); });
  $('newAlarmBtn').addEventListener('click', () => openForm('alarm', null));
  $('newEventBtn').addEventListener('click', () => openForm('event', null));
  $('addZoneBtn').addEventListener('click', () => {
    const zone = $('zoneSelect').value;
    if (zone && !state.zones.includes(zone)) {
      state.zones.push(zone); saveState(); renderZones();
    }
  });

  /* ---------- Unidades visibles y nombres ---------- */
  const unitsDialog = $('unitsDialog');
  $('visList').innerHTML = UNITS.map((u) =>
    `<label class="vis-item"><input type="checkbox" id="vis-${u.id}"><span>${u.label}</span></label>`
  ).join('');

  function syncVisibilityInputs() {
    const visible = visibleSet();
    for (const u of UNITS) $('vis-' + u.id).checked = visible.has(u.id);
  }
  function applyVisibility(list) {
    state.visible = list; saveState(); syncVisibilityInputs(); renderAll();
  }
  function openUnitsDialog() { syncVisibilityInputs(); unitsDialog.showModal(); }

  $('unitsBtn').addEventListener('click', openUnitsDialog);
  $('showAllBtn')?.addEventListener('click', () => applyVisibility(ALL_UNITS));
  $('labelsBtn')?.addEventListener('click', () => {
    state.showLabels = !state.showLabels;
    saveState(); renderLabels();
  });
  for (const u of UNITS) {
    $('vis-' + u.id).addEventListener('change', () => {
      const visible = visibleSet();
      if ($('vis-' + u.id).checked) visible.add(u.id); else visible.delete(u.id);
      applyVisibility(UNITS.filter((x) => visible.has(x.id)).map((x) => x.id));
    });
  }
  unitsDialog.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
    const p = b.dataset.preset;
    applyVisibility(p === 'all' ? ALL_UNITS : p === 'none' ? [] : UNITS.filter((u) => u.group !== 'sub').map((u) => u.id));
  }));
  for (const dialog of [formDialog, unitsDialog, settingsDialog]) {
    dialog.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => dialog.close()));
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  }

  /* ---------- Ciclo principal ---------- */
  function renderNow(now) {
    const ms = Number(now / MS_Q);
    const d = new Date(ms);
    $('nowClock').textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(ms % 1000, 3)}`;
  }

  function tick() {
    const now = nowQs();
    renderNow(now);

    const visible = visibleSet();
    const cd = active();
    if (cd) {
      const target = targetFromConfig(cd);
      updateValues(values.countdown, decompose(now, target, visible));
      const done = target <= now;
      const badge = $('statusBadge');
      badge.textContent = done ? (cd.mode === 'christmas' ? '¡Feliz Navidad!' : 'Completada') : 'En curso';
      badge.classList.toggle('done', done);
    }

    updateValues(values.sw, decompose(0n, swElapsed(now), visible));
    updateZoneTimes();

    for (const a of state.alarms) {
      updateMini('alarm-' + a.id, a.enabled ? decompose(now, targetFromConfig(a), visible) : Object.fromEntries(UNITS.map((u) => [u.id, 0n])));
    }
    for (const e of state.events) updateMini('event-' + e.id, decompose(now, targetFromConfig(e), visible));

    checkDue(now);
    requestAnimationFrame(tick);
  }

  function renderAll() {
    buildGrids();
    renderTabs();
    renderDetailStatic();
    renderZones();
    renderSwControls();
    renderLaps();
    renderAlarms();
    renderCalendar();
    renderSettings();
    renderLabels();
  }

  $('tzLabel').textContent = `${LOCAL_ZONE} · ${offsetLabel(zoneOffsetMinutes(LOCAL_ZONE))}`;
  populateZoneSelect();
  populateCalendarControls();
  saveState(); // La primera apertura queda guardada: Navidad solo aparece una vez.
  renderAll();
  requestAnimationFrame(tick);
})();
