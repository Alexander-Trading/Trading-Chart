/* Chartwerk – eigene Chart-App. Kurse: Binance öffentliche Marktdaten. Charts: TradingView Lightweight Charts (Apache 2.0). */
{
const LC = window.LightweightCharts;
const VERSION = '2026-11-30.3';
const API = ['https://data-api.binance.vision', 'https://api.binance.com'];
const WSS = ['wss://data-stream.binance.vision', 'wss://stream.binance.com:9443'];
// [Binance-Intervall, Kurzname, Langname, Gruppe, Dauer in ms]
const TFS = [
  ['1m', '1m', '1 Minute', 'Minuten', 6e4], ['3m', '3m', '3 Minuten', 'Minuten', 18e4], ['5m', '5m', '5 Minuten', 'Minuten', 3e5],
  ['15m', '15m', '15 Minuten', 'Minuten', 9e5], ['30m', '30m', '30 Minuten', 'Minuten', 18e5],
  ['1h', '1h', '1 Stunde', 'Stunden', 36e5], ['2h', '2h', '2 Stunden', 'Stunden', 72e5], ['4h', '4h', '4 Stunden', 'Stunden', 144e5],
  ['6h', '6h', '6 Stunden', 'Stunden', 216e5], ['12h', '12h', '12 Stunden', 'Stunden', 432e5],
  ['1d', '1T', '1 Tag', 'Tage', 864e5], ['3d', '3T', '3 Tage', 'Tage', 2592e5], ['1w', '1W', '1 Woche', 'Tage', 6048e5], ['1M', '1M', '1 Monat', 'Tage', 2629746e3]
];
const TF = k => TFS.find(t => t[0] === k) || TFS[5];
// Zeitraum-Knöpfe wie bei TradingView: wählen passende Zeiteinheit und Ausschnitt
const RANGES = [['1T', '5m', 1], ['5T', '15m', 5], ['1M', '1h', 30], ['3M', '4h', 91], ['6M', '12h', 182], ['1J', '1d', 365], ['5J', '1w', 1826], ['Alle', '1M', 0]];
const CTYPES = [
  ['candles', 'Kerzen', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M7 3v4M7 15v6M17 3v6M17 17v4"/><rect x="4.5" y="7" width="5" height="8" rx="1"/><rect x="14.5" y="9" width="5" height="8" rx="1" fill="currentColor"/></svg>'],
  ['bars', 'Balken', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M7 4v16M4 8h3M7 15h3M17 4v16M14 12h3M17 7h3"/></svg>'],
  ['ha', 'Heikin Ashi', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M7 3v18M17 3v18"/><rect x="4.5" y="6" width="5" height="10" rx="1" fill="currentColor"/><rect x="14.5" y="8" width="5" height="9" rx="1"/></svg>'],
  ['line', 'Linie', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l5-6 4 3 8-9"/></svg>'],
  ['area', 'Fläche', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 17l5-6 4 3 8-9v16H3z" fill="currentColor" fill-opacity=".25"/><path d="M3 17l5-6 4 3 8-9"/></svg>']
];
const QUOTES = ['USDT', 'USDC', 'FDUSD', 'EUR', 'BTC', 'ETH', 'BNB', 'TRY', 'BRL', 'JPY'];
const FILTERS = ['Alle', 'USDT', 'USDC', 'EUR', 'BTC'];
const MAX_BARS = 20000;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- Speicher ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('cw.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('cw.' + k, JSON.stringify(v)); } catch (e) {} }
};

/* ---------- Indikator-Katalog ---------- */
// p: [Schlüssel, Bezeichnung, Standard, min, max, Schritt]   c: [Schlüssel, Bezeichnung, Standardfarbe]
const CAT = {
  SMA: { name: 'Gleitender Durchschnitt (SMA)', short: 'SMA', desc: 'Einfacher Durchschnitt der Schlusskurse', p: [['n', 'Länge', 20, 1, 1000, 1]], c: [['l', 'Linie', '#2f7cf6']] },
  EMA: { name: 'Exponentieller Durchschnitt (EMA)', short: 'EMA', desc: 'Gewichtet jüngere Kurse stärker', p: [['n', 'Länge', 20, 1, 1000, 1]], c: [['l', 'Linie', '#f5a524']] },
  WMA: { name: 'Gewichteter Durchschnitt (WMA)', short: 'WMA', desc: 'Linear gewichteter Durchschnitt', p: [['n', 'Länge', 20, 1, 1000, 1]], c: [['l', 'Linie', '#18b5c9']] },
  BB: { name: 'Bollinger-Bänder', short: 'BB', desc: 'Durchschnitt ± Standardabweichung', p: [['n', 'Länge', 20, 2, 500, 1], ['k', 'Multiplikator', 2, 0.1, 10, 0.1]], c: [['m', 'Basis', '#e0913a'], ['u', 'Oberes Band', '#2f7cf6'], ['d', 'Unteres Band', '#2f7cf6']] },
  VOL: { name: 'Volumen', short: 'Vol', desc: 'Handelsvolumen je Kerze', p: [], c: [['up', 'Steigend', '#14a37f'], ['dn', 'Fallend', '#e5484d']] },
  RSI: { name: 'Relative Strength Index (RSI)', short: 'RSI', pane: true, desc: 'Momentum zwischen 0 und 100', p: [['n', 'Länge', 14, 2, 500, 1], ['ob', 'Überkauft', 70, 50, 100, 1], ['os', 'Überverkauft', 30, 0, 50, 1]], c: [['l', 'Linie', '#b05be8']] },
  MACD: { name: 'MACD', short: 'MACD', pane: true, desc: 'Trendfolge aus zwei EMAs mit Signallinie', p: [['f', 'Schnell', 12, 1, 200, 1], ['s', 'Langsam', 26, 2, 400, 1], ['g', 'Signal', 9, 1, 100, 1]], c: [['m', 'MACD', '#2f7cf6'], ['s', 'Signal', '#f5a524'], ['hu', 'Histogramm +', '#14a37f'], ['hd', 'Histogramm −', '#e5484d']] },
  STOCH: { name: 'Stochastik', short: 'Stoch', pane: true, desc: 'Lage des Kurses in der Spanne der letzten Kerzen', p: [['n', '%K-Länge', 14, 1, 200, 1], ['sm', '%K-Glättung', 1, 1, 50, 1], ['d', '%D-Länge', 3, 1, 50, 1]], c: [['k', '%K', '#2f7cf6'], ['d', '%D', '#f5a524']] },
  ATR: { name: 'Average True Range (ATR)', short: 'ATR', pane: true, desc: 'Durchschnittliche Schwankungsbreite', p: [['n', 'Länge', 14, 1, 500, 1]], c: [['l', 'Linie', '#e5484d']] }
};
let nextId = 1;
function mkInd(t, over = {}) {
  const C = CAT[t], o = { id: nextId++, t, p: {}, c: {}, w: 2, hide: false };
  C.p.forEach(([k, , d]) => o.p[k] = d);
  C.c.forEach(([k, , d]) => o.c[k] = d);
  if (over.p) Object.assign(o.p, over.p);
  if (over.c) Object.assign(o.c, over.c);
  return o;
}
function defaultInds() {
  return [mkInd('EMA'), mkInd('SMA', { p: { n: 50 } }), mkInd('SMA', { p: { n: 200 }, c: { l: '#b05be8' } }), mkInd('VOL'), mkInd('RSI')];
}
function loadInds() {
  const s = store.get('inds', null);
  if (Array.isArray(s)) {
    const out = s.filter(x => x && CAT[x.t]).map(x => {
      const o = mkInd(x.t, { p: x.p, c: x.c });
      o.w = [1, 2, 3, 4].includes(x.w) ? x.w : 2; o.hide = !!x.hide; return o;
    });
    return out;
  }
  // Übernahme der Einstellungen aus Version 1
  const old = store.get('ind', null);
  if (!old) return defaultInds();
  try {
    const out = [];
    (old.mas || []).forEach(m => { if (m.on) out.push(mkInd(m.type === 'EMA' ? 'EMA' : 'SMA', { p: { n: m.n }, c: { l: m.c } })); });
    if (old.bb && old.bb.on) out.push(mkInd('BB', { p: { n: old.bb.n } }));
    if (old.vol !== false) out.push(mkInd('VOL'));
    if (old.rsi && old.rsi.on) out.push(mkInd('RSI', { p: { n: old.rsi.n } }));
    if (old.macd && old.macd.on) out.push(mkInd('MACD'));
    return out;
  } catch (e) { return defaultInds(); }
}
const S = {
  sym: store.get('sym', 'BTCUSDT'),
  tf: store.get('tf', '1h'),
  inds: loadInds(),
  watch: store.get('watch', ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT']),
  draw: store.get('draw', {}),
  filter: store.get('filter', 'USDT'),
  ctype: store.get('ctype', 'candles'),
  scale: store.get('scale', 'normal'),
  favs: store.get('favs', ['15m', '1h', '4h', '1d']),
  coll: store.get('coll', false),
  magnet: store.get('magnet', false)
};
if (!TFS.some(t => t[0] === S.tf)) S.tf = '1h';
if (!CTYPES.some(t => t[0] === S.ctype)) S.ctype = 'candles';
// Linien aus Version 1 werden zu Zeichnungen
(() => {
  const old = store.get('lines', null); if (!old) return;
  for (const [sym, arr] of Object.entries(old)) (arr || []).forEach(p => (S.draw[sym] = S.draw[sym] || []).push({ id: Date.now() + Math.random(), k: 'hline', a: { t: 0, p }, c: '#2f7cf6' }));
  store.set('draw', S.draw); try { localStorage.removeItem('cw.lines'); } catch (e) {}
})();
const saveInds = () => store.set('inds', S.inds.map(({ t, p, c, w, hide }) => ({ t, p, c, w, hide })));

/* ---------- Format ---------- */
let P = 2; // Nachkommastellen des aktuellen Symbols
const nf = {};
function fmt(v, d = P) {
  if (v == null || !isFinite(v)) return '–';
  nf[d] = nf[d] || new Intl.NumberFormat('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
  return nf[d].format(v);
}
const cf = new Intl.NumberFormat('de-DE', { notation: 'compact', maximumFractionDigits: 2 });
const pf = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'always' });
function guessDec(p) { return p >= 10 ? 2 : p >= 1 ? 4 : p >= 0.01 ? 5 : p >= 0.0001 ? 7 : 8; }
const META = store.get('meta', {});
function split(sym) {
  const m = META[sym]; if (m) return [m.b, m.q];
  for (const q of QUOTES) if (sym.endsWith(q) && sym.length > q.length) return [sym.slice(0, -q.length), q];
  return [sym, ''];
}
const numStr = v => String(v).replace('.', ',');

/* ---------- Netzwerk ---------- */
let apiIdx = 0;
async function api(path) {
  let err;
  for (let i = 0; i < API.length; i++) {
    const j = (apiIdx + i) % API.length;
    try {
      const r = await fetch(API[j] + path, { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json(); apiIdx = j; return d;
    } catch (e) { err = e; }
  }
  throw err;
}
const tz = ms => -new Date(ms).getTimezoneOffset() * 60;
const intraday = () => !/[dwM]$/.test(S.tf);
function mkBar(t0, o, h, l, c, v) {
  return { t0, time: t0 / 1000 + (intraday() ? tz(t0) : 0), open: +o, high: +h, low: +l, close: +c, volume: +v };
}
// Bei der Zeitumstellung (Oktober) fallen zwei Stunden auf dieselbe Ortszeit – Zeiten müssen aber streng steigen.
function fixTimes(arr) {
  for (let i = 0; i < arr.length; i++) {
    arr[i].time = arr[i].t0 / 1000 + (intraday() ? tz(arr[i].t0) : 0);
    if (i && arr[i].time <= arr[i - 1].time) arr[i].time = arr[i - 1].time + 1;
  }
  return arr;
}
async function klines(sym, tf, endTime) {
  const d = await api(`/api/v3/klines?symbol=${sym}&interval=${tf}&limit=1000${endTime ? '&endTime=' + endTime : ''}`);
  return fixTimes(d.map(k => mkBar(k[0], k[1], k[2], k[3], k[4], k[5])));
}

/* ---------- Berechnung ---------- */
// Wendet fn auf den Teil ab dem ersten gültigen Wert an (für verkettete Indikatoren).
function from1(v, fn) {
  const s = v.findIndex(x => x != null); const o = new Array(v.length).fill(null);
  if (s < 0) return o; const r = fn(v.slice(s));
  for (let i = 0; i < r.length; i++) o[s + i] = r[i];
  return o;
}
function sma0(v, n) {
  const o = new Array(v.length).fill(null); let s = 0;
  for (let i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; if (i >= n - 1) o[i] = s / n; }
  return o;
}
const sma = (v, n) => from1(v, x => sma0(x, n));
function ema(v, n) {
  return from1(v, x => {
    const o = new Array(x.length).fill(null), k = 2 / (n + 1); if (x.length < n) return o;
    let s = 0; for (let i = 0; i < n; i++) s += x[i];
    let e = s / n; o[n - 1] = e;
    for (let i = n; i < x.length; i++) { e = x[i] * k + e * (1 - k); o[i] = e; }
    return o;
  });
}
function wma(v, n) {
  const o = new Array(v.length).fill(null), den = n * (n + 1) / 2;
  for (let i = n - 1; i < v.length; i++) { let s = 0; for (let j = 0; j < n; j++) s += v[i - j] * (n - j); o[i] = s / den; }
  return o;
}
function rma(x, n) { // Wilder-Glättung
  const o = new Array(x.length).fill(null); if (x.length < n) return o;
  let s = 0; for (let i = 0; i < n; i++) s += x[i];
  let r = s / n; o[n - 1] = r;
  for (let i = n; i < x.length; i++) { r = (r * (n - 1) + x[i]) / n; o[i] = r; }
  return o;
}
function rsi(v, n) {
  const o = new Array(v.length).fill(null); if (v.length <= n) return o;
  const up = [], dn = [];
  for (let i = 1; i < v.length; i++) { const d = v[i] - v[i - 1]; up.push(Math.max(d, 0)); dn.push(Math.max(-d, 0)); }
  const a = rma(up, n), b = rma(dn, n);
  for (let i = 0; i < a.length; i++) if (a[i] != null) o[i + 1] = b[i] === 0 ? 100 : 100 - 100 / (1 + a[i] / b[i]);
  return o;
}
function bbands(v, n, k) {
  const m = sma0(v, n), u = new Array(v.length).fill(null), d = new Array(v.length).fill(null);
  for (let i = n - 1; i < v.length; i++) {
    let s = 0; for (let j = i - n + 1; j <= i; j++) s += (v[j] - m[i]) ** 2;
    const sd = Math.sqrt(s / n); u[i] = m[i] + k * sd; d[i] = m[i] - k * sd;
  }
  return { m, u, d };
}
function macd(v, f, s, g) {
  const a = ema(v, f), b = ema(v, s);
  const m = v.map((_, i) => a[i] != null && b[i] != null ? a[i] - b[i] : null);
  const sig = ema(m, g);
  return { m, s: sig, h: m.map((x, i) => x != null && sig[i] != null ? x - sig[i] : null) };
}
function stoch(bars, n, sm, d) {
  const raw = bars.map((b, i) => {
    if (i < n - 1) return null;
    let hh = -Infinity, ll = Infinity;
    for (let j = i - n + 1; j <= i; j++) { if (bars[j].high > hh) hh = bars[j].high; if (bars[j].low < ll) ll = bars[j].low; }
    return hh === ll ? 50 : 100 * (b.close - ll) / (hh - ll);
  });
  const k = sma(raw, sm);
  return { k, d: sma(k, d) };
}
function atr(bars, n) {
  const tr = bars.map((b, i) => i ? Math.max(b.high - b.low, Math.abs(b.high - bars[i - 1].close), Math.abs(b.low - bars[i - 1].close)) : b.high - b.low);
  return rma(tr, n);
}
function compute(x) {
  const c = B.map(b => b.close), p = x.p;
  switch (x.t) {
    case 'SMA': return { l: sma0(c, p.n) };
    case 'EMA': return { l: ema(c, p.n) };
    case 'WMA': return { l: wma(c, p.n) };
    case 'BB': return bbands(c, p.n, p.k);
    case 'VOL': return {};
    case 'RSI': return { l: rsi(c, p.n) };
    case 'MACD': return macd(c, p.f, p.s, p.g);
    case 'STOCH': return stoch(B, p.n, p.sm, p.d);
    case 'ATR': return { l: atr(B, p.n) };
  }
  return {};
}
function label(x) {
  const C = CAT[x.t];
  return [C.short].concat(C.p.filter(q => !['ob', 'os'].includes(q[0])).map(q => numStr(x.p[q[0]]))).join(' ');
}

/* ---------- Chart ---------- */
let B = [], idx = new Map(), chart = null, cs = null;
let loadingMore = false, noMore = false, loadSeq = 0, hovering = false, pendingRange = null;
let hoverIdx = null, selId = null, paneRO = null, prim = null;
const probe = document.createElement('span'); probe.style.display = 'none'; document.body.appendChild(probe);
function tc(v) { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; }
const UP = '#14a37f', DOWN = '#e5484d';
function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
const priceFmt = (d = P) => ({ type: 'custom', minMove: 10 ** -d, formatter: v => fmt(v, d) });
const pctFmt = { type: 'price', precision: 2, minMove: 0.01 };

function build() {
  const range = chart ? chart.timeScale().getVisibleLogicalRange() : null;
  if (chart) { chart.remove(); chart = null; }
  if (paneRO) { paneRO.disconnect(); paneRO = null; }
  const el = $('chart'), grid = tc('--line');
  const volOn = S.inds.some(x => x.t === 'VOL' && !x.hide);
  chart = LC.createChart(el, {
    autoSize: true,
    layout: {
      background: { type: 'solid', color: tc('--bg') }, textColor: tc('--dim'), fontSize: 11,
      fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
      panes: { separatorColor: grid, separatorHoverColor: grid, enableResize: true }, attributionLogo: true
    },
    grid: { vertLines: { color: grid }, horzLines: { color: grid } },
    crosshair: { mode: LC.CrosshairMode.Normal },
    rightPriceScale: { borderColor: grid, mode: S.scale === 'log' ? 1 : S.scale === 'pct' ? 2 : 0, scaleMargins: { top: 0.08, bottom: volOn ? 0.2 : 0.08 } },
    timeScale: { borderColor: grid, timeVisible: intraday(), secondsVisible: false, rightOffset: 6, minBarSpacing: 0.5 },
    localization: { locale: 'de-DE', dateFormat: 'dd.MM.yy' },
    handleScale: { axisPressedMouseMove: { time: true, price: true } }
  });
  cs = mkMain();
  prim = new DrawPrim(); cs.attachPrimitive(prim);
  let pane = 1;
  for (const x of S.inds) {
    const C = CAT[x.t], pi = C.pane ? pane++ : 0, vis = !x.hide;
    const L = (color, pfm, extra = {}) => chart.addSeries(LC.LineSeries, Object.assign({
      color, lineWidth: x.w, visible: vis, lastValueVisible: !!C.pane, priceLineVisible: false, crosshairMarkerVisible: false, priceFormat: pfm
    }, extra), pi);
    x.s = []; x.pane = pi;
    switch (x.t) {
      case 'SMA': case 'EMA': case 'WMA': x.s.push(['l', L(x.c.l, priceFmt())]); break;
      case 'BB':
        x.s.push(['u', L(x.c.u, priceFmt(), { lineWidth: 1 })], ['m', L(x.c.m, priceFmt(), { lineWidth: 1 })], ['d', L(x.c.d, priceFmt(), { lineWidth: 1 })]); break;
      case 'VOL': {
        const s = chart.addSeries(LC.HistogramSeries, { priceScaleId: 'vol', visible: vis, priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false }, 0);
        chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
        x.s.push(['v', s]); break;
      }
      case 'RSI': {
        const s = L(x.c.l, pctFmt);
        [x.p.ob, x.p.os].forEach(p => s.createPriceLine({ price: p, color: tc('--faint'), lineWidth: 1, lineStyle: 2, axisLabelVisible: false }));
        x.s.push(['l', s]); break;
      }
      case 'MACD': {
        const pfm = priceFmt(Math.min(P + 2, 8));
        x.s.push(['h', chart.addSeries(LC.HistogramSeries, { visible: vis, priceLineVisible: false, lastValueVisible: false, priceFormat: pfm }, pi)]);
        x.s.push(['m', L(x.c.m, pfm)], ['s', L(x.c.s, pfm)]); break;
      }
      case 'STOCH': {
        const k = L(x.c.k, pctFmt);
        [80, 20].forEach(p => k.createPriceLine({ price: p, color: tc('--faint'), lineWidth: 1, lineStyle: 2, axisLabelVisible: false }));
        x.s.push(['k', k], ['d', L(x.c.d, pctFmt)]); break;
      }
      case 'ATR': x.s.push(['l', L(x.c.l, priceFmt())]); break;
    }
  }
  const ps = chart.panes();
  if (ps.length > 1) { ps[0].setStretchFactor(ps.length > 2 ? 2.6 : 3); for (let i = 1; i < ps.length; i++) ps[i].setStretchFactor(1); }

  chart.subscribeCrosshairMove(onCross);
  chart.subscribeClick(onClick);
  chart.timeScale().subscribeVisibleLogicalRangeChange(onRange);
  setAll();
  if (pendingRange != null && B.length) applyRange(pendingRange);
  else if (range && B.length) chart.timeScale().setVisibleLogicalRange(range);
  else showRecent();
  pendingRange = null;
  buildLegend();
  paneRO = new ResizeObserver(placeLegends);
  paneRO.observe($('chart'));
  chart.panes().forEach(p => { const e = p.getHTMLElement(); if (e) paneRO.observe(e); });
  requestAnimationFrame(placeLegends);
}
function mkMain() {
  const o = { priceFormat: priceFmt() };
  switch (S.ctype) {
    case 'line': return chart.addSeries(LC.LineSeries, Object.assign(o, { color: '#2f7cf6', lineWidth: 2 }));
    case 'area': return chart.addSeries(LC.AreaSeries, Object.assign(o, { lineColor: '#2f7cf6', topColor: 'rgba(47,124,246,.32)', bottomColor: 'rgba(47,124,246,0)', lineWidth: 2 }));
    case 'bars': return chart.addSeries(LC.BarSeries, Object.assign(o, { upColor: UP, downColor: DOWN, thinBars: false }));
  }
  return chart.addSeries(LC.CandlestickSeries, Object.assign(o, { upColor: UP, downColor: DOWN, wickUpColor: UP, wickDownColor: DOWN, borderVisible: false }));
}
function heikin(bars) {
  const o = []; let po, pc;
  for (const b of bars) {
    const c = (b.open + b.high + b.low + b.close) / 4, op = po == null ? (b.open + b.close) / 2 : (po + pc) / 2;
    o.push({ time: b.time, open: op, close: c, high: Math.max(b.high, op, c), low: Math.min(b.low, op, c) }); po = op; pc = c;
  }
  return o;
}
function mainData() {
  if (S.ctype === 'line' || S.ctype === 'area') return B.map(b => ({ time: b.time, value: b.close }));
  if (S.ctype === 'ha') return heikin(B);
  return B;
}
function mainPoint(i) {
  const b = B[i];
  if (S.ctype === 'line' || S.ctype === 'area') return { time: b.time, value: b.close };
  if (S.ctype === 'ha') { const h = heikin(B.slice(Math.max(0, i - 300), i + 1)); return h[h.length - 1]; }
  return b;
}
function applyRange(days) {
  const ts = chart.timeScale(), last = B[B.length - 1].time;
  if (!days) { ts.fitContent(); return; }
  const from = Math.max(B[0].time, last - days * 86400);
  ts.setVisibleRange({ from, to: last });
}
function showRecent() {
  if (!chart || !B.length) return;
  const n = window.innerWidth < 600 ? 90 : 160;
  chart.timeScale().setVisibleLogicalRange({ from: B.length - n, to: B.length + 6 });
}
function pt(x, k, i) {
  const b = B[i];
  if (x.t === 'VOL') return { time: b.time, value: b.volume, color: rgba(b.close >= b.open ? x.c.up : x.c.dn, 0.4) };
  const v = x.R[k] ? x.R[k][i] : null;
  if (v == null) return { time: b.time };
  if (x.t === 'MACD' && k === 'h') return { time: b.time, value: v, color: rgba(v >= 0 ? x.c.hu : x.c.hd, 0.6) };
  return { time: b.time, value: v };
}
function setAll() {
  if (!chart) return;
  idx = new Map(B.map((b, i) => [b.time, i]));
  cs.setData(mainData());
  for (const x of S.inds) { x.R = compute(x); for (const [k, s] of x.s) s.setData(B.map((_, i) => pt(x, k, i))); }
  legend();
}
function tick(bar) {
  const last = B[B.length - 1];
  if (!last || bar.t0 < last.t0) return;
  if (bar.t0 === last.t0) { bar.time = last.time; B[B.length - 1] = bar; }
  else { if (bar.time <= last.time) bar.time = last.time + 1; B.push(bar); idx.set(bar.time, B.length - 1); }
  const i = B.length - 1;
  cs.update(mainPoint(i));
  for (const x of S.inds) { x.R = compute(x); for (const [k, s] of x.s) s.update(pt(x, k, i)); }
  head();
  if (!hovering) legend();
}

/* ---------- Mehr Historie beim Zurückscrollen ---------- */
function onRange(r) {
  if (!r || loadingMore || noMore || !B.length || r.from > 40 || B.length >= MAX_BARS) return;
  loadMore();
}
async function loadMore() {
  loadingMore = true;
  const seq = loadSeq, sym = S.sym, tf = S.tf;
  try {
    const older = await klines(sym, tf, B[0].t0 - 1);
    if (seq !== loadSeq) return;
    const fresh = older.filter(b => b.t0 < B[0].t0);
    if (!fresh.length) { noMore = true; return; }
    if (older.length < 1000) noMore = true;
    const r = chart.timeScale().getVisibleLogicalRange();
    B = fixTimes(fresh.concat(B));
    setAll();
    if (r) chart.timeScale().setVisibleLogicalRange({ from: r.from + fresh.length, to: r.to + fresh.length });
  } catch (e) {
    // nächster Scroll versucht es erneut
  } finally { loadingMore = false; }
}

/* ---------- Legende mit Auge, Zahnrad und X ---------- */
const ICON = {
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 5.6A10.6 10.6 0 0 1 12 5.5c6.4 0 10 6.5 10 6.5a17 17 0 0 1-3.1 3.9M6.6 6.6A16.5 16.5 0 0 0 2 12s3.6 6.5 10 6.5a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};
function lrow(x) {
  return `<div class="lrow${x.hide ? ' off' : ''}${selId === x.id ? ' sel' : ''}" data-id="${x.id}">
    <button class="lname" data-act="sel">${esc(label(x))}</button><span class="lval num" data-v="${x.id}"></span>
    <span class="lbtns"><button data-act="eye" aria-label="${x.hide ? 'Einblenden' : 'Ausblenden'}">${x.hide ? ICON.eyeOff : ICON.eye}</button><button data-act="set" aria-label="Einstellungen">${ICON.gear}</button><button data-act="del" aria-label="Entfernen">${ICON.x}</button></span></div>`;
}
function buildLegend() {
  const [base, q] = split(S.sym), tf = TFS.find(t => t[0] === S.tf)[1];
  const ov = S.inds.filter(x => !CAT[x.t].pane);
  const chev = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${S.coll ? 'M4 6l4 4 4-4' : 'M4 10l4-4 4 4'}"/></svg>`;
  $('legend').innerHTML = `<div class="row"><b>${esc(base)}/${esc(q)} · ${esc(tf)} · Binance</b></div><div class="row num" id="ohlc"></div>`
    + (S.coll ? '' : ov.map(lrow).join(''))
    + (ov.length ? `<button class="lcoll" data-act="coll" aria-label="${S.coll ? 'Indikatoren ausklappen' : 'Indikatoren einklappen'}">${chev}${S.coll ? ov.length : ''}</button>` : '');
  $('paneLegends').innerHTML = S.inds.filter(x => CAT[x.t].pane).map(x => `<div class="plg" data-pane="${x.pane}">${lrow(x)}</div>`).join('');
  legend(hoverIdx);
  placeLegends();
}
function placeLegends() {
  if (!chart) return;
  const top = $('chartWrap').getBoundingClientRect().top, ps = chart.panes();
  for (const d of $('paneLegends').children) {
    const p = ps[+d.dataset.pane], e = p && p.getHTMLElement();
    if (!e) { d.hidden = true; continue; }
    d.hidden = false; d.style.top = (e.getBoundingClientRect().top - top + 4) + 'px';
  }
}
function vals(x, i) {
  const R = x.R || {}, v = k => R[k] ? R[k][i] : null, sp = (c, t) => `<span style="color:${c}">${t}</span>`;
  switch (x.t) {
    case 'SMA': case 'EMA': case 'WMA': return sp(x.c.l, fmt(v('l')));
    case 'BB': return sp(x.c.m, fmt(v('m'))) + ' ' + sp(x.c.u, fmt(v('u'))) + ' ' + sp(x.c.d, fmt(v('d')));
    case 'VOL': { const b = B[i]; return sp(b.close >= b.open ? x.c.up : x.c.dn, cf.format(b.volume)); }
    case 'RSI': return sp(x.c.l, fmt(v('l'), 2));
    case 'MACD': { const d = Math.min(P + 2, 8), h = v('h'); return sp(h != null && h < 0 ? x.c.hd : x.c.hu, fmt(h, d)) + ' ' + sp(x.c.m, fmt(v('m'), d)) + ' ' + sp(x.c.s, fmt(v('s'), d)); }
    case 'STOCH': return sp(x.c.k, fmt(v('k'), 2)) + ' ' + sp(x.c.d, fmt(v('d'), 2));
    case 'ATR': return sp(x.c.l, fmt(v('l')));
  }
  return '';
}
function onCross(p) {
  onCrossDraw(p);
  hovering = !!(p && p.time !== undefined && p.point);
  hoverIdx = hovering ? idx.get(p.time) : null;
  legend(hoverIdx);
}
function legend(i) {
  const o = $('ohlc');
  if (!B.length || !o) { if (o) o.innerHTML = ''; return; }
  if (i == null || i < 0) i = B.length - 1;
  const b = B[i], prev = B[i - 1], ch = prev ? (b.close / prev.close - 1) * 100 : null;
  const cls = b.close >= b.open ? 'up' : 'down';
  o.innerHTML = `O <span class="${cls}">${fmt(b.open)}</span> H <span class="${cls}">${fmt(b.high)}</span> L <span class="${cls}">${fmt(b.low)}</span> C <span class="${cls}">${fmt(b.close)}</span>${ch == null ? '' : ` <span class="${ch >= 0 ? 'up' : 'down'}">${pf.format(ch)} %</span>`}`;
  for (const x of S.inds) {
    const e = document.querySelector(`[data-v="${x.id}"]`);
    if (e) e.innerHTML = x.hide ? '' : vals(x, i);
  }
}
function selectRow(id) {
  selId = selId === id ? null : id;
  document.querySelectorAll('.lrow').forEach(r => r.classList.toggle('sel', +r.dataset.id === selId));
}
function onLegendClick(e) {
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.dataset.act === 'coll') { e.stopPropagation(); S.coll = !S.coll; store.set('coll', S.coll); buildLegend(); return; }
  const row = b.closest('.lrow'), id = +row.dataset.id, x = S.inds.find(y => y.id === id); if (!x) return;
  e.stopPropagation();
  const act = b.dataset.act;
  if (act === 'sel') return selectRow(id);
  if (act === 'eye') {
    x.hide = !x.hide; saveInds();
    if (x.t === 'VOL') build(); else { x.s.forEach(([, s]) => s.applyOptions({ visible: !x.hide })); buildLegend(); }
  } else if (act === 'set') openSettings(x);
  else if (act === 'del') { S.inds = S.inds.filter(y => y !== x); selId = null; saveInds(); build(); }
}

/* ---------- Zeichnen ---------- */
const TOOLS = [
  ['trend', 'Trendlinie', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 19L19 5"/><circle cx="5" cy="19" r="2" fill="currentColor"/><circle cx="19" cy="5" r="2" fill="currentColor"/></svg>'],
  ['ray', 'Strahl', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 19L22 4"/><circle cx="5" cy="19" r="2" fill="currentColor"/><circle cx="12" cy="13" r="2" fill="currentColor"/></svg>'],
  ['hline', 'Horizontale Linie', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2 12h20"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>'],
  ['vline', 'Vertikale Linie', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v20"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>'],
  ['rect', 'Rechteck', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="6" width="16" height="12" rx="1" fill="currentColor" fill-opacity=".2"/></svg>'],
  ['fib', 'Fibonacci-Retracement', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 5h18M3 10h18M3 14h18M3 19h18"/><path d="M5 19L19 5" stroke-dasharray="2 2"/></svg>']
];
const ONE_PT = ['hline', 'vline'];
const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const FIBC = ['#8a92a0', '#e5484d', '#f5a524', '#14a37f', '#18b5c9', '#2f7cf6', '#8a92a0'];
const DCOL = ['#2f7cf6', '#e5484d', '#14a37f', '#f5a524', '#b05be8', '#8a92a0'];
let tool = null, tmp = null, selDraw = null, drag = null, noClickUntil = 0, clearArm = false;
const curDraws = () => S.draw[S.sym] || (S.draw[S.sym] = []);
const saveDraw = () => store.set('draw', S.draw);
const tfMs = () => TF(S.tf)[4];
// Zeitanker in ms <-> logischer Index (auch vor/nach den geladenen Kerzen)
function t2l(t) {
  const n = B.length; if (!n) return null; const ms = tfMs();
  if (t <= B[0].t0) return (t - B[0].t0) / ms;
  if (t >= B[n - 1].t0) return n - 1 + (t - B[n - 1].t0) / ms;
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (B[m].t0 <= t) lo = m; else hi = m; }
  return lo + (t - B[lo].t0) / (B[hi].t0 - B[lo].t0);
}
function l2t(l) {
  const n = B.length, ms = tfMs();
  if (l <= 0) return B[0].t0 + l * ms;
  if (l >= n - 1) return B[n - 1].t0 + (l - (n - 1)) * ms;
  const i = Math.floor(l); return B[i].t0 + (l - i) * (B[i + 1].t0 - B[i].t0);
}
function anchorAt(x, y, snap = true) {
  if (!chart || !B.length) return null;
  let l = chart.timeScale().coordinateToLogical(x), p = cs.coordinateToPrice(y);
  if (l == null || p == null) return null;
  if (snap) l = Math.round(l);
  if (S.magnet && snap) {
    const b = B[l];
    if (b) { let best = p, bd = Infinity; for (const v of [b.open, b.high, b.low, b.close]) { const yy = cs.priceToCoordinate(v); if (yy != null && Math.abs(yy - y) < bd) { bd = Math.abs(yy - y); best = v; } } p = best; }
  }
  return { t: l2t(l), p: +p };
}
function paneSize() { const e = chart && chart.panes()[0].getHTMLElement(); return e ? { w: e.clientWidth, h: e.clientHeight } : { w: 0, h: 0 }; }
function farPoint(ax, ay, bx, by, W) { // Strahl bis zum Rand verlängern
  const dx = bx - ax, dy = by - ay;
  if (Math.abs(dx) < 1e-6) return [ax, dy >= 0 ? 1e5 : -1e5];
  const k = ((dx > 0 ? W + 50 : -50) - ax) / dx; return [ax + dx * k, ay + dy * k];
}
class DrawPrim {
  constructor() { this.items = []; this.av = []; const me = this; this.pv = [{ zOrder: () => 'top', renderer: () => ({ draw: t => me.draw(t) }) }]; }
  attached(p) { this.req = p.requestUpdate; }
  detached() { this.req = null; }
  paneViews() { return this.pv; }
  priceAxisViews() { return this.av; }
  updateAllViews() {
    if (!chart || !B.length) { this.items = []; this.av = []; return; }
    const ts = chart.timeScale();
    const X = t => { const l = t2l(t); return l == null ? null : ts.logicalToCoordinate(l); };
    const list = curDraws().concat(tmp ? [tmp] : []);
    this.items = list.map(d => {
      const o = { d, ax: d.k === 'hline' ? null : X(d.a.t), ay: d.k === 'vline' ? null : cs.priceToCoordinate(d.a.p) };
      if (d.b) { o.bx = X(d.b.t); o.by = cs.priceToCoordinate(d.b.p); }
      return o;
    });
    this.av = this.items.filter(o => o.d.k === 'hline' && o.ay != null).map(o => ({
      coordinate: () => o.ay, text: () => fmt(o.d.a.p), textColor: () => '#fff', backColor: () => o.d.c, visible: () => true, tickVisible: () => true
    }));
  }
  draw(target) {
    target.useBitmapCoordinateSpace(sc => {
      const c = sc.context, hr = sc.horizontalPixelRatio, vr = sc.verticalPixelRatio, W = sc.bitmapSize.width / hr, H = sc.bitmapSize.height / vr;
      const L = (x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1 * hr, y1 * vr); c.lineTo(x2 * hr, y2 * vr); c.stroke(); };
      const bg = tc('--bg');
      for (const o of this.items) {
        const d = o.d, sel = d.id === selDraw || d === tmp;
        c.strokeStyle = d.c; c.fillStyle = d.c; c.lineWidth = Math.max(1, Math.round((sel ? 2 : 1.5) * hr)); c.setLineDash([]);
        const has2 = o.bx != null && o.by != null && o.ax != null && o.ay != null;
        switch (d.k) {
          case 'trend': if (has2) L(o.ax, o.ay, o.bx, o.by); break;
          case 'ray': if (has2) { const [fx, fy] = farPoint(o.ax, o.ay, o.bx, o.by, W); L(o.ax, o.ay, fx, fy); } break;
          case 'hline': if (o.ay != null) L(0, o.ay, W, o.ay); break;
          case 'vline': if (o.ax != null) L(o.ax, 0, o.ax, H); break;
          case 'rect': if (has2) {
            const x = Math.min(o.ax, o.bx), y = Math.min(o.ay, o.by), w = Math.abs(o.bx - o.ax), h = Math.abs(o.by - o.ay);
            c.globalAlpha = 0.14; c.fillRect(x * hr, y * vr, w * hr, h * vr); c.globalAlpha = 1; c.strokeRect(x * hr, y * vr, w * hr, h * vr);
          } break;
          case 'fib': if (has2) {
            const x1 = Math.min(o.ax, o.bx), x2 = Math.max(o.ax, o.bx);
            const ys = FIB.map(f => cs.priceToCoordinate(d.b.p + (d.a.p - d.b.p) * f));
            c.font = `${Math.round(11 * vr)}px -apple-system,BlinkMacSystemFont,sans-serif`; c.textBaseline = 'bottom';
            for (let i = 0; i < FIB.length; i++) {
              if (ys[i] == null) continue;
              if (i < FIB.length - 1 && ys[i + 1] != null) { c.globalAlpha = 0.08; c.fillStyle = FIBC[i + 1]; c.fillRect(x1 * hr, Math.min(ys[i], ys[i + 1]) * vr, (x2 - x1) * hr, Math.abs(ys[i + 1] - ys[i]) * vr); c.globalAlpha = 1; }
              c.lineWidth = Math.max(1, Math.round(hr)); c.strokeStyle = FIBC[i]; L(x1, ys[i], x2, ys[i]);
              c.fillStyle = FIBC[i]; c.fillText(`${String(FIB[i]).replace('.', ',')} (${fmt(d.b.p + (d.a.p - d.b.p) * FIB[i])})`, (x1 + 4) * hr, (ys[i] - 2) * vr);
            }
            c.strokeStyle = d.c; c.setLineDash([4 * hr, 4 * hr]); L(o.ax, o.ay, o.bx, o.by); c.setLineDash([]);
          } break;
        }
        if (sel) { // Griffe
          const pts = [];
          if (d.k === 'hline') { if (o.ay != null) pts.push([W / 2, o.ay]); }
          else if (d.k === 'vline') { if (o.ax != null) pts.push([o.ax, H / 2]); }
          else { if (o.ax != null && o.ay != null) pts.push([o.ax, o.ay]); if (o.bx != null && o.by != null && d !== tmp) pts.push([o.bx, o.by]); }
          for (const [x, y] of pts) {
            c.beginPath(); c.arc(x * hr, y * vr, 6 * hr, 0, Math.PI * 2); c.fillStyle = bg; c.fill(); c.lineWidth = Math.round(2 * hr); c.strokeStyle = d.c; c.stroke();
          }
        }
      }
    });
  }
}
function redraw() { if (prim && prim.req) prim.req(); }
function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
function hitTest(x, y, touch) {
  if (!prim) return null;
  const tol = touch ? 16 : 8, W = paneSize().w;
  for (let i = prim.items.length - 1; i >= 0; i--) {
    const o = prim.items[i], d = o.d; if (d === tmp) continue;
    const has2 = o.bx != null && o.by != null && o.ax != null && o.ay != null;
    if (d.id === selDraw && d.k !== 'hline' && d.k !== 'vline') { // Griffe zuerst
      if (o.ax != null && o.ay != null && Math.hypot(x - o.ax, y - o.ay) < tol + 6) return { d, part: 'a' };
      if (has2 && Math.hypot(x - o.bx, y - o.by) < tol + 6) return { d, part: 'b' };
    }
    let hit = false;
    switch (d.k) {
      case 'trend': hit = has2 && segDist(x, y, o.ax, o.ay, o.bx, o.by) < tol; break;
      case 'ray': if (has2) { const [fx, fy] = farPoint(o.ax, o.ay, o.bx, o.by, W); hit = segDist(x, y, o.ax, o.ay, fx, fy) < tol; } break;
      case 'hline': hit = o.ay != null && Math.abs(y - o.ay) < tol; break;
      case 'vline': hit = o.ax != null && Math.abs(x - o.ax) < tol; break;
      case 'rect': if (has2) {
        const x1 = Math.min(o.ax, o.bx), x2 = Math.max(o.ax, o.bx), y1 = Math.min(o.ay, o.by), y2 = Math.max(o.ay, o.by);
        hit = x > x1 - tol && x < x2 + tol && y > y1 - tol && y < y2 + tol;
      } break;
      case 'fib': if (has2) {
        const x1 = Math.min(o.ax, o.bx), x2 = Math.max(o.ax, o.bx);
        hit = x > x1 - tol && x < x2 + tol && FIB.some(f => { const yy = cs.priceToCoordinate(d.b.p + (d.a.p - d.b.p) * f); return yy != null && Math.abs(y - yy) < tol; });
      } break;
    }
    if (hit) return { d, part: 'body' };
  }
  return null;
}
function hint(t) { const h = $('hint'); h.hidden = !t; h.textContent = t; }
function setTool(k) {
  tool = k; tmp = null; clearArm = false;
  if (k) selectDraw(null);
  renderDrawBar(); hint(k ? (ONE_PT.includes(k) ? 'Tippe in den Chart' : 'Ersten Punkt setzen') : '');
  redraw();
}
function renderDrawBar() {
  const on = $('penBtn').getAttribute('aria-pressed') === 'true';
  const bar = $('drawBar'); bar.hidden = !on; if (!on) return;
  bar.innerHTML = TOOLS.map(([k, l, ic]) => `<button class="bb" data-tool="${k}" aria-pressed="${tool === k}" title="${l}" aria-label="${l}">${ic}</button>`).join('')
    + `<span class="sep"></span><button class="bb" id="magBtn" aria-pressed="${S.magnet}" title="Magnet: an Eröffnung/Hoch/Tief/Schluss einrasten" aria-label="Magnet"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 3v9a6 6 0 0 0 12 0V3"/><path d="M6 7h4M14 7h4"/></svg></button>`
    + `<button class="bb${clearArm ? ' warn' : ''}" id="clearAll" title="Alle Zeichnungen löschen" aria-label="Alle Zeichnungen löschen">${clearArm ? 'Alle löschen?' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>'}</button>`;
}
function selectDraw(id) {
  selDraw = id; const d = curDraws().find(x => x.id === id), b = $('selBar');
  if (!d) { selDraw = null; b.hidden = true; redraw(); return; }
  b.innerHTML = DCOL.map(col => `<button class="sw2" data-col="${col}" aria-pressed="${d.c === col}" aria-label="Farbe"><i style="background:${col}"></i></button>`).join('')
    + `<button class="del" id="delDraw">Löschen</button>`;
  b.hidden = false; redraw();
}
function deleteDraw() {
  if (selDraw == null) return;
  S.draw[S.sym] = curDraws().filter(d => d.id !== selDraw); saveDraw(); selectDraw(null);
}
function onClick(p) {
  if (selId != null) selectRow(selId);
  if (Date.now() < noClickUntil) return;
  if (!p || !p.point || (p.paneIndex || 0) !== 0) { if (!tool) selectDraw(null); return; }
  if (tool) return; // Punkte setzen läuft über placeAt (eigene Tipp-Erkennung, auch bei schnellem Tippen)
  const h = hitTest(p.point.x, p.point.y, matchMedia('(hover:none)').matches);
  selectDraw(h ? h.d.id : null);
}
function placeAt(x, y) {
  const a = anchorAt(x, y); if (!a) return;
  noClickUntil = Date.now() + 400; // der Klick desselben Tippens soll die neue Zeichnung nicht abwählen
  if (ONE_PT.includes(tool)) { finish({ id: Date.now(), k: tool, a, c: DCOL[0] }); return; }
  if (!tmp) { tmp = { id: Date.now(), k: tool, a, b: { ...a }, c: DCOL[0] }; hint('Zweiten Punkt setzen'); redraw(); return; }
  tmp.b = a; const d = tmp; tmp = null; finish(d);
}
let tap = null;
$('chart').addEventListener('pointerdown', e => { if (tool) tap = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId }; }, true);
$('chart').addEventListener('pointerup', e => {
  if (!tool || !tap || e.pointerId !== tap.id) return;
  const ok = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8 && Date.now() - tap.t < 600; tap = null;
  if (!ok) return;
  const pos = panePos(e); if (pos) placeAt(pos.x, pos.y);
}, true);
function finish(d) {
  curDraws().push(d); saveDraw(); tool = null; tmp = null; hint(''); renderDrawBar(); selectDraw(d.id);
}
function onCrossDraw(p) {
  if (!tmp || !p || !p.point || (p.paneIndex || 0) !== 0) return;
  const a = anchorAt(p.point.x, p.point.y); if (a) { tmp.b = a; redraw(); }
}
// Ziehen von Zeichnungen (Maus und Finger)
function panePos(e, clamp) {
  const el = chart && chart.panes()[0].getHTMLElement(); if (!el) return null;
  const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (clamp) return { x: Math.max(0, Math.min(r.width, x)), y: Math.max(0, Math.min(r.height, y)) };
  return x >= 0 && y >= 0 && x <= r.width && y <= r.height ? { x, y } : null;
}
function onDown(e) {
  if (tool || !chart || !B.length) return;
  const pos = panePos(e); if (!pos) return;
  const touch = e.pointerType !== 'mouse', h = hitTest(pos.x, pos.y, touch);
  if (!h || (touch && h.d.id !== selDraw)) return;
  const d = h.d;
  drag = { d, part: h.part, a0: { ...d.a }, b0: d.b ? { ...d.b } : null, l0: chart.timeScale().coordinateToLogical(pos.x), p0: cs.coordinateToPrice(pos.y), moved: false, id: e.pointerId };
  chart.applyOptions({ handleScroll: false, handleScale: false });
  if (selDraw !== d.id) selectDraw(d.id);
  e.preventDefault();
}
function onMove(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const pos = panePos(e, true); if (!pos) return;
  const d = drag.d; drag.moved = true;
  if (drag.part === 'a' || drag.part === 'b') {
    const a = anchorAt(pos.x, pos.y); if (a) d[drag.part] = a;
  } else {
    const l = chart.timeScale().coordinateToLogical(pos.x), p = cs.coordinateToPrice(pos.y);
    if (l == null || p == null || drag.l0 == null || drag.p0 == null) return;
    const dl = Math.round(l - drag.l0), dp = p - drag.p0;
    const mv = q => ({ t: d.k === 'hline' ? q.t : l2t(t2l(q.t) + dl), p: d.k === 'vline' ? q.p : q.p + dp });
    d.a = mv(drag.a0); if (drag.b0) d.b = mv(drag.b0);
  }
  redraw();
}
function onUp(e) {
  if (!drag || (e && e.pointerId !== drag.id)) return;
  if (drag.moved) { saveDraw(); noClickUntil = Date.now() + 350; }
  drag = null;
  if (chart) chart.applyOptions({ handleScroll: true, handleScale: { axisPressedMouseMove: { time: true, price: true }, mouseWheel: true, pinch: true } });
}
$('chart').addEventListener('pointerdown', onDown, true);
window.addEventListener('pointermove', onMove);
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);
$('chart').addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false });

/* ---------- Kopfzeile ---------- */
const PX = {}; // Symbol -> {c, o, q}
function head() {
  const [base, q] = split(S.sym);
  $('symName').innerHTML = `${esc(base)}<small>/${esc(q)}</small>`;
  const last = B[B.length - 1], t = PX[S.sym];
  const c = last ? last.close : t ? t.c : null;
  $('symPx').textContent = c == null ? '–' : fmt(c);
  const ch = t && t.o ? (c / t.o - 1) * 100 : null;
  const e = $('symChg'); e.textContent = ch == null ? '' : pf.format(ch) + ' %'; e.className = 'num ' + (ch == null ? '' : ch >= 0 ? 'up' : 'down');
  $('star').setAttribute('aria-pressed', S.watch.includes(S.sym));
  document.title = c == null ? 'Chartwerk' : `${base} ${fmt(c)} · Chartwerk`;
}

/* ---------- Laden ---------- */
function status(t) { const s = $('status'); s.hidden = !t; s.textContent = t || ''; }
async function load() {
  const seq = ++loadSeq, sym = S.sym, tf = S.tf;
  noMore = false; loadingMore = false; B = []; tool = null; tmp = null; hint(''); selDraw = null; $('selBar').hidden = true; renderDrawBar();
  status('Lade Kursdaten …');
  head();
  try {
    const [bars, info] = await Promise.all([
      klines(sym, tf),
      META[sym] ? Promise.resolve(null) : api(`/api/v3/exchangeInfo?symbol=${sym}`).catch(() => null)
    ]);
    if (seq !== loadSeq) return;
    if (info && info.symbols && info.symbols[0]) {
      const s = info.symbols[0], f = (s.filters || []).find(x => x.filterType === 'PRICE_FILTER');
      const tick = f ? f.tickSize.replace(/0+$/, '') : '';
      META[sym] = { b: s.baseAsset, q: s.quoteAsset, d: tick.includes('.') ? tick.split('.')[1].length : 0 };
      store.set('meta', META);
    }
    P = META[sym] && META[sym].d != null ? META[sym].d : (bars.length ? guessDec(bars[bars.length - 1].close) : 2);
    if (bars.length < 1000) noMore = true;
    B = bars;
    if (chart) { chart.remove(); chart = null; } // neues Symbol/Zeiteinheit: Ansicht neu
    build();
    if (!bars.length) status('Für dieses Symbol gibt es keine Kursdaten.'); else status('');
    head();
  } catch (e) {
    if (seq !== loadSeq) return;
    status('Keine Verbindung zu den Kursdaten. Prüfe deine Internetverbindung – die App versucht es automatisch erneut.');
    setTimeout(() => { if (seq === loadSeq) load(); }, 8000);
  }
  connect();
}
async function refreshRecent() {
  if (!B.length) return load();
  const seq = loadSeq;
  try {
    const bars = await klines(S.sym, S.tf);
    if (seq !== loadSeq || !bars.length) return;
    const first = bars[0].t0;
    if (first > B[B.length - 1].t0) { B = bars; noMore = false; }
    else B = fixTimes(B.filter(b => b.t0 < first).concat(bars));
    setAll(); head();
  } catch (e) {}
}

/* ---------- Live-Daten (WebSocket) ---------- */
let ws = null, wsIdx = 0, wsTimer = null, wsBack = 1000, wsKey = '';
function connect() {
  clearTimeout(wsTimer);
  const streams = [`${S.sym.toLowerCase()}@kline_${S.tf}`]
    .concat([...new Set(S.watch.concat(S.sym))].map(s => s.toLowerCase() + '@miniTicker'));
  const key = streams.join('/');
  if (ws && ws.readyState <= 1 && key === wsKey) return;
  if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} ws = null; }
  wsKey = key;
  let sock;
  try { sock = new WebSocket(`${WSS[wsIdx]}/stream?streams=${key}`); } catch (e) { return retry(); }
  ws = sock;
  sock.onopen = () => { wsBack = 1000; };
  sock.onmessage = ev => {
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    const d = m.data; if (!d) return;
    if (d.e === 'kline') {
      const k = d.k;
      if (k.s === S.sym && k.i === S.tf && B.length) tick(mkBar(k.t, k.o, k.h, k.l, k.c, k.v));
    } else if (d.e === '24hrMiniTicker') {
      PX[d.s] = { c: +d.c, o: +d.o, q: +d.q };
      if (d.s === S.sym) head();
      listDirty = true;
    }
  };
  sock.onerror = () => {};
  sock.onclose = () => { if (ws === sock) { ws = null; retry(); } };
}
function retry() {
  wsIdx = (wsIdx + 1) % WSS.length;
  wsTimer = setTimeout(connect, wsBack); wsBack = Math.min(wsBack * 2, 30000);
}

/* ---------- Watchlist und Suche ---------- */
let ALL = null, allLoading = null, listDirty = true;
async function loadAll() {
  if (ALL) return ALL;
  if (!allLoading) allLoading = api('/api/v3/ticker/24hr?type=MINI').then(d => {
    const now = Date.now();
    ALL = d.filter(t => t.count > 0 && now - t.closeTime < 3 * 864e5).map(t => {
      const [b, q] = split(t.symbol);
      PX[t.symbol] = PX[t.symbol] || { c: +t.lastPrice, o: +t.openPrice, q: +t.quoteVolume };
      return { s: t.symbol, b, q, v: +t.quoteVolume };
    }).filter(t => t.q);
    listDirty = true; renderList(); return ALL;
  }).catch(e => { allLoading = null; throw e; });
  return allLoading;
}
async function loadWatchPx() {
  const miss = S.watch.filter(s => !PX[s]);
  if (!miss.length) return;
  try {
    const d = await api(`/api/v3/ticker/24hr?type=MINI&symbols=${encodeURIComponent(JSON.stringify(miss))}`);
    d.forEach(t => { PX[t.symbol] = { c: +t.lastPrice, o: +t.openPrice, q: +t.quoteVolume }; });
    listDirty = true; renderList(); head();
  } catch (e) {}
}
const STAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z"/></svg>';
function row(s) {
  const [b, q] = split(s), t = PX[s];
  const ch = t && t.o ? (t.c / t.o - 1) * 100 : null;
  const d = META[s] && META[s].d != null ? META[s].d : t ? guessDec(t.c) : 2;
  return `<div class="it${s === S.sym ? ' cur' : ''}" role="button" tabindex="0" data-s="${esc(s)}">
    <div class="n">${esc(b)}<small>/${esc(q)}</small></div>
    <div class="v num"><div>${t ? fmt(t.c, d) : '–'}</div><div class="${ch == null ? '' : ch >= 0 ? 'up' : 'down'}">${ch == null ? '' : pf.format(ch) + ' %'}</div></div>
    <button class="s${S.watch.includes(s) ? ' on' : ''}" data-star="${esc(s)}" aria-label="Watchlist">${STAR}</button></div>`;
}
function sideVisible() { return window.innerWidth >= 900 || $('side').classList.contains('open'); }
function renderList() {
  listDirty = false;
  const q = $('q').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const f = S.filter;
  $('quotes').innerHTML = FILTERS.map(x => `<button class="chip" data-f="${x}" aria-pressed="${x === f}">${x}</button>`).join('');
  const okQ = t => f === 'Alle' || t.q === f;
  let h = '';
  if (q) {
    if (!ALL) { h = '<div class="empty">Lade Symbolliste …</div>'; loadAll().catch(() => { $('list').innerHTML = '<div class="empty">Symbolliste gerade nicht abrufbar.</div>'; }); }
    else {
      const res = ALL.filter(t => okQ(t) && (t.b.startsWith(q) || t.s.startsWith(q)))
        .concat(ALL.filter(t => okQ(t) && !t.b.startsWith(q) && !t.s.startsWith(q) && t.b.includes(q)))
        .sort((a, b) => (b.b === q) - (a.b === q) || (b.b.startsWith(q)) - (a.b.startsWith(q)) || b.v - a.v).slice(0, 80);
      h = res.length ? res.map(t => row(t.s)).join('') : '<div class="empty">Kein Treffer.</div>';
    }
  } else {
    h = '<div class="sec">Watchlist</div>' + (S.watch.length ? S.watch.map(row).join('') : '<div class="empty">Noch leer – tippe auf den Stern.</div>');
    if (ALL) {
      const top = ALL.filter(t => okQ(t) && !S.watch.includes(t.s)).sort((a, b) => b.v - a.v).slice(0, 40);
      h += `<div class="sec">Höchster Umsatz (24 h)${f === 'Alle' ? '' : ' · ' + esc(f)}</div>` + top.map(t => row(t.s)).join('');
    } else if (sideVisible()) loadAll().catch(() => {});
  }
  $('list').innerHTML = h;
}
setInterval(() => { if (listDirty && sideVisible() && !$('q').value) renderList(); }, 1500);

function pick(s) {
  if (s === S.sym) { closeSide(); return; }
  S.sym = s; store.set('sym', s);
  closeSide(); load(); listDirty = true; renderList();
}
function toggleWatch(s) {
  const i = S.watch.indexOf(s);
  if (i >= 0) S.watch.splice(i, 1); else S.watch.push(s);
  store.set('watch', S.watch); head(); renderList(); loadWatchPx(); connect();
}
function openSide() { $('side').classList.add('open'); renderList(); }
function closeSide() { $('side').classList.remove('open'); $('q').value = ''; $('q').blur(); }

/* ---------- Dialog: Indikator hinzufügen ---------- */
function renderAdd() {
  const q = $('iq').value.trim().toLowerCase();
  const items = Object.entries(CAT).filter(([k, C]) => !q || (C.name + ' ' + C.short + ' ' + C.desc).toLowerCase().includes(q));
  $('addList').innerHTML = items.length ? items.map(([k, C]) => {
    const n = S.inds.filter(x => x.t === k).length;
    return `<button class="addIt" data-add="${k}"><span><b>${esc(C.name)}</b><small>${esc(C.desc)}${C.pane ? ' · eigener Bereich' : ' · im Kurschart'}</small></span>${n ? `<span class="cnt">${n}× aktiv</span>` : ''}</button>`;
  }).join('') : '<div class="empty">Kein Indikator gefunden.</div>';
}
function openAdd() { $('iq').value = ''; renderAdd(); $('add').hidden = false; if (window.innerWidth >= 900) $('iq').focus(); }
function closeAdd() { $('add').hidden = true; }

/* ---------- Dialog: Einstellungen eines Indikators ---------- */
let setX = null, setOrig = null, setTab = 'in';
function openSettings(x) { setX = x; setOrig = clone({ p: x.p, c: x.c, w: x.w }); setTab = 'in'; renderSettings(); $('set').hidden = false; }
function renderSettings() {
  const x = setX, C = CAT[x.t];
  $('setTitle').textContent = C.name;
  document.querySelectorAll('#setTabs [data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === setTab));
  let h = '';
  if (setTab === 'in') {
    h = C.p.length ? C.p.map(([k, l, , lo, hi, st]) => `<div class="irow"><label class="t" for="sp_${k}">${esc(l)}</label><input type="number" id="sp_${k}" data-p="${k}" value="${x.p[k]}" min="${lo}" max="${hi}" step="${st}" inputmode="decimal"></div>`).join('')
      : '<div class="empty">Dieser Indikator hat keine Eingaben.</div>';
  } else {
    h = C.c.map(([k, l]) => `<div class="irow"><label class="t" for="sc_${k}">${esc(l)}</label><input type="color" id="sc_${k}" data-c="${k}" value="${x.c[k]}"></div>`).join('');
    if (x.t !== 'VOL') h += `<div class="irow"><label class="t" for="sw_w">Linienstärke</label><select id="sw_w">${[1, 2, 3, 4].map(w => `<option value="${w}"${x.w === w ? ' selected' : ''}>${w} px</option>`).join('')}</select></div>`;
  }
  $('setBody').innerHTML = h;
}
function readSettings(e) {
  const x = setX, C = CAT[x.t], t = e.target;
  if (t.dataset.p) {
    const d = C.p.find(q => q[0] === t.dataset.p); let v = parseFloat(String(t.value).replace(',', '.'));
    if (!isFinite(v)) return;
    v = Math.min(d[4], Math.max(d[3], v)); if (d[5] >= 1) v = Math.round(v); else v = Math.round(v * 10) / 10;
    x.p[t.dataset.p] = v;
  } else if (t.dataset.c) x.c[t.dataset.c] = t.value;
  else if (t.id === 'sw_w') x.w = +t.value;
  else return;
  saveInds(); build(); // Vorschau direkt im Chart
}
function closeSettings(ok) {
  if (!ok && setX) { Object.assign(setX, clone(setOrig)); saveInds(); build(); }
  $('set').hidden = true; setX = null;
}

/* ---------- Bedienung ---------- */
/* Untere Leiste */
const STAR_S = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z"/></svg>';
function renderBar() {
  const ct = CTYPES.find(t => t[0] === S.ctype);
  $('tfLbl').textContent = TF(S.tf)[1];
  $('typeBtn').innerHTML = ct[2]; $('typeBtn').title = 'Chartart: ' + ct[1];
  $('favs').innerHTML = TFS.filter(t => S.favs.includes(t[0])).map(t => `<button class="bb" data-tf="${t[0]}" aria-pressed="${t[0] === S.tf}" title="${t[2]}">${t[1]}</button>`).join('');
  $('ranges').innerHTML = RANGES.map(([l, , d]) => `<button class="bb" data-range="${l}" title="${d ? 'Zeitraum ' + l : 'Gesamte Historie'}">${l}</button>`).join('');
  $('logBtn').setAttribute('aria-pressed', S.scale === 'log'); $('pctBtn').setAttribute('aria-pressed', S.scale === 'pct');
}
function setTf(tf, range) {
  if (tf === S.tf && range == null) return;
  S.tf = tf; store.set('tf', S.tf); pendingRange = range == null ? null : range; renderBar();
  if (chart) { chart.remove(); chart = null; }
  load();
}
function openPop(btn, html) {
  const p = $('pop'); p.innerHTML = html; p.hidden = false;
  const r = btn.getBoundingClientRect(), pw = p.offsetWidth;
  p.style.left = Math.max(8, Math.min(window.innerWidth - pw - 8, r.left)) + 'px';
  p.style.bottom = (window.innerHeight - r.top + 6) + 'px'; p.style.top = 'auto';
  p.dataset.for = btn.id;
}
function closePop() { $('pop').hidden = true; }
function tfMenu() {
  let h = '', g = '';
  for (const t of TFS) {
    if (t[3] !== g) { g = t[3]; h += `<div class="ph">${g}</div>`; }
    h += `<div class="pi" role="button" tabindex="0" data-tf="${t[0]}" aria-current="${t[0] === S.tf}"><span>${t[2]}</span><button class="fav${S.favs.includes(t[0]) ? ' on' : ''}" data-fav="${t[0]}" aria-label="Als Favorit in die Leiste">${STAR_S}</button></div>`;
  }
  return h;
}
$('tfBtn').addEventListener('click', e => { e.stopPropagation(); if (!$('pop').hidden && $('pop').dataset.for === 'tfBtn') return closePop(); openPop($('tfBtn'), tfMenu()); });
$('typeBtn').addEventListener('click', e => {
  e.stopPropagation(); if (!$('pop').hidden && $('pop').dataset.for === 'typeBtn') return closePop();
  openPop($('typeBtn'), CTYPES.map(([k, l, ic]) => `<button class="pi" data-ctype="${k}" aria-current="${k === S.ctype}">${ic}<span>${l}</span></button>`).join(''));
});
$('pop').addEventListener('click', e => {
  e.stopPropagation();
  const f = e.target.closest('[data-fav]');
  if (f) { const k = f.dataset.fav, i = S.favs.indexOf(k); if (i >= 0) S.favs.splice(i, 1); else S.favs.push(k); store.set('favs', S.favs); renderBar(); $('pop').innerHTML = tfMenu(); return; }
  const t = e.target.closest('[data-tf]'); if (t) { closePop(); setTf(t.dataset.tf); return; }
  const c = e.target.closest('[data-ctype]'); if (c) { closePop(); S.ctype = c.dataset.ctype; store.set('ctype', S.ctype); renderBar(); if (B.length) build(); }
});
$('pop').addEventListener('keydown', e => { if (e.key === 'Enter') { const t = e.target.closest('[data-tf]'); if (t) { closePop(); setTf(t.dataset.tf); } } });
document.addEventListener('click', e => { if (!$('pop').hidden && !e.target.closest('#pop')) closePop(); });
$('favs').addEventListener('click', e => { const b = e.target.closest('[data-tf]'); if (b) setTf(b.dataset.tf); });
$('ranges').addEventListener('click', e => {
  const b = e.target.closest('[data-range]'); if (!b) return;
  const r = RANGES.find(x => x[0] === b.dataset.range);
  if (r[1] === S.tf && chart && B.length) { applyRange(r[2]); return; }
  setTf(r[1], r[2]);
});
function setScale(m) {
  S.scale = S.scale === m ? 'normal' : m; store.set('scale', S.scale); renderBar();
  if (chart) chart.priceScale('right').applyOptions({ mode: S.scale === 'log' ? 1 : S.scale === 'pct' ? 2 : 0 });
}
$('logBtn').addEventListener('click', () => setScale('log'));
$('pctBtn').addEventListener('click', () => setScale('pct'));
$('autoBtn').addEventListener('click', () => { if (chart) chart.priceScale('right').applyOptions({ autoScale: true }); });
$('penBtn').addEventListener('click', () => {
  const on = $('penBtn').getAttribute('aria-pressed') !== 'true';
  $('penBtn').setAttribute('aria-pressed', on); if (!on) setTool(null); else renderDrawBar();
});
$('drawBar').addEventListener('click', e => {
  const t = e.target.closest('[data-tool]'); if (t) { setTool(tool === t.dataset.tool ? null : t.dataset.tool); return; }
  if (e.target.closest('#magBtn')) { S.magnet = !S.magnet; store.set('magnet', S.magnet); renderDrawBar(); return; }
  if (e.target.closest('#clearAll')) {
    if (!clearArm) { clearArm = true; renderDrawBar(); setTimeout(() => { if (clearArm) { clearArm = false; renderDrawBar(); } }, 3000); return; }
    clearArm = false; S.draw[S.sym] = []; saveDraw(); selectDraw(null); renderDrawBar();
  }
});
$('selBar').addEventListener('click', e => {
  const c = e.target.closest('[data-col]');
  if (c) { const d = curDraws().find(x => x.id === selDraw); if (d) { d.c = c.dataset.col; saveDraw(); selectDraw(d.id); } return; }
  if (e.target.closest('#delDraw')) deleteDraw();
});
renderBar();

$('symBtn').addEventListener('click', () => { if (window.innerWidth >= 900) { $('q').focus(); } else openSide(); });
$('listBtn').addEventListener('click', openSide);
$('closeSide').addEventListener('click', closeSide);
$('star').addEventListener('click', () => toggleWatch(S.sym));
$('q').addEventListener('input', renderList);
$('q').addEventListener('keydown', e => {
  if (e.key === 'Enter') { const f = $('list').querySelector('[data-s]'); if (f) pick(f.dataset.s); }
  if (e.key === 'Escape') closeSide();
});
$('quotes').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) { S.filter = b.dataset.f; store.set('filter', S.filter); renderList(); } });
$('list').addEventListener('click', e => {
  const st = e.target.closest('[data-star]'); if (st) { e.stopPropagation(); toggleWatch(st.dataset.star); return; }
  const it = e.target.closest('[data-s]'); if (it) pick(it.dataset.s);
});
$('list').addEventListener('keydown', e => { if (e.key === 'Enter') { const it = e.target.closest('[data-s]'); if (it) pick(it.dataset.s); } });
$('legend').addEventListener('click', onLegendClick);
$('paneLegends').addEventListener('click', onLegendClick);
$('indBtn').addEventListener('click', openAdd);
$('addClose').addEventListener('click', closeAdd);
$('add').addEventListener('click', e => { if (e.target === $('add')) closeAdd(); });
$('iq').addEventListener('input', renderAdd);
$('addList').addEventListener('click', e => {
  const b = e.target.closest('[data-add]'); if (!b) return;
  S.inds.push(mkInd(b.dataset.add)); saveInds(); build(); closeAdd();
});
$('setTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { setTab = b.dataset.tab; renderSettings(); } });
$('setBody').addEventListener('change', readSettings);
$('setOk').addEventListener('click', () => closeSettings(true));
$('setCancel').addEventListener('click', () => closeSettings(false));
$('setReset').addEventListener('click', () => {
  const d = mkInd(setX.t); nextId--; setX.p = d.p; setX.c = d.c; setX.w = 2; saveInds(); build(); renderSettings();
});
$('set').addEventListener('click', e => { if (e.target === $('set')) closeSettings(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('set').hidden) closeSettings(false); closeAdd(); closePop(); setTool(null); selectDraw(null); }
  if ((e.key === 'Delete' || e.key === 'Backspace') && selDraw != null && !/INPUT|SELECT/.test(document.activeElement.tagName)) deleteDraw();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (!ws || ws.readyState > 1) { wsBack = 1000; connect(); }
  refreshRecent();
});
window.addEventListener('online', () => { wsBack = 1000; connect(); refreshRecent(); });
const mq = window.matchMedia('(prefers-color-scheme: dark)');
if (mq.addEventListener) mq.addEventListener('change', () => { if (B.length) build(); });

/* ---------- Start ---------- */
$('ver').textContent = 'Version ' + VERSION;
head();
load();
loadWatchPx();
renderList();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
