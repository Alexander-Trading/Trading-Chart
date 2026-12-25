/* Chartwerk – Indikator-Katalog und Berechnungen (rein rechnerisch, ohne Oberfläche) */
const CWI = (() => {
const blank = n => new Array(n).fill(null);
// Wendet fn auf den Teil ab dem ersten gültigen Wert an (für verkettete Indikatoren).
function from1(v, fn) {
  const s = v.findIndex(x => x != null && isFinite(x)), o = blank(v.length);
  if (s < 0) return o;
  const r = fn(v.slice(s));
  for (let i = 0; i < r.length; i++) o[s + i] = r[i] == null || !isFinite(r[i]) ? null : r[i];
  return o;
}
function smaR(x, n) {
  const o = blank(x.length); let s = 0;
  for (let i = 0; i < x.length; i++) { s += x[i]; if (i >= n) s -= x[i - n]; if (i >= n - 1) o[i] = s / n; }
  return o;
}
function emaR(x, n, k = 2 / (n + 1)) {
  const o = blank(x.length); if (x.length < n) return o;
  let s = 0; for (let i = 0; i < n; i++) s += x[i];
  let e = s / n; o[n - 1] = e;
  for (let i = n; i < x.length; i++) { e = x[i] * k + e * (1 - k); o[i] = e; }
  return o;
}
function wmaR(x, n) {
  const o = blank(x.length), den = n * (n + 1) / 2;
  for (let i = n - 1; i < x.length; i++) { let s = 0; for (let j = 0; j < n; j++) s += x[i - j] * (n - j); o[i] = s / den; }
  return o;
}
function sumR(x, n) {
  const o = blank(x.length); let s = 0;
  for (let i = 0; i < x.length; i++) { s += x[i]; if (i >= n) s -= x[i - n]; if (i >= n - 1) o[i] = s; }
  return o;
}
function stdevR(x, n) {
  const o = blank(x.length);
  for (let i = n - 1; i < x.length; i++) {
    let m = 0; for (let j = i - n + 1; j <= i; j++) m += x[j]; m /= n;
    let s = 0; for (let j = i - n + 1; j <= i; j++) s += (x[j] - m) ** 2;
    o[i] = Math.sqrt(s / n);
  }
  return o;
}
function linregR(x, n) {
  const o = blank(x.length), sx = n * (n - 1) / 2, sxx = (n - 1) * n * (2 * n - 1) / 6, d = n * sxx - sx * sx;
  for (let i = n - 1; i < x.length; i++) {
    let sy = 0, sxy = 0; for (let j = 0; j < n; j++) { const y = x[i - n + 1 + j]; sy += y; sxy += j * y; }
    const b = (n * sxy - sx * sy) / d, a = (sy - b * sx) / n; o[i] = a + b * (n - 1);
  }
  return o;
}
const sma = (v, n) => from1(v, x => smaR(x, n));
const ema = (v, n) => from1(v, x => emaR(x, n));
const rma = (v, n) => from1(v, x => emaR(x, n, 1 / n));
const wma = (v, n) => from1(v, x => wmaR(x, n));
const sum = (v, n) => from1(v, x => sumR(x, n));
const stdev = (v, n) => from1(v, x => stdevR(x, n));
const linreg = (v, n) => from1(v, x => linregR(x, n));
function highest(v, n) { const o = blank(v.length); for (let i = n - 1; i < v.length; i++) { let m = -Infinity; for (let j = i - n + 1; j <= i; j++) if (v[j] > m) m = v[j]; o[i] = m; } return o; }
function lowest(v, n) { const o = blank(v.length); for (let i = n - 1; i < v.length; i++) { let m = Infinity; for (let j = i - n + 1; j <= i; j++) if (v[j] < m) m = v[j]; o[i] = m; } return o; }
const op = (a, b, f) => a.map((x, i) => x == null || b[i] == null ? null : f(x, b[i]));
const map = (a, f) => a.map((x, i) => x == null ? null : f(x, i));
const change = (v, n = 1) => v.map((x, i) => i >= n && x != null && v[i - n] != null ? x - v[i - n] : null);
const shiftBack = (v, n) => v.map((_, i) => i >= n ? v[i - n] : null); // Wert von vor n Kerzen
function trueRange(B) { return B.map((b, i) => i ? Math.max(b.high - b.low, Math.abs(b.high - B[i - 1].close), Math.abs(b.low - B[i - 1].close)) : b.high - b.low); }
const SRCS = [['close', 'Schluss'], ['open', 'Eröffnung'], ['high', 'Hoch'], ['low', 'Tief'], ['hl2', '(H+T)/2'], ['hlc3', '(H+T+S)/3'], ['ohlc4', '(E+H+T+S)/4']];
function src(B, s) {
  switch (s) {
    case 'open': return B.map(b => b.open);
    case 'high': return B.map(b => b.high);
    case 'low': return B.map(b => b.low);
    case 'hl2': return B.map(b => (b.high + b.low) / 2);
    case 'hlc3': return B.map(b => (b.high + b.low + b.close) / 3);
    case 'ohlc4': return B.map(b => (b.open + b.high + b.low + b.close) / 4);
  }
  return B.map(b => b.close);
}
function maType(t, v, n) { return t === 'EMA' ? ema(v, n) : t === 'WMA' ? wma(v, n) : t === 'RMA' ? rma(v, n) : sma(v, n); }

/* ---------- Einzelne Indikator-Berechnungen ---------- */
function hma(v, n) { const h = Math.max(1, Math.round(n / 2)), s = Math.max(1, Math.round(Math.sqrt(n))); return wma(op(map(wma(v, h), x => 2 * x), wma(v, n), (a, b) => a - b), s); }
function vwma(B, v, n) { const pv = sum(v.map((x, i) => x * B[i].volume), n), vv = sum(B.map(b => b.volume), n); return op(pv, vv, (a, b) => b ? a / b : null); }
function dema(v, n) { const e1 = ema(v, n), e2 = ema(e1, n); return op(e1, e2, (a, b) => 2 * a - b); }
function tema(v, n) { const e1 = ema(v, n), e2 = ema(e1, n), e3 = ema(e2, n); return e1.map((a, i) => a == null || e2[i] == null || e3[i] == null ? null : 3 * a - 3 * e2[i] + e3[i]); }
function bb(v, n, k) { const m = sma(v, n), sd = stdev(v, n); return { m, u: op(m, sd, (a, b) => a + k * b), d: op(m, sd, (a, b) => a - k * b) }; }
function rsi(v, n) {
  const ch = change(v), up = rma(map(ch, x => Math.max(x, 0)), n), dn = rma(map(ch, x => Math.max(-x, 0)), n);
  return op(up, dn, (a, b) => b === 0 ? 100 : a === 0 ? 0 : 100 - 100 / (1 + a / b));
}
function stochK(B, n, hv, lv, cv) {
  const hh = highest(hv, n), ll = lowest(lv, n);
  return cv.map((c, i) => c == null || hh[i] == null || ll[i] == null ? null : hh[i] === ll[i] ? 50 : 100 * (c - ll[i]) / (hh[i] - ll[i]));
}
function stochOf(v, n) { // Stochastik einer Reihe mit Lücken am Anfang
  return from1(v, x => { const hh = highest(x, n), ll = lowest(x, n); return x.map((c, i) => hh[i] == null ? null : hh[i] === ll[i] ? 50 : 100 * (c - ll[i]) / (hh[i] - ll[i])); });
}
function dmi(B, n, sm) {
  const up = B.map((b, i) => i ? b.high - B[i - 1].high : null), dn = B.map((b, i) => i ? B[i - 1].low - b.low : null);
  const pdm = up.map((u, i) => u == null ? null : u > dn[i] && u > 0 ? u : 0), mdm = dn.map((d, i) => d == null ? null : d > up[i] && d > 0 ? d : 0);
  const tr = rma(trueRange(B).map((x, i) => i ? x : null), n);
  const pdi = op(rma(pdm, n), tr, (a, b) => b ? 100 * a / b : 0), mdi = op(rma(mdm, n), tr, (a, b) => b ? 100 * a / b : 0);
  const dx = op(pdi, mdi, (a, b) => a + b === 0 ? 0 : 100 * Math.abs(a - b) / (a + b));
  return { p: pdi, m: mdi, a: rma(dx, sm) };
}
function supertrend(B, n, f) {
  const atr = rma(trueRange(B), n), o = { u: blank(B.length), d: blank(B.length) };
  let fu = null, fl = null, dir = 1;
  for (let i = 0; i < B.length; i++) {
    if (atr[i] == null) continue;
    const hl = (B[i].high + B[i].low) / 2, bu = hl + f * atr[i], bl = hl - f * atr[i], pc = i ? B[i - 1].close : B[i].close;
    const nu = fu == null || bu < fu || pc > fu ? bu : fu, nl = fl == null || bl > fl || pc < fl ? bl : fl;
    if (fu != null) dir = dir === -1 && B[i].close > fu ? 1 : dir === 1 && B[i].close < fl ? -1 : dir;
    fu = nu; fl = nl;
    if (dir === 1) o.u[i] = fl; else o.d[i] = fu;
  }
  return o;
}
function psar(B, start, inc, max) {
  const o = blank(B.length); if (B.length < 2) return o;
  let up = B[1].close >= B[0].close, sar = up ? B[0].low : B[0].high, ep = up ? B[0].high : B[0].low, af = start;
  for (let i = 1; i < B.length; i++) {
    sar = sar + af * (ep - sar);
    if (up) {
      sar = Math.min(sar, B[i - 1].low, i > 1 ? B[i - 2].low : B[i - 1].low);
      if (B[i].low < sar) { up = false; sar = ep; ep = B[i].low; af = start; }
      else if (B[i].high > ep) { ep = B[i].high; af = Math.min(af + inc, max); }
    } else {
      sar = Math.max(sar, B[i - 1].high, i > 1 ? B[i - 2].high : B[i - 1].high);
      if (B[i].high > sar) { up = true; sar = ep; ep = B[i].high; af = start; }
      else if (B[i].low < ep) { ep = B[i].low; af = Math.min(af + inc, max); }
    }
    o[i] = sar;
  }
  return o;
}
function ichimoku(B, p) {
  const hv = B.map(b => b.high), lv = B.map(b => b.low), mid = n => op(highest(hv, n), lowest(lv, n), (a, b) => (a + b) / 2);
  const conv = mid(p.c), base = mid(p.b);
  return { cv: conv, bs: base, sa: op(conv, base, (a, b) => (a + b) / 2), sb: mid(p.s), lg: B.map(b => b.close) };
}
function vwap(B) {
  const o = blank(B.length); let day = null, pv = 0, vv = 0;
  for (let i = 0; i < B.length; i++) {
    const d = Math.floor(B[i].t0 / 864e5); if (d !== day) { day = d; pv = 0; vv = 0; }
    const tp = (B[i].high + B[i].low + B[i].close) / 3; pv += tp * B[i].volume; vv += B[i].volume; o[i] = vv ? pv / vv : tp;
  }
  return o;
}
function mfm(b) { return b.high === b.low ? 0 : ((b.close - b.low) - (b.high - b.close)) / (b.high - b.low); }
function obv(B) { let s = 0; return B.map((b, i) => { if (i) s += b.close > B[i - 1].close ? b.volume : b.close < B[i - 1].close ? -b.volume : 0; return s; }); }
function ad(B) { let s = 0; return B.map(b => (s += mfm(b) * b.volume)); }
function mfi(B, n) {
  const tp = src(B, 'hlc3'), pos = tp.map((x, i) => i && x > tp[i - 1] ? x * B[i].volume : 0), neg = tp.map((x, i) => i && x < tp[i - 1] ? x * B[i].volume : 0);
  const ps = sum(pos, n), ns = sum(neg, n);
  return ps.map((a, i) => a == null || i < n ? null : ns[i] === 0 ? 100 : 100 - 100 / (1 + a / ns[i]));
}
function cci(B, v, n) {
  const m = sma(v, n);
  return v.map((x, i) => { if (m[i] == null) return null; let d = 0; for (let j = i - n + 1; j <= i; j++) d += Math.abs(v[j] - m[i]); d /= n; return d ? (x - m[i]) / (0.015 * d) : 0; });
}
function uo(B, a, b, c) {
  const bp = B.map((x, i) => x.close - Math.min(x.low, i ? B[i - 1].close : x.low)), tr = B.map((x, i) => Math.max(x.high, i ? B[i - 1].close : x.high) - Math.min(x.low, i ? B[i - 1].close : x.low));
  const avg = n => op(sum(bp, n), sum(tr, n), (p, t) => t ? p / t : 0);
  const A = avg(a), Bb = avg(b), C = avg(c);
  return A.map((x, i) => x == null || Bb[i] == null || C[i] == null ? null : 100 * (4 * x + 2 * Bb[i] + C[i]) / 7);
}
function aroon(B, n) {
  const up = blank(B.length), dn = blank(B.length);
  for (let i = n; i < B.length; i++) {
    let hi = i, lo = i;
    for (let j = i - n; j <= i; j++) { if (B[j].high >= B[hi].high) hi = j; if (B[j].low <= B[lo].low) lo = j; }
    up[i] = 100 * (n - (i - hi)) / n; dn[i] = 100 * (n - (i - lo)) / n;
  }
  return { u: up, d: dn };
}
function fisher(B, n) {
  const hl = src(B, 'hl2'), hh = highest(hl, n), ll = lowest(hl, n), f = blank(B.length), t = blank(B.length);
  let val = 0, fi = 0;
  for (let i = 0; i < B.length; i++) {
    if (hh[i] == null) continue;
    val = 0.66 * ((hl[i] - ll[i]) / Math.max(hh[i] - ll[i], 1e-12) - 0.5) + 0.67 * val;
    val = Math.max(-0.999, Math.min(0.999, val));
    const prev = fi; fi = 0.5 * Math.log((1 + val) / (1 - val)) + 0.5 * fi; f[i] = fi; t[i] = prev;
  }
  return { f, t };
}
function vortex(B, n) {
  const vp = B.map((b, i) => i ? Math.abs(b.high - B[i - 1].low) : null), vm = B.map((b, i) => i ? Math.abs(b.low - B[i - 1].high) : null);
  const tr = trueRange(B).map((x, i) => i ? x : null), st = sum(tr, n);
  return { p: op(sum(vp, n), st, (a, b) => a / b), m: op(sum(vm, n), st, (a, b) => a / b) };
}
function chop(B, n) {
  const s = sum(trueRange(B), n), hh = highest(B.map(b => b.high), n), ll = lowest(B.map(b => b.low), n);
  return s.map((x, i) => x == null || hh[i] == null || hh[i] === ll[i] ? null : 100 * Math.log10(x / (hh[i] - ll[i])) / Math.log10(n));
}
function tsi(v, l, s) { const m = change(v), a = ema(ema(m, l), s), b = ema(ema(map(m, Math.abs), l), s); return op(a, b, (x, y) => y ? 100 * x / y : 0); }

/* Eigenständiger logarithmischer Kurskanal (keine On-Chain-Daten).
   Ausschließlich zurückliegende Schlusskurse inklusive der aktuellen Kerze.
   Die Bandgrenzen entsprechen im Positions-Oszillator genau 20 bzw. 80. */
function logChannel(B, p) {
  const n = Math.min(1000, Math.max(2, Math.round(Number(p.n) || 104)));
  const k = Math.min(5, Math.max(0.1, Number(p.k) || 2));
  const l = blank(B.length), u = blank(B.length), d = blank(B.length);
  const logs = B.map(b => b.close > 0 && Number.isFinite(b.close) ? Math.log(b.close) : null);
  let sum = 0, sq = 0, valid = 0;
  logs.forEach((v, i) => {
    if (v !== null) { sum += v; sq += v*v; valid++; }
    if (i >= n && logs[i-n] !== null) { const old = logs[i-n]; sum -= old; sq -= old*old; valid--; }
    if (valid !== n) return;
    const mean = sum/n, sd = Math.sqrt(Math.max(0, sq/n - mean*mean));
    const spread = Math.max(0.05, k*sd);
    u[i] = Math.exp(mean + spread); d[i] = Math.exp(mean - spread);
    l[i] = Math.max(0, Math.min(100, 50 + 30*(v - mean)/spread));
  });
  return {u, d, l};
}

/* ---------- Katalog ---------- */
// p: Zahl [Schlüssel, Bezeichnung, Standard, min, max, Schritt] oder Auswahl [Schlüssel, Bezeichnung, Standard, Optionen]
// c: [Schlüssel, Bezeichnung, Farbe]   out: {k, t: line|hist|dots|step, c: Farbschlüssel (bei hist [plus, minus]), m: sign|rise|candle, sh: Verschiebung}
const BL = '#2962ff', OR = '#ff6d00', PU = '#7e57c2', RD = '#f23645', GN = '#089981', YL = '#f7a600', TQ = '#00bcd4', GR = '#787b86', PK = '#e91e63';
const SRC = ['src', 'Quelle', 'close', SRCS];
const MAT = ['mt', 'Glättung', 'SMA', [['SMA', 'SMA'], ['EMA', 'EMA'], ['WMA', 'WMA'], ['RMA', 'RMA']]];
const len = (d, lo = 1, hi = 1000) => ['n', 'Länge', d, lo, hi, 1];
const ma1 = (short, name, desc, col, f, extra = []) => ({ cat: 'ma', short, name, desc, overlay: true, fmt: 'price', p: [len(9), SRC].concat(extra), c: [['l', short, col]], out: [{ k: 'l', t: 'line', c: 'l' }], calc: (B, p) => ({ l: f(B, src(B, p.src), p) }) });
const RIBBON_PERIODS = [20, 25, 30, 35, 40, 45, 50, 200];
const RIBBON_COLORS = ['#ffed62', '#ffc078', '#ffae54', '#ff9258', '#ff7658', '#ff634f', '#ff4955', '#b52d12'];
const RIBBON_KEYS = RIBBON_PERIODS.map((_, i) => 'e' + (i + 1));
const CAT = {
  // Gleitende Durchschnitte
  SMA: ma1('SMA', 'Gleitender Durchschnitt (SMA)', 'Einfacher Durchschnitt', BL, (B, v, p) => sma(v, p.n)),
  EMA: ma1('EMA', 'Exponentieller Durchschnitt (EMA)', 'Gewichtet jüngere Kurse stärker', OR, (B, v, p) => ema(v, p.n)),
  RAINBOW: { cat: 'ma', short: 'EMA Rainbow', name: 'EMA Rainbow (EMA Ribbon)', desc: 'Acht exponentielle Durchschnitte als farbiges Trendband', overlay: true, fmt: 'price', keepEmpty: true, axisValues: false, legendValues: false,
    p: RIBBON_PERIODS.map((n, i) => ['n' + (i + 1), 'EMA ' + (i + 1) + ' – Länge', n, 1, 1000, 1]).concat([SRC]),
    c: RIBBON_KEYS.map((k, i) => [k, 'EMA ' + (i + 1), RIBBON_COLORS[i]]),
    out: RIBBON_KEYS.map(k => ({ k, t: 'line', c: k })),
    calc: (B, p) => { const v = src(B, p.src); return Object.fromEntries(RIBBON_KEYS.map((k, i) => [k, ema(v, p['n' + (i + 1)])])); } },
  WMA: ma1('WMA', 'Gewichteter Durchschnitt (WMA)', 'Linear gewichtet', TQ, (B, v, p) => wma(v, p.n)),
  HMA: ma1('HMA', 'Hull Moving Average', 'Schnell und glatt, wenig Verzögerung', PK, (B, v, p) => hma(v, p.n)),
  VWMA: ma1('VWMA', 'Volumengewichteter Durchschnitt (VWMA)', 'Durchschnitt gewichtet mit dem Volumen', PU, (B, v, p) => vwma(B, v, p.n)),
  DEMA: ma1('DEMA', 'Doppelter EMA (DEMA)', 'Weniger Verzögerung als EMA', YL, (B, v, p) => dema(v, p.n)),
  TEMA: ma1('TEMA', 'Dreifacher EMA (TEMA)', 'Noch weniger Verzögerung', GN, (B, v, p) => tema(v, p.n)),
  SMMA: ma1('SMMA', 'Geglätteter Durchschnitt (SMMA)', 'Wilder-Glättung (RMA)', RD, (B, v, p) => rma(v, p.n)),
  LSMA: ma1('LSMA', 'Lineare Regressionskurve (LSMA)', 'Endpunkt der Regressionsgeraden', BL, (B, v, p) => linreg(v, p.n)),
  MACROSS: { cat: 'ma', short: 'MA Cross', name: 'MA-Kreuzung', desc: 'Zwei Durchschnitte, z. B. 50/200 (Golden Cross)', overlay: true, fmt: 'price',
    p: [['f', 'Schnell', 50, 1, 1000, 1], ['s', 'Langsam', 200, 1, 1000, 1], MAT], c: [['f', 'Schnell', GN], ['s', 'Langsam', RD]],
    out: [{ k: 'f', t: 'line', c: 'f' }, { k: 's', t: 'line', c: 's' }], calc: (B, p) => { const c = src(B, 'close'); return { f: maType(p.mt, c, p.f), s: maType(p.mt, c, p.s) }; } },
  // Bänder und Kanäle
  LOGBAND: { cat: 'cycle', short: 'Log-Kanal', name: 'Logarithmischer Zykluskanal', desc: 'Eigener Kurskanal aus logarithmischen Schlusskursen (kein ERFM); 1W empfohlen', overlay: true, fmt: 'price', keepEmpty: true,
    p: [len(104, 2), ['k', 'Bandbreite (σ)', 2, 0.1, 5, 0.1]], c: [['u', 'Obere Grenze', '#e15b64'], ['d', 'Untere Grenze', '#4b85e8']],
    out: [{ k: 'u', t: 'line', c: 'u' }, { k: 'd', t: 'line', c: 'd' }], calc: logChannel },
  LOGOSC: { cat: 'cycle', short: 'Log-Zyklus', name: 'Logarithmischer Zyklusoszillator', desc: 'Position im Log-Kanal: 20/80 = Bandgrenzen, 0–100; gleiche Eingaben wie Kanal', fmt: 'pct', keepEmpty: true,
    p: [len(104, 2), ['k', 'Bandbreite (σ)', 2, 0.1, 5, 0.1]], c: [['l', 'Oszillator', '#b09be3'], ['upper', '80', '#e15b64'], ['lower', '20', '#4b85e8']],
    out: [{ k: 'l', t: 'line', c: 'l' }], range: [0, 100], lv: () => [80, 50, 20], lvColors: ['upper', null, 'lower'], calc: logChannel },
  BB: { cat: 'band', short: 'BB', name: 'Bollinger-Bänder', desc: 'Durchschnitt ± Standardabweichung', overlay: true, fmt: 'price',
    p: [len(20, 2), ['k', 'Multiplikator', 2, 0.1, 10, 0.1], SRC], c: [['m', 'Basis', '#2962ff'], ['u', 'Oberes Band', RD], ['d', 'Unteres Band', GN], ['f', 'Hintergrund', BL]],
    out: [{ k: 'm', t: 'line', c: 'm', w: 1 }, { k: 'u', t: 'line', c: 'u', w: 1 }, { k: 'd', t: 'line', c: 'd', w: 1 }], fill: [{ a: 'u', b: 'd', c: 'f', o: 0.06 }],
    calc: (B, p) => bb(src(B, p.src), p.n, p.k) },
  KC: { cat: 'band', short: 'KC', name: 'Keltner-Kanäle', desc: 'EMA ± Vielfaches der Schwankungsbreite', overlay: true, fmt: 'price',
    p: [len(20), ['k', 'Multiplikator', 2, 0.1, 10, 0.1]], c: [['m', 'Basis', BL], ['u', 'Oberes Band', BL], ['d', 'Unteres Band', BL], ['f', 'Hintergrund', BL]],
    out: [{ k: 'm', t: 'line', c: 'm', w: 1 }, { k: 'u', t: 'line', c: 'u', w: 1 }, { k: 'd', t: 'line', c: 'd', w: 1 }], fill: [{ a: 'u', b: 'd', c: 'f', o: 0.06 }],
    calc: (B, p) => { const m = ema(src(B, 'close'), p.n), r = ema(trueRange(B), p.n); return { m, u: op(m, r, (a, b) => a + p.k * b), d: op(m, r, (a, b) => a - p.k * b) }; } },
  DC: { cat: 'band', short: 'DC', name: 'Donchian-Kanäle', desc: 'Höchstes Hoch und tiefstes Tief', overlay: true, fmt: 'price',
    p: [len(20)], c: [['m', 'Basis', OR], ['u', 'Oberes Band', BL], ['d', 'Unteres Band', BL], ['f', 'Hintergrund', BL]],
    out: [{ k: 'm', t: 'line', c: 'm', w: 1 }, { k: 'u', t: 'line', c: 'u', w: 1 }, { k: 'd', t: 'line', c: 'd', w: 1 }], fill: [{ a: 'u', b: 'd', c: 'f', o: 0.06 }],
    calc: (B, p) => { const u = highest(B.map(b => b.high), p.n), d = lowest(B.map(b => b.low), p.n); return { u, d, m: op(u, d, (a, b) => (a + b) / 2) }; } },
  ENV: { cat: 'band', short: 'Env', name: 'Envelopes', desc: 'Durchschnitt ± fester Prozentsatz', overlay: true, fmt: 'price',
    p: [len(20), ['k', 'Prozent', 10, 0.1, 100, 0.1], ['ex', 'Exponentiell (1 = ja)', 0, 0, 1, 1]], c: [['m', 'Basis', OR], ['u', 'Oben', BL], ['d', 'Unten', BL]],
    out: [{ k: 'm', t: 'line', c: 'm', w: 1 }, { k: 'u', t: 'line', c: 'u', w: 1 }, { k: 'd', t: 'line', c: 'd', w: 1 }],
    calc: (B, p) => { const m = p.ex ? ema(src(B, 'close'), p.n) : sma(src(B, 'close'), p.n); return { m, u: map(m, x => x * (1 + p.k / 100)), d: map(m, x => x * (1 - p.k / 100)) }; } },
  // Trend
  ICHI: { cat: 'trend', short: 'Ichimoku', name: 'Ichimoku Kinko Hyo', desc: 'Wolke, Tenkan, Kijun und Chikou', overlay: true, fmt: 'price',
    p: [['c', 'Tenkan-sen', 9, 1, 200, 1], ['b', 'Kijun-sen', 26, 1, 200, 1], ['s', 'Senkou Span B', 52, 1, 400, 1], ['dp', 'Verschiebung', 26, 1, 200, 1]],
    c: [['cv', 'Tenkan-sen', BL], ['bs', 'Kijun-sen', '#b71c1c'], ['lg', 'Chikou Span', '#43a047'], ['sa', 'Senkou Span A', '#a5d6a7'], ['sb', 'Senkou Span B', '#ef9a9a'], ['cu', 'Wolke steigend', '#43a047'], ['cd', 'Wolke fallend', RD]],
    out: [{ k: 'cv', t: 'line', c: 'cv', w: 1 }, { k: 'bs', t: 'line', c: 'bs', w: 1 }, { k: 'lg', t: 'line', c: 'lg', w: 1, sh: p => -(p.dp - 1) },
      { k: 'sa', t: 'line', c: 'sa', w: 1, sh: p => p.dp - 1 }, { k: 'sb', t: 'line', c: 'sb', w: 1, sh: p => p.dp - 1 }],
    fill: [{ a: 'sa', b: 'sb', c: ['cu', 'cd'], o: 0.12 }], calc: (B, p) => ichimoku(B, p) },
  ST: { cat: 'trend', short: 'Supertrend', name: 'Supertrend', desc: 'Trendfolge mit ATR-Abstand', overlay: true, fmt: 'price',
    p: [['n', 'ATR-Länge', 10, 1, 200, 1], ['f', 'Faktor', 3, 0.1, 20, 0.1]], c: [['u', 'Aufwärtstrend', GN], ['d', 'Abwärtstrend', RD]],
    out: [{ k: 'u', t: 'step', c: 'u' }, { k: 'd', t: 'step', c: 'd' }], calc: (B, p) => supertrend(B, p.n, p.f) },
  PSAR: { cat: 'trend', short: 'SAR', name: 'Parabolic SAR', desc: 'Punkte für Stopps und Trendwechsel', overlay: true, fmt: 'price',
    p: [['s', 'Start', 0.02, 0.001, 1, 0.001], ['i', 'Schritt', 0.02, 0.001, 1, 0.001], ['m', 'Maximum', 0.2, 0.01, 1, 0.01]], c: [['l', 'SAR', BL]],
    out: [{ k: 'l', t: 'dots', c: 'l' }], calc: (B, p) => ({ l: psar(B, p.s, p.i, p.m) }) },
  VWAP: { cat: 'trend', short: 'VWAP', name: 'VWAP', desc: 'Volumengewichteter Durchschnittspreis je Tag (UTC)', overlay: true, fmt: 'price',
    p: [], c: [['l', 'VWAP', BL]], out: [{ k: 'l', t: 'line', c: 'l' }], calc: B => ({ l: vwap(B) }) },
  DMI: { cat: 'trend', short: 'DMI', name: 'Directional Movement Index (ADX/DMI)', desc: 'Trendstärke (ADX) und Richtung (+DI/−DI)', fmt: 'pct',
    p: [['n', 'DI-Länge', 14, 1, 200, 1], ['sm', 'ADX-Glättung', 14, 1, 200, 1]], c: [['a', 'ADX', RD], ['p', '+DI', BL], ['m', '−DI', OR]],
    out: [{ k: 'a', t: 'line', c: 'a' }, { k: 'p', t: 'line', c: 'p', w: 1 }, { k: 'm', t: 'line', c: 'm', w: 1 }], calc: (B, p) => dmi(B, p.n, p.sm) },
  AROON: { cat: 'trend', short: 'Aroon', name: 'Aroon', desc: 'Zeit seit dem letzten Hoch/Tief', fmt: 'pct', p: [len(14)], c: [['u', 'Aroon Up', OR], ['d', 'Aroon Down', BL]],
    out: [{ k: 'u', t: 'line', c: 'u' }, { k: 'd', t: 'line', c: 'd' }], calc: (B, p) => aroon(B, p.n) },
  VI: { cat: 'trend', short: 'VI', name: 'Vortex-Indikator', desc: 'Beginn neuer Trends', fmt: 'num', p: [len(14, 2)], c: [['p', 'VI+', BL], ['m', 'VI−', RD]],
    out: [{ k: 'p', t: 'line', c: 'p' }, { k: 'm', t: 'line', c: 'm' }], calc: (B, p) => vortex(B, p.n) },
  CHOP: { cat: 'trend', short: 'CHOP', name: 'Choppiness Index', desc: 'Seitwärtsphase (hoch) oder Trend (niedrig)', fmt: 'pct', p: [len(14, 2)], c: [['l', 'CHOP', BL], ['f', 'Bereich', BL]],
    out: [{ k: 'l', t: 'line', c: 'l' }], lv: () => [61.8, 38.2], lvFill: 'f', calc: (B, p) => ({ l: chop(B, p.n) }) },
  // Oszillatoren
  RSI: { cat: 'osc', short: 'RSI', name: 'Relative Strength Index (RSI)', desc: 'Momentum zwischen 0 und 100', fmt: 'pct',
    p: [len(14, 2, 500), SRC, ['ob', 'Überkauft', 70, 50, 100, 1], ['os', 'Überverkauft', 30, 0, 50, 1], ['ma', 'Glättungslinie (0 = aus)', 0, 0, 500, 1]],
    c: [['l', 'RSI', PU], ['s', 'Glättung', YL], ['f', 'Bereich', PU]], out: [{ k: 'l', t: 'line', c: 'l' }, { k: 's', t: 'line', c: 's', w: 1 }],
    lv: p => [p.ob, 50, p.os], lvFill: 'f', calc: (B, p) => { const l = rsi(src(B, p.src), p.n); return { l, s: p.ma ? sma(l, p.ma) : blank(B.length) }; } },
  STOCH: { cat: 'osc', short: 'Stoch', name: 'Stochastik', desc: 'Lage des Kurses in der Spanne der letzten Kerzen', fmt: 'pct',
    p: [['n', '%K-Länge', 14, 1, 200, 1], ['sm', '%K-Glättung', 1, 1, 50, 1], ['d', '%D-Länge', 3, 1, 50, 1]], c: [['k', '%K', BL], ['d', '%D', OR], ['f', 'Bereich', BL]],
    out: [{ k: 'k', t: 'line', c: 'k' }, { k: 'd', t: 'line', c: 'd' }], lv: () => [80, 50, 20], lvFill: 'f',
    calc: (B, p) => { const k = sma(stochK(B, p.n, B.map(b => b.high), B.map(b => b.low), B.map(b => b.close)), p.sm); return { k, d: sma(k, p.d) }; } },
  RSISTOCH: { cat: 'osc', short: 'RSI + Stoch', name: 'RSI + Stochastik (Kombi)', desc: 'Klassischer RSI und langsame Kurs-Stochastik in einem gemeinsamen Fenster', fmt: 'pct', keepEmpty: true, range: [0, 100], axisValues: false, lvAxisLabels: false,
    p: [['r', 'RSI-Länge', 14, 2, 500, 1], ['ob', 'RSI überkauft', 70, 50, 100, 1], ['os', 'RSI überverkauft', 30, 0, 50, 1], SRC, ['n', 'Stochastik-Länge', 14, 1, 200, 1], ['sm', '%K-Glättung', 3, 1, 50, 1], ['d', '%D-Länge', 3, 1, 50, 1], ['sob', 'Stochastik überkauft', 80, 50, 100, 1], ['sos', 'Stochastik überverkauft', 20, 0, 50, 1]],
    c: [['r', 'RSI', '#9181d7'], ['k', '%K', BL], ['d', '%D', RD], ['hiR', 'RSI obere Grenze', '#6156a0'], ['loR', 'RSI untere Grenze', '#6156a0'], ['hiK', 'Stochastik obere Grenze', BL], ['loK', 'Stochastik untere Grenze', RD]],
    out: [{ k: 'r', t: 'line', c: 'r' }, { k: 'k', t: 'line', c: 'k' }, { k: 'd', t: 'line', c: 'd' }],
    lv: p => [p.sob, p.ob, 50, p.os, p.sos], lvColors: ['hiK', 'hiR', null, 'loR', 'loK'], lvStyles: [0, 0, 1, 0, 0],
    calc: (B, p) => { const k = sma(stochK(B, p.n, B.map(b => b.high), B.map(b => b.low), B.map(b => b.close)), p.sm); return { r: rsi(src(B, p.src), p.r), k, d: sma(k, p.d) }; } },
  SRSI: { cat: 'osc', short: 'Stoch RSI', name: 'Stochastischer RSI', desc: 'Stochastik angewendet auf den RSI', fmt: 'pct',
    p: [['k', 'K', 3, 1, 50, 1], ['d', 'D', 3, 1, 50, 1], ['r', 'RSI-Länge', 14, 2, 200, 1], ['n', 'Stoch-Länge', 14, 1, 200, 1]], c: [['k', '%K', BL], ['d', '%D', OR], ['f', 'Bereich', BL]],
    out: [{ k: 'k', t: 'line', c: 'k' }, { k: 'd', t: 'line', c: 'd' }], lv: () => [80, 50, 20], lvFill: 'f',
    calc: (B, p) => { const k = sma(stochOf(rsi(src(B, 'close'), p.r), p.n), p.k); return { k, d: sma(k, p.d) }; } },
  MACD: { cat: 'osc', short: 'MACD', name: 'MACD', desc: 'Trendfolge aus zwei EMAs mit Signallinie', fmt: 'num',
    p: [['f', 'Schnell', 12, 1, 200, 1], ['s', 'Langsam', 26, 2, 400, 1], ['g', 'Signal', 9, 1, 100, 1], SRC],
    c: [['m', 'MACD', BL], ['s', 'Signal', OR], ['hu', 'Histogramm +', '#26a69a'], ['hd', 'Histogramm −', '#ff5252']],
    out: [{ k: 'h', t: 'hist', c: ['hu', 'hd'], m: 'sign' }, { k: 'm', t: 'line', c: 'm' }, { k: 's', t: 'line', c: 's' }],
    calc: (B, p) => { const v = src(B, p.src), m = op(ema(v, p.f), ema(v, p.s), (a, b) => a - b), s = ema(m, p.g); return { m, s, h: op(m, s, (a, b) => a - b) }; } },
  CCI: { cat: 'osc', short: 'CCI', name: 'Commodity Channel Index (CCI)', desc: 'Abweichung vom Durchschnitt', fmt: 'num', p: [len(20, 2), ['src', 'Quelle', 'hlc3', SRCS]], c: [['l', 'CCI', BL], ['f', 'Bereich', BL]],
    out: [{ k: 'l', t: 'line', c: 'l' }], lv: () => [100, 0, -100], lvFill: 'f', calc: (B, p) => ({ l: cci(B, src(B, p.src), p.n) }) },
  WPR: { cat: 'osc', short: '%R', name: 'Williams %R', desc: 'Überkauft/überverkauft zwischen 0 und −100', fmt: 'pct', p: [len(14)], c: [['l', '%R', PU], ['f', 'Bereich', PU]],
    out: [{ k: 'l', t: 'line', c: 'l' }], lv: () => [-20, -50, -80], lvFill: 'f', calc: (B, p) => ({ l: map(stochK(B, p.n, B.map(b => b.high), B.map(b => b.low), B.map(b => b.close)), x => x - 100) }) },
  MOM: { cat: 'osc', short: 'Mom', name: 'Momentum', desc: 'Kursänderung über n Kerzen', fmt: 'num', p: [len(10), SRC], c: [['l', 'Momentum', BL]],
    out: [{ k: 'l', t: 'line', c: 'l' }], lv: () => [0], calc: (B, p) => ({ l: change(src(B, p.src), p.n) }) },
  ROC: { cat: 'osc', short: 'ROC', name: 'Rate of Change (ROC)', desc: 'Prozentuale Änderung über n Kerzen', fmt: 'pct', p: [len(9), SRC], c: [['l', 'ROC', BL]],
    out: [{ k: 'l', t: 'line', c: 'l' }], lv: () => [0], calc: (B, p) => { const v = src(B, p.src); return { l: v.map((x, i) => i >= p.n && v[i - p.n] ? 100 * (x - v[i - p.n]) / v[i - p.n] : null) }; } },
  AO: { cat: 'osc', short: 'AO', name: 'Awesome Oscillator', desc: 'SMA 5 minus SMA 34 der Kerzenmitte', fmt: 'num', p: [], c: [['hu', 'Steigend', '#089981'], ['hd', 'Fallend', RD]],
    out: [{ k: 'h', t: 'hist', c: ['hu', 'hd'], m: 'rise' }], calc: B => { const v = src(B, 'hl2'); return { h: op(sma(v, 5), sma(v, 34), (a, b) => a - b) }; } },
  UO: { cat: 'osc', short: 'UO', name: 'Ultimate Oscillator', desc: 'Momentum über drei Zeiträume', fmt: 'pct', p: [['a', 'Schnell', 7, 1, 100, 1], ['b', 'Mittel', 14, 1, 200, 1], ['c', 'Langsam', 28, 1, 400, 1]],
    c: [['l', 'UO', BL]], out: [{ k: 'l', t: 'line', c: 'l' }], lv: () => [70, 30], calc: (B, p) => ({ l: uo(B, p.a, p.b, p.c) }) },
  TRIX: { cat: 'osc', short: 'TRIX', name: 'TRIX', desc: 'Änderungsrate eines dreifach geglätteten EMA', fmt: 'num', p: [len(18)], c: [['l', 'TRIX', RD]],
    out: [{ k: 'l', t: 'line', c: 'l' }], lv: () => [0], calc: (B, p) => { const e = ema(ema(ema(B.map(b => Math.log(b.close)), p.n), p.n), p.n); return { l: map(change(e), x => 10000 * x) }; } },
  TSI: { cat: 'osc', short: 'TSI', name: 'True Strength Index', desc: 'Doppelt geglättetes Momentum', fmt: 'num', p: [['l', 'Lang', 25, 1, 200, 1], ['s', 'Kurz', 13, 1, 200, 1], ['g', 'Signal', 13, 1, 100, 1]],
    c: [['t', 'TSI', BL], ['s', 'Signal', RD]], out: [{ k: 't', t: 'line', c: 't' }, { k: 's', t: 'line', c: 's' }], lv: () => [0],
    calc: (B, p) => { const t = tsi(src(B, 'close'), p.l, p.s); return { t, s: ema(t, p.g) }; } },
  PPO: { cat: 'osc', short: 'PPO', name: 'Price Oscillator (PPO)', desc: 'MACD in Prozent', fmt: 'num', p: [['f', 'Schnell', 12, 1, 200, 1], ['s', 'Langsam', 26, 1, 400, 1], ['g', 'Signal', 9, 1, 100, 1]],
    c: [['m', 'PPO', BL], ['s', 'Signal', OR], ['hu', 'Histogramm +', '#26a69a'], ['hd', 'Histogramm −', '#ff5252']],
    out: [{ k: 'h', t: 'hist', c: ['hu', 'hd'], m: 'sign' }, { k: 'm', t: 'line', c: 'm' }, { k: 's', t: 'line', c: 's' }],
    calc: (B, p) => { const v = src(B, 'close'), s = ema(v, p.s), m = op(op(ema(v, p.f), s, (a, b) => a - b), s, (a, b) => 100 * a / b), sg = ema(m, p.g); return { m, s: sg, h: op(m, sg, (a, b) => a - b) }; } },
  FISH: { cat: 'osc', short: 'Fisher', name: 'Fisher-Transformation', desc: 'Klare Wendepunkte', fmt: 'num', p: [len(9)], c: [['f', 'Fisher', BL], ['t', 'Auslöser', OR]],
    out: [{ k: 'f', t: 'line', c: 'f' }, { k: 't', t: 'line', c: 't' }], lv: () => [1.5, 0.75, 0, -0.75, -1.5], calc: (B, p) => fisher(B, p.n) },
  DPO: { cat: 'osc', short: 'DPO', name: 'Detrended Price Oscillator', desc: 'Zyklen ohne Trend', fmt: 'num', p: [len(21)], c: [['l', 'DPO', GN]],
    out: [{ k: 'l', t: 'line', c: 'l' }], lv: () => [0], calc: (B, p) => { const c = src(B, 'close'), m = sma(c, p.n), bb = Math.floor(p.n / 2) + 1; return { l: c.map((x, i) => i >= bb && m[i - bb] != null ? x - m[i - bb] : null) }; } },
  BOP: { cat: 'osc', short: 'BOP', name: 'Balance of Power', desc: 'Stärke von Käufern gegen Verkäufer', fmt: 'num', p: [['n', 'Glättung (1 = aus)', 14, 1, 200, 1]], c: [['l', 'BOP', RD]],
    out: [{ k: 'l', t: 'line', c: 'l' }], lv: () => [0], calc: (B, p) => { const r = B.map(b => b.high === b.low ? 0 : (b.close - b.open) / (b.high - b.low)); return { l: p.n > 1 ? sma(r, p.n) : r }; } },
  // Volumen
  VOL: { cat: 'vol', short: 'Vol', name: 'Volumen', desc: 'Handelsvolumen je Kerze', overlay: true, scale: 'vol', fmt: 'vol',
    p: [['ma', 'Durchschnitt (0 = aus)', 0, 0, 500, 1]], c: [['up', 'Steigend', '#089981'], ['dn', 'Fallend', RD], ['m', 'Durchschnitt', BL]],
    out: [{ k: 'v', t: 'hist', c: ['up', 'dn'], m: 'candle' }, { k: 'm', t: 'line', c: 'm', w: 1 }], calc: (B, p) => { const v = B.map(b => b.volume); return { v, m: p.ma ? sma(v, p.ma) : blank(B.length) }; } },
  OBV: { cat: 'vol', short: 'OBV', name: 'On Balance Volume', desc: 'Volumen kumuliert nach Kursrichtung', fmt: 'vol', p: [], c: [['l', 'OBV', BL]],
    out: [{ k: 'l', t: 'line', c: 'l' }], calc: B => ({ l: obv(B) }) },
  MFI: { cat: 'vol', short: 'MFI', name: 'Money Flow Index', desc: 'RSI mit Volumen', fmt: 'pct', p: [len(14)], c: [['l', 'MFI', PU], ['f', 'Bereich', PU]],
    out: [{ k: 'l', t: 'line', c: 'l' }], lv: () => [80, 20], lvFill: 'f', calc: (B, p) => ({ l: mfi(B, p.n) }) },
  CMF: { cat: 'vol', short: 'CMF', name: 'Chaikin Money Flow', desc: 'Kauf- und Verkaufsdruck', fmt: 'num', p: [len(20)], c: [['l', 'CMF', GN]],
    out: [{ k: 'l', t: 'line', c: 'l' }], lv: () => [0], calc: (B, p) => ({ l: op(sum(B.map(b => mfm(b) * b.volume), p.n), sum(B.map(b => b.volume), p.n), (a, b) => b ? a / b : 0) }) },
  AD: { cat: 'vol', short: 'A/D', name: 'Akkumulation/Distribution', desc: 'Kumulierter Geldfluss', fmt: 'vol', p: [], c: [['l', 'A/D', BL]], out: [{ k: 'l', t: 'line', c: 'l' }], calc: B => ({ l: ad(B) }) },
  CHO: { cat: 'vol', short: 'Chaikin Osc', name: 'Chaikin-Oszillator', desc: 'Momentum der A/D-Linie', fmt: 'vol', p: [['f', 'Schnell', 3, 1, 100, 1], ['s', 'Langsam', 10, 1, 200, 1]], c: [['l', 'Chaikin', RD]],
    out: [{ k: 'l', t: 'line', c: 'l' }], lv: () => [0], calc: (B, p) => { const a = ad(B); return { l: op(ema(a, p.f), ema(a, p.s), (x, y) => x - y) }; } },
  // Volatilität
  ATR: { cat: 'vola', short: 'ATR', name: 'Average True Range (ATR)', desc: 'Durchschnittliche Schwankungsbreite', fmt: 'price', p: [len(14), ['mt', 'Glättung', 'RMA', MAT[3]]], c: [['l', 'ATR', RD]],
    out: [{ k: 'l', t: 'line', c: 'l' }], calc: (B, p) => ({ l: maType(p.mt, trueRange(B), p.n) }) },
  BBW: { cat: 'vola', short: 'BBW', name: 'Bollinger-Bandbreite', desc: 'Abstand der Bänder relativ zur Basis', fmt: 'num', p: [len(20, 2), ['k', 'Multiplikator', 2, 0.1, 10, 0.1]], c: [['l', 'BBW', BL]],
    out: [{ k: 'l', t: 'line', c: 'l' }], calc: (B, p) => { const b = bb(src(B, 'close'), p.n, p.k); return { l: b.m.map((m, i) => m == null ? null : (b.u[i] - b.d[i]) / m) }; } },
  BBP: { cat: 'vola', short: '%B', name: 'Bollinger %B', desc: 'Lage des Kurses innerhalb der Bänder', fmt: 'num', p: [len(20, 2), ['k', 'Multiplikator', 2, 0.1, 10, 0.1]], c: [['l', '%B', TQ], ['f', 'Bereich', TQ]],
    out: [{ k: 'l', t: 'line', c: 'l' }], lv: () => [1, 0.5, 0], lvFill: 'f', calc: (B, p) => { const c = src(B, 'close'), b = bb(c, p.n, p.k); return { l: c.map((x, i) => b.u[i] == null || b.u[i] === b.d[i] ? null : (x - b.d[i]) / (b.u[i] - b.d[i])) }; } },
  STD: { cat: 'vola', short: 'StdDev', name: 'Standardabweichung', desc: 'Streuung der Schlusskurse', fmt: 'price', p: [len(20, 2), SRC], c: [['l', 'StdDev', BL]],
    out: [{ k: 'l', t: 'line', c: 'l' }], calc: (B, p) => ({ l: stdev(src(B, p.src), p.n) }) },
  HV: { cat: 'vola', short: 'HV', name: 'Historische Volatilität', desc: 'Annualisierte Schwankung in %', fmt: 'pct', p: [len(10, 2)], c: [['l', 'HV', BL]],
    out: [{ k: 'l', t: 'line', c: 'l' }], calc: (B, p, ctx) => { const r = B.map((b, i) => i ? Math.log(b.close / B[i - 1].close) : null); const f = Math.sqrt(ctx && ctx.week ? 52 : 365); return { l: map(stdev(r, p.n), x => 100 * x * f) }; } }
};
// Liquidations-Level: Daten (Open Interest, Live-Liquidationen) und Zeichnung stecken in js/liq.js
CAT.LIQ = { cat: 'liq', short: 'Liq-Heatmap', name: 'Liquidations-Heatmap (wie CoinGlass)', desc: 'Geschätzte Liquidationszonen als Raster aus dem Open Interest von Binance-Futures, plus Live-Liquidationen', overlay: true, liq: true, fmt: 'price',
  p: [['mode', 'Hebel-Modell', 'dist', [['dist', 'Breite Verteilung 3–125x (wie CoinGlass)'], ['four', '4 feste Hebel (unten)']]], ['l1', 'Hebel 1 (x, 0 = aus)', 10, 0, 125, 1], ['l2', 'Hebel 2 (x)', 25, 0, 125, 1], ['l3', 'Hebel 3 (x)', 50, 0, 125, 1], ['l4', 'Hebel 4 (x)', 100, 0, 125, 1],
    ['win', 'Zeitraum in Stunden (0 = ganze geladene Historie, max. 30 Tage)', 0, 0, 720, 1], ['pstep', 'Preisstufe in % (0 = passend zur Zeiteinheit)', 0, 0, 3, 0.02], ['hi', 'Farbskala bis (% vom Maximum)', 37, 2, 100, 1], ['lo', 'Farbskala ab (% vom Maximum)', 1, 0, 50, 1], ['soft', 'Weichheit (0 = scharf, 3 = weich)', 1, 0, 3, 0.5], ['hl', 'Abbau: Halbwertszeit in Tagen (0 = aus)', 2, 0, 60, 0.5],
    ['prof', 'Kurven und Schilder rechts (1 = an)', 1, 0, 1, 1], ['live', 'Live-Liquidationen (1 = an)', 1, 0, 1, 1]],
  c: [['sh', 'Short-Liquidationen (darüber)', '#f23645'], ['lo', 'Long-Liquidationen (darunter)', '#089981']], out: [], calc: () => ({}) };
// P2V: unabhängige Tagesdaten-Näherung (siehe js/p2v.js).
CAT.P2V = { cat: 'cycle', short: 'P2V Percentile (1T)', name: 'P2V Percentile (BTC • Tagesdaten-Näherung)', desc: 'Plan C: Kurs/Volatilität, tägliches historisches Perzentil, 5/95-Zonen; Coin Metrics; keine Original-Stundenserie', fmt: 'pct3', keepEmpty: true, valsFn: 'p2vVals', range: [0,100],
  p: [['m','Gewicht Kurs/Altersdurchschnitt',1,0.1,10,0.1],['n','Volatilitätsfenster (Tage)',365,30,730,1],['hl','Halbwertszeit Varianz (Tage)',730,30,1460,1]],
  c: [['l','Perzentil','#80a6d7'],['upper','95 % / Hochzone','#f23645'],['lower','5 % / Tiefzone','#089981']],
  out: [{k:'l',t:'line',c:'l',pc:'p2v'}], lv: () => [95,50,5], lvColors: ['upper',null,'lower'],
  lvFills: [{lv:[0,5],c:'lower',o:0.18},{lv:[95,100],c:'upper',o:0.18}],
  calc:(B,p)=>typeof p2vCalc==='function'?p2vCalc(B,p):{l:blank(B.length)} };
// Bitcoin-Zyklus: Rechnung und Daten in js/cycle.js (lange Kurshistorie, On-Chain, Stimmung)
CAT.CYL = { cat: 'cycle', short: 'Zyklus-Linien', name: 'Bitcoin-Zyklus-Linien', desc: '200-Wochen-Linie, 2-Jahres-MA ×1/×5, Pi Cycle Top/Bottom, Halving-Phasen', overlay: true, fmt: 'price', cycPrim: true, valsFn: 'cyLinesVals',
  p: [['halv', 'Halving-Phasen (1 = an)', 1, 0, 1, 1], ['marks', 'Pi-Cycle-Signale (1 = an)', 1, 0, 1, 1]],
  c: [['w200', '200-Wochen-Linie', '#ff9800'], ['m2', '2-Jahres-MA', '#089981'], ['m5', '2-Jahres-MA ×5', '#f23645'], ['p111', 'Pi Cycle: 111-Tage-MA', '#2962ff'], ['p350', 'Pi Cycle: 350-Tage-MA ×2', '#9c27b0'], ['b150', 'Pi Bottom: 150-Tage-EMA', '#00bcd4'], ['b471', 'Pi Bottom: 471-Tage-MA ×0,745', '#e91e63']],
  out: [{ k: 'w200', t: 'line', c: 'w200' }, { k: 'm2', t: 'line', c: 'm2', w: 1 }, { k: 'm5', t: 'line', c: 'm5', w: 1 }, { k: 'p111', t: 'line', c: 'p111', w: 1 }, { k: 'p350', t: 'line', c: 'p350', w: 1 }, { k: 'b150', t: 'line', c: 'b150', w: 1 }, { k: 'b471', t: 'line', c: 'b471', w: 1 }],
  offDef: { b150: true, b471: true }, calc: (B, p) => typeof cyLinesCalc === 'function' ? cyLinesCalc(B, p) : {} };
CAT.CYS = { cat: 'cycle', short: 'Zyklus-Score', name: 'Bitcoin-Zyklus-Score (0–100)', desc: 'Boden (0) bis Top (100) aus Kurs-, On-Chain- und Stimmungswerten', fmt: 'pct', valsFn: 'cyScoreVals', range: [0, 100],
  p: [], c: [['l', 'Score', '#e0b44e'], ['bz', 'Boden-Zone', '#089981'], ['tz', 'Top-Zone', '#f23645']],
  out: [{ k: 'l', t: 'line', c: 'l', pc: 'score' }], lv: () => [80, 50, 20], lvFills: [{ lv: [0, 20], c: 'bz', o: 0.14 }, { lv: [80, 100], c: 'tz', o: 0.14 }],
  calc: B => typeof cyScoreCalc === 'function' ? cyScoreCalc(B) : {} };
const CATS = [['fav', 'Favoriten'], ['all', 'Alle'], ['ma', 'Gleitende Durchschnitte'], ['band', 'Bänder & Kanäle'], ['trend', 'Trend'], ['osc', 'Oszillatoren'], ['vol', 'Volumen'], ['vola', 'Volatilität'], ['liq', 'Liquidationen'], ['cycle', 'Zyklus (Bitcoin)']];
return { CAT, CATS, SRCS, blank };
})();
