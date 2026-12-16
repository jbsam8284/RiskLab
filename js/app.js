/* RiskLab app: screens, saving and reports. The maths lives in methods.js. */
(function () {
  'use strict';

  var M = window.RLMethods, TEMPLATES = window.RLTemplates, C = window.RLCharts, esc = C.esc;
  var STORE = 'rl-registers-v1';
  var main = document.getElementById('main');

  var STEPS = [
    ['scales', 'Scales'], ['risks', 'Risks'], ['matrix', 'Matrix'], ['treatment', 'Treatment'],
    ['simulation', 'Simulation'], ['report', 'Report']
  ];
  var MAX_RISKS = 60, MAX_ACTIONS = 12;
  var STRATEGIES = [
    ['reduce', 'Reduce', 'Make it less likely or less costly.'],
    ['avoid', 'Avoid', 'Change the plan so it cannot happen.'],
    ['transfer', 'Transfer', 'Pass the cost to someone else, such as an insurer or a contract.'],
    ['accept', 'Accept', 'Live with it and keep money aside.']
  ];
  var STATUS = [['planned', 'Planned'], ['doing', 'In progress'], ['done', 'Done']];
  var RUNS = [1000, 5000, 10000, 20000];

  // ---------- saving ----------
  var registers = load();

  function load() {
    try {
      var a = JSON.parse(localStorage.getItem(STORE) || '[]');
      return Array.isArray(a) ? a.map(clean).filter(Boolean) : [];
    } catch (e) { return []; }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(registers)); }
    catch (e) { toast('This device would not save your work. Save a file to keep it.'); }
  }
  var saveTimer = null;
  function touch(d) {
    d.updated = new Date().toISOString();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 250);
  }
  function find(id) { for (var i = 0; i < registers.length; i++) if (registers[i].id === id) return registers[i]; return null; }
  function uid() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); }

  function str(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function lvl(v, n, dflt) { v = Math.round(Number(v)); return v >= 1 && v <= n ? v : dflt; }
  function money0(v) { v = num(v); return v == null ? null : Math.max(0, Math.min(1e13, v)); }

  function cleanOwn(o) {
    if (!o || typeof o !== 'object') return null;
    var r = { pLo: num(o.pLo), pHi: num(o.pHi), lo: money0(o.lo), mode: money0(o.mode), hi: money0(o.hi) };
    if (r.pLo == null || r.pHi == null || r.lo == null || r.mode == null || r.hi == null) return null;
    r.pLo = Math.max(0, Math.min(100, r.pLo)); r.pHi = Math.max(0, Math.min(100, r.pHi));
    return r;
  }

  // Rebuild a register from saved or imported data, keeping only known fields.
  function clean(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.risks)) return null;
    var size = [3, 4, 5].indexOf(raw.scale && raw.scale.size) >= 0 ? raw.scale.size : 5;
    var def = M.defaultScale(size, 1), rs = raw.scale && typeof raw.scale === 'object' ? raw.scale : {};
    var scale = { size: size, L: [], I: [], th: {} };
    for (var i = 0; i < size; i++) {
      var l = Array.isArray(rs.L) && rs.L[i] && typeof rs.L[i] === 'object' ? rs.L[i] : {};
      var im = Array.isArray(rs.I) && rs.I[i] && typeof rs.I[i] === 'object' ? rs.I[i] : {};
      var pLo = num(l.pLo), pHi = num(l.pHi), lo = money0(im.lo), hi = money0(im.hi);
      scale.L.push({ label: str(l.label, 30) || def.L[i].label, pLo: pLo == null ? def.L[i].pLo : Math.max(0, Math.min(100, pLo)), pHi: pHi == null ? def.L[i].pHi : Math.max(0, Math.min(100, pHi)) });
      scale.I.push({ label: str(im.label, 30) || def.I[i].label, lo: lo == null ? def.I[i].lo : lo, hi: hi == null ? def.I[i].hi : hi });
    }
    var th = rs.th && typeof rs.th === 'object' ? rs.th : {}, top = size * size;
    var tm = num(th.medium), tg = num(th.high), te = num(th.extreme);
    scale.th.medium = tm == null ? def.th.medium : Math.max(2, Math.min(top, Math.round(tm)));
    scale.th.high = tg == null ? def.th.high : Math.max(scale.th.medium + 1, Math.min(top, Math.round(tg)));
    scale.th.extreme = te == null ? def.th.extreme : Math.max(scale.th.high + 1, Math.min(top + 1, Math.round(te)));
    var d = {
      id: str(raw.id, 40) || uid(),
      title: str(raw.title, 120) || 'Untitled register',
      template: str(raw.template, 20),
      created: str(raw.created, 40) || new Date().toISOString(),
      updated: str(raw.updated, 40) || new Date().toISOString(),
      example: !!raw.example,
      period: str(raw.period, 60) || 'the next 12 months',
      currency: str(raw.currency, 4) || '₹',
      appetite: [2, 3, 4].indexOf(raw.appetite) >= 0 ? raw.appetite : 3,
      scale: scale, risks: [], nextCode: 1, settings: {}
    };
    var codes = {};
    raw.risks.slice(0, MAX_RISKS).forEach(function (r) {
      if (!r || typeof r !== 'object') return;
      var code = Math.round(Number(r.code));
      if (!(code >= 1 && code < 100000) || codes[code]) code = 0;
      if (code) codes[code] = true;
      var L = lvl(r.L, size, 1), I = lvl(r.I, size, 1);
      var risk = {
        id: str(r.id, 40) || uid(), code: code,
        name: str(r.name, 100) || 'Risk', category: str(r.category, 40), owner: str(r.owner, 60),
        cause: str(r.cause, 200), effect: str(r.effect, 200),
        L: L, I: I, rL: lvl(r.rL, size, L), rI: lvl(r.rI, size, I),
        strategy: STRATEGIES.some(function (s) { return s[0] === r.strategy; }) ? r.strategy : 'reduce',
        own: cleanOwn(r.own), ownAfter: cleanOwn(r.ownAfter), actions: []
      };
      (Array.isArray(r.actions) ? r.actions : []).slice(0, MAX_ACTIONS).forEach(function (a) {
        if (!a || typeof a !== 'object') return;
        risk.actions.push({
          id: str(a.id, 40) || uid(), text: str(a.text, 160), owner: str(a.owner, 60),
          cost: money0(a.cost) || 0, due: /^\d{4}-\d{2}-\d{2}$/.test(a.due) ? a.due : '',
          status: STATUS.some(function (s) { return s[0] === a.status; }) ? a.status : 'planned'
        });
      });
      d.risks.push(risk);
    });
    var next = 1;
    d.risks.forEach(function (r) { if (r.code >= next) next = r.code + 1; });
    d.risks.forEach(function (r) { if (!r.code) r.code = next++; });
    d.nextCode = Math.max(next, Math.round(num(raw.nextCode) || 1));
    var s = raw.settings || {};
    d.settings = {
      runs: RUNS.indexOf(s.runs) >= 0 ? s.runs : 10000,
      seed: num(s.seed) == null ? 20261216 : Math.floor(Math.abs(s.seed)) % 4294967296,
      conf: [0.8, 0.9, 0.95].indexOf(s.conf) >= 0 ? s.conf : 0.9,
      budget: money0(s.budget),
      hideExample: !!s.hideExample
    };
    return d;
  }

  function fromTemplate(t) {
    var now = new Date().toISOString();
    var d = {
      id: uid(), title: t.id === 'custom' ? 'New risk register' : t.title + ' risks', template: t.id,
      created: now, updated: now, example: t.risks.length > 0, period: t.period, currency: '₹', appetite: 3,
      scale: M.defaultScale(5, t.money), risks: [], settings: {}
    };
    var day = 864e5, k = 0;
    function due(st) { k++; return new Date(Date.now() + (st === 'done' ? -3 : 5 + 4 * k) * day).toISOString().slice(0, 10); }
    t.risks.forEach(function (x, i) {
      d.risks.push({
        id: uid(), code: i + 1, name: x[0], category: x[1], owner: x[2], cause: x[3], effect: x[4],
        L: x[5], I: x[6], strategy: x[7], rL: x[9], rI: x[10],
        actions: x[8].map(function (a) { return { id: uid(), text: a[0], owner: a[1], cost: a[2], due: due(a[3]), status: a[3] }; })
      });
    });
    return clean(d);
  }

  // ---------- small helpers ----------
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  function pct(v) { return (Math.round(v * 1000) / 10).toString().replace(/\.0$/, '') + '%'; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function listText(arr) {
    if (arr.length <= 1) return arr.join('');
    return arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
  }
  function indian(d) { return d.currency === '₹' || /^rs/i.test(d.currency); }
  // Full amount, e.g. ₹2,40,000
  function money(d, v) {
    if (v == null || !isFinite(v)) return '–';
    return d.currency + Math.round(v).toLocaleString(indian(d) ? 'en-IN' : 'en-US');
  }
  // Short amount for charts and tight places, e.g. ₹2.4L
  function moneyShort(d, v) {
    if (v == null || !isFinite(v)) return '–';
    var a = Math.abs(v), u = '', x = v;
    if (indian(d)) {
      if (a >= 1e7) { x = v / 1e7; u = 'Cr'; } else if (a >= 1e5) { x = v / 1e5; u = 'L'; } else if (a >= 1e3) { x = v / 1e3; u = 'k'; }
    } else {
      if (a >= 1e9) { x = v / 1e9; u = 'B'; } else if (a >= 1e6) { x = v / 1e6; u = 'M'; } else if (a >= 1e3) { x = v / 1e3; u = 'k'; }
    }
    var s = Math.abs(x) >= 100 || !u ? String(Math.round(x)) : String(Math.round(x * 10) / 10);
    return d.currency + s + u;
  }
  function parseNum(s) {
    s = String(s).trim().replace(/[,\s₹$€£%]/g, '');
    if (s === '') return null;
    var v = Number(s);
    return isFinite(v) ? v : NaN;
  }
  function niceNum(v) { return v == null || !isFinite(v) ? '' : String(Math.round(v * 1e6) / 1e6); }
  function slug(s) { return (s || 'register').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'register'; }
  function dateText(iso) {
    try { return new Date(iso.length === 10 ? iso + 'T00:00:00' : iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
    catch (e) { return ''; }
  }
  var toastTimer = null;
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }
  function isNarrow() { return window.innerWidth < 600; }
  function rcode(r) { return 'R' + r.code; }
  function findRisk(d, id) { for (var i = 0; i < d.risks.length; i++) if (d.risks[i].id === id) return d.risks[i]; return null; }
  function stratName(k) { for (var i = 0; i < STRATEGIES.length; i++) if (STRATEGIES[i][0] === k) return STRATEGIES[i][1]; return ''; }
  function statusName(k) { for (var i = 0; i < STATUS.length; i++) if (STATUS[i][0] === k) return STATUS[i][1]; return ''; }

  // ---------- working out results ----------
  function rateOf(d, L, I) { return M.rating(M.score(L, I), d.scale.th); }
  function chip(d, L, I, opts) {
    var s = M.score(L, I), r = M.rating(s, d.scale.th);
    return '<span class="chip r' + r + '" title="Likelihood ' + L + ' × impact ' + I + ' = ' + s + ', ' + M.RATINGS[r] + '">' +
      (opts && opts.short ? s : s + ' ' + M.RATINGS[r]) + '</span>';
  }
  function actionCost(r) { return r.actions.reduce(function (a, x) { return a + (x.cost || 0); }, 0); }

  function riskFigures(d, r) {
    var nb = M.numbers(r, d.scale, false), na = M.numbers(r, d.scale, true);
    var sb = M.score(r.L, r.I), sa = M.score(r.rL, r.rI);
    return {
      r: r, nb: nb, na: na, sb: sb, sa: sa, rb: M.rating(sb, d.scale.th), ra: M.rating(sa, d.scale.th),
      eb: M.emv(nb), ea: M.emv(na), cost: actionCost(r)
    };
  }

  function analyse(d) {
    var rows = d.risks.map(function (r) { return riskFigures(d, r); });
    var t = { rows: rows, eb: 0, ea: 0, cost: 0, cb: [0, 0, 0, 0, 0], ca: [0, 0, 0, 0, 0] };
    rows.forEach(function (x) { t.eb += x.eb; t.ea += x.ea; t.cost += x.cost; t.cb[x.rb]++; t.ca[x.ra]++; });
    t.value = M.mitigationValue(t.eb, t.ea, t.cost);
    t.ranked = rows.slice().sort(function (a, b) { return b.sb - a.sb || b.eb - a.eb || a.r.code - b.r.code; });
    t.needing = rows.filter(function (x) { return x.rb >= d.appetite && (x.r.strategy === 'accept' || !x.r.actions.length); });
    t.stillHigh = rows.filter(function (x) { return x.ra >= d.appetite; });
    return t;
  }

  function countText(counts) {
    var parts = [];
    for (var k = 4; k >= 1; k--) if (counts[k]) parts.push(counts[k] + ' ' + M.RATINGS[k].toLowerCase());
    return parts.length ? listText(parts) : 'none';
  }
  function appetiteText(d) { return d.appetite === 4 ? 'Extreme' : M.RATINGS[d.appetite] + ' or above'; }

  // Value of the actions on one risk, in words.
  function valueText(d, x) {
    var saved = x.eb - x.ea;
    if (!x.r.actions.length) return 'No actions yet.';
    if (x.cost <= 0) return saved > 0 ? 'The actions cost nothing and save ' + money(d, saved) + ' of expected loss.' : 'The actions cost nothing.';
    if (saved <= 0) return 'The actions cost ' + money(d, x.cost) + ' but do not lower the expected loss.';
    var ratio = saved / x.cost;
    return ratio >= 1 ? 'The actions cost ' + money(d, x.cost) + ' and save ' + money(d, saved) + ' of expected loss, ' + (Math.round(ratio * 10) / 10) + ' times what they cost.'
      : 'The actions cost ' + money(d, x.cost) + ' but save only ' + money(d, saved) + ' of expected loss. They may still be worth it to avoid a rare large loss.';
  }

  // Monte Carlo, before and after, with the same random numbers. Kept until anything changes.
  var simCache = { key: '', res: null };
  function simulation(d) {
    var lb = d.risks.map(function (r) { return M.numbers(r, d.scale, false); });
    var la = d.risks.map(function (r) { return M.numbers(r, d.scale, true); });
    var key = JSON.stringify([lb, la, d.settings.runs, d.settings.seed]);
    if (simCache.key === key) return simCache.res;
    var t0 = performance.now();
    var b = M.simulate(lb, d.settings.runs, d.settings.seed), a = M.simulate(la, d.settings.runs, d.settings.seed);
    var res = { before: b, after: a, ms: performance.now() - t0 };
    simCache = { key: key, res: res };
    return res;
  }
  function confName(c) { return c === 0.8 ? '8 runs out of 10' : c === 0.95 ? '19 runs out of 20' : '9 runs out of 10'; }
  function pName(c) { return 'P' + Math.round(c * 100); }

  // ---------- screens ----------
  function route() {
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    window.scrollTo(0, 0);
    if (parts[0] === 'r' && parts[1]) {
      var d = find(parts[1]);
      if (!d) { go('#/'); return; }
      var step = STEPS.some(function (s) { return s[0] === parts[2]; }) ? parts[2] : 'risks';
      renderRegister(d, step);
    } else if (parts[0] === 'about') renderAbout();
    else renderHome();
  }

  function renderHome() {
    current.d = null;
    document.title = 'RiskLab';
    var list = registers.slice().sort(function (a, b) { return a.updated < b.updated ? 1 : -1; });
    var html = [];
    html.push('<section class="hero"><h1>Know your risks and what they could cost</h1>' +
      '<p>List what could go wrong, score it on a probability-impact matrix, plan what to do about it, and see the likely cost before and after with Monte Carlo simulation.</p>' +
      '<div class="hero-actions"><button type="button" class="primary" data-act="new" data-t="custom">New risk register</button>' +
      '<button type="button" class="secondary" data-act="import">Open a register file</button></div></section>');
    html.push('<section class="install-banner" id="install-banner" hidden><div><strong>Install RiskLab</strong>' +
      '<p>Add it to your home screen. It works without internet.</p></div>' +
      '<button type="button" class="primary" id="install-main">Install app</button></section>');
    if (list.length) {
      html.push('<h2 class="section-title">Your registers</h2><ul class="decision-list">');
      list.forEach(function (d) {
        var t = analyse(d), line = d.risks.length ? 'Expected loss ' + moneyShort(d, t.eb) + ' now, ' + moneyShort(d, t.ea) + ' after actions' : 'No risks yet';
        html.push('<li class="decision-card"><a href="#/r/' + esc(d.id) + '/' + (d.risks.length ? 'matrix' : 'risks') + '">' +
          '<strong>' + esc(d.title) + '</strong>' +
          '<span class="muted small">' + plural(d.risks.length, 'risk', 'risks') + (d.risks.length ? ' · ' + esc(countText(t.cb)) : '') + ' · ' + esc(dateText(d.updated)) + '</span>' +
          '<span class="small">' + esc(line) + '</span></a>' +
          '<button type="button" class="icon-btn" data-act="delete" data-id="' + esc(d.id) + '" aria-label="Delete ' + esc(d.title) + '" title="Delete">✕</button></li>');
      });
      html.push('</ul>');
    }
    html.push('<h2 class="section-title">Start from a template</h2><ul class="template-grid">');
    TEMPLATES.forEach(function (t) {
      html.push('<li><button type="button" class="template" data-act="new" data-t="' + t.id + '">' +
        '<span class="t-mark" aria-hidden="true">' + esc(t.mark) + '</span><strong>' + esc(t.title) + '</strong>' +
        '<span class="muted small">' + esc(t.blurb) + '</span></button></li>');
    });
    html.push('</ul>');
    html.push('<p class="footnote">Your registers are saved on this device only. Nothing is sent anywhere. ' +
      '<a href="#/about">How RiskLab works</a></p>');
    main.innerHTML = html.join('');
    refreshInstall();
  }

  function renderAbout() {
    current.d = null;
    document.title = 'How it works · RiskLab';
    main.innerHTML = '<article class="prose">' +
      '<p><a href="#/" class="back">← All registers</a></p>' +
      '<h1>How RiskLab works</h1>' +
      '<p>RiskLab follows the usual steps of risk management: identify the risks, assess them, plan how to treat them, and check what is left. It adds numbers to each step so the plan can be costed.</p>' +
      '<h2>Risk register</h2>' +
      '<p>Each risk has a name, a category, an owner who looks after it, a cause and an effect. Each gets a code (R1, R2 …) that stays with it.</p>' +
      '<h2>Probability-impact matrix</h2>' +
      '<p>Likelihood and impact are each scored on a scale of 3, 4 or 5 levels. The <strong>risk score</strong> is likelihood × impact, so on a 5-level scale it runs from 1 to 25. The score sets the <strong>rating</strong>: Low, Medium, High or Extreme, at thresholds you can change. The matrix places every risk by its likelihood (up) and impact (across), coloured by rating.</p>' +
      '<h2>Treatment and residual risk</h2>' +
      '<p>For each risk you choose a strategy (reduce, avoid, transfer or accept), list actions with an owner, cost, due date and status, and score the likelihood and impact you expect once the actions are done. That second score is the <strong>residual risk</strong>. The two matrices side by side show how far the plan moves each risk.</p>' +
      '<h2>Expected monetary value (EMV)</h2>' +
      '<p>Every likelihood level stands for a range of chances over the time span, and every impact level for a range of cost. A risk’s expected loss is its average chance × its average cost. Adding these up gives the expected loss of the whole register. Comparing the drop in expected loss with what the actions cost gives the <strong>return on mitigation</strong>. A risk can also have its own estimate in place of the scale’s ranges.</p>' +
      '<h2>Monte Carlo simulation</h2>' +
      '<p>An average hides the bad outcomes. RiskLab plays out the time span thousands of times. In each run every risk gets a chance picked at random from its range, then happens or not by that chance, and if it happens its cost is drawn from a triangular distribution (lowest, most likely and highest cost). The run’s total loss is the sum. The same random numbers are used before and after the actions, so the difference comes from the actions and not from luck. Risks are treated as independent of each other.</p>' +
      '<p>From the runs RiskLab reports the mean, the median and percentiles such as P90 (the loss that 9 runs out of 10 stay under, a common basis for a contingency fund), the chance of no loss at all, the chance of going over a budget, a histogram, and a <strong>loss exceedance curve</strong> that shows the chance of losing more than each amount. It also shows which risks make up the worst runs. The random numbers come from a fixed seed, so the same settings give the same result.</p>' +
      '<p class="muted">RiskLab works with the risks and numbers you enter. It cannot know about risks you leave out, so review the register with the people who will own the risks.</p>' +
      '</article>';
  }

  function registerHeader(d, step) {
    var tabs = STEPS.map(function (s, i) {
      return '<a href="#/r/' + esc(d.id) + '/' + s[0] + '" class="tab' + (s[0] === step ? ' active' : '') + '"' +
        (s[0] === step ? ' aria-current="page"' : '') + '><span class="n">' + (i + 1) + '</span>' + s[1] + '</a>';
    }).join('');
    return '<div class="dhead"><a href="#/" class="back">← All registers</a>' +
      '<div class="title-row"><input class="title-input" data-f="title" value="' + esc(d.title) + '" aria-label="Register name" maxlength="120">' +
      '<details class="menu"><summary aria-label="More actions">⋯</summary><div class="menu-list">' +
      '<button type="button" data-act="export">Save as a file</button>' +
      '<button type="button" data-act="csv">Download as a spreadsheet (CSV)</button>' +
      '<button type="button" data-act="duplicate">Make a copy</button>' +
      '<button type="button" data-act="delete" data-id="' + esc(d.id) + '">Delete</button></div></details></div>' +
      '<nav class="tabs" aria-label="Steps">' + tabs + '</nav></div>' +
      (d.example && !d.settings.hideExample ? '<div class="example-banner" role="note"><p>The risks, levels and costs here are examples. Replace them with your own.</p>' +
        '<div><button type="button" class="link-btn" data-act="hide-example">Hide this</button></div></div>' : '');
  }

  function stepNav(d, step) {
    var i = STEPS.findIndex(function (s) { return s[0] === step; });
    var prev = STEPS[i - 1], next = STEPS[i + 1];
    return '<div class="step-nav">' +
      (prev ? '<a class="secondary btn" href="#/r/' + esc(d.id) + '/' + prev[0] + '">← ' + prev[1] + '</a>' : '<span></span>') +
      (next ? '<a class="primary btn" href="#/r/' + esc(d.id) + '/' + next[0] + '">' + next[1] + ' →</a>' : '<span></span>') + '</div>';
  }

  var current = { d: null, step: null };
  var openRisks = {};

  function renderRegister(d, step) {
    current.d = d; current.step = step;
    document.title = d.title + ' · RiskLab';
    main.innerHTML = registerHeader(d, step) + '<div id="step" class="step"></div>' + stepNav(d, step);
    renderStep();
    var act = main.querySelector('.tab.active');
    if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  function renderStep() {
    var el = document.getElementById('step');
    if (!el) return;
    var fn = { scales: stepScales, risks: stepRisks, matrix: stepMatrix, treatment: stepTreatment,
      simulation: stepSimulation, report: stepReport }[current.step];
    el.innerHTML = fn(current.d);
  }

  function needRisks(d) {
    if (!d.risks.length) return '<div class="card notice">Add at least one risk first. <a href="#/r/' + esc(d.id) + '/risks">Go to Risks</a></div>';
    return '';
  }

  // ---------- Scales ----------
  function stepScales(d) {
    var sc = d.scale, n = sc.size;
    var sizeSeg = '<div class="seg" role="group" aria-label="Scale size">' + [3, 4, 5].map(function (k) {
      return '<button type="button" data-act="size" data-n="' + k + '" aria-pressed="' + (k === n) + '">' + k + ' × ' + k + '</button>';
    }).join('') + '</div>';
    var lrows = sc.L.map(function (l, i) {
      return '<tr><td class="lv">' + (i + 1) + '</td><td><input data-f="lvl" data-axis="L" data-i="' + i + '" data-k="label" value="' + esc(l.label) + '" aria-label="Name of likelihood level ' + (i + 1) + '" maxlength="30"></td>' +
        '<td class="num"><input class="num-in short" type="text" inputmode="decimal" data-f="lvl" data-axis="L" data-i="' + i + '" data-k="pLo" value="' + niceNum(l.pLo) + '" aria-label="Lowest chance, level ' + (i + 1) + '"></td>' +
        '<td class="num"><input class="num-in short" type="text" inputmode="decimal" data-f="lvl" data-axis="L" data-i="' + i + '" data-k="pHi" value="' + niceNum(l.pHi) + '" aria-label="Highest chance, level ' + (i + 1) + '"></td></tr>';
    }).join('');
    var irows = sc.I.map(function (l, i) {
      return '<tr><td class="lv">' + (i + 1) + '</td><td><input data-f="lvl" data-axis="I" data-i="' + i + '" data-k="label" value="' + esc(l.label) + '" aria-label="Name of impact level ' + (i + 1) + '" maxlength="30"></td>' +
        '<td class="num"><input class="num-in mid" type="text" inputmode="decimal" data-f="lvl" data-axis="I" data-i="' + i + '" data-k="lo" value="' + niceNum(l.lo) + '" aria-label="Lowest cost, level ' + (i + 1) + '"></td>' +
        '<td class="num"><input class="num-in mid" type="text" inputmode="decimal" data-f="lvl" data-axis="I" data-i="' + i + '" data-k="hi" value="' + niceNum(l.hi) + '" aria-label="Highest cost, level ' + (i + 1) + '"></td></tr>';
    }).join('');
    return '<section class="card"><h2>Time span and money</h2>' +
      '<div class="form-grid"><label class="field">Chances are for<input data-f="period" value="' + esc(d.period) + '" maxlength="60" placeholder="the next 12 months"></label>' +
      '<label class="field narrow-field">Currency sign<input data-f="currency" value="' + esc(d.currency) + '" maxlength="4"></label></div>' +
      '<p class="muted small">Every chance below is the chance that the risk happens during ' + esc(d.period) + '.</p></section>' +
      '<section class="card"><h2>Size of the scale</h2><p class="muted">How many levels of likelihood and impact. Changing it moves every risk to the nearest level on the new scale.</p>' + sizeSeg + '</section>' +
      '<section class="card"><h2>Likelihood levels</h2><p class="muted">Name each level and the chance (in %) it stands for.</p>' +
      '<div class="table-wrap"><table class="mini scale-table"><thead><tr><th>Level</th><th>Name</th><th class="num">From %</th><th class="num">To %</th></tr></thead><tbody>' + lrows + '</tbody></table></div></section>' +
      '<section class="card"><h2>Impact levels</h2><p class="muted">Name each level and the cost it stands for if the risk happens (' + esc(d.currency) + ').</p>' +
      '<div class="table-wrap"><table class="mini scale-table"><thead><tr><th>Level</th><th>Name</th><th class="num">From</th><th class="num">To</th></tr></thead><tbody>' + irows + '</tbody></table></div></section>' +
      '<section class="card"><h2>Ratings</h2><p class="muted">Risk score = likelihood × impact. Set the score where each rating starts.</p>' +
      '<div class="th-grid">' + [['medium', 'Medium from'], ['high', 'High from'], ['extreme', 'Extreme from']].map(function (x) {
        return '<label class="field">' + x[1] + '<input class="num-in" type="text" inputmode="numeric" data-f="th" data-k="' + x[0] + '" value="' + sc.th[x[0]] + '"></label>';
      }).join('') + '</div>' +
      '<label class="field">Risks that need action<select data-f="appetite">' + [[2, 'Medium and above'], [3, 'High and above'], [4, 'Extreme only']].map(function (o) {
        return '<option value="' + o[0] + '"' + (d.appetite === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></label>' +
      '<div id="th-preview">' + scoreGrid(d) + '</div></section>';
  }

  // A matrix of scores only, to preview the rating thresholds.
  function scoreGrid(d) {
    var n = d.scale.size, cells = [];
    for (var L = n; L >= 1; L--) {
      cells.push('<div class="ax">' + L + '</div>');
      for (var I = 1; I <= n; I++) cells.push('<div class="mcell r' + rateOf(d, L, I) + '"><span class="sc">' + (L * I) + '</span></div>');
    }
    cells.push('<div></div>');
    for (var k = 1; k <= n; k++) cells.push('<div class="ax">' + k + '</div>');
    return '<p class="small muted">Likelihood up, impact across.</p><div class="matrix mini-matrix" style="grid-template-columns:1.6em repeat(' + n + ',1fr)">' + cells.join('') + '</div>' + ratingKey();
  }
  function ratingKey() {
    return '<ul class="legend">' + [1, 2, 3, 4].map(function (k) { return '<li><span class="swatch r' + k + '"></span>' + M.RATINGS[k] + '</li>'; }).join('') + '</ul>';
  }

  // ---------- Risks ----------
  function levelOptions(d, axis, val) {
    var sc = d.scale;
    return sc[axis].map(function (l, i) {
      var band = axis === 'L' ? l.pLo + '–' + l.pHi + '%' : moneyShort(d, l.lo) + '–' + moneyShort(d, l.hi);
      return '<option value="' + (i + 1) + '"' + (val === i + 1 ? ' selected' : '') + '>' + (i + 1) + ' · ' + esc(l.label) + ' (' + esc(band) + ')</option>';
    }).join('');
  }
  function levelPickers(d, r, after) {
    var kL = after ? 'rL' : 'L', kI = after ? 'rI' : 'I';
    return '<div class="pick-grid"><label class="field">' + (after ? 'Likelihood after actions' : 'Likelihood') + '<select data-f="risk" data-id="' + esc(r.id) + '" data-k="' + kL + '">' + levelOptions(d, 'L', r[kL]) + '</select></label>' +
      '<label class="field">' + (after ? 'Impact after actions' : 'Impact') + '<select data-f="risk" data-id="' + esc(r.id) + '" data-k="' + kI + '">' + levelOptions(d, 'I', r[kI]) + '</select></label></div>';
  }

  function ownPanel(d, r, after) {
    var key = after ? 'ownAfter' : 'own', o = r[key], n = M.numbers(r, d.scale, after);
    function inp(k, label, cls) {
      return '<label class="own-f"><span>' + label + '</span><input class="num-in ' + (cls || '') + '" type="text" inputmode="decimal" data-f="own" data-id="' + esc(r.id) + '" data-w="' + key + '" data-k="' + k + '" value="' + niceNum(n[k]) + '"' + (o ? '' : ' disabled') + '></label>';
    }
    return '<details class="own"' + (o ? ' open' : '') + '><summary>Numbers for the simulation' + (o ? ' (own estimate)' : '') + '</summary>' +
      '<label class="check"><input type="checkbox" data-f="own-on" data-id="' + esc(r.id) + '" data-w="' + key + '"' + (o ? ' checked' : '') + '> Use my own estimate instead of the scale</label>' +
      '<div class="own-grid">' + inp('pLo', 'Chance from %') + inp('pHi', 'to %') + inp('lo', 'Lowest cost') + inp('mode', 'Most likely cost') + inp('hi', 'Highest cost') + '</div>' +
      '<p class="small muted" data-emv="' + esc(r.id) + key + '">' + emvLine(d, n) + '</p></details>';
  }
  function emvLine(d, n) {
    return 'Average chance ' + pct(M.meanP(n)) + ' × average cost ' + money(d, M.meanLoss(n)) + ' = expected loss ' + money(d, M.emv(n)) + '.';
  }

  function riskSummary(d, r) {
    return '<span class="code">' + rcode(r) + '</span><span class="rs-main"><strong>' + esc(r.name) + '</strong>' +
      '<span class="muted small">' + esc([r.category, r.owner].filter(Boolean).join(' · ') || 'No category or owner yet') + '</span></span>' + chip(d, r.L, r.I);
  }

  function stepRisks(d) {
    var t = analyse(d);
    var cats = {}, owners = {};
    d.risks.forEach(function (r) { if (r.category) cats[r.category] = 1; if (r.owner) owners[r.owner] = 1; });
    var items = d.risks.map(function (r) {
      return '<li><details class="risk" data-risk="' + esc(r.id) + '"' + (openRisks[r.id] ? ' open' : '') + '><summary data-sum="' + esc(r.id) + '">' + riskSummary(d, r) + '</summary>' +
        '<div class="risk-body">' +
        '<label class="field wide">Risk<input data-f="risk" data-id="' + esc(r.id) + '" data-k="name" value="' + esc(r.name) + '" maxlength="100"></label>' +
        '<div class="form-grid"><label class="field">Category<input data-f="risk" data-id="' + esc(r.id) + '" data-k="category" value="' + esc(r.category) + '" maxlength="40" list="cat-list"></label>' +
        '<label class="field">Owner<input data-f="risk" data-id="' + esc(r.id) + '" data-k="owner" value="' + esc(r.owner) + '" maxlength="60" list="owner-list"></label></div>' +
        '<div class="form-grid"><label class="field">Cause<textarea rows="2" data-f="risk" data-id="' + esc(r.id) + '" data-k="cause" maxlength="200">' + esc(r.cause) + '</textarea></label>' +
        '<label class="field">Effect<textarea rows="2" data-f="risk" data-id="' + esc(r.id) + '" data-k="effect" maxlength="200">' + esc(r.effect) + '</textarea></label></div>' +
        levelPickers(d, r, false) + ownPanel(d, r, false) +
        '<div class="btn-row"><a class="link-btn" href="#/r/' + esc(d.id) + '/treatment" data-act="open-treat" data-id="' + esc(r.id) + '">Plan actions for ' + rcode(r) + '</a>' +
        '<button type="button" class="link-btn danger" data-act="risk-del" data-id="' + esc(r.id) + '">Remove ' + rcode(r) + '</button></div>' +
        '</div></details></li>';
    }).join('');
    return '<section class="card"><h2>What could go wrong?</h2>' +
      '<p class="muted">' + (d.risks.length ? plural(d.risks.length, 'risk', 'risks') + ': ' + esc(countText(t.cb)) + '. Tap a risk to edit it.' : 'Add each risk with its cause, effect, owner, likelihood and impact.') + '</p>' +
      '<ul class="risk-list">' + items + '</ul>' +
      '<datalist id="cat-list">' + Object.keys(cats).map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>' +
      '<datalist id="owner-list">' + Object.keys(owners).map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>' +
      (d.risks.length < MAX_RISKS ? '<button type="button" class="secondary" data-act="risk-add">+ Add risk</button>' : '') +
      '</section>';
  }

  // ---------- Matrix ----------
  function matrixHtml(d, after, opts) {
    opts = opts || {};
    var n = d.scale.size, cells = [], full = !opts.compact;
    var at = {};
    d.risks.forEach(function (r) { var k = (after ? r.rL : r.L) + ',' + (after ? r.rI : r.I); (at[k] = at[k] || []).push(r); });
    for (var L = n; L >= 1; L--) {
      cells.push('<div class="ax ay" title="' + esc(d.scale.L[L - 1].label) + '"><b>' + L + '</b>' + (full ? '<span>' + esc(d.scale.L[L - 1].label) + '</span>' : '') + '</div>');
      for (var I = 1; I <= n; I++) {
        var list = at[L + ',' + I] || [];
        var chips = list.map(function (r) {
          return opts.static ? '<span class="rchip" title="' + esc(r.name) + '">' + rcode(r) + '</span>'
            : '<button type="button" class="rchip" data-act="goto-risk" data-id="' + esc(r.id) + '" title="' + esc(rcode(r) + ' ' + r.name) + '">' + rcode(r) + '</button>';
        }).join('');
        cells.push('<div class="mcell r' + rateOf(d, L, I) + '" title="Likelihood ' + L + ', impact ' + I + ', score ' + L * I + '"><span class="sc">' + L * I + '</span>' + chips + '</div>');
      }
    }
    cells.push('<div></div>');
    for (var k = 1; k <= n; k++) cells.push('<div class="ax ax-x" title="' + esc(d.scale.I[k - 1].label) + '"><b>' + k + '</b>' + (full ? '<span>' + esc(d.scale.I[k - 1].label) + '</span>' : '') + '</div>');
    return '<div class="matrix-wrap"><p class="axis-note">Likelihood ↑</p><div class="matrix' + (full ? '' : ' compact') + '" style="grid-template-columns:' + (full ? 'minmax(4.5em,7em)' : '1.6em') + ' repeat(' + n + ',1fr)">' + cells.join('') + '</div><p class="axis-note right">Impact →</p></div>';
  }

  function moveText(x) {
    if (x.sa < x.sb) return x.rb === x.ra ? 'Lower' : 'Down to ' + M.RATINGS[x.ra];
    if (x.sa > x.sb) return 'Higher';
    return 'No change';
  }

  function rankingTable(d, t, forFile) {
    return '<div class="table-wrap"><table class="mini rank-table"><thead><tr><th>Risk</th><th class="num">Before</th><th class="num">After</th><th class="hide-narrow">Owner</th></tr></thead><tbody>' +
      t.ranked.map(function (x) {
        return '<tr><td><span class="code">' + rcode(x.r) + '</span>' + esc(x.r.name) + '</td><td class="num">' + chip(d, x.r.L, x.r.I) + '</td><td class="num">' + chip(d, x.r.rL, x.r.rI) + '</td><td class="hide-narrow">' + esc(x.r.owner || '–') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function categoryTable(d, t) {
    var cats = {};
    t.rows.forEach(function (x) {
      var k = x.r.category || 'No category';
      var c = cats[k] = cats[k] || { n: 0, worst: 0, eb: 0, ea: 0 };
      c.n++; c.worst = Math.max(c.worst, x.rb); c.eb += x.eb; c.ea += x.ea;
    });
    var keys = Object.keys(cats).sort(function (a, b) { return cats[b].eb - cats[a].eb; });
    return '<div class="table-wrap"><table class="mini"><thead><tr><th>Category</th><th class="num">Risks</th><th class="num">Worst</th><th class="num">Expected loss<small>before → after</small></th></tr></thead><tbody>' +
      keys.map(function (k) {
        var c = cats[k];
        return '<tr><td>' + esc(k) + '</td><td class="num">' + c.n + '</td><td class="num"><span class="chip r' + c.worst + '">' + M.RATINGS[c.worst] + '</span></td><td class="num">' + moneyShort(d, c.eb) + ' → ' + moneyShort(d, c.ea) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function matrixHeadline(d, t) {
    var hb = t.rows.filter(function (x) { return x.rb >= d.appetite; }).length, ha = t.stillHigh.length;
    var lab = appetiteText(d);
    if (!hb) return 'No risk is rated ' + lab + ' even before any action.';
    return plural(hb, 'risk is', 'risks are') + ' rated ' + lab + ' now. ' +
      (ha ? 'After the planned actions, ' + plural(ha, 'risk still is', 'risks still are') + '.' : 'After the planned actions, none is.');
  }

  function stepMatrix(d) {
    var miss = needRisks(d);
    if (miss) return miss;
    var t = analyse(d), narrow = isNarrow();
    return '<section class="card"><p class="eyebrow">Probability-impact matrix</p><h2>' + esc(matrixHeadline(d, t)) + '</h2>' +
      '<p class="muted">Risk score = likelihood × impact. Tap a risk code to open it.</p>' +
      '<div class="two-matrix"><div><h3>Before actions</h3>' + matrixHtml(d, false, { compact: narrow }) + '<p class="small">' + esc(countText(t.cb)) + '</p></div>' +
      '<div><h3>After actions (residual)</h3>' + matrixHtml(d, true, { compact: narrow }) + '<p class="small">' + esc(countText(t.ca)) + '</p></div></div>' +
      ratingKey() + (narrow ? '<p class="small muted">Levels: ' + esc(d.scale.L.map(function (l, i) { return (i + 1) + ' ' + l.label; }).join(', ')) + ' (likelihood); ' + esc(d.scale.I.map(function (l, i) { return (i + 1) + ' ' + l.label; }).join(', ')) + ' (impact).</p>' : '') + '</section>' +
      '<section class="card"><h2>Risks by score</h2>' + rankingTable(d, t) + '</section>' +
      '<section class="card"><h2>By category</h2>' + categoryTable(d, t) + '</section>';
  }

  // ---------- Treatment ----------
  function tiles(items) {
    return '<div class="tiles">' + items.map(function (x) {
      return '<div class="tile' + (x.cls ? ' ' + x.cls : '') + '"><span class="tl">' + esc(x.label) + '</span><span class="tv">' + esc(x.value) + '</span>' + (x.sub ? '<span class="ts">' + esc(x.sub) + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }

  function treatHeadline(d, t) {
    var v = t.value;
    if (!t.cost && v.saved <= 0) return 'No actions are planned yet.';
    if (v.cost <= 0) return 'The planned actions cost nothing and cut the expected loss by ' + money(d, v.saved) + '.';
    if (v.saved >= v.cost) return 'The planned actions cost ' + money(d, v.cost) + ' and cut the expected loss by ' + money(d, v.saved) + ', ' + (Math.round(v.ratio * 10) / 10) + ' times what they cost.';
    return 'The planned actions cost ' + money(d, v.cost) + ' and cut the expected loss by ' + money(d, v.saved) + ', less than they cost. Check whether each action is needed, or whether it guards against a rare large loss.';
  }

  function treatSummary(d, x) {
    return '<span class="code">' + rcode(x.r) + '</span><span class="rs-main"><strong>' + esc(x.r.name) + '</strong>' +
      '<span class="muted small">' + esc(stratName(x.r.strategy)) + ' · ' + plural(x.r.actions.length, 'action', 'actions') + (x.cost ? ' · ' + money(d, x.cost) : '') + '</span></span>' +
      '<span class="move">' + chip(d, x.r.L, x.r.I, { short: true }) + '<span aria-hidden="true">→</span>' + chip(d, x.r.rL, x.r.rI, { short: true }) + '</span>';
  }

  function actionRow(r, a) {
    var b = ' data-id="' + esc(r.id) + '" data-aid="' + esc(a.id) + '"';
    return '<li class="action"><input class="a-text" data-f="act"' + b + ' data-k="text" value="' + esc(a.text) + '" placeholder="What will be done" aria-label="Action" maxlength="160">' +
      '<div class="a-grid"><label><span>Owner</span><input data-f="act"' + b + ' data-k="owner" value="' + esc(a.owner) + '" maxlength="60" list="owner-list"></label>' +
      '<label><span>Cost</span><input class="num-in" type="text" inputmode="decimal" data-f="act"' + b + ' data-k="cost" value="' + niceNum(a.cost) + '"></label>' +
      '<label><span>Due</span><input type="date" data-f="act"' + b + ' data-k="due" value="' + esc(a.due) + '"></label>' +
      '<label><span>Status</span><select data-f="act"' + b + ' data-k="status">' + STATUS.map(function (s) { return '<option value="' + s[0] + '"' + (a.status === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></label>' +
      '<button type="button" class="icon-btn" data-act="act-del"' + b + ' aria-label="Remove action" title="Remove action">✕</button></div></li>';
  }

  function stepTreatment(d) {
    var miss = needRisks(d);
    if (miss) return miss;
    var t = analyse(d), owners = {};
    d.risks.forEach(function (r) { if (r.owner) owners[r.owner] = 1; r.actions.forEach(function (a) { if (a.owner) owners[a.owner] = 1; }); });
    var html = '<section class="card"><p class="eyebrow">Expected monetary value</p><h2 id="treat-head">' + esc(treatHeadline(d, t)) + '</h2><div id="treat-tiles">' + treatTiles(d, t) + '</div>' +
      '<p class="small muted">Expected loss = average chance × average cost, added up over all risks, for ' + esc(d.period) + '.</p></section>';
    if (t.needing.length) {
      html += '<section class="card notice"><h2>' + plural(t.needing.length, 'risk needs', 'risks need') + ' a decision</h2><p>' +
        esc(listText(t.needing.map(function (x) { return rcode(x.r) + ' ' + x.r.name; }))) + ' ' + (t.needing.length === 1 ? 'is' : 'are') + ' rated ' + esc(appetiteText(d)) + ' with no action planned. Add actions, or accept ' + (t.needing.length === 1 ? 'it' : 'them') + ' knowingly.</p></section>';
    }
    html += '<section class="card"><h2>Actions for each risk</h2><p class="muted">Highest score first. Set the likelihood and impact you expect once the actions are done.</p><ul class="risk-list">';
    t.ranked.forEach(function (x) {
      var r = x.r;
      html += '<li><details class="risk" data-risk="' + esc(r.id) + '"' + (openRisks[r.id] ? ' open' : '') + '><summary data-tsum="' + esc(r.id) + '">' + treatSummary(d, x) + '</summary><div class="risk-body">' +
        (r.cause || r.effect ? '<p class="small muted">' + esc([r.cause ? 'Cause: ' + r.cause : '', r.effect ? 'Effect: ' + r.effect : ''].filter(Boolean).join('. ')) + '</p>' : '') +
        '<div class="seg strat" role="group" aria-label="Strategy">' + STRATEGIES.map(function (s) {
          return '<button type="button" data-act="strategy" data-id="' + esc(r.id) + '" data-s="' + s[0] + '" aria-pressed="' + (r.strategy === s[0]) + '" title="' + esc(s[2]) + '">' + s[1] + '</button>';
        }).join('') + '</div><p class="small muted strat-help">' + esc(STRATEGIES.filter(function (s) { return s[0] === r.strategy; })[0][2]) + '</p>' +
        '<ul class="actions">' + r.actions.map(function (a) { return actionRow(r, a); }).join('') + '</ul>' +
        (r.actions.length < MAX_ACTIONS ? '<button type="button" class="secondary small-btn" data-act="act-add" data-id="' + esc(r.id) + '">+ Add action</button>' : '') +
        levelPickers(d, r, true) + ownPanel(d, r, true) +
        '<p class="value-line" data-val="' + esc(r.id) + '">' + esc(valueText(d, x)) + '</p></div></details></li>';
    });
    html += '</ul><datalist id="owner-list">' + Object.keys(owners).map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist></section>';
    html += '<section class="card"><h2>Action plan</h2><div id="plan">' + planTable(d) + '</div></section>';
    return html;
  }

  function treatTiles(d, t) {
    return tiles([
      { label: 'Expected loss now', value: moneyShort(d, t.eb), cls: 'before' },
      { label: 'After actions', value: moneyShort(d, t.ea), cls: 'after' },
      { label: 'Cost of actions', value: moneyShort(d, t.cost) },
      { label: 'Net saving', value: moneyShort(d, t.value.net), sub: t.cost > 0 && t.value.saved > 0 ? (Math.round(t.value.ratio * 10) / 10) + '× the cost' : '' }
    ]);
  }

  function planRows(d) {
    var rows = [];
    d.risks.forEach(function (r) { r.actions.forEach(function (a) { rows.push({ r: r, a: a }); }); });
    rows.sort(function (x, y) { return (x.a.due || '9999') < (y.a.due || '9999') ? -1 : (x.a.due || '9999') > (y.a.due || '9999') ? 1 : x.r.code - y.r.code; });
    return rows;
  }
  function planTable(d) {
    var rows = planRows(d);
    if (!rows.length) return '<p class="muted">No actions yet.</p>';
    var total = rows.reduce(function (s, x) { return s + (x.a.cost || 0); }, 0);
    return '<div class="table-wrap"><table class="mini"><thead><tr><th>Action</th><th>Risk</th><th>Owner</th><th>Due</th><th class="num">Cost</th><th>Status</th></tr></thead><tbody>' +
      rows.map(function (x) {
        return '<tr><td>' + esc(x.a.text || '–') + '</td><td><span class="code">' + rcode(x.r) + '</span></td><td>' + esc(x.a.owner || '–') + '</td><td>' + esc(x.a.due ? dateText(x.a.due) : '–') + '</td><td class="num">' + money(d, x.a.cost) + '</td><td><span class="status st-' + x.a.status + '">' + statusName(x.a.status) + '</span></td></tr>';
      }).join('') + '<tr class="total"><td colspan="4">Total</td><td class="num">' + money(d, total) + '</td><td></td></tr></tbody></table></div>';
  }

  // ---------- Simulation ----------
  function stepSimulation(d) {
    var miss = needRisks(d);
    if (miss) return miss;
    var s = d.settings;
    return '<section class="card"><h2>Play out ' + esc(d.period) + ' thousands of times</h2>' +
      '<p class="muted">Monte Carlo simulation: in each run every risk happens or not by its chance, with a cost drawn from its range. The same random numbers are used before and after the actions.</p>' +
      '<div class="form-grid sim-set"><label class="field">Runs<select data-f="runs">' + RUNS.map(function (n) {
        return '<option value="' + n + '"' + (s.runs === n ? ' selected' : '') + '>' + n.toLocaleString('en-IN') + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field">Confidence for the contingency<select data-f="conf">' + [0.8, 0.9, 0.95].map(function (c) {
        return '<option value="' + c + '"' + (s.conf === c ? ' selected' : '') + '>' + pName(c) + ' (' + confName(c) + ')</option>';
      }).join('') + '</select></label>' +
      '<label class="field">Money set aside for risks (optional)<input class="num-in" type="text" inputmode="decimal" data-f="budget" value="' + niceNum(s.budget) + '" placeholder="Contingency in ' + esc(d.currency) + '"></label></div>' +
      '<div class="btn-row"><button type="button" class="secondary" data-act="reseed">Run again with new random numbers</button></div></section>' +
      '<div id="sim-out">' + simHtml(d, false) + '</div>';
  }

  function simNumbers(d) {
    var sim = simulation(d), b = sim.before, a = sim.after, c = d.settings.conf;
    return { sim: sim, b: b, a: a, c: c, pb: b.pct(c), pa: a.pct(c), cost: analyse(d).cost };
  }

  function simHeadline(d, x) {
    return {
      before: 'Without the actions, losses over ' + d.period + ' average ' + money(d, x.b.mean) + ', and ' + confName(x.c) + ' stay under ' + money(d, x.pb) + '.',
      after: 'With the planned actions, the average falls to ' + money(d, x.a.mean) + ' and ' + confName(x.c) + ' stay under ' + money(d, x.pa) + '. The actions cost ' + money(d, x.cost) + '.'
    };
  }

  function simHtml(d, forFile) {
    var x = simNumbers(d), b = x.b, a = x.a, c = x.c, budget = d.settings.budget, narrow = !forFile && isNarrow();
    var h = simHeadline(d, x), cur = function (v) { return moneyShort(d, v); };
    var html = '<section class="card"><p class="eyebrow">Monte Carlo · ' + b.runs.toLocaleString('en-IN') + ' runs</p><h2>' + esc(h.before) + '</h2><p class="lead-2">' + esc(h.after) + '</p>' +
      tiles([
        { label: 'Average loss now', value: cur(b.mean), cls: 'before' },
        { label: 'Average after actions', value: cur(a.mean), cls: 'after' },
        { label: pName(c) + ' now', value: cur(x.pb), cls: 'before' },
        { label: pName(c) + ' after actions', value: cur(x.pa), cls: 'after' }
      ]);
    if (budget != null && budget > 0) {
      var eb = M.exceed(b, budget), ea = M.exceed(a, budget);
      html += '<p class="callout">Money set aside, ' + esc(money(d, budget)) + ', is not enough in ' + pct(eb) + ' of runs without the actions and ' + pct(ea) + ' with them.' +
        (ea > 1 - c ? ' To cover ' + esc(confName(c)) + ' after the actions, it would need to be about ' + esc(money(d, x.pa)) + '.' : '') + '</p>';
    } else {
      html += '<p class="callout">To cover ' + esc(confName(c)) + ' after the actions, set aside about ' + esc(money(d, x.pa)) + ' for ' + esc(d.period) + '.</p>';
    }
    html += '</section>';

    var rows = [['Average (mean)', b.mean, a.mean], ['Median (P50)', b.pct(0.5), a.pct(0.5)], ['P80', b.pct(0.8), a.pct(0.8)],
      ['P90', b.pct(0.9), a.pct(0.9)], ['P95', b.pct(0.95), a.pct(0.95)], ['Worst run', b.max, a.max], ['Standard deviation', b.sd, a.sd]];
    html += '<section class="card"><h2>Total loss over ' + esc(d.period) + '</h2><div class="table-wrap"><table class="mini"><thead><tr><th></th><th class="num">Now</th><th class="num">After actions</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num">' + money(d, r[1]) + '</td><td class="num">' + money(d, r[2]) + '</td></tr>'; }).join('') +
      '<tr><td>Chance of no loss at all</td><td class="num">' + pct(b.pZero) + '</td><td class="num">' + pct(a.pZero) + '</td></tr>' +
      (budget ? '<tr><td>Chance of losing more than ' + esc(money(d, budget)) + '</td><td class="num">' + pct(M.exceed(b, budget)) + '</td><td class="num">' + pct(M.exceed(a, budget)) + '</td></tr>' : '') +
      '</tbody></table></div><p class="small muted">P90 is the loss that 9 runs out of 10 stay under.</p></section>';

    var top = C.niceTop(Math.max(b.pct(0.99), budget || 0, 1)), bins = narrow ? 20 : 30;
    var hb = M.histogram(b, bins, top), ha = M.histogram(a, bins, top);
    var marks = [];
    if (budget) marks.push({ x: budget, label: 'Set aside', cls: 'budget' });
    var legendHtml = '<ul class="legend"><li><span class="swatch before"></span>Now</li><li><span class="swatch after"></span>After actions</li>' + (budget ? '<li><span class="swatch budget"></span>Money set aside</li>' : '') + '</ul>';
    html += '<section class="card"><h2>How often each total came up</h2><p class="muted small">Each bar is the share of runs with a total loss in that range.</p><div class="chart-box">' +
      C.histogram([{ cls: 'before', name: 'Now', counts: hb.counts }, { cls: 'after', name: 'After actions', counts: ha.counts }], top, b.runs, cur, { narrow: narrow, marks: marks }) + '</div>' + legendHtml +
      (hb.over ? '<p class="small muted">' + pct(hb.over / b.runs) + ' of runs without the actions lost more than ' + esc(money(d, top)) + ' and are off the right of the chart.</p>' : '') + '</section>';
    var ptsB = M.exceedanceCurve(b, top, 80), ptsA = M.exceedanceCurve(a, top, 80);
    html += '<section class="card"><h2>Chance of losing more than each amount</h2><p class="muted small">Loss exceedance curve. Read across from an amount to see how likely it is to be passed.</p><div class="chart-box">' +
      C.exceedance([{ cls: 'before', name: 'Now', pts: ptsB }, { cls: 'after', name: 'After actions', pts: ptsA }], top, cur, { narrow: narrow, marks: marks }) + '</div>' + legendHtml + '</section>';

    var tb = M.tailShare(b, 0.9), order = d.risks.map(function (r, i) { return i; }).sort(function (i, j) { return b.meanPer[j] - b.meanPer[i]; });
    html += '<section class="card"><h2>Where the loss comes from</h2><div class="table-wrap"><table class="mini"><thead><tr><th>Risk</th><th class="num">Happened<small>now → after</small></th><th class="num">Average loss<small>now → after</small></th><th class="num">Share of worst 10%<small>now</small></th></tr></thead><tbody>' +
      order.map(function (i) {
        var r = d.risks[i];
        return '<tr><td><span class="code">' + rcode(r) + '</span>' + esc(r.name) + '</td><td class="num">' + pct(b.hitRate[i]) + ' → ' + pct(a.hitRate[i]) + '</td><td class="num">' + cur(b.meanPer[i]) + ' → ' + cur(a.meanPer[i]) + '</td><td class="num">' + pct(tb.share[i]) + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="small muted">The worst 10% are the runs with a total of ' + esc(money(d, tb.cut)) + ' or more without the actions. The risks with the biggest share there are the ones that turn an ordinary outcome into a bad one.</p>' +
      '<p class="small muted">' + b.runs.toLocaleString('en-IN') + ' runs before and after' + (forFile ? '' : ' in ' + Math.max(1, Math.round(x.sim.ms)) + ' ms') + ', random seed ' + d.settings.seed + '. Risks are treated as independent.</p></section>';
    return html;
  }

  // ---------- Report ----------
  function reportBody(d) {
    var miss = needRisks(d);
    if (miss) return { ok: false, html: miss };
    var t = analyse(d), x = simNumbers(d), sh = simHeadline(d, x), parts = [];
    parts.push('<header class="r-head"><p class="r-brand">RiskLab risk report</p><h1>' + esc(d.title) + '</h1>' +
      '<p class="muted">' + esc(dateText(new Date().toISOString())) + ' · ' + plural(d.risks.length, 'risk', 'risks') + ' · Time span: ' + esc(d.period) + ' · Scale ' + d.scale.size + ' × ' + d.scale.size + '</p></header>');
    parts.push('<section><h2>Summary</h2><p class="r-lead">' + esc(matrixHeadline(d, t)) + '</p>' +
      '<ul class="statements"><li>' + esc(treatHeadline(d, t)) + '</li><li>' + esc(sh.before) + '</li><li>' + esc(sh.after) + '</li>' +
      (t.needing.length ? '<li>' + esc(listText(t.needing.map(function (y) { return rcode(y.r); }))) + ' ' + (t.needing.length === 1 ? 'is' : 'are') + ' rated ' + esc(appetiteText(d)) + ' with no action planned.</li>' : '') + '</ul>' +
      tiles([
        { label: 'Expected loss now', value: moneyShort(d, t.eb), cls: 'before' }, { label: 'After actions', value: moneyShort(d, t.ea), cls: 'after' },
        { label: 'Cost of actions', value: moneyShort(d, t.cost) }, { label: pName(x.c) + ' after actions', value: moneyShort(d, x.pa), cls: 'after' }
      ]) + '</section>');
    parts.push('<section class="r-two"><div><h2>Before actions</h2>' + matrixHtml(d, false, { static: true }) + '<p class="small">' + esc(countText(t.cb)) + '</p></div>' +
      '<div><h2>After actions (residual)</h2>' + matrixHtml(d, true, { static: true }) + '<p class="small">' + esc(countText(t.ca)) + '</p></div></section>' + ratingKey());
    parts.push('<section><h2>Risk register</h2><div class="table-wrap"><table class="mini"><thead><tr><th>Risk</th><th>Category</th><th>Owner</th><th>Cause and effect</th><th class="num">Before</th><th>Strategy</th><th class="num">After</th></tr></thead><tbody>' +
      t.ranked.map(function (y) {
        var r = y.r;
        return '<tr><td><span class="code">' + rcode(r) + '</span>' + esc(r.name) + '</td><td>' + esc(r.category || '–') + '</td><td>' + esc(r.owner || '–') + '</td><td class="small">' + esc([r.cause, r.effect].filter(Boolean).join(' → ') || '–') + '</td><td class="num">' + chip(d, r.L, r.I) + '</td><td>' + esc(stratName(r.strategy)) + '</td><td class="num">' + chip(d, r.rL, r.rI) + '</td></tr>';
      }).join('') + '</tbody></table></div></section>');
    parts.push('<section><h2>Action plan</h2>' + planTable(d) + '</section>');
    parts.push('<section><h2>Is each plan worth it?</h2><div class="table-wrap"><table class="mini"><thead><tr><th>Risk</th><th class="num">Expected loss now</th><th class="num">After</th><th class="num">Cost of actions</th><th class="num">Saving per ' + esc(d.currency) + '1 spent</th></tr></thead><tbody>' +
      t.ranked.map(function (y) {
        var ratio = y.cost > 0 ? (Math.round((y.eb - y.ea) / y.cost * 10) / 10).toString() : (y.eb > y.ea ? 'no cost' : '–');
        return '<tr><td><span class="code">' + rcode(y.r) + '</span>' + esc(y.r.name) + '</td><td class="num">' + money(d, y.eb) + '</td><td class="num">' + money(d, y.ea) + '</td><td class="num">' + money(d, y.cost) + '</td><td class="num">' + esc(ratio) + '</td></tr>';
      }).join('') + '<tr class="total"><td>Total</td><td class="num">' + money(d, t.eb) + '</td><td class="num">' + money(d, t.ea) + '</td><td class="num">' + money(d, t.cost) + '</td><td class="num">' + (t.cost > 0 ? Math.round(t.value.ratio * 10) / 10 : '–') + '</td></tr></tbody></table></div>' +
      '<p class="small muted">Expected loss = average chance × average cost (expected monetary value).</p></section>');
    parts.push('<div class="r-sim"><h2 class="r-h">Monte Carlo simulation</h2>' + simHtml(d, true) + '</div>');
    parts.push('<section><h2>Scales used</h2><div class="r-two"><div><table class="mini"><thead><tr><th>Likelihood</th><th class="num">Chance</th></tr></thead><tbody>' +
      d.scale.L.map(function (l, i) { return '<tr><td>' + (i + 1) + ' ' + esc(l.label) + '</td><td class="num">' + l.pLo + '–' + l.pHi + '%</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div><table class="mini"><thead><tr><th>Impact</th><th class="num">Cost</th></tr></thead><tbody>' +
      d.scale.I.map(function (l, i) { return '<tr><td>' + (i + 1) + ' ' + esc(l.label) + '</td><td class="num">' + money(d, l.lo) + '–' + money(d, l.hi) + '</td></tr>'; }).join('') + '</tbody></table></div></div>' +
      '<p class="small">Ratings by score (likelihood × impact): Low below ' + d.scale.th.medium + ', Medium from ' + d.scale.th.medium + ', High from ' + d.scale.th.high + ', Extreme from ' + d.scale.th.extreme + '. Risks rated ' + esc(appetiteText(d)) + ' need action.</p></section>');
    parts.push('<footer class="r-foot"><p>Made with RiskLab. Methods: probability-impact matrix, expected monetary value, and Monte Carlo simulation with triangular cost distributions and independent risks. ' +
      (d.example ? 'Some levels and costs come from a template and are examples. ' : '') + 'The results cover only the risks listed.</p></footer>');
    return { ok: true, html: '<article class="report">' + parts.join('') + '</article>' };
  }

  function stepReport(d) {
    var b = reportBody(d);
    if (!b.ok) return b.html;
    return '<div class="btn-row report-actions"><button type="button" class="primary" data-act="report-download">Download report</button>' +
      '<button type="button" class="secondary" data-act="print">Print or save as PDF</button>' +
      '<button type="button" class="secondary" data-act="csv">Download register (CSV)</button>' +
      '<button type="button" class="secondary" data-act="export">Save register as a file</button></div>' +
      '<p class="small muted">The report is a web page you can open on any device, email or print. The CSV opens in Excel or Google Sheets. The register file opens again in RiskLab.</p>' +
      b.html;
  }

  var reportCss = null;
  function getReportCss() {
    if (reportCss) return Promise.resolve(reportCss);
    return fetch('css/report.css').then(function (r) { return r.text(); }).then(function (t) { reportCss = t; return t; });
  }

  // The register as a spreadsheet. Cells that start like a formula get a leading apostrophe.
  function csvText(d) {
    var t = analyse(d);
    function cell(v) {
      var s = v == null ? '' : String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    var head = ['ID', 'Risk', 'Category', 'Owner', 'Cause', 'Effect', 'Likelihood', 'Impact', 'Score', 'Rating', 'Strategy', 'Actions', 'Action cost',
      'Likelihood after', 'Impact after', 'Score after', 'Rating after', 'Expected loss now', 'Expected loss after'];
    var lines = [head.map(cell).join(',')];
    t.rows.forEach(function (x) {
      var r = x.r;
      lines.push([rcode(r), r.name, r.category, r.owner, r.cause, r.effect, r.L, r.I, x.sb, M.RATINGS[x.rb], stratName(r.strategy),
        r.actions.map(function (a) { return a.text + (a.owner ? ' (' + a.owner + ')' : ''); }).join('; '), Math.round(x.cost),
        r.rL, r.rI, x.sa, M.RATINGS[x.ra], Math.round(x.eb), Math.round(x.ea)].map(cell).join(','));
    });
    return '﻿' + lines.join('\r\n') + '\r\n';
  }

  // ---------- events ----------
  var pendingScroll = null;
  function afterRender() {
    if (!pendingScroll) return;
    var el = main.querySelector('[data-risk="' + pendingScroll + '"]');
    pendingScroll = null;
    if (el) { el.scrollIntoView({ block: 'start' }); var f = el.querySelector('input'); if (f) f.focus({ preventScroll: true }); }
  }

  main.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var act = t.getAttribute('data-act'), d = current.d;
    if (act === 'new') {
      var tpl = TEMPLATES.find(function (x) { return x.id === t.getAttribute('data-t'); }) || TEMPLATES[TEMPLATES.length - 1];
      var nd = fromTemplate(tpl);
      registers.push(nd); save();
      go('#/r/' + nd.id + '/' + (tpl.risks.length ? 'matrix' : 'risks'));
      return;
    }
    if (act === 'import') { document.getElementById('import-file').click(); return; }
    if (act === 'delete') {
      var dd = find(t.getAttribute('data-id'));
      if (dd && confirm('Delete “' + dd.title + '”? This cannot be undone. Save it as a file first if you may want it later.')) {
        registers = registers.filter(function (x) { return x.id !== dd.id; }); save();
        if (location.hash.indexOf('#/r/') === 0) go('#/'); else renderHome();
        toast('Register deleted.');
      }
      return;
    }
    if (!d) return;
    var id = t.getAttribute('data-id'), r = id ? findRisk(d, id) : null;
    if (act === 'export') {
      closeMenus();
      download(slug(d.title) + '.risklab.json', JSON.stringify({ app: 'RiskLab', format: 1, exported: new Date().toISOString(), register: d }, null, 2), 'application/json');
      toast('Register saved as a file.');
    } else if (act === 'csv') {
      closeMenus();
      download(slug(d.title) + '-register.csv', csvText(d), 'text/csv;charset=utf-8');
      toast('Register downloaded as a spreadsheet.');
    } else if (act === 'duplicate') {
      closeMenus();
      var copy = clean(JSON.parse(JSON.stringify(d)));
      copy.id = uid(); copy.title = (d.title + ' (copy)').slice(0, 120); copy.created = copy.updated = new Date().toISOString();
      registers.push(copy); save();
      go('#/r/' + copy.id + '/' + current.step);
      toast('Copy made.');
    } else if (act === 'hide-example') {
      d.settings.hideExample = true; touch(d); renderRegister(d, current.step);
    } else if (act === 'size') {
      var n = Number(t.getAttribute('data-n')), old = d.scale.size;
      if (n === old) return;
      var factor = d.scale.I[old - 1].hi / 5000000;
      d.scale = M.defaultScale(n, factor > 0 ? factor : 1);
      d.risks.forEach(function (x) {
        x.L = M.remapLevel(x.L, old, n); x.I = M.remapLevel(x.I, old, n);
        x.rL = M.remapLevel(x.rL, old, n); x.rI = M.remapLevel(x.rI, old, n);
      });
      touch(d); renderStep();
      toast('Scale set to ' + n + ' × ' + n + '. Check the level names and ranges.');
    } else if (act === 'risk-add') {
      var mid = Math.ceil(d.scale.size / 2);
      var nr = { id: uid(), code: d.nextCode++, name: 'New risk', category: '', owner: '', cause: '', effect: '', L: mid, I: mid, rL: mid, rI: mid, strategy: 'reduce', own: null, ownAfter: null, actions: [] };
      d.risks.push(nr); openRisks[nr.id] = true; touch(d); renderStep();
      var inp = main.querySelector('[data-risk="' + nr.id + '"] input');
      if (inp) { inp.focus(); inp.select(); inp.scrollIntoView({ block: 'center' }); }
    } else if (act === 'risk-del') {
      if (r && confirm('Remove ' + rcode(r) + ' “' + r.name + '” and its actions?')) {
        d.risks = d.risks.filter(function (x) { return x.id !== r.id; }); touch(d); renderStep();
        toast(rcode(r) + ' removed.');
      }
    } else if (act === 'goto-risk') {
      openRisks[id] = true; pendingScroll = id; go('#/r/' + d.id + '/risks');
    } else if (act === 'open-treat') {
      openRisks[id] = true; pendingScroll = id;
    } else if (act === 'strategy') {
      r.strategy = t.getAttribute('data-s'); touch(d);
      t.parentNode.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === t)); });
      var help = t.parentNode.nextElementSibling; if (help) help.textContent = STRATEGIES.filter(function (s) { return s[0] === r.strategy; })[0][2];
      refreshRiskBits(d, r);
    } else if (act === 'act-add') {
      var a = { id: uid(), text: '', owner: r.owner, cost: 0, due: '', status: 'planned' };
      r.actions.push(a); touch(d);
      var ul = t.parentNode.querySelector('.actions');
      ul.insertAdjacentHTML('beforeend', actionRow(r, a));
      ul.lastElementChild.querySelector('input').focus();
      if (r.actions.length >= MAX_ACTIONS) t.remove();
      refreshRiskBits(d, r);
    } else if (act === 'act-del') {
      var aid = t.getAttribute('data-aid');
      r.actions = r.actions.filter(function (x) { return x.id !== aid; }); touch(d);
      t.closest('li.action').remove();
      refreshRiskBits(d, r);
    } else if (act === 'reseed') {
      d.settings.seed = Math.floor(Math.random() * 4294967295); touch(d); refreshSim();
    } else if (act === 'report-download') {
      var b = reportBody(d);
      if (!b.ok) return;
      getReportCss().then(function (css) {
        var doc = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(d.title) + ' · RiskLab report</title><style>body{margin:0;padding:16px 0;background:#f0f2f5}' + css + '</style></head><body>' + b.html + '</body></html>';
        download(slug(d.title) + '-risk-report.html', doc, 'text/html');
        toast('Report downloaded.');
      }).catch(function () { toast('The report could not be made offline. Try again online once.'); });
    } else if (act === 'print') {
      window.print();
    }
  });

  main.addEventListener('toggle', function (e) {
    var el = e.target;
    if (el.matches && el.matches('details.risk')) openRisks[el.getAttribute('data-risk')] = el.open;
  }, true);

  function closeMenus() { main.querySelectorAll('details.menu[open]').forEach(function (m) { m.open = false; }); }
  document.addEventListener('click', function (e) { if (!e.target.closest('details.menu')) closeMenus(); });

  // Update the parts of the page that show a risk's figures, without redrawing what is being typed in.
  function refreshRiskBits(d, r) {
    var x = riskFigures(d, r);
    var s1 = main.querySelector('[data-sum="' + r.id + '"]'); if (s1) s1.innerHTML = riskSummary(d, r);
    var s2 = main.querySelector('[data-tsum="' + r.id + '"]'); if (s2) s2.innerHTML = treatSummary(d, x);
    var v = main.querySelector('[data-val="' + r.id + '"]'); if (v) v.textContent = valueText(d, x);
    ['own', 'ownAfter'].forEach(function (key) {
      var line = main.querySelector('[data-emv="' + r.id + key + '"]');
      if (!line) return;
      var n = M.numbers(r, d.scale, key === 'ownAfter');
      line.textContent = emvLine(d, n);
      if (!r[key]) main.querySelectorAll('[data-f="own"][data-id="' + r.id + '"][data-w="' + key + '"]').forEach(function (inp) { inp.value = niceNum(n[inp.getAttribute('data-k')]); });
    });
    if (current.step === 'treatment') {
      var t = analyse(d);
      var h = document.getElementById('treat-head'); if (h) h.textContent = treatHeadline(d, t);
      var tl = document.getElementById('treat-tiles'); if (tl) tl.innerHTML = treatTiles(d, t);
      var p = document.getElementById('plan'); if (p) p.innerHTML = planTable(d);
    }
  }

  var simTimer = null;
  function refreshSim() {
    clearTimeout(simTimer);
    simTimer = setTimeout(function () {
      var out = document.getElementById('sim-out'), d = current.d;
      if (out && d && d.risks.length) out.innerHTML = simHtml(d, false);
    }, 250);
  }

  function setBad(t, bad) { t.classList.toggle('bad', !!bad); }

  main.addEventListener('input', function (e) {
    var t = e.target, f = t.getAttribute && t.getAttribute('data-f'), d = current.d;
    if (!f || !d) return;
    var id = t.getAttribute('data-id'), k = t.getAttribute('data-k'), r = id ? findRisk(d, id) : null;
    if (f === 'title') { d.title = t.value.slice(0, 120) || 'Untitled register'; document.title = d.title + ' · RiskLab'; touch(d); }
    else if (f === 'period') { d.period = t.value.slice(0, 60) || 'the next 12 months'; touch(d); }
    else if (f === 'currency') { d.currency = t.value.slice(0, 4) || '₹'; touch(d); }
    else if (f === 'lvl') {
      var axis = t.getAttribute('data-axis'), i = Number(t.getAttribute('data-i')), lv = d.scale[axis][i];
      if (k === 'label') { lv.label = t.value.slice(0, 30) || String(i + 1); touch(d); return; }
      var v = parseNum(t.value), okv = v !== null && !isNaN(v) && v >= 0 && (axis === 'I' || v <= 100);
      if (okv) {
        var trial = Object.assign({}, lv); trial[k] = v;
        okv = axis === 'L' ? trial.pLo <= trial.pHi : trial.lo <= trial.hi;
        if (okv) { lv[k] = v; touch(d); }
      }
      setBad(t, !okv);
      if (okv) { var other = t.closest('tr').querySelectorAll('.num-in'); other.forEach(function (o) { if (o !== t) setBad(o, false); }); }
    } else if (f === 'th') {
      var tv = parseNum(t.value), th = Object.assign({}, d.scale.th);
      th[k] = Math.round(tv);
      var good = tv !== null && !isNaN(tv) && th.medium >= 2 && th.medium < th.high && th.high < th.extreme && th.extreme <= d.scale.size * d.scale.size + 1;
      setBad(t, !good);
      if (good) {
        d.scale.th = th; touch(d);
        main.querySelectorAll('[data-f="th"]').forEach(function (o) { setBad(o, false); });
        var pv = document.getElementById('th-preview'); if (pv) pv.innerHTML = scoreGrid(d);
      }
    } else if (f === 'risk' && r && ['name', 'category', 'owner', 'cause', 'effect'].indexOf(k) >= 0) {
      r[k] = t.value.slice(0, k === 'name' ? 100 : k === 'cause' || k === 'effect' ? 200 : k === 'owner' ? 60 : 40);
      if (k === 'name' && !r.name.trim()) r.name = 'Risk';
      touch(d); refreshRiskBits(d, r);
    } else if (f === 'own' && r) {
      var w = t.getAttribute('data-w'), o = r[w];
      if (!o) return;
      var ov = parseNum(t.value), okk = ov !== null && !isNaN(ov) && ov >= 0 && (k.charAt(0) !== 'p' || ov <= 100);
      if (okk) { var tr = Object.assign({}, o); tr[k] = ov; okk = tr.pLo <= tr.pHi && tr.lo <= tr.mode && tr.mode <= tr.hi; if (okk) { o[k] = ov; touch(d); } }
      setBad(t, !okk);
      if (okk) main.querySelectorAll('[data-f="own"][data-id="' + r.id + '"][data-w="' + w + '"]').forEach(function (x) { setBad(x, false); });
      refreshRiskBits(d, r);
    } else if (f === 'act' && r) {
      var a = r.actions.find(function (x) { return x.id === t.getAttribute('data-aid'); });
      if (!a) return;
      if (k === 'cost') {
        var cv = parseNum(t.value), okc = cv === null || (!isNaN(cv) && cv >= 0);
        setBad(t, !okc);
        if (okc) { a.cost = cv || 0; touch(d); refreshRiskBits(d, r); }
      } else if (k === 'text' || k === 'owner') { a[k] = t.value.slice(0, k === 'text' ? 160 : 60); touch(d); refreshRiskBits(d, r); }
    } else if (f === 'budget') {
      var bv = parseNum(t.value), okb = bv === null || (!isNaN(bv) && bv >= 0);
      setBad(t, !okb);
      if (okb) { d.settings.budget = bv; touch(d); refreshSim(); }
    }
  });

  main.addEventListener('change', function (e) {
    var t = e.target, f = t.getAttribute && t.getAttribute('data-f'), d = current.d;
    if (!f || !d) return;
    var id = t.getAttribute('data-id'), k = t.getAttribute('data-k'), r = id ? findRisk(d, id) : null;
    if (f === 'risk' && r && ['L', 'I', 'rL', 'rI'].indexOf(k) >= 0) {
      var v = Number(t.value), before = r[k];
      // A risk with no actions moves its residual level along with it.
      if ((k === 'L' || k === 'I') && !r.actions.length && r['r' + k] === before) r['r' + k] = v;
      r[k] = v; touch(d); refreshRiskBits(d, r);
    } else if (f === 'own-on' && r) {
      var w = t.getAttribute('data-w');
      if (t.checked) { var n = M.numbers(r, d.scale, w === 'ownAfter'); r[w] = { pLo: n.pLo, pHi: n.pHi, lo: n.lo, mode: n.mode, hi: n.hi }; }
      else r[w] = null;
      main.querySelectorAll('[data-f="own"][data-id="' + r.id + '"][data-w="' + w + '"]').forEach(function (x) { x.disabled = !t.checked; setBad(x, false); });
      touch(d); refreshRiskBits(d, r);
    } else if (f === 'act' && r && (k === 'due' || k === 'status')) {
      var a = r.actions.find(function (x) { return x.id === t.getAttribute('data-aid'); });
      if (a) { a[k] = k === 'due' ? (/^\d{4}-\d{2}-\d{2}$/.test(t.value) ? t.value : '') : t.value; touch(d); refreshRiskBits(d, r); }
    } else if (f === 'appetite') { d.appetite = Number(t.value); touch(d); }
    else if (f === 'runs') { d.settings.runs = Number(t.value); touch(d); refreshSim(); }
    else if (f === 'conf') { d.settings.conf = Number(t.value); touch(d); refreshSim(); }
    else if (f === 'risk' && r && k === 'name' && !t.value.trim()) { t.value = 'Risk'; }
  });

  // Open a register file.
  document.getElementById('import-file').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 3000000) { toast('That file is too large to be a register file.'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        var d = clean(data && data.register ? data.register : data);
        if (!d) throw new Error('bad');
        if (find(d.id)) d.id = uid();
        registers.push(d); save();
        toast('Opened “' + d.title + '”.');
        go('#/r/' + d.id + '/' + (d.risks.length ? 'matrix' : 'risks'));
      } catch (err) { toast('That file is not a RiskLab register.'); }
    };
    reader.readAsText(file);
  });

  // ---------- theme ----------
  var themeBtn = document.getElementById('theme');
  function applyTheme(t) {
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
    else document.documentElement.removeAttribute('data-theme');
    themeBtn.textContent = t === 'light' ? 'Light' : t === 'dark' ? 'Dark' : 'Auto';
    themeBtn.setAttribute('aria-label', 'Theme: ' + themeBtn.textContent + '. Change theme');
  }
  themeBtn.addEventListener('click', function () {
    var cur = localStorage.getItem('rl-theme') || 'auto';
    var next = cur === 'auto' ? 'light' : cur === 'light' ? 'dark' : 'auto';
    try { localStorage.setItem('rl-theme', next); } catch (e) {}
    applyTheme(next);
  });
  applyTheme(localStorage.getItem('rl-theme') || 'auto');

  // ---------- install ----------
  var installPrompt = null;
  var workerReady = !('serviceWorker' in navigator);
  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function isInstalled() {
    return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  }
  function refreshInstall() {
    var can = !isInstalled() && ((installPrompt !== null && workerReady) || isIOS);
    var banner = document.getElementById('install-banner'), top = document.getElementById('install-top');
    if (banner) banner.hidden = !can;
    if (top) top.hidden = !can || !!banner;
  }
  function startInstall() {
    if (installPrompt) {
      var p = installPrompt;
      p.prompt();
      p.userChoice.then(function (c) { if (c && c.outcome === 'accepted') installPrompt = null; refreshInstall(); });
      return;
    }
    if (isIOS) {
      var dlg = document.getElementById('ios-install');
      if (dlg && dlg.showModal) dlg.showModal(); else alert('To install: tap Share, then Add to Home Screen.');
    }
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installPrompt = e; refreshInstall(); });
  window.addEventListener('appinstalled', function () { installPrompt = null; refreshInstall(); });
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t && (t.id === 'install-main' || t.id === 'install-top')) startInstall();
  });
  window.addEventListener('hashchange', function () { refreshInstall(); });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
    navigator.serviceWorker.ready.then(function () { workerReady = true; refreshInstall(); });
  }

  // Redraw charts when the screen width crosses the phone size.
  var wasNarrow = isNarrow();
  window.addEventListener('resize', function () {
    if (isNarrow() !== wasNarrow) { wasNarrow = isNarrow(); if (current.d && (current.step === 'simulation' || current.step === 'matrix')) renderStep(); }
  });

  window.addEventListener('hashchange', function () { route(); afterRender(); });
  route();
})();
