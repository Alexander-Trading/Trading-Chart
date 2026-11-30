/* Chartwerk – eigene Chart-App. Kurse: Binance öffentliche Marktdaten. Charts: TradingView Lightweight Charts (Apache 2.0). */
{
const LC = window.LightweightCharts;
const VERSION = '2026-11-30.1';
const API = ['https://data-api.binance.vision', 'https://api.binance.com'];
const WSS = ['wss://data-stream.binance.vision', 'wss://stream.binance.com:9443'];
const TFS = [['1m', '1m'], ['5m', '5m'], ['15m', '15m'], ['1h', '1h'], ['4h', '4h'], ['1d', '1T'], ['1w', '1W'], ['1M', '1M']];
const QUOTES = ['USDT', 'USDC', 'FDUSD', 'EUR', 'BTC', 'ETH', 'BNB', 'TRY', 'BRL', 'JPY'];
const FILTERS = ['Alle', 'USDT', 'USDC', 'EUR', 'BTC'];
const MAX_BARS = 20000;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Speicher ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('cw.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('cw.' + k, JSON.stringify(v)); } catch (e) {} }
};
const DEF_IND = {
  vol: true,
  mas: [
    { on: true, type: 'EMA', n: 20, c: '#f5a524' },
    { on: true, type: 'SMA', n: 50, c: '#2f7cf6' },
    { on: true, type: 'SMA', n: 200, c: '#b05be8' },
    { on: false, type: 'EMA', n: 9, c: '#18b5c9' }
  ],
  bb: { on: false, n: 20, k: 2 },
  rsi: { on: true, n: 14 },
  macd: { on: false, f: 12, s: 26, g: 9 }
};
function loadInd() {
  const s = store.get('ind', null), d = JSON.parse(JSON.stringify(DEF_IND));
  if (!s) return d;
  try {
    d.vol = s.vol !== false;
    if (Array.isArray(s.mas)) s.mas.slice(0, 4).forEach((m, i) => Object.assign(d.mas[i], m, { c: d.mas[i].c }));
    Object.assign(d.bb, s.bb); Object.assign(d.rsi, s.rsi); Object.assign(d.macd, s.macd);
  } catch (e) {}
  return d;
}
const S = {
  sym: store.get('sym', 'BTCUSDT'),
  tf: store.get('tf', '1h'),
  ind: loadInd(),
  watch: store.get('watch', ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT']),
  lines: store.get('lines', {}),
  filter: store.get('filter', 'USDT')
};
if (!TFS.some(t => t[0] === S.tf)) S.tf = '1h';

/* ---------- Format ---------- */
let P = 2; // Nachkommastellen des aktuellen Symbols
const nf = {};
function fmt(v, d = P) {
  if (v == null || !isFinite(v)) return '–';
  const k = d; nf[k] = nf[k] || new Intl.NumberFormat('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
  return nf[k].format(v);
}
const cf = new Intl.NumberFormat('de-DE', { notation: 'compact', maximumFractionDigits: 2 });
const pf = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'always' });
function guessDec(p) { return p >= 10 ? 2 : p >= 1 ? 4 : p >= 0.01 ? 5 : p >= 0.0001 ? 7 : 8; }
function split(sym) {
  const m = META[sym]; if (m) return [m.b, m.q];
  for (const q of QUOTES) if (sym.endsWith(q) && sym.length > q.length) return [sym.slice(0, -q.length), q];
  return [sym, ''];
}
const META = store.get('meta', {});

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

/* ---------- Indikatoren ---------- */
function sma(v, n) {
  const o = new Array(v.length).fill(null); let s = 0;
  for (let i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; if (i >= n - 1) o[i] = s / n; }
  return o;
}
function ema(v, n) {
  const o = new Array(v.length).fill(null), k = 2 / (n + 1);
  let start = v.findIndex(x => x != null); if (start < 0) return o;
  if (v.length - start < n) return o;
  let s = 0; for (let i = start; i < start + n; i++) s += v[i];
  let e = s / n; o[start + n - 1] = e;
  for (let i = start + n; i < v.length; i++) { e = v[i] * k + e * (1 - k); o[i] = e; }
  return o;
}
function rsi(v, n) {
  const o = new Array(v.length).fill(null); if (v.length <= n) return o;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = v[i] - v[i - 1]; if (d > 0) g += d; else l -= d; }
  g /= n; l /= n; o[n] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  for (let i = n + 1; i < v.length; i++) {
    const d = v[i] - v[i - 1];
    g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n;
    o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  }
  return o;
}
function bb(v, n, k) {
  const m = sma(v, n), u = new Array(v.length).fill(null), lo = new Array(v.length).fill(null);
  for (let i = n - 1; i < v.length; i++) {
    let s = 0; for (let j = i - n + 1; j <= i; j++) s += (v[j] - m[i]) ** 2;
    const sd = Math.sqrt(s / n); u[i] = m[i] + k * sd; lo[i] = m[i] - k * sd;
  }
  return [u, m, lo];
}
function macd(v, f, s, g) {
  const a = ema(v, f), b = ema(v, s);
  const m = v.map((_, i) => a[i] != null && b[i] != null ? a[i] - b[i] : null);
  const sig = ema(m, g);
  return { m, s: sig, h: m.map((x, i) => x != null && sig[i] != null ? x - sig[i] : null) };
}
const clampN = (x, lo, hi, d) => { x = Math.round(+x); return isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
function calc() {
  const c = B.map(b => b.close), I = S.ind, r = {};
  r.ma = I.mas.map(m => m.on ? (m.type === 'EMA' ? ema(c, m.n) : sma(c, m.n)) : null);
  r.bb = I.bb.on ? bb(c, I.bb.n, I.bb.k) : null;
  r.rsi = I.rsi.on ? rsi(c, I.rsi.n) : null;
  r.macd = I.macd.on ? macd(c, I.macd.f, I.macd.s, I.macd.g) : null;
  return r;
}

/* ---------- Chart ---------- */
let B = [], idx = new Map(), chart = null, cs = null, vs = null, ser = [], R = null;
let loadingMore = false, noMore = false, loadSeq = 0, drawMode = false, hovering = false, priceLines = [];
const probe = document.createElement('span'); probe.style.display = 'none'; document.body.appendChild(probe);
function tc(v) { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; }
const UP = '#14a37f', DOWN = '#e5484d';
function volPt(b) { return { time: b.time, value: b.volume, color: b.close >= b.open ? 'rgba(20,163,127,.35)' : 'rgba(229,72,77,.35)' }; }
const line = (arr, i) => arr[i] == null ? { time: B[i].time } : { time: B[i].time, value: arr[i] };

function build() {
  const range = chart ? chart.timeScale().getVisibleLogicalRange() : null;
  if (chart) { chart.remove(); chart = null; }
  const el = $('chart'), grid = tc('--line'), I = S.ind;
  chart = LC.createChart(el, {
    autoSize: true,
    layout: {
      background: { type: 'solid', color: tc('--bg') }, textColor: tc('--dim'), fontSize: 11,
      fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
      panes: { separatorColor: grid, separatorHoverColor: grid, enableResize: true }, attributionLogo: true
    },
    grid: { vertLines: { color: grid }, horzLines: { color: grid } },
    crosshair: { mode: LC.CrosshairMode.Normal },
    rightPriceScale: { borderColor: grid, scaleMargins: { top: 0.08, bottom: I.vol ? 0.2 : 0.08 } },
    timeScale: { borderColor: grid, timeVisible: intraday(), secondsVisible: false, rightOffset: 6, minBarSpacing: 0.5, enableConflation: false },
    localization: { locale: 'de-DE', dateFormat: 'dd.MM.yy' },
    handleScale: { axisPressedMouseMove: { time: true, price: true } }
  });
  cs = chart.addSeries(LC.CandlestickSeries, {
    upColor: UP, downColor: DOWN, wickUpColor: UP, wickDownColor: DOWN, borderVisible: false,
    priceFormat: { type: 'custom', minMove: 10 ** -P, formatter: p => fmt(p) }
  });
  vs = null; ser = [];
  if (I.vol) {
    vs = chart.addSeries(LC.HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
  }
  const lo = (color, w = 2, extra = {}) => Object.assign({ color, lineWidth: w, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, priceFormat: { type: 'custom', minMove: 10 ** -P, formatter: p => fmt(p) } }, extra);
  I.mas.forEach((m, i) => { if (m.on) ser.push({ k: 'ma', i, s: chart.addSeries(LC.LineSeries, lo(m.c)) }); });
  if (I.bb.on) ['u', 'm', 'l'].forEach((p, i) => ser.push({ k: 'bb', i, s: chart.addSeries(LC.LineSeries, lo(i === 1 ? 'rgba(126,138,160,.9)' : 'rgba(126,138,160,.65)', 1, i === 1 ? { lineStyle: 2 } : {})) }));
  let pane = 1;
  if (I.rsi.on) {
    const s = chart.addSeries(LC.LineSeries, { color: '#b05be8', lineWidth: 2, priceLineVisible: false, crosshairMarkerVisible: false, priceFormat: { type: 'price', precision: 1, minMove: 0.1 } }, pane);
    [70, 30].forEach(p => s.createPriceLine({ price: p, color: tc('--faint'), lineWidth: 1, lineStyle: 2, axisLabelVisible: false }));
    ser.push({ k: 'rsi', s }); pane++;
  }
  if (I.macd.on) {
    const pfm = { type: 'custom', minMove: 10 ** -(P + 2), formatter: p => fmt(p, Math.min(P + 2, 8)) };
    ser.push({ k: 'mh', s: chart.addSeries(LC.HistogramSeries, { priceLineVisible: false, lastValueVisible: false, priceFormat: pfm }, pane) });
    ser.push({ k: 'mm', s: chart.addSeries(LC.LineSeries, { color: '#2f7cf6', lineWidth: 2, priceLineVisible: false, crosshairMarkerVisible: false, priceFormat: pfm }, pane) });
    ser.push({ k: 'ms', s: chart.addSeries(LC.LineSeries, { color: '#f5a524', lineWidth: 2, priceLineVisible: false, crosshairMarkerVisible: false, priceFormat: pfm }, pane) });
    pane++;
  }
  const ps = chart.panes();
  if (ps.length > 1) { ps[0].setStretchFactor(ps.length > 2 ? 2.6 : 3); for (let i = 1; i < ps.length; i++) ps[i].setStretchFactor(1); }

  chart.subscribeCrosshairMove(onCross);
  chart.subscribeClick(onClick);
  chart.timeScale().subscribeVisibleLogicalRangeChange(onRange);
  setAll();
  drawLines();
  if (range && B.length) chart.timeScale().setVisibleLogicalRange(range);
  else showRecent();
}
function showRecent() {
  if (!chart || !B.length) return;
  const n = window.innerWidth < 600 ? 90 : 160;
  chart.timeScale().setVisibleLogicalRange({ from: B.length - n, to: B.length + 6 });
}
function pt(x, i) {
  switch (x.k) {
    case 'ma': return line(R.ma[x.i], i);
    case 'bb': return line(R.bb[x.i], i);
    case 'rsi': return line(R.rsi, i);
    case 'mm': return line(R.macd.m, i);
    case 'ms': return line(R.macd.s, i);
    case 'mh': { const v = R.macd.h[i]; return v == null ? { time: B[i].time } : { time: B[i].time, value: v, color: v >= 0 ? 'rgba(20,163,127,.6)' : 'rgba(229,72,77,.6)' }; }
  }
}
function setAll() {
  if (!chart) return;
  idx = new Map(B.map((b, i) => [b.time, i]));
  R = calc();
  cs.setData(B);
  if (vs) vs.setData(B.map(volPt));
  for (const x of ser) x.s.setData(B.map((_, i) => pt(x, i)));
  legend();
}
function tick(bar) {
  const last = B[B.length - 1];
  if (!last || bar.t0 < last.t0) return;
  if (bar.t0 === last.t0) { bar.time = last.time; B[B.length - 1] = bar; }
  else { if (bar.time <= last.time) bar.time = last.time + 1; B.push(bar); idx.set(bar.time, B.length - 1); }
  const i = B.length - 1;
  cs.update(bar);
  if (vs) vs.update(volPt(bar));
  R = calc();
  for (const x of ser) x.s.update(pt(x, i));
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

/* ---------- Legende ---------- */
function onCross(p) {
  hovering = !!(p && p.time !== undefined && p.point);
  legend(hovering ? idx.get(p.time) : undefined);
}
function legend(i) {
  if (!B.length) { $('legend').innerHTML = ''; return; }
  if (i == null || i < 0) i = B.length - 1;
  const b = B[i], prev = B[i - 1], ch = prev ? (b.close / prev.close - 1) * 100 : null;
  const cls = b.close >= b.open ? 'up' : 'down';
  const [base, q] = split(S.sym), tf = TFS.find(t => t[0] === S.tf)[1];
  const I = S.ind;
  let h = `<div class="row"><b>${esc(base)}/${esc(q)} · ${esc(tf)}</b></div>`;
  h += `<div class="row num">O <span class="${cls}">${fmt(b.open)}</span> H <span class="${cls}">${fmt(b.high)}</span> L <span class="${cls}">${fmt(b.low)}</span> C <span class="${cls}">${fmt(b.close)}</span>${ch == null ? '' : ` <span class="${ch >= 0 ? 'up' : 'down'}">${pf.format(ch)} %</span>`}</div>`;
  const parts = [];
  I.mas.forEach((m, k) => { if (m.on && R && R.ma[k]) parts.push(`<span style="color:${m.c}">${m.type} ${m.n} ${fmt(R.ma[k][i])}</span>`); });
  if (I.bb.on && R && R.bb) parts.push(`<span>BB ${fmt(R.bb[2][i])} – ${fmt(R.bb[0][i])}</span>`);
  if (I.vol) parts.push(`<span>Vol ${cf.format(b.volume)}</span>`);
  if (I.rsi.on && R && R.rsi && R.rsi[i] != null) parts.push(`<span style="color:#b05be8">RSI ${fmt(R.rsi[i], 1)}</span>`);
  if (I.macd.on && R && R.macd && R.macd.m[i] != null) parts.push(`<span>MACD <span style="color:#2f7cf6">${fmt(R.macd.m[i], Math.min(P + 2, 8))}</span> <span style="color:#f5a524">${fmt(R.macd.s[i], Math.min(P + 2, 8))}</span></span>`);
  if (parts.length) h += `<div class="row num">${parts.join('')}</div>`;
  $('legend').innerHTML = h;
}

/* ---------- Horizontale Linien ---------- */
function drawLines() {
  priceLines = [];
  for (const p of (S.lines[S.sym] || [])) priceLines.push(cs.createPriceLine({ price: p, color: '#2f7cf6', lineWidth: 1, lineStyle: 0, axisLabelVisible: true, title: '' }));
}
function setDraw(on) {
  drawMode = on; $('drawBtn').setAttribute('aria-pressed', on); $('hint').hidden = !on;
}
function onClick(p) {
  if (!drawMode || !p || !p.point || (p.paneIndex || 0) !== 0) return;
  const price = cs.coordinateToPrice(p.point.y);
  if (price == null) return;
  const v = +(+price).toFixed(P);
  (S.lines[S.sym] = S.lines[S.sym] || []).push(v);
  store.set('lines', S.lines);
  priceLines.push(cs.createPriceLine({ price: v, color: '#2f7cf6', lineWidth: 1, lineStyle: 0, axisLabelVisible: true, title: '' }));
  setDraw(false);
}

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
  noMore = false; loadingMore = false; B = []; setDraw(false);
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

/* ---------- Indikator-Dialog ---------- */
function renderInd() {
  const I = S.ind, lines = S.lines[S.sym] || [];
  const sw = (id, on) => `<input type="checkbox" class="sw" id="${id}" ${on ? 'checked' : ''}>`;
  const nu = (id, v, lo, hi) => `<input type="number" inputmode="numeric" id="${id}" value="${v}" min="${lo}" max="${hi}">`;
  let h = '<div class="sec">Im Kurschart</div>';
  I.mas.forEach((m, i) => {
    h += `<div class="irow"><span class="dot" style="background:${m.c}"></span>
      <select id="ma${i}t" aria-label="Typ"><option${m.type === 'SMA' ? ' selected' : ''}>SMA</option><option${m.type === 'EMA' ? ' selected' : ''}>EMA</option></select>
      <label class="t" for="ma${i}on">Durchschnitt</label>${nu('ma' + i + 'n', m.n, 2, 500)}${sw('ma' + i + 'on', m.on)}</div>`;
  });
  h += `<div class="irow"><span class="dot" style="background:#7e8aa0"></span><label class="t" for="bbon">Bollinger-Bänder</label>${nu('bbn', I.bb.n, 2, 200)}${sw('bbon', I.bb.on)}</div>`;
  h += `<div class="irow"><span class="dot" style="background:${UP}"></span><label class="t" for="volon">Volumen</label>${sw('volon', I.vol)}</div>`;
  h += '<div class="sec">Unter dem Chart</div>';
  h += `<div class="irow"><span class="dot" style="background:#b05be8"></span><label class="t" for="rsion">RSI</label>${nu('rsin', I.rsi.n, 2, 100)}${sw('rsion', I.rsi.on)}</div>`;
  h += `<div class="irow"><span class="dot" style="background:#2f7cf6"></span><label class="t" for="macdon">MACD 12/26/9</label>${sw('macdon', I.macd.on)}</div>`;
  const [b, q] = split(S.sym);
  h += `<div class="sec">Linien bei ${esc(b)}/${esc(q)}</div>`;
  h += lines.length ? lines.map((p, i) => `<div class="lineRow"><span class="num">${fmt(p)}</span><button data-del="${i}">Löschen</button></div>`).join('')
    : '<div class="empty" style="padding:6px 16px 10px">Keine Linien. Tippe oben auf „Linie“ und dann in den Chart.</div>';
  h += `<div class="empty" style="padding:14px 16px 0;font-size:12px">Version ${VERSION}</div>`;
  $('indBody').innerHTML = h;
}
function readInd() {
  const I = S.ind, v = id => $(id);
  I.mas.forEach((m, i) => { m.type = v(`ma${i}t`).value; m.n = clampN(v(`ma${i}n`).value, 2, 500, m.n); m.on = v(`ma${i}on`).checked; });
  I.bb.n = clampN(v('bbn').value, 2, 200, I.bb.n); I.bb.on = v('bbon').checked;
  I.vol = v('volon').checked;
  I.rsi.n = clampN(v('rsin').value, 2, 100, I.rsi.n); I.rsi.on = v('rsion').checked;
  I.macd.on = v('macdon').checked;
  store.set('ind', I);
  if (B.length) build();
}

/* ---------- Bedienung ---------- */
function renderTfs() {
  $('tfs').innerHTML = TFS.map(([k, l]) => `<button class="chip" data-tf="${k}" aria-pressed="${k === S.tf}">${l}</button>`).join('')
    + '<span class="sep"></span><button class="chip" id="drawBtn" aria-pressed="false">Linie</button>';
}
renderTfs();
$('tfs').addEventListener('click', e => {
  const t = e.target.closest('[data-tf]');
  if (t) { S.tf = t.dataset.tf; store.set('tf', S.tf); renderTfs(); if (chart) { chart.remove(); chart = null; } load(); return; }
  if (e.target.closest('#drawBtn')) setDraw(!drawMode);
});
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
$('indBtn').addEventListener('click', () => { renderInd(); $('ind').hidden = false; });
$('indClose').addEventListener('click', () => { $('ind').hidden = true; });
$('ind').addEventListener('click', e => { if (e.target === $('ind')) $('ind').hidden = true; });
$('indBody').addEventListener('change', readInd);
$('indBody').addEventListener('click', e => {
  const d = e.target.closest('[data-del]'); if (!d) return;
  const arr = S.lines[S.sym] || []; arr.splice(+d.dataset.del, 1); S.lines[S.sym] = arr; store.set('lines', S.lines);
  if (cs) { priceLines.forEach(l => cs.removePriceLine(l)); drawLines(); }
  renderInd();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { $('ind').hidden = true; setDraw(false); } });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (!ws || ws.readyState > 1) { wsBack = 1000; connect(); }
  refreshRecent();
});
window.addEventListener('online', () => { wsBack = 1000; connect(); refreshRecent(); });
const mq = window.matchMedia('(prefers-color-scheme: dark)');
if (mq.addEventListener) mq.addEventListener('change', () => { if (B.length) build(); });

/* ---------- Start ---------- */
head();
load();
loadWatchPx();
renderList();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
