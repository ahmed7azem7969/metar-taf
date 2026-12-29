/* core.js — parsing + data for the METAR/TAF decoder. No DOM. */
(function (global) {
  'use strict';

  /* ---------------------------------------------------------------- airports */
  var EGYPT = [
    { icao: 'HECA', ar: 'مطار القاهرة الدولي', en: 'Cairo Intl', lat: 30.133, lon: 31.405 },
    { icao: 'HEAX', ar: 'مطار الإسكندرية', en: 'Alexandria Intl', lat: 30.918, lon: 29.696 },
    { icao: 'HEAL', ar: 'مطار العلمين الدولي', en: 'El Alamein Intl', lat: 30.924, lon: 28.461 },
    { icao: 'HEMM', ar: 'مطار مرسى مطروح', en: 'Marsa Matruh Intl', lat: 31.325, lon: 27.222 },
    { icao: 'HEPS', ar: 'مطار بورسعيد', en: 'Port Said', lat: 31.279, lon: 32.238 },
    { icao: 'HEAR', ar: 'مطار العريش الدولي', en: 'El Arish Intl', lat: 31.041, lon: 33.817 },
    { icao: 'HEGR', ar: 'مطار الجورة', en: 'El Gora', lat: 31.078, lon: 34.153 },
    { icao: 'HETB', ar: 'مطار طابا الدولي', en: 'Taba Intl', lat: 29.588, lon: 34.778 },
    { icao: 'HESH', ar: 'مطار شرم الشيخ الدولي', en: 'Sharm El Sheikh Intl', lat: 27.977, lon: 34.395 },
    { icao: 'HEGN', ar: 'مطار الغردقة الدولي', en: 'Hurghada Intl', lat: 27.179, lon: 33.801 },
    { icao: 'HELX', ar: 'مطار الأقصر الدولي', en: 'Luxor Intl', lat: 25.671, lon: 32.706 },
    { icao: 'HESN', ar: 'مطار أسوان الدولي', en: 'Aswan Intl', lat: 23.964, lon: 32.820 },
    { icao: 'HEAT', ar: 'مطار أسيوط', en: 'Assiut', lat: 27.049, lon: 31.014 },
    { icao: 'HESG', ar: 'مطار سوهاج الدولي', en: 'Sohag Intl', lat: 26.343, lon: 31.743 },
    { icao: 'HEOC', ar: 'مطار 6 أكتوبر', en: 'October', lat: 29.812, lon: 30.823 },
    { icao: 'HESW', ar: 'مطار سيوة', en: 'Siwa Oasis', lat: 29.346, lon: 25.507 }
  ];

  /* Simplified Egypt outline (lon, lat) — for the schematic map only. */
  var EGYPT_OUTLINE = [
    [25.15, 31.62], [27.00, 31.45], [29.00, 31.25], [31.00, 31.55], [32.30, 31.26],
    [33.10, 31.30], [34.25, 31.22], [34.50, 30.90], [34.95, 29.55], [34.60, 29.20],
    [34.40, 28.60], [34.35, 28.00], [34.25, 27.72], [33.60, 28.10], [32.90, 29.30],
    [32.60, 29.95], [32.55, 30.30], [32.35, 29.90], [32.60, 29.00], [33.20, 28.20],
    [33.80, 27.20], [34.30, 26.10], [34.90, 25.05], [35.50, 24.20], [35.80, 23.90],
    [36.10, 23.20], [36.90, 22.00], [25.00, 22.00], [25.00, 26.00], [25.00, 31.62]
  ];

  /* ------------------------------------------------------------------- terms */
  var WX = {
    DZ: ['رذاذ', 'drizzle'], RA: ['مطر', 'rain'], SN: ['ثلج', 'snow'], SG: ['حبيبات ثلج', 'snow grains'],
    IC: ['بلورات ثلج', 'ice crystals'], PL: ['حبيبات جليد', 'ice pellets'], GR: ['برد', 'hail'],
    GS: ['برد صغير', 'small hail'], UP: ['تساقط غير معروف', 'unknown precip'], BR: ['ضباب خفيف', 'mist'],
    FG: ['ضباب', 'fog'], FU: ['دخان', 'smoke'], VA: ['رماد بركاني', 'volcanic ash'],
    DU: ['غبار', 'dust'], SA: ['رمال', 'sand'], HZ: ['عوالق ترابية', 'haze'], PY: ['رذاذ بحري', 'spray'],
    PO: ['دوامات غبار', 'dust whirls'], SQ: ['عواصف هابطة', 'squalls'], FC: ['سحابة قمعية', 'funnel cloud'],
    SS: ['عاصفة رملية', 'sandstorm'], DS: ['عاصفة ترابية', 'duststorm'], TS: ['عاصفة رعدية', 'thunderstorm'],
    SH: ['زخات', 'showers'], FZ: ['متجمد', 'freezing'], MI: ['ضحل', 'shallow'], PR: ['جزئي', 'partial'],
    BC: ['متقطع', 'patches'], DR: ['زاحف', 'drifting'], BL: ['متصاعد', 'blowing'], NSW: ['لا يوجد هطول مؤثر', 'no significant weather']
  };

  var COVER = {
    FEW: ['قليل', 'Few'], SCT: ['متفرق', 'Scattered'], BKN: ['منتشر', 'Broken'],
    OVC: ['غائم كلياً', 'Overcast'], VV: ['سماء غير مرئية', 'Vertical visibility'], SKC: ['صافي', 'Clear'], CLR: ['صافي', 'Clear'], NSC: ['لا سحاب مؤثر', 'No significant cloud']
  };

  var CATS = {
    VFR: ['VFR', 'طيران بصري', 'Visual'],
    MVFR: ['MVFR', 'بصري هامشي', 'Marginal visual'],
    IFR: ['IFR', 'طيران آلي', 'Instrument'],
    LIFR: ['LIFR', 'آلي منخفض', 'Low instrument']
  };

  var I18N = {
    ar: {
      searchLabel: 'اكتب كود المطار (ICAO)', go: 'تحليل', goBusy: 'جاري التحليل…',
      searchHint: 'أزرار سريعة لمطاراتك — تعدّلها من الإعدادات.', placeholder: 'HECA',
      metar: 'METAR', taf: 'TAF — التوقعات', alerts: 'التنبيهات', map: 'خريطة مصر',
      history: 'السجل', copy: 'نسخ', copied: 'اتنسخ', clear: 'تفريغ', report: 'تقرير جاهز للنسخ',
      settings: 'الإعدادات', myAirports: 'مطاراتي', myAirportsHint: 'الأكواد اللي بتظهر كأزرار سريعة تحت البحث.',
      add: 'إضافة', resetEgypt: 'رجّع مطارات مصر', thresholds: 'حدود التنبيه',
      thVis: 'الرؤية أقل من', thCeil: 'السقف أقل من', thWind: 'رياح أقوى من', thGust: 'هبّات أقوى من',
      display: 'العرض', lang: 'اللغة', pressure: 'وحدة الضغط', distance: 'وحدة المسافة', theme: 'الثيم',
      brand: 'اسم العرض', resetAll: 'إرجاع كل الإعدادات', dark: 'داكن', light: 'فاتح',
      wind: 'الرياح', visibility: 'الرؤية', weather: 'الظواهر الجوية', clouds: 'السحاب', ceiling: 'السقف',
      temp: 'الحرارة', dew: 'نقطة الندى', pressureV: 'الضغط', trend: 'الاتجاه', issued: 'وقت الإصدار',
      station: 'المطار', category: 'تصنيف الطيران', raw: 'النص الأصلي', spread: 'الفارق',
      calm: 'ساكنة', variable: 'متغيرة', from: 'من', to: 'إلى', gusts: 'هبّات', at: 'على ارتفاع',
      noAlerts: 'مفيش تنبيهات — الأحوال داخل حدودك.', why: 'سبب التصنيف',
      loading: 'بجيب بيانات المطار…', loadFail: 'مش قادر أجيب بيانات المطار ده',
      loadFailHint: 'اتأكد إن الكود 4 حروف صح (زي HECA)، وإن النت شغال. جرّب تاني.',
      noTaf: 'مفيش توقعات TAF متاحة للمطار ده دلوقتي.', noMetar: 'مفيش METAR متاح للمطار ده دلوقتي.',
      retry: 'جرّب تاني', historyEmpty: 'لسه محللتش أي مطار. اكتب كود وابدأ.',
      reportTitle: 'تقرير طقس المطار', install: 'ثبّت التطبيق', installed: 'التطبيق متثبت',
      addedAirport: 'اتضاف', removed: 'اتشال', badCode: 'اكتب كود 4 حروف',
      offline: 'مفيش نت — بوري آخر نسخة محفوظة.', stale: 'نسخة محفوظة',
      updated: 'آخر تحديث', base: 'الأساس', fromTime: 'من', till: 'لحد',
      mapHint: 'اضغط على أي نقطة لتحليل المطار.', legendHint: 'الألوان حسب التصنيف الحالي',
      report: 'تقرير', print: 'طباعة / PDF', copyReport: 'نسخ التقرير', close: 'إغلاق',
      airportAdded: 'اتضاف للمطارات', noData: 'لا توجد بيانات', unitsKm: 'كم', unitsMi: 'ميل',
      severe: 'خطير', warn: 'تحذير', info: 'ملاحظة', saveAuto: 'كل تغيير بيتحفظ فوراً على جهازك.'
    },
    en: {
      searchLabel: 'Airport code (ICAO)', go: 'Decode', goBusy: 'Decoding…',
      searchHint: 'Quick chips for your airports — edit them in Settings.', placeholder: 'HECA',
      metar: 'METAR', taf: 'TAF — Forecast', alerts: 'Alerts', map: 'Egypt map',
      history: 'History', copy: 'Copy', copied: 'Copied', clear: 'Clear', report: 'Copyable report',
      settings: 'Settings', myAirports: 'My airports', myAirportsHint: 'Codes shown as quick chips under the search box.',
      add: 'Add', resetEgypt: 'Restore Egypt airports', thresholds: 'Alert thresholds',
      thVis: 'Visibility below', thCeil: 'Ceiling below', thWind: 'Wind above', thGust: 'Gusts above',
      display: 'Display', lang: 'Language', pressure: 'Pressure unit', distance: 'Distance unit', theme: 'Theme',
      brand: 'Display name', resetAll: 'Reset everything', dark: 'Dark', light: 'Light',
      wind: 'Wind', visibility: 'Visibility', weather: 'Present weather', clouds: 'Clouds', ceiling: 'Ceiling',
      temp: 'Temperature', dew: 'Dew point', pressureV: 'Pressure', trend: 'Trend', issued: 'Issued',
      station: 'Station', category: 'Flight category', raw: 'Raw report', spread: 'Spread',
      calm: 'Calm', variable: 'Variable', from: 'from', to: 'to', gusts: 'gusts', at: 'at',
      noAlerts: 'No alerts — conditions are inside your limits.', why: 'Why this category',
      loading: 'Fetching station data…', loadFail: 'Could not load this station',
      loadFailHint: 'Check the code is 4 letters (e.g. HECA) and that you are online. Then try again.',
      noTaf: 'No TAF available for this station right now.', noMetar: 'No METAR available for this station right now.',
      retry: 'Try again', historyEmpty: 'Nothing decoded yet. Type a code to start.',
      reportTitle: 'Station weather report', install: 'Install app', installed: 'App installed',
      addedAirport: 'Added', removed: 'Removed', badCode: 'Enter a 4-letter code',
      offline: 'Offline — showing the last saved copy.', stale: 'saved copy',
      updated: 'Updated', base: 'Base', fromTime: 'from', till: 'to',
      mapHint: 'Tap any dot to decode that airport.', legendHint: 'Colours follow the current category',
      report: 'Report', print: 'Print / PDF', copyReport: 'Copy report', close: 'Close',
      airportAdded: 'Added to your airports', noData: 'No data', unitsKm: 'km', unitsMi: 'mi',
      severe: 'Severe', warn: 'Warning', info: 'Note', saveAuto: 'Every change is saved on this device instantly.'
    }
  };

  /* ------------------------------------------------------------------ helpers */
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function ddhhToDate(dd, hh, ref) {
    ref = ref || new Date();
    var y = ref.getUTCFullYear(), m = ref.getUTCMonth();
    var best = null;
    for (var k = -1; k <= 1; k++) {
      var d = new Date(Date.UTC(y, m + k, dd, hh || 0, 0, 0));
      var diff = Math.abs(d.getTime() - ref.getTime());
      if (!best || diff < best.diff) best = { d: d, diff: diff };
    }
    return best.d;
  }

  function mpsToKt(v) { return v * 1.94384; }

  /* ------------------------------------------------------------------- METAR */
  function parseMetar(raw) {
    if (!raw) return null;
    var text = String(raw).replace(/\r/g, ' ').replace(/\s+/g, ' ').trim();
    if (!text) return null;
    var toks = text.split(' ');
    var i = 0;
    if (/^(METAR|SPECI)$/.test(toks[0])) i++;
    var out = {
      raw: text, station: null, time: null, auto: false, cavok: false,
      wind: null, visibility: null, weather: [], clouds: [], ceilingFt: null,
      temp: null, dew: null, pressureHpa: null, trend: null, rvr: [], remarks: ''
    };

    if (toks[i] && /^[A-Z]{4}$/.test(toks[i])) { out.station = toks[i]; i++; }

    for (; i < toks.length; i++) {
      var t = toks[i];

      if (/^RMK$/.test(t)) { out.remarks = toks.slice(i + 1).join(' '); break; }

      if (/^\d{6}Z$/.test(t) && !out.time) { out.time = ddhhToDate(+t.slice(0, 2), +t.slice(2, 4)); continue; }

      if (t === 'AUTO' || t === 'COR' || t === 'NIL') { if (t === 'AUTO') out.auto = true; continue; }

      if (t === 'CAVOK') { out.cavok = true; out.visibility = { meters: 10000, cavok: true }; continue; }

      var m;
      if ((m = /^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS|KMH)$/.exec(t))) {
        var unit = m[4];
        var spd = +m[2], gst = m[3] ? +m[3] : null;
        if (unit === 'MPS') { spd = Math.round(mpsToKt(spd)); gst = gst === null ? null : Math.round(mpsToKt(gst)); }
        if (unit === 'KMH') { spd = Math.round(spd / 1.852); gst = gst === null ? null : Math.round(gst / 1.852); }
        out.wind = { dir: m[1] === 'VRB' ? null : +m[1], speed: spd, gust: gst, unit: 'KT' };
        continue;
      }
      if ((m = /^(\d{3})V(\d{3})$/.exec(t))) {
        if (out.wind) { out.wind.varFrom = +m[1]; out.wind.varTo = +m[2]; }
        continue;
      }
      if (/^R\d{2}[LCR]?\/.+/.test(t)) { out.rvr.push(t); continue; }
      if ((m = /^(\d{4})$/.exec(t))) {
        if (!out.visibility) out.visibility = { meters: m[1] === '9999' ? 10000 : +m[1] };
        continue;
      }
      if ((m = /^M?(\d+(?:\/\d+)?)SM$/.exec(t))) {
        var miles = m[1].indexOf('/') > -1 ? frac(m[1]) : +m[1];
        out.visibility = { meters: Math.round(miles * 1609.34), miles: miles };
        continue;
      }
      if (/^\d$/.test(t) && toks[i + 1] && /^\d\/\d+SM$/.test(toks[i + 1])) {
        var whole = +t, fr = frac(toks[i + 1].replace('SM', ''));
        out.visibility = { meters: Math.round((whole + fr) * 1609.34), miles: whole + fr };
        i++; continue;
      }
      if ((m = /^(FEW|SCT|BKN|OVC|VV)(\d{3})(CB|TCU)?$/.exec(t))) {
        var base = +m[2] * 100;
        out.clouds.push({ cover: m[1], baseFt: base, type: m[3] || null });
        if ((m[1] === 'BKN' || m[1] === 'OVC' || m[1] === 'VV') && (out.ceilingFt === null || base < out.ceilingFt)) out.ceilingFt = base;
        continue;
      }
      if (/^(SKC|CLR|NSC|NCD)$/.test(t)) { out.clouds.push({ cover: t, baseFt: null, type: null }); continue; }
      if ((m = /^(M?\d{2})\/(M?\d{2})?$/.exec(t))) {
        out.temp = tempVal(m[1]);
        if (m[2]) out.dew = tempVal(m[2]);
        continue;
      }
      if ((m = /^Q(\d{4})$/.exec(t))) { out.pressureHpa = +m[1]; continue; }
      if ((m = /^A(\d{4})$/.exec(t))) { out.pressureHpa = Math.round(+m[1] / 33.8639); continue; }
      if (/^(NOSIG|TEMPO|BECMG)$/.test(t)) { out.trend = toks.slice(i).join(' '); break; }
      if (isWxToken(t)) { out.weather.push(wxEntry(t)); continue; }
    }

    if (out.cavok) { out.ceilingFt = null; }
    out.category = categoryOf(out.ceilingFt, out.visibility ? out.visibility.meters : null, out.cavok);
    return out;
  }

  function tempVal(s) { return s.charAt(0) === 'M' ? -(+s.slice(1)) : +s; }
  function frac(s) { var p = s.split('/'); return (+p[0]) / (+p[1]); }

  function isWxToken(t) {
    var core = t.replace(/^[+-]/, '').replace(/^VC/, '');
    if (!core) return false;
    if (!/^[A-Z]{2,8}$/.test(core)) return false;
    if (/^(FEW|SCT|BKN|OVC|VV|SKC|CLR|NSC|NCD|AUTO|COR|NIL|NOSIG|CAVOK)$/.test(core)) return false;
    var i = 0;
    while (i < core.length) {
      var two = core.substr(i, 2);
      if (!WX[two]) return false;
      i += 2;
    }
    return true;
  }

  function wxEntry(t) {
    var intensity = '';
    if (t.charAt(0) === '-') intensity = 'light';
    if (t.charAt(0) === '+') intensity = 'heavy';
    var body = t.replace(/^[+-]/, '');
    var vicinity = false;
    if (body.indexOf('VC') === 0) { vicinity = true; body = body.slice(2); }
    var parts = [], i = 0;
    while (i < body.length) { parts.push(body.substr(i, 2)); i += 2; }
    var ar = parts.map(function (p) { return WX[p] ? WX[p][0] : p; }).join(' ');
    var en = parts.map(function (p) { return WX[p] ? WX[p][1] : p; }).join(' ');
    return { code: t, intensity: intensity, vicinity: vicinity, ar: ar, en: en };
  }

  /* --------------------------------------------------------------- category */
  function categoryOf(ceilingFt, visM, cavok) {
    if (cavok) return 'VFR';
    var vis = (visM === null || visM === undefined) ? 10000 : visM;
    var ceil = (ceilingFt === null || ceilingFt === undefined) ? 99999 : ceilingFt;
    if (vis < 1600 || ceil < 500) return 'LIFR';
    if (vis < 4800 || ceil < 1000) return 'IFR';
    if (vis <= 8000 || ceil <= 3000) return 'MVFR';
    return 'VFR';
  }

  function categoryReason(ceilingFt, visM, cavok) {
    if (cavok) return { key: 'cavok', ceilingFt: null, visM: 10000 };
    return { ceilingFt: ceilingFt, visM: visM };
  }

  /* --------------------------------------------------------------------- TAF */
  function parseTaf(raw) {
    if (!raw) return null;
    var text = String(raw).replace(/\r/g, ' ').replace(/\s+/g, ' ').trim();
    if (!text) return null;
    var toks = text.split(' ');
    var i = 0;
    if (toks[0] === 'TAF') i++;
    if (/^(AMD|COR)$/.test(toks[i] || '')) i++;
    var out = { raw: text, station: null, issued: null, valid: null, groups: [] };
    if (/^[A-Z]{4}$/.test(toks[i] || '')) { out.station = toks[i]; i++; }
    if (/^\d{6}Z$/.test(toks[i] || '')) { out.issued = ddhhToDate(+toks[i].slice(0, 2), +toks[i].slice(2, 4)); i++; }

    var cur = null;
    function start(kind, from, to) {
      cur = { kind: kind, from: from || null, to: to || null, wind: null, visibility: null, weather: [], clouds: [], ceilingFt: null };
      out.groups.push(cur);
    }

    var m;
    if ((m = /^(\d{4})\/(\d{4})$/.exec(toks[i] || ''))) {
      out.valid = { from: periodDate(m[1]), to: periodDate(m[2]) };
      start('BASE', out.valid.from, out.valid.to);
      i++;
    }

    for (; i < toks.length; i++) {
      var t = toks[i];
      if ((m = /^FM(\d{6})$/.exec(t))) {
        var d = ddhhToDate(+m[1].slice(0, 2), +m[1].slice(2, 4));
        start('FM', d, null);
        continue;
      }
      if ((m = /^(PROB30|PROB40)(?:TEMPO)?$/.exec(t))) {
        var kind = m[1];
        if (/^PROB(30|40)TEMPO$/.test(t)) kind = m[1] + ' TEMPO';
        var nx = toks[i + 1] || '';
        if (nx === 'TEMPO' || nx === 'BECMG') { kind = m[1] + ' ' + nx; i++; }
        var pm = /^(\d{4})\/(\d{4})$/.exec(toks[i + 1] || '');
        if (pm) { i++; start(kind, periodDate(pm[1]), periodDate(pm[2])); } else { start(kind, null, null); }
        continue;
      }
      if (/^(TEMPO|BECMG|INTER)$/.test(t)) {
        var pm2 = /^(\d{4})\/(\d{4})$/.exec(toks[i + 1] || '');
        if (pm2) { i++; start(t, periodDate(pm2[1]), periodDate(pm2[2])); } else { start(t, null, null); }
        continue;
      }
      if (!cur) start('BASE', null, null);
      if ((m = /^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS)$/.exec(t))) {
        var spd = +m[2], gst = m[3] ? +m[3] : null;
        if (m[4] === 'MPS') { spd = Math.round(mpsToKt(spd)); gst = gst === null ? null : Math.round(mpsToKt(gst)); }
        cur.wind = { dir: m[1] === 'VRB' ? null : +m[1], speed: spd, gust: gst };
        continue;
      }
      if (t === 'CAVOK') { cur.visibility = { meters: 10000, cavok: true }; continue; }
      if ((m = /^(\d{4})$/.exec(t))) { cur.visibility = { meters: m[1] === '9999' ? 10000 : +m[1] }; continue; }
      if ((m = /^(\d+)SM$/.exec(t))) { cur.visibility = { meters: Math.round(+m[1] * 1609.34), miles: +m[1] }; continue; }
      if ((m = /^(FEW|SCT|BKN|OVC|VV)(\d{3})(CB|TCU)?$/.exec(t))) {
        var base = +m[2] * 100;
        cur.clouds.push({ cover: m[1], baseFt: base, type: m[3] || null });
        if ((m[1] === 'BKN' || m[1] === 'OVC' || m[1] === 'VV') && (cur.ceilingFt === null || base < cur.ceilingFt)) cur.ceilingFt = base;
        continue;
      }
      if (t === 'NSW') { cur.weather.push(wxEntry('NSW')); continue; }
      if (isWxToken(t)) { cur.weather.push(wxEntry(t)); continue; }
    }

    out.groups.forEach(function (g) {
      g.category = categoryOf(g.ceilingFt, g.visibility ? g.visibility.meters : null, g.visibility && g.visibility.cavok);
    });
    return out;
  }

  function periodDate(p) {
    return ddhhToDate(+p.slice(0, 2), +p.slice(2, 4) === 24 ? 0 : +p.slice(2, 4));
  }

  /* ----------------------------------------------------------------- exports */
  global.MT = {
    EGYPT: EGYPT,
    EGYPT_OUTLINE: EGYPT_OUTLINE,
    WX: WX,
    COVER: COVER,
    CATS: CATS,
    I18N: I18N,
    parseMetar: parseMetar,
    parseTaf: parseTaf,
    categoryOf: categoryOf,
    ddhhToDate: ddhhToDate,
    pad: pad
  };
})(typeof window !== 'undefined' ? window : globalThis);
