/* JB Risk risk methods.
   Pure maths, no page code, so it can be tested on its own with Node.
   A scale has `size` levels of likelihood (L) and impact (I), numbered 1..size.
   Each likelihood level has a probability band in percent (pLo..pHi) for the time span.
   Each impact level has a cost band (lo..hi) in money.
   Risk score = likelihood level x impact level. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RLMethods = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RATINGS = ['', 'Low', 'Medium', 'High', 'Extreme'];

  // Default scales. money multiplies the cost bands (1 = the bands below, in rupees).
  var DEFAULTS = {
    3: {
      L: [['Unlikely', 0, 30], ['Possible', 30, 60], ['Likely', 60, 100]],
      I: [['Minor', 0, 50000], ['Moderate', 50000, 500000], ['Major', 500000, 5000000]],
      th: { medium: 3, high: 6, extreme: 9 }
    },
    4: {
      L: [['Unlikely', 0, 20], ['Possible', 20, 50], ['Likely', 50, 80], ['Almost certain', 80, 100]],
      I: [['Minor', 0, 50000], ['Moderate', 50000, 200000], ['Major', 200000, 1000000], ['Severe', 1000000, 5000000]],
      th: { medium: 4, high: 8, extreme: 12 }
    },
    5: {
      L: [['Rare', 0, 10], ['Unlikely', 10, 30], ['Possible', 30, 50], ['Likely', 50, 80], ['Almost certain', 80, 100]],
      I: [['Negligible', 0, 10000], ['Minor', 10000, 50000], ['Moderate', 50000, 200000], ['Major', 200000, 1000000], ['Severe', 1000000, 5000000]],
      th: { medium: 5, high: 10, extreme: 17 }
    }
  };

  function defaultScale(size, money) {
    var d = DEFAULTS[size] || DEFAULTS[5], f = money || 1;
    return {
      size: d.L.length,
      L: d.L.map(function (x) { return { label: x[0], pLo: x[1], pHi: x[2] }; }),
      I: d.I.map(function (x) { return { label: x[0], lo: x[1] * f, hi: x[2] * f }; }),
      th: { medium: d.th.medium, high: d.th.high, extreme: d.th.extreme }
    };
  }

  // Move a level from one scale size to another, keeping its place on the scale.
  function remapLevel(v, from, to) {
    if (from === to || from < 2) return Math.max(1, Math.min(to, v));
    return Math.max(1, Math.min(to, Math.round((v - 1) * (to - 1) / (from - 1)) + 1));
  }

  function score(L, I) { return L * I; }

  // 1 Low, 2 Medium, 3 High, 4 Extreme.
  function rating(s, th) {
    if (s >= th.extreme) return 4;
    if (s >= th.high) return 3;
    if (s >= th.medium) return 2;
    return 1;
  }

  // Simulation numbers for one risk, before (after = false) or after the actions.
  // Own estimates on the risk win over the scale's bands.
  function numbers(risk, scale, after) {
    var L = after ? risk.rL : risk.L, I = after ? risk.rI : risk.I;
    var own = after ? risk.ownAfter : risk.own;
    var lb = scale.L[L - 1], ib = scale.I[I - 1];
    var n = { pLo: lb.pLo, pHi: lb.pHi, lo: ib.lo, mode: (ib.lo + ib.hi) / 2, hi: ib.hi, own: false };
    if (own && isFinite(own.pLo) && isFinite(own.pHi) && isFinite(own.lo) && isFinite(own.mode) && isFinite(own.hi)) {
      n = { pLo: own.pLo, pHi: own.pHi, lo: own.lo, mode: own.mode, hi: own.hi, own: true };
    }
    // keep the numbers in order
    n.pLo = Math.max(0, Math.min(100, n.pLo)); n.pHi = Math.max(n.pLo, Math.min(100, n.pHi));
    n.lo = Math.max(0, n.lo); n.hi = Math.max(n.lo, n.hi); n.mode = Math.max(n.lo, Math.min(n.hi, n.mode));
    return n;
  }

  // Mean chance of the risk happening (0..1) and mean cost if it does.
  function meanP(n) { return (n.pLo + n.pHi) / 200; }
  function meanLoss(n) { return (n.lo + n.mode + n.hi) / 3; }
  // Expected monetary value: chance x average cost.
  function emv(n) { return meanP(n) * meanLoss(n); }

  // ---------- random numbers ----------
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Triangular distribution by inverse transform: u in [0,1) gives a value from lo to hi, most often near mode.
  function triangular(u, lo, mode, hi) {
    if (hi - lo <= 0) return lo;
    var fc = (mode - lo) / (hi - lo);
    if (u < fc) return lo + Math.sqrt(u * (hi - lo) * (mode - lo));
    return hi - Math.sqrt((1 - u) * (hi - lo) * (hi - mode));
  }

  function percentile(sorted, p) {
    if (!sorted.length) return NaN;
    var idx = p * (sorted.length - 1), lo = Math.floor(idx), hi = Math.ceil(idx);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
  }

  // Monte Carlo of total loss over the time span.
  // list: simulation numbers for each risk. Each run, every risk gets three random numbers:
  // its chance (uniform in its band), whether it happens, and its cost (triangular).
  // The same seed gives the same draws, so before and after runs use the same random numbers.
  function simulate(list, runs, seed) {
    var rnd = mulberry32(seed || 1), n = list.length;
    var totals = new Float64Array(runs), per = new Float64Array(runs * n), hits = new Array(n).fill(0);
    for (var r = 0; r < runs; r++) {
      var tot = 0;
      for (var k = 0; k < n; k++) {
        var x = list[k], u1 = rnd(), u2 = rnd(), u3 = rnd();
        var p = (x.pLo + (x.pHi - x.pLo) * u1) / 100, loss = 0;
        if (u2 < p) { loss = triangular(u3, x.lo, x.mode, x.hi); hits[k]++; }
        per[r * n + k] = loss;
        tot += loss;
      }
      totals[r] = tot;
    }
    var sorted = Array.prototype.slice.call(totals).sort(function (a, b) { return a - b; });
    var mean = 0, zero = 0;
    for (var i = 0; i < runs; i++) { mean += totals[i]; if (totals[i] <= 0) zero++; }
    mean /= runs;
    var v = 0;
    for (var j = 0; j < runs; j++) v += (totals[j] - mean) * (totals[j] - mean);
    var meanPer = new Array(n).fill(0);
    for (var r2 = 0; r2 < runs; r2++) for (var k2 = 0; k2 < n; k2++) meanPer[k2] += per[r2 * n + k2];
    meanPer = meanPer.map(function (s) { return s / runs; });
    return {
      runs: runs, n: n, totals: totals, sorted: sorted, per: per, mean: mean,
      sd: runs > 1 ? Math.sqrt(v / (runs - 1)) : 0, pZero: zero / runs,
      hitRate: hits.map(function (h) { return h / runs; }), meanPer: meanPer,
      min: sorted[0], max: sorted[runs - 1],
      pct: function (p) { return percentile(sorted, p); }
    };
  }

  // Chance that the total loss is above x.
  function exceed(sim, x) {
    var s = sim.sorted, lo = 0, hi = s.length;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (s[mid] > x) hi = mid; else lo = mid + 1; }
    return (s.length - lo) / s.length;
  }

  // Each risk's share of the loss in the worst runs (total at or above the given percentile).
  function tailShare(sim, p) {
    var cut = sim.pct(p), n = sim.n, sums = new Array(n).fill(0), all = 0, cnt = 0;
    for (var r = 0; r < sim.runs; r++) {
      if (sim.totals[r] < cut || sim.totals[r] <= 0) continue;
      cnt++;
      for (var k = 0; k < n; k++) { sums[k] += sim.per[r * n + k]; all += sim.per[r * n + k]; }
    }
    return { cut: cut, runs: cnt, share: sums.map(function (s) { return all > 0 ? s / all : 0; }) };
  }

  // Counts for a histogram of totals, with bins from 0 to top. Totals above top are counted in `over`.
  function histogram(sim, bins, top) {
    var counts = new Array(bins).fill(0), w = top / bins, over = 0;
    for (var i = 0; i < sim.runs; i++) {
      var b = w > 0 ? Math.floor(sim.totals[i] / w) : 0;
      if (sim.totals[i] === top) b = bins - 1;
      if (b >= bins) { over++; continue; }
      counts[b]++;
    }
    return { counts: counts, width: w, top: top, over: over };
  }

  // Loss exceedance curve: points (x, chance total > x).
  function exceedanceCurve(sim, top, points) {
    var out = [];
    for (var i = 0; i <= points; i++) { var x = top * i / points; out.push([x, exceed(sim, x)]); }
    return out;
  }

  // Return on mitigation: what the actions save in expected loss for what they cost.
  function mitigationValue(emvBefore, emvAfter, cost) {
    var saved = emvBefore - emvAfter;
    return { saved: saved, cost: cost, net: saved - cost, ratio: cost > 0 ? saved / cost : (saved > 0 ? Infinity : 0) };
  }

  return {
    RATINGS: RATINGS, defaultScale: defaultScale, remapLevel: remapLevel, score: score, rating: rating,
    numbers: numbers, meanP: meanP, meanLoss: meanLoss, emv: emv,
    mulberry32: mulberry32, triangular: triangular, percentile: percentile,
    simulate: simulate, exceed: exceed, tailShare: tailShare, histogram: histogram,
    exceedanceCurve: exceedanceCurve, mitigationValue: mitigationValue
  };
});
