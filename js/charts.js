/* JB Risk charts: small SVG builders that return markup (no chart library).
   Before is drawn in the "before" colour and after in the "after" colour (see app.css). */
(function (root) {
  'use strict';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function f1(v) { return (Math.round(v * 10) / 10).toFixed(1); }

  // Round a top value up to a tidy number for an axis.
  function niceTop(v) {
    if (!(v > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
    var steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    for (var i = 0; i < steps.length; i++) if (steps[i] >= m - 1e-9) return steps[i] * p;
    return 10 * p;
  }

  function frame(o) {
    var narrow = !!o.narrow;
    var W = narrow ? 360 : 640, H = narrow ? 250 : 290, L = narrow ? 52 : 62, R = 14, T = 14, B = 42;
    return { W: W, H: H, L: L, R: R, T: T, B: B, pw: W - L - R, ph: H - T - B, narrow: narrow };
  }

  function xAxis(out, fr, top, money, title) {
    var n = fr.narrow ? 4 : 5;
    for (var i = 0; i <= n; i++) {
      var x = fr.L + fr.pw * i / n;
      out.push('<text class="tick" x="' + f1(x) + '" y="' + (fr.H - fr.B + 16) + '" text-anchor="middle">' + esc(money(top * i / n)) + '</text>');
    }
    out.push('<text class="axis-title" x="' + f1(fr.L + fr.pw / 2) + '" y="' + (fr.H - 6) + '" text-anchor="middle">' + esc(title) + '</text>');
  }

  function marker(out, fr, x, label, cls) {
    out.push('<line class="mark ' + (cls || '') + '" x1="' + f1(x) + '" x2="' + f1(x) + '" y1="' + fr.T + '" y2="' + (fr.T + fr.ph) + '"/>');
    var anchor = x > fr.L + fr.pw * 0.75 ? 'end' : 'start', dx = anchor === 'end' ? -4 : 4;
    out.push('<text class="tick strong" x="' + f1(x + dx) + '" y="' + (fr.T + 11) + '" text-anchor="' + anchor + '">' + esc(label) + '</text>');
  }

  // Histogram of total loss. series: [{cls, counts}], all with the same bins from 0 to top.
  function histogram(series, top, runs, money, opts) {
    opts = opts || {};
    var fr = frame(opts), bins = series[0].counts.length, maxc = 0;
    series.forEach(function (s) { s.counts.forEach(function (c) { maxc = Math.max(maxc, c / runs); }); });
    var yTop = niceTop(maxc);
    var out = ['<svg class="chart" viewBox="0 0 ' + fr.W + ' ' + fr.H + '" role="img" aria-label="' + esc(opts.label || 'How often each total loss came up') + '">'];
    for (var t = 0; t <= 4; t++) {
      var v = yTop * t / 4, y = fr.T + fr.ph * (1 - t / 4);
      out.push('<line class="grid" x1="' + fr.L + '" x2="' + (fr.W - fr.R) + '" y1="' + f1(y) + '" y2="' + f1(y) + '"/>');
      out.push('<text class="tick" x="' + (fr.L - 6) + '" y="' + f1(y + 4) + '" text-anchor="end">' + Math.round(v * 1000) / 10 + '%</text>');
    }
    var bw = fr.pw / bins;
    series.forEach(function (s) {
      out.push('<g class="' + s.cls + '">');
      s.counts.forEach(function (c, i) {
        var h = (c / runs) / yTop * fr.ph;
        if (h <= 0) return;
        out.push('<rect class="hbar" x="' + f1(fr.L + i * bw + 0.5) + '" y="' + f1(fr.T + fr.ph - h) + '" width="' + f1(Math.max(0.5, bw - 1)) + '" height="' + f1(h) + '"><title>' +
          esc((s.name ? s.name + ': ' : '') + money(top * i / bins) + ' to ' + money(top * (i + 1) / bins) + ', ' + (Math.round(c / runs * 1000) / 10) + '% of runs') + '</title></rect>');
      });
      out.push('</g>');
    });
    (opts.marks || []).forEach(function (m) { if (m.x >= 0 && m.x <= top) marker(out, fr, fr.L + m.x / top * fr.pw, m.label, m.cls); });
    xAxis(out, fr, top, money, opts.xTitle || 'Total loss');
    out.push('</svg>');
    return out.join('');
  }

  // Loss exceedance curve: chance that the total loss is above x. series: [{cls, name, pts: [[x, p]]}]
  function exceedance(series, top, money, opts) {
    opts = opts || {};
    var fr = frame(opts);
    function X(x) { return fr.L + x / top * fr.pw; }
    function Y(p) { return fr.T + (1 - p) * fr.ph; }
    var out = ['<svg class="chart" viewBox="0 0 ' + fr.W + ' ' + fr.H + '" role="img" aria-label="' + esc(opts.label || 'Chance that total loss is above each amount') + '">'];
    for (var t = 0; t <= 4; t++) {
      var y = Y(t / 4);
      out.push('<line class="grid" x1="' + fr.L + '" x2="' + (fr.W - fr.R) + '" y1="' + f1(y) + '" y2="' + f1(y) + '"/>');
      out.push('<text class="tick" x="' + (fr.L - 6) + '" y="' + f1(y + 4) + '" text-anchor="end">' + (t * 25) + '%</text>');
    }
    series.forEach(function (s) {
      var d = s.pts.map(function (p, k) { return (k ? 'L' : 'M') + f1(X(p[0])) + ' ' + f1(Y(p[1])); }).join(' ');
      out.push('<path class="curve ' + s.cls + '" d="' + d + '"><title>' + esc(s.name || '') + '</title></path>');
    });
    (opts.marks || []).forEach(function (m) { if (m.x >= 0 && m.x <= top) marker(out, fr, X(m.x), m.label, m.cls); });
    xAxis(out, fr, top, money, opts.xTitle || 'Total loss');
    out.push('</svg>');
    return out.join('');
  }

  root.RLCharts = { histogram: histogram, exceedance: exceedance, niceTop: niceTop, esc: esc };
})(typeof self !== 'undefined' ? self : this);
