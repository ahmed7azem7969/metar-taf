/* views.js — TAF, map, history, report, settings drawer, init. */
(function () {
  'use strict';
  var A = window.APP, MT = window.MT;
  var S = A.S, state = A.state, t = A.t, $ = A.$ , el = A.el;
  var I18N = MT.I18N;

  /* ------------------------------------------------------------------ i18n */
  function applyLang() {
    var d = I18N[S.lang] || I18N.ar;
    document.documentElement.lang = S.lang;
    document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = (S.lang === 'ar' ? 'مفكّك METAR و TAF' : 'METAR & TAF Decoder') + ' — ' + S.brand;
    $('appTitle').textContent = S.lang === 'ar' ? 'مفكّك METAR و TAF' : 'METAR & TAF Decoder';
    $('brandLine').textContent = S.brand;
    $('footBrand').textContent = S.brand;
    $('searchLabel').textContent = d.searchLabel;
    $('goLabel').textContent = state.busy ? d.goBusy : d.go;
    $('searchHint').textContent = d.searchHint;
    $('icao').placeholder = d.placeholder;
    $('metarTitle').textContent = d.metar;
    $('tafTitle').textContent = d.taf;
    $('alertsTitle').textContent = d.alerts;
    $('mapTitle').textContent = d.map;
    $('historyTitle').textContent = d.history;
    $('clearHistory').textContent = d.clear;
    $('reportLabel').textContent = d.report;
    $('setTitle').textContent = d.settings;
    $('setAirports').textContent = d.myAirports;
    $('setAirportsHint').textContent = d.myAirportsHint;
    $('addAirportBtn').textContent = d.add;
    $('resetAirports').textContent = d.resetEgypt;
    $('setThresholds').textContent = d.thresholds;
    $('setDisplay').textContent = d.display;
    $('thVis').textContent = d.thVis; $('thCeil').textContent = d.thCeil;
    $('thWind').textContent = d.thWind; $('thGust').textContent = d.thGust;
    $('lblLang').textContent = d.lang; $('lblPressure').textContent = d.pressure;
    $('lblDistance').textContent = d.distance; $('lblTheme').textContent = d.theme;
    $('lblBrand').textContent = d.brand;
    $('resetAll').textContent = d.resetAll;
    $('langLabel').textContent = S.lang === 'ar' ? 'EN' : 'ع';
    $('mapHint').textContent = d.mapHint;
    $('copyMetar').textContent = d.copy; $('copyTaf').textContent = d.copy;
    $('modalTitle').textContent = d.reportTitle;
    $('copyReport').textContent = d.copyReport;
    $('printReport').textContent = d.print;
    $('installBtn').title = d.install;
    document.querySelectorAll('#segTheme button').forEach(function (b) { b.textContent = b.dataset.val === 'dark' ? d.dark : d.light; });
    applyTheme();
    renderChips(); syncSettingsUI(); renderHistory();
    if (state.metar) { A.renderMetar(state.metar, state.current); if (state.taf) renderTaf(state.taf); }
    syncFav();
    if (state.egypt) renderMap();
  }

  function applyTheme() { document.documentElement.setAttribute('data-theme', S.theme); }

  /* ----------------------------------------------------------------- chips */
  function renderChips() {
    var box = $('chips');
    box.innerHTML = '';
    var ordered = S.airports.slice().sort(function (a, b) {
      var fa = S.fav.indexOf(a) > -1 ? 0 : 1, fb = S.fav.indexOf(b) > -1 ? 0 : 1;
      return fa - fb;
    });
    ordered.forEach(function (code) {
      var a = A.findAirport(code);
      var c = el('button', 'chip');
      c.appendChild(el('span', 'chip-code', code));
      if (a) c.appendChild(el('span', 'chip-detail', [A.airportName(a), A.countryName(a.cc)].filter(Boolean).join(' · ')));
      if (a) c.title = A.airportLabel(a);
      c.onclick = function () { $('icao').value = code; decode(code); };
      box.appendChild(c);
    });
    var edit = $('airportChips');
    edit.innerHTML = '';
    S.airports.forEach(function (code) {
      var a = A.findAirport(code);
      var c = el('span', 'chip');
      c.appendChild(el('span', 'chip-code', code));
      if (a) c.appendChild(el('span', 'chip-detail', [A.airportName(a), A.countryName(a.cc)].filter(Boolean).join(' · ')));
      var x = el('span', 'x', '✕');
      x.onclick = function (e) {
        e.stopPropagation();
        S.airports = S.airports.filter(function (k) { return k !== code; });
        A.saveSettings(); renderChips(); toast(t('removed'));
      };
      c.appendChild(x);
      if (a) c.title = A.airportLabel(a);
      edit.appendChild(c);
    });
  }

  /* ----------------------------------------------------------- suggestions */
  var sugIndex = -1, sugItems = [];
  function buildSuggest(q) {
    var box = $('suggest');
    sugItems = A.searchAirports(q, 8);
    sugIndex = -1;
    if (!sugItems.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.innerHTML = '';
    sugItems.forEach(function (a, i) {
      var row = el('div', 'sug-item');
      row.dataset.i = i;
      row.appendChild(el('span', 'sug-code', a.icao));
      var nm = (S.lang === 'ar' && a.nameAr) ? a.nameAr : a.name;
      row.appendChild(el('span', 'sug-name', nm));
      var meta = [a.city, a.iata && 'IATA ' + a.iata, A.countryName(a.cc)].filter(Boolean).join(' · ');
      row.appendChild(el('span', 'sug-meta', meta));
      if (S.fav.indexOf(a.icao) > -1) row.appendChild(el('span', 'sug-fav', '★'));
      row.onclick = function () { $('icao').value = a.icao; closeSuggest(); decode(a.icao); };
      box.appendChild(row);
    });
    box.hidden = false;
  }
  function closeSuggest() { $('suggest').hidden = true; sugIndex = -1; }
  function moveSuggest(dir) {
    if ($('suggest').hidden) return;
    var rows = $('suggest').querySelectorAll('.sug-item');
    if (!rows.length) return;
    sugIndex = (sugIndex + dir + rows.length) % rows.length;
    rows.forEach(function (r, i) { r.dataset.active = i === sugIndex ? '1' : '0'; });
    rows[sugIndex].scrollIntoView({ block: 'nearest' });
  }

  /* -------------------------------------------------------------------- TAF */
  function renderTaf(taf) {
    var ar = S.lang === 'ar';
    $('tafStamp').textContent = taf.issued ? A.fmtTime(taf.issued, true) : '—';
    $('tafRaw').textContent = taf.raw;
    var box = $('tafGroups');
    box.innerHTML = '';
    taf.groups.forEach(function (g) {
      var wrap = el('div', 'taf-group');
      var side = el('div', 'tg-side');
      var kind = g.kind === 'BASE' ? (ar ? 'الأساس' : 'BASE') : g.kind;
      side.appendChild(el('span', 'tg-kind', kind));
      var timeTxt = (g.from ? A.fmtTime(g.from, true) : '—') + (g.to ? '\n→ ' + A.fmtTime(g.to, true) : '');
      var tt = el('span', 'tg-time'); tt.textContent = timeTxt; side.appendChild(tt);
      var cat = el('span', 'tg-cat cat-' + g.category, g.category); side.appendChild(cat);
      wrap.appendChild(side);

      var body = el('div', 'tg-body');
      function part(label, val) {
        if (!val || val === '—') return;
        var s = el('span');
        s.appendChild(el('b', '', label + ': '));
        s.appendChild(document.createTextNode(val));
        body.appendChild(s);
      }
      part(ar ? 'رياح' : 'wind', A.windText(g.wind));
      part(ar ? 'رؤية' : 'vis', g.visibility ? A.fmtVis(g.visibility.meters) : '');
      part(ar ? 'ظواهر' : 'wx', g.weather.length ? A.wxText(g.weather) : '');
      part(ar ? 'سحاب' : 'cloud', g.clouds.length ? A.cloudText(g.clouds) : '');
      if (!body.children.length) body.appendChild(el('span', 'dec-sub', ar ? 'مفيش تغيير مؤثر' : 'no significant change'));
      wrap.appendChild(body);
      box.appendChild(wrap);
    });
    if (!taf.groups.length) box.appendChild(el('div', 'dec-sub', ar ? 'مفيش مجموعات مفهومة في التوقعات.' : 'No readable forecast groups.'));
  }

  /* -------------------------------------------------------------------- map */
  var BOUNDS = { lon0: 24.4, lon1: 37.4, lat0: 21.6, lat1: 32.1 };
  var W = 520, H = 430;
  function px(lon) { return (lon - BOUNDS.lon0) / (BOUNDS.lon1 - BOUNDS.lon0) * W; }
  function py(lat) { return (BOUNDS.lat1 - lat) / (BOUNDS.lat1 - BOUNDS.lat0) * H; }

  function renderMap() {
    var svg = $('mapSvg');
    var NS = 'http://www.w3.org/2000/svg';
    svg.innerHTML = '';
    var defs = document.createElementNS(NS, 'defs');
    defs.innerHTML = '<linearGradient id="landG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(122,167,255,.20)"/><stop offset="1" stop-color="rgba(90,209,196,.10)"/></linearGradient>';
    svg.appendChild(defs);

    var d = MT.EGYPT_OUTLINE.map(function (p, i) { return (i ? 'L' : 'M') + px(p[0]).toFixed(1) + ' ' + py(p[1]).toFixed(1); }).join(' ') + ' Z';
    var land = document.createElementNS(NS, 'path');
    land.setAttribute('d', d);
    land.setAttribute('fill', 'url(#landG)');
    land.setAttribute('stroke', 'rgba(122,167,255,.55)');
    land.setAttribute('stroke-width', '1.4');
    land.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(land);

    for (var gx = 25; gx <= 37; gx += 2) {
      var l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', px(gx)); l.setAttribute('x2', px(gx));
      l.setAttribute('y1', 0); l.setAttribute('y2', H);
      l.setAttribute('stroke', 'rgba(255,255,255,.05)');
      svg.appendChild(l);
    }
    for (var gy = 22; gy <= 32; gy += 2) {
      var l2 = document.createElementNS(NS, 'line');
      l2.setAttribute('y1', py(gy)); l2.setAttribute('y2', py(gy));
      l2.setAttribute('x1', 0); l2.setAttribute('x2', W);
      l2.setAttribute('stroke', 'rgba(255,255,255,.05)');
      svg.appendChild(l2);
    }

    var counts = { VFR: 0, MVFR: 0, IFR: 0, LIFR: 0 };
    var data = state.egypt || {};
    MT.EGYPT.forEach(function (a) {
      var m = data[a.icao];
      var cat = m ? m.category : null;
      if (cat) counts[cat]++;
      var cx = px(a.lon), cy = py(a.lat);
      if (cat) {
        var halo = document.createElementNS(NS, 'circle');
        halo.setAttribute('cx', cx); halo.setAttribute('cy', cy); halo.setAttribute('r', 11);
        halo.setAttribute('fill', 'var(--' + cat.toLowerCase() + ')');
        halo.setAttribute('opacity', '0.16');
        svg.appendChild(halo);
      }
      var dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('cx', cx); dot.setAttribute('cy', cy); dot.setAttribute('r', cat ? 5 : 3);
      dot.setAttribute('fill', cat ? 'var(--' + cat.toLowerCase() + ')' : 'rgba(255,255,255,.28)');
      dot.setAttribute('stroke', 'rgba(0,0,0,.55)');
      dot.setAttribute('stroke-width', '1');
      dot.setAttribute('class', 'map-dot');
      dot.setAttribute('aria-label', A.airportLabel(a));
      dot.onclick = function () { $('icao').value = a.icao; decode(a.icao); window.scrollTo({ top: 0, behavior: 'smooth' }); };
      var title = document.createElementNS(NS, 'title');
      title.textContent = A.airportLabel(a) + ' — ' + (m ? m.category : (S.lang === 'ar' ? 'لا يوجد تقرير' : 'no report'));
      dot.appendChild(title);
      svg.appendChild(dot);
      var MAJOR = { HECA: 1, HESH: 1, HEGN: 1, HELX: 1, HESN: 1, HEMM: 1, HEAR: 1 };
      var lab = document.createElementNS(NS, 'text');
      if (!MAJOR[a.icao]) return;
      var east = a.lon > 34.0;
      lab.setAttribute('x', east ? cx - 14 : cx + 14); lab.setAttribute('y', cy + 4);
      lab.setAttribute('text-anchor', east ? 'end' : 'start');
      lab.setAttribute('font-size', '11');
      lab.setAttribute('font-family', 'IBM Plex Mono, monospace');
      lab.setAttribute('fill', 'rgba(233,238,247,.78)');
      lab.setAttribute('paint-order', 'stroke');
      lab.setAttribute('stroke', 'rgba(3,6,12,.65)');
      lab.setAttribute('stroke-width', '2.5');
      lab.textContent = a.icao;
      svg.appendChild(lab);
    });

    var legend = $('legend');
    legend.innerHTML = '';
    ['VFR', 'MVFR', 'IFR', 'LIFR'].forEach(function (c) {
      var s = el('span');
      var i = el('i');
      i.style.background = 'var(--' + c.toLowerCase() + ')';
      s.appendChild(i);
      s.appendChild(document.createTextNode(c + ' ' + counts[c]));
      legend.appendChild(s);
    });
  }

  /* ---------------------------------------------------------------- history */
  function loadHistory() { try { return JSON.parse(localStorage.getItem(A.HKEY) || '[]') || []; } catch (e) { return []; } }
  function addHistory(icao, cat) {
    var h = loadHistory().filter(function (x) { return x.icao !== icao; });
    h.unshift({ icao: icao, cat: cat, ts: Date.now() });
    h = h.slice(0, 24);
    try { localStorage.setItem(A.HKEY, JSON.stringify(h)); } catch (e) { }
    renderHistory();
  }
  function renderHistory() {
    var box = $('historyList');
    if (!box) return;
    var h = loadHistory();
    box.innerHTML = '';
    if (!h.length) { box.appendChild(el('div', 'history-empty', t('historyEmpty'))); return; }
    h.forEach(function (item) {
      var d = el('div', 'history-item');
      var dot = el('span', 'hc');
      dot.style.background = 'var(--' + String(item.cat || 'vfr').toLowerCase() + ')';
      d.appendChild(dot);
      var label = el('span', 'history-label');
      label.appendChild(el('span', 'history-code', item.icao));
      var airport = A.findAirport(item.icao);
      if (airport) label.appendChild(el('span', 'history-detail', [A.airportName(airport), A.countryName(airport.cc)].filter(Boolean).join(' · ')));
      d.appendChild(label);
      d.appendChild(el('span', 'ht', A.fmtTime(new Date(item.ts))));
      d.onclick = function () { $('icao').value = item.icao; decode(item.icao); };
      box.appendChild(d);
    });
  }

  /* ----------------------------------------------------------------- report */
  function buildReport() {
    if (!state.metar) return '';
    var m = state.metar, ar = S.lang === 'ar';
    var lines = [];
    var airport = A.findAirport(m.station || state.current);
    var station = A.airportLabel(airport) || m.station;
    lines.push('=== ' + (ar ? 'تقرير طقس مطار' : 'Station weather report') + ' ' + station + ' ===');
    lines.push(S.brand + ' · ' + new Date().toLocaleString(ar ? 'ar-EG' : 'en-GB'));
    lines.push('');
    lines.push('METAR: ' + m.raw);
    lines.push((ar ? 'الرياح' : 'Wind') + ': ' + A.windText(m.wind));
    lines.push((ar ? 'الرؤية' : 'Visibility') + ': ' + A.fmtVis(m.visibility ? m.visibility.meters : null));
    lines.push((ar ? 'الظواهر' : 'Weather') + ': ' + A.wxText(m.weather));
    lines.push((ar ? 'السحاب' : 'Clouds') + ': ' + A.cloudText(m.clouds));
    lines.push((ar ? 'السقف' : 'Ceiling') + ': ' + (m.ceilingFt === null ? '—' : m.ceilingFt + ' ft'));
    lines.push((ar ? 'الحرارة/الندى' : 'Temp/Dew') + ': ' + m.temp + '°C / ' + m.dew + '°C');
    lines.push((ar ? 'الضغط' : 'Pressure') + ': ' + A.fmtPressure(m.pressureHpa));
    lines.push((ar ? 'تصنيف الطيران' : 'Flight category') + ': ' + m.category);
    lines.push('');
    lines.push((ar ? 'التنبيهات' : 'Alerts') + ':');
    A.buildAlerts(m).forEach(function (a) { lines.push(' - ' + a.title + ' — ' + a.detail); });
    if (state.taf) {
      lines.push('');
      lines.push('TAF: ' + state.taf.raw);
      state.taf.groups.forEach(function (g) {
        lines.push(' - ' + (g.kind === 'BASE' ? (ar ? 'الأساس' : 'BASE') : g.kind) + ' [' + g.category + '] ' +
          (g.from ? A.fmtTime(g.from, true) : '—') + ' → ' + (g.to ? A.fmtTime(g.to, true) : '—') +
          ' | ' + A.windText(g.wind) + ' | ' + (g.visibility ? A.fmtVis(g.visibility.meters) : '—'));
      });
    }
    return lines.join('\n');
  }

  function syncFav() {
    var on = state.current && S.fav.indexOf(state.current) > -1;
    var b = $('favBtn');
    if (b) { b.textContent = on ? '★' : '☆'; b.style.color = on ? 'var(--accent-2)' : ''; }
  }

  /* --------------------------------------------------------------- settings */
  function syncSettingsUI() {
    $('brandInput').value = S.brand;
    $('thVis').value = S.thresholds.visKm;
    $('thCeil').value = S.thresholds.ceilingFt;
    $('thWind').value = S.thresholds.windKt;
    $('thGust').value = S.thresholds.gustKt;
    $('thVisOut').textContent = S.thresholds.visKm + ' km';
    $('thCeilOut').textContent = S.thresholds.ceilingFt + ' ft';
    $('thWindOut').textContent = S.thresholds.windKt + ' kt';
    $('thGustOut').textContent = S.thresholds.gustKt + ' kt';
    segSet('segLang', S.lang); segSet('segPressure', S.pressure);
    segSet('segDistance', S.distance); segSet('segTheme', S.theme);
  }
  function segSet(id, val) {
    document.querySelectorAll('#' + id + ' button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.val === val ? 'true' : 'false');
    });
  }

  function openDrawer() { $('drawer').hidden = false; $('drawerBackdrop').hidden = false; renderChips(); syncSettingsUI(); }
  function closeDrawer() { $('drawer').hidden = true; $('drawerBackdrop').hidden = true; }

  /* ------------------------------------------------------------------ toast */
  var toastTimer = null;
  function toast(msg) {
    var elx = $('toast');
    elx.textContent = msg;
    elx.hidden = false;
    requestAnimationFrame(function () { elx.classList.add('show'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { elx.classList.remove('show'); setTimeout(function () { elx.hidden = true; }, 300); }, 2000);
  }

  /* ----------------------------------------------------------------- decode */
  function normalize(code) { return String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  function decode(code) {
    code = normalize(code);
    if (code.length !== 4) { toast(t('badCode')); return; }
    state.current = code;
    state.busy = true;
    $('goBtn').disabled = true;
    $('goLabel').textContent = t('goBusy');
    A.setStatus('loading', t('loading') + ' ' + code);
    $('resultArea').hidden = true;

    var metarP = A.getMetar(code).then(function (raw) { return { ok: true, raw: raw }; }, function (e) { return { ok: false, err: e }; });
    var tafP = A.getTaf(code).then(function (raw) { return { ok: true, raw: raw }; }, function (e) { return { ok: false, err: e }; });

    Promise.all([metarP, tafP]).then(function (res) {
      var mres = res[0], tres = res[1];
      state.busy = false;
      $('goBtn').disabled = false;
      $('goLabel').textContent = t('go');

      if (!mres.ok) {
        var cached = readCache(code);
        if (cached) {
          state.metar = cached.metar; state.taf = cached.taf || null;
          A.hideStatus();
          A.renderMetar(state.metar, code);
          if (state.taf) renderTaf(state.taf); else $('tafGroups').innerHTML = '';
          A.setStatus('error', t('offline'));
          return;
        }
        A.setStatus('error', t('loadFail') + ' (' + code + ')');
        return;
      }

      var metar = MT.parseMetar(mres.raw);
      if (!metar) { A.setStatus('error', t('loadFail') + ' (' + code + ')'); return; }
      var taf = tres.ok ? MT.parseTaf(tres.raw) : null;
      state.metar = metar; state.taf = taf;
      A.hideStatus();
      A.renderMetar(metar, code);
      if (taf) renderTaf(taf);
      else {
        $('tafRaw').textContent = tres.ok ? '—' : t('noTaf');
        $('tafStamp').textContent = '—';
        $('tafGroups').innerHTML = '';
      }
      addHistory(code, metar.category);
      syncFav();
      writeCache(code, metar, taf);
    });
  }

  function readCache(code) { try { var c = JSON.parse(localStorage.getItem(A.CKEY) || '{}'); return c[code] || null; } catch (e) { return null; } }
  function writeCache(code, metar, taf) {
    try {
      var c = JSON.parse(localStorage.getItem(A.CKEY) || '{}');
      c[code] = { metar: metar, taf: taf, ts: Date.now() };
      var keys = Object.keys(c);
      if (keys.length > 6) keys.slice(0, keys.length - 6).forEach(function (k) { delete c[k]; });
      localStorage.setItem(A.CKEY, JSON.stringify(c));
    } catch (e) { }
  }

  /* -------------------------------------------------------------------- init */
  var deferredPrompt = null;

  function init() {
    applyLang();
    renderChips();
    renderHistory();
    syncSettingsUI();

    $('goBtn').onclick = function () { decode($('icao').value); };
    $('icao').addEventListener('input', function (e) { buildSuggest(e.target.value); });
    $('icao').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); if (sugIndex > -1 && sugItems[sugIndex]) { $('icao').value = sugItems[sugIndex].icao; closeSuggest(); decode(sugItems[sugIndex].icao); } else { closeSuggest(); decode($('icao').value); } }
      else if (e.key === 'ArrowDown') { e.preventDefault(); moveSuggest(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moveSuggest(-1); }
      else if (e.key === 'Escape') closeSuggest();
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.input-shell') && !e.target.closest('.suggest')) closeSuggest();
    });

    $('langBtn').onclick = function () { S.lang = S.lang === 'ar' ? 'en' : 'ar'; A.saveSettings(); applyLang(); };
    $('settingsBtn').onclick = openDrawer;
    $('closeDrawer').onclick = closeDrawer;
    $('drawerBackdrop').onclick = closeDrawer;

    $('addAirportBtn').onclick = function () {
      var v = normalize($('newAirport').value);
      if (v.length !== 4) { toast(t('badCode')); return; }
      if (S.airports.indexOf(v) === -1) S.airports.push(v);
      if (S.fav.indexOf(v) === -1) S.fav.push(v);
      $('newAirport').value = '';
      A.saveSettings(); renderChips(); toast(t('airportAdded'));
    };
    $('resetAirports').onclick = function () {
      S.airports = A.DEFAULTS.airports.slice();
      A.saveSettings(); renderChips(); toast(t('resetEgypt'));
    };

    [['thVis', 'visKm', 'thVisOut', ' km'], ['thCeil', 'ceilingFt', 'thCeilOut', ' ft'], ['thWind', 'windKt', 'thWindOut', ' kt'], ['thGust', 'gustKt', 'thGustOut', ' kt']].forEach(function (row) {
      $(row[0]).addEventListener('input', function (e) {
        var v = +e.target.value;
        S.thresholds[row[1]] = v;
        $(row[2]).textContent = v + row[3];
        A.saveSettings();
        if (state.metar) A.renderMetar(state.metar, state.current);
      });
    });

    document.querySelectorAll('#segLang button').forEach(function (b) {
      b.onclick = function () { S.lang = b.dataset.val; A.saveSettings(); applyLang(); };
    });
    document.querySelectorAll('#segPressure button').forEach(function (b) {
      b.onclick = function () { S.pressure = b.dataset.val; A.saveSettings(); syncSettingsUI(); if (state.metar) A.renderMetar(state.metar, state.current); };
    });
    document.querySelectorAll('#segDistance button').forEach(function (b) {
      b.onclick = function () { S.distance = b.dataset.val; A.saveSettings(); syncSettingsUI(); if (state.metar) A.renderMetar(state.metar, state.current); };
    });
    document.querySelectorAll('#segTheme button').forEach(function (b) {
      b.onclick = function () { S.theme = b.dataset.val; A.saveSettings(); applyTheme(); syncSettingsUI(); };
    });
    $('brandInput').addEventListener('input', function (e) {
      S.brand = e.target.value.slice(0, 40) || A.DEFAULTS.brand;
      A.saveSettings();
      $('brandLine').textContent = S.brand;
      $('footBrand').textContent = S.brand;
    });
    $('resetAll').onclick = function () {
      S = Object.assign(S, A.clone(A.DEFAULTS));
      window.APP.S = S;
      A.saveSettings(); applyLang(); renderChips(); toast(t('resetAll'));
    };

    $('clearHistory').onclick = function () {
      try { localStorage.removeItem(A.HKEY); } catch (e) { }
      renderHistory();
    };

    $('reportBtn').onclick = function () {
      $('reportText').value = buildReport();
      $('modalBackdrop').hidden = false;
    };
    $('closeModal').onclick = function () { $('modalBackdrop').hidden = true; };
    $('modalBackdrop').addEventListener('click', function (e) { if (e.target === $('modalBackdrop')) $('modalBackdrop').hidden = true; });
    $('copyReport').onclick = function () { copy($('reportText').value); };
    $('printReport').onclick = function () { window.print(); };
    $('copyMetar').onclick = function () { if (state.metar) copy(state.metar.raw); };
    $('favBtn').onclick = function () {
      var c = state.current;
      if (!c) return;
      var i = S.fav.indexOf(c);
      if (i > -1) S.fav.splice(i, 1); else S.fav.push(c);
      A.saveSettings(); renderChips(); syncFav();
      toast(i > -1 ? t('removed') : t('addedAirport'));
    };
    $('copyTaf').onclick = function () { if (state.taf) copy(state.taf.raw); };

    function copy(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { toast(t('copied')); }, function () { fallbackCopy(text); });
      } else fallbackCopy(text);
    }
    function fallbackCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast(t('copied')); } catch (e) { toast(t('copied')); }
      document.body.removeChild(ta);
    }

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault(); deferredPrompt = e; $('installBtn').hidden = false;
    });
    $('installBtn').onclick = function () {
      if (!deferredPrompt) { toast(t('installed')); return; }
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () { deferredPrompt = null; $('installBtn').hidden = true; });
    };
    window.addEventListener('appinstalled', function () { $('installBtn').hidden = true; });

    if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) $('installBtn').hidden = true;

    /* Egypt map data, refreshed on load */
    A.getEgypt().then(function (map) { state.egypt = map; renderMap(); }).catch(function () { renderMap(); });

    /* deep link ?icao=HECA */
    var q = new URLSearchParams(location.search).get('icao');
    if (q) { $('icao').value = normalize(q); decode(q); }
    else if (S.airports.length) { $('icao').value = S.airports[0]; }

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () { });
      });
    }
  }

  window.decodeStation = decode;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
