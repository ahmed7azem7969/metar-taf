/* app.js — state, settings, search, data fetch, METAR rendering. */
(function () {
  'use strict';
  var MT = window.MT;
  var $ = function (id) { return document.getElementById(id); };

  var DEFAULTS = {
    lang: 'ar', pressure: 'hPa', distance: 'km', theme: 'dark', brand: 'احمد حازم',
    airports: ['HECA', 'HESH', 'HEGN', 'HELX', 'HESN', 'HEAX', 'HEMM', 'HEAR', 'HETB', 'HEPS'],
    fav: ['HECA'],
    thresholds: { visKm: 5, ceilingFt: 1500, windKt: 25, gustKt: 35 }
  };
  var KEY = 'metar.settings.v1', HKEY = 'metar.history.v1', CKEY = 'metar.cache.v1';

  var S = loadSettings();
  var state = { current: null, metar: null, taf: null, busy: false, egypt: null };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function loadSettings() {
    var s = clone(DEFAULTS);
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          Object.keys(DEFAULTS).forEach(function (k) {
            if (p[k] === undefined) return;
            if (k === 'thresholds') { Object.keys(DEFAULTS.thresholds).forEach(function (t) { if (p.thresholds && p.thresholds[t] !== undefined) s.thresholds[t] = p.thresholds[t]; }); }
            else s[k] = p[k];
          });
        }
      }
    } catch (e) { }
    return s;
  }
  function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }

  function t(k) { var d = MT.I18N[S.lang] || MT.I18N.ar; return d[k] !== undefined ? d[k] : (MT.I18N.ar[k] || k); }

  /* ---------------------------------------------------------- airport index */
  var INDEX = [];
  (function buildIndex() {
    var seen = {};
    MT.EGYPT.forEach(function (a) {
      seen[a.icao] = true;
      INDEX.push({ icao: a.icao, iata: '', name: a.en, nameAr: a.ar, city: '', cc: 'EG', lat: a.lat, lon: a.lon });
    });
    var data = window.AIRPORT_DATA || [];
    for (var i = 0; i < data.length; i++) {
      var r = data[i];
      if (seen[r[0]]) {
        var ex = INDEX.filter(function (x) { return x.icao === r[0]; })[0];
        if (ex) { ex.iata = r[1] || ''; ex.city = r[3] || ''; ex.name = r[2] || ex.name; }
        continue;
      }
      INDEX.push({ icao: r[0], iata: r[1] || '', name: r[2] || '', nameAr: '', city: r[3] || '', cc: r[4] || '', lat: r[5], lon: r[6] });
    }
  })();

  function findAirport(icao) {
    for (var i = 0; i < INDEX.length; i++) if (INDEX[i].icao === icao) return INDEX[i];
    return null;
  }

  var COUNTRY_NAMES = {};
  function countryName(cc) {
    cc = String(cc || '').toUpperCase();
    if (!cc) return '';
    var locale = S.lang === 'ar' ? 'ar' : 'en';
    var key = locale + ':' + cc;
    if (COUNTRY_NAMES[key]) return COUNTRY_NAMES[key];
    try {
      COUNTRY_NAMES[key] = (typeof Intl !== 'undefined' && Intl.DisplayNames)
        ? (new Intl.DisplayNames([locale], { type: 'region' }).of(cc) || cc)
        : cc;
    } catch (e) { COUNTRY_NAMES[key] = cc; }
    return COUNTRY_NAMES[key];
  }

  function airportName(a) {
    return a ? ((S.lang === 'ar' && a.nameAr) ? a.nameAr : (a.name || a.icao)) : '';
  }

  function airportLabel(a) {
    return a ? [a.icao, airportName(a), countryName(a.cc)].filter(Boolean).join(' · ') : '';
  }

  function searchAirports(q, limit) {
    q = String(q || '').trim().toUpperCase();
    if (!q) return [];
    var out = [], ql = q.toLowerCase();
    for (var i = 0; i < INDEX.length; i++) {
      var a = INDEX[i], score = 0;
      if (a.icao === q) score = 100;
      else if (a.iata && a.iata === q) score = 92;
      else if (a.icao.indexOf(q) === 0) score = 80;
      else if (a.iata && a.iata.indexOf(q) === 0) score = 70;
      else if (a.city && a.city.toLowerCase().indexOf(ql) === 0) score = 60;
      else if (a.name && a.name.toLowerCase().indexOf(ql) === 0) score = 50;
      else if (a.nameAr && a.nameAr.indexOf(q) === 0) score = 50;
      else if (a.city && a.city.toLowerCase().indexOf(ql) > -1) score = 35;
      else if (a.name && a.name.toLowerCase().indexOf(ql) > -1) score = 30;
      if (score) out.push({ a: a, s: score });
    }
    out.sort(function (x, y) { return y.s - x.s || x.a.icao.localeCompare(y.a.icao); });
    return out.slice(0, limit || 8).map(function (o) { return o.a; });
  }

  /* -------------------------------------------------------------- formatting */
  function fmtTime(d, withDate) {
    if (!d) return '—';
    var dt = (d instanceof Date) ? d : new Date(d);
    if (isNaN(dt.getTime())) return '—';
    function p(n) { return (n < 10 ? '0' : '') + n; }
    var s = p(dt.getHours()) + ':' + p(dt.getMinutes());
    if (withDate) s = p(dt.getDate()) + '/' + p(dt.getMonth() + 1) + ' ' + s;
    return s;
  }
  function fmtVis(m) {
    if (m === null || m === undefined) return '—';
    if (S.distance === 'mi') {
      var mi = m / 1609.34;
      return (mi >= 6.2 ? '10+' : (Math.round(mi * 10) / 10)) + ' ' + t('unitsMi');
    }
    return (m >= 9999 ? '10+' : (Math.round(m / 100) / 10)) + ' ' + t('unitsKm');
  }
  function fmtPressure(hpa) {
    if (!hpa) return '—';
    if (S.pressure === 'inHg') return (hpa / 33.8639).toFixed(2) + ' inHg';
    return hpa + ' hPa';
  }
  function dirName(deg) {
    if (deg === null || deg === undefined) return t('variable');
    var names = S.lang === 'ar'
      ? ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب']
      : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return names[Math.round(deg / 45) % 8] + ' (' + String(deg).padStart(3, '0') + '°)';
  }

  /* ------------------------------------------------------------------- data */
  var METAR_SRC = 'https://metar.vatsim.net/';
  var AWC_TAF = 'https://aviationweather.gov/api/data/taf?ids=';
  var PROXY = 'https://r.jina.ai/';

  function timeout(ms) {
    var ctl = new AbortController();
    var id = setTimeout(function () { ctl.abort(); }, ms);
    return { signal: ctl.signal, done: function () { clearTimeout(id); } };
  }

  function fetchText(url, ms) {
    var to = timeout(ms || 15000);
    return fetch(url, { signal: to.signal, cache: 'no-store', headers: { 'Accept': 'text/plain' } })
      .then(function (r) { to.done(); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .catch(function (e) { to.done(); throw e; });
  }

  function pickStation(text, icao) {
    if (!text) return '';
    var lines = String(text).split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i].trim();
      if (l.toUpperCase().indexOf(icao) === 0) return l;
    }
    return '';
  }

  function getMetar(icao) {
    return fetchText(METAR_SRC + icao, 15000).then(function (txt) {
      var line = pickStation(txt, icao);
      if (!line) throw new Error('NO_METAR');
      return line;
    });
  }

  function getTaf(icao) {
    var direct = PROXY + AWC_TAF + icao + '&format=raw';
    return fetchText(direct, 22000).then(function (txt) {
      var idx = txt.indexOf('Markdown Content:');
      if (idx > -1) txt = txt.slice(idx + 'Markdown Content:'.length);
      txt = txt.replace(/\s+/g, ' ').trim();
      if (!/TAF\s+[A-Z]{4}/.test(txt)) throw new Error('NO_TAF');
      var m = /(TAF\s+(?:AMD\s+|COR\s+)?[A-Z]{4}\s+[\s\S]+)/.exec(txt);
      return (m ? m[1] : txt).trim();
    });
  }

  function getEgypt() {
    var ids = MT.EGYPT.map(function (a) { return a.icao; }).join(',');
    return fetchText(METAR_SRC + 'metar.php?id=' + ids, 20000).then(function (txt) {
      var map = {};
      String(txt).split(/\r?\n/).forEach(function (line) {
        var l = line.trim();
        if (!l) return;
        var m = MT.parseMetar(l);
        if (m && m.station) map[m.station] = m;
      });
      return map;
    });
  }

  /* ----------------------------------------------------------------- render */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function setStatus(kind, msg) {
    var area = $('statusArea');
    area.hidden = false;
    area.innerHTML = '';
    var box = el('div', 'status-box' + (kind === 'error' ? ' error' : ''));
    if (kind === 'loading') box.appendChild(el('div', 'spinner'));
    var body = el('div');
    body.appendChild(el('div', '', msg));
    box.appendChild(body);
    area.appendChild(box);
    if (kind === 'error') {
      var btn = el('button', 'mini-btn', t('retry'));
      btn.style.marginInlineStart = 'auto';
      btn.onclick = function () { if (state.current) decode(state.current); };
      box.appendChild(btn);
      body.appendChild(el('div', 'hint', t('loadFailHint')));
    }
  }

  function hideStatus() { $('statusArea').hidden = true; }

  function decItem(k, v, sub, mono) {
    var d = el('div', 'dec-item');
    d.appendChild(el('div', 'dec-k', k));
    d.appendChild(el('div', 'dec-v' + (mono ? ' mono' : ''), v));
    if (sub) d.appendChild(el('div', 'dec-sub', sub));
    return d;
  }

  function windText(w) {
    if (!w) return '—';
    if (w.speed === 0 && !w.gust) return t('calm');
    var s = (w.dir === null ? t('variable') : String(w.dir).padStart(3, '0') + '°') + ' / ' + w.speed + ' kt';
    if (w.gust) s += ' ' + t('gusts') + ' ' + w.gust + ' kt';
    return s;
  }

  function cloudText(clouds) {
    if (!clouds || !clouds.length) return '—';
    return clouds.map(function (c) {
      var nm = MT.COVER[c.cover] ? MT.COVER[c.cover][S.lang === 'ar' ? 0 : 1] : c.cover;
      return c.baseFt === null ? nm : nm + ' ' + c.baseFt + ' ft';
    }).join(' · ');
  }

  function wxText(list) {
    if (!list || !list.length) return '—';
    return list.map(function (w) {
      var base = S.lang === 'ar' ? w.ar : w.en;
      if (w.intensity === 'heavy') base = (S.lang === 'ar' ? 'شديد ' : 'heavy ') + base;
      if (w.intensity === 'light') base = (S.lang === 'ar' ? 'خفيف ' : 'light ') + base;
      if (w.vicinity) base = (S.lang === 'ar' ? 'قريب ' : 'vicinity ') + base;
      return base;
    }).join(' · ');
  }

  function buildAlerts(m) {
    var out = [], T = S.thresholds, ar = S.lang === 'ar';
    function add(sev, title, detail) { out.push({ sev: sev, title: title, detail: detail }); }

    if (m.category === 'LIFR' || m.category === 'IFR') {
      add('high', ar ? 'أحوال ' + m.category : m.category + ' conditions',
        ar ? 'التصنيف تحت VFR — راجع خططك قبل الطيران البصري.' : 'Below VFR — review before visual flight.');
    }
    if (m.visibility && !m.visibility.cavok) {
      var km = m.visibility.meters / 1000;
      if (km < T.visKm) {
        add(km < 1.6 ? 'high' : 'mid', ar ? 'رؤية منخفضة' : 'Low visibility',
          (ar ? 'الرؤية ' : 'Visibility ') + fmtVis(m.visibility.meters) + (ar ? ' أقل من حدك ' : ' below your limit ') + T.visKm + ' km');
      }
    }
    if (m.ceilingFt !== null && m.ceilingFt < T.ceilingFt) {
      add(m.ceilingFt < 500 ? 'high' : 'mid', ar ? 'سقف منخفض' : 'Low ceiling',
        (ar ? 'السقف ' : 'Ceiling ') + m.ceilingFt + ' ft' + (ar ? ' أقل من حدك ' : ' below your limit ') + T.ceilingFt + ' ft');
    }
    if (m.wind) {
      if (m.wind.speed >= T.windKt) add(m.wind.speed >= 35 ? 'high' : 'mid', ar ? 'رياح قوية' : 'Strong wind', m.wind.speed + ' kt ' + (ar ? 'أعلى من حدك ' : 'above your limit ') + T.windKt + ' kt');
      if (m.wind.gust && m.wind.gust >= T.gustKt) add('high', ar ? 'هبّات قوية' : 'Strong gusts', t('gusts') + ' ' + m.wind.gust + ' kt');
      if (m.wind.varFrom !== undefined) add('mid', ar ? 'اتجاه متغير' : 'Variable direction', m.wind.varFrom + '° → ' + m.wind.varTo + '°');
      else if (m.wind.dir === null) add('mid', ar ? 'اتجاه غير ثابت' : 'Variable direction', 'VRB');
    }
    m.weather.forEach(function (w) {
      if (/TS/.test(w.code)) add('high', ar ? 'عاصفة رعدية' : 'Thunderstorm', w.code);
      else if (/FG/.test(w.code)) add('high', ar ? 'ضباب' : 'Fog', w.code);
      else if (/FZ/.test(w.code)) add('high', ar ? 'تجمّد' : 'Freezing', w.code);
      else if (/(BR|HZ|DU|SA|SS|DS)/.test(w.code)) add('mid', ar ? 'انخفاض مدى الرؤية' : 'Reduced visibility', w.code + ' — ' + (ar ? w.ar : w.en));
      else if (/^(SH|RA|SN)/.test(w.code.replace(/^[+-]/, ''))) add('mid', ar ? 'هطول' : 'Precipitation', w.code + ' — ' + (ar ? w.ar : w.en));
    });
    if (m.temp !== null && m.dew !== null && Math.abs(m.temp - m.dew) <= 2) {
      add('info', ar ? 'احتمال ضباب' : 'Fog risk', (ar ? 'الفارق بين الحرارة ونقطة الندى ' : 'Temp/dew spread ') + Math.abs(m.temp - m.dew) + '°');
    }
    if (m.cavok) add('info', ar ? 'CAVOK' : 'CAVOK', ar ? 'مدى رؤية 10 كم أو أكتر، مفيش سحاب مؤثر تحت 5000 قدم.' : '10 km or more, no significant cloud below 5000 ft.');
    if (!out.length) add('info', ar ? 'كله تمام' : 'All clear', t('noAlerts'));
    return out;
  }

  function alertIcon(sev) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'ic'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '1.9');
    svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    if (sev === 'info') p.setAttribute('d', 'M20 6L9 17l-5-5');
    else p.setAttribute('d', 'M12 3l9 16H3L12 3zm0 6v5m0 3v.5');
    svg.appendChild(p);
    return svg;
  }

  function renderMetar(m, icao) {
    var a = findAirport(icao);
    $('stationName').textContent = a ? airportName(a) + ' · ' + '\u2068' + icao + '\u2069' + ' · ' + countryName(a.cc) : icao;
    var meta = [];
    if (a && a.iata) meta.push('IATA ' + a.iata);
    if (a && a.city) meta.push(a.city);
    if (m && m.time) meta.push(t('updated') + ' ' + fmtTime(m.time, true));
    $('stationMeta').textContent = meta.join(' · ');

    var badge = $('catBadge');
    badge.style.setProperty('--c', 'var(--' + String(m.category).toLowerCase() + ')');
    $('catText').textContent = m.category;

    $('metarStamp').textContent = m.time ? fmtTime(m.time, true) : '—';
    $('metarRaw').textContent = m.raw;

    var box = $('metarDecode');
    box.innerHTML = '';
    box.appendChild(decItem(t('wind'), windText(m.wind), m.wind && m.wind.dir !== null ? dirName(m.wind.dir) : '', true));
    box.appendChild(decItem(t('visibility'), fmtVis(m.visibility ? m.visibility.meters : null), m.cavok ? 'CAVOK' : '', true));
    box.appendChild(decItem(t('weather'), wxText(m.weather), m.weather.length ? m.weather.map(function (w) { return w.code; }).join(' ') : '', false));
    box.appendChild(decItem(t('clouds'), cloudText(m.clouds), '', false));
    box.appendChild(decItem(t('ceiling'), m.ceilingFt === null ? '—' : m.ceilingFt + ' ft', m.ceilingFt === null ? (m.cavok ? 'CAVOK' : (S.lang === 'ar' ? 'لا سقف مؤثر' : 'no significant ceiling')) : '', true));
    box.appendChild(decItem(t('temp'), m.temp === null ? '—' : m.temp + '°C', m.dew === null ? '' : t('dew') + ' ' + m.dew + '°C', true));
    box.appendChild(decItem(t('pressureV'), fmtPressure(m.pressureHpa), '', true));
    if (m.trend) box.appendChild(decItem(t('trend'), m.trend, '', true));

    var why = $('catWhy');
    var bits = [];
    bits.push('<b>' + t('category') + ':</b> ' + m.category + ' — ' + MT.CATS[m.category][S.lang === 'ar' ? 1 : 2]);
    if (m.cavok) bits.push(t('why') + ': CAVOK (10 km+, no significant cloud)');
    else {
      bits.push((S.lang === 'ar' ? 'الرؤية ' : 'vis ') + fmtVis(m.visibility ? m.visibility.meters : null) +
        ' · ' + (S.lang === 'ar' ? 'السقف ' : 'ceiling ') + (m.ceilingFt === null ? '—' : m.ceilingFt + ' ft'));
    }
    why.innerHTML = bits.join(' &nbsp;|&nbsp; ');

    var list = $('alertList');
    list.innerHTML = '';
    buildAlerts(m).forEach(function (al, i) {
      var li = el('li', 'sev-' + (al.sev === 'high' ? 'high' : al.sev === 'mid' ? 'mid' : 'info'));
      li.style.animationDelay = (i * 40) + 'ms';
      li.appendChild(alertIcon(al.sev));
      var wrap = el('div');
      wrap.appendChild(el('strong', '', al.title));
      wrap.appendChild(el('div', 'dec-sub', al.detail));
      li.appendChild(wrap);
      list.appendChild(li);
    });

    $('resultArea').hidden = false;
  }

  /* --------------------------------------------------------------- expose */
  window.APP = {
    S: S, state: state, t: t, $: $, el: el, saveSettings: saveSettings, DEFAULTS: DEFAULTS,
    KEY: KEY, HKEY: HKEY, CKEY: CKEY, clone: clone, findAirport: findAirport, airportName: airportName,
    countryName: countryName, airportLabel: airportLabel, searchAirports: searchAirports,
    fmtTime: fmtTime, fmtVis: fmtVis, fmtPressure: fmtPressure, windText: windText, cloudText: cloudText,
    wxText: wxText, setStatus: setStatus, hideStatus: hideStatus, renderMetar: renderMetar, buildAlerts: buildAlerts,
    getMetar: getMetar, getTaf: getTaf, getEgypt: getEgypt, INDEX: INDEX
  };
})();
