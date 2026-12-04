/* Chartwerk – Zeichenwerkzeuge (als Primitive im Kurs-Chart) */
const sv = (p, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"${extra}>${p}</svg>`;
const dotc = (x, y) => `<circle cx="${x}" cy="${y}" r="1.8" fill="currentColor"/>`;
const TOOL = {
  cursor: { n: 'Fadenkreuz', ic: sv('<path d="M12 3v18M3 12h18"/>') },
  trend: { n: 'Trendlinie', np: 2, key: 'T', ic: sv('<path d="M5 19L19 5"/>' + dotc(5, 19) + dotc(19, 5)) },
  ray: { n: 'Strahl', np: 2, ic: sv('<path d="M4 20L22 3"/>' + dotc(4, 20) + dotc(11, 13.5)) },
  xline: { n: 'Erweiterte Linie', np: 2, ic: sv('<path d="M2 22L22 2"/>' + dotc(8, 16) + dotc(16, 8)) },
  hline: { n: 'Horizontale Linie', np: 1, key: 'H', ic: sv('<path d="M2 12h20"/>' + dotc(12, 12)) },
  hray: { n: 'Horizontaler Strahl', np: 1, key: 'J', ic: sv('<path d="M6 12h16"/>' + dotc(6, 12)) },
  vline: { n: 'Vertikale Linie', np: 1, key: 'V', ic: sv('<path d="M12 2v20"/>' + dotc(12, 12)) },
  cross: { n: 'Kreuzlinie', np: 1, key: 'C', ic: sv('<path d="M12 2v20M2 12h20"/>' + dotc(12, 12)) },
  arrow: { n: 'Pfeil', np: 2, ic: sv('<path d="M5 19L19 5M11 5h8v8"/>') },
  channel: { n: 'Paralleler Kanal', np: 3, ic: sv('<path d="M3 15L15 3M9 21L21 9"/><path d="M6 18l12-12" stroke-dasharray="2 2.5" opacity=".6"/>') },
  fib: { n: 'Fibonacci-Retracement', np: 2, key: 'F', ic: sv('<path d="M3 5h18M3 10h18M3 14h18M3 19h18"/><path d="M5 19L19 5" stroke-dasharray="2 2"/>') },
  fibext: { n: 'Trendbasierte Fib-Extension', np: 3, ic: sv('<path d="M10 4h12M10 9h12M10 14h12"/><path d="M2 20l5-12 3 8" stroke-dasharray="2 2"/>') },
  rect: { n: 'Rechteck', np: 2, ic: sv('<rect x="4" y="6" width="16" height="12" rx="1"/>') },
  ellipse: { n: 'Ellipse', np: 2, ic: sv('<ellipse cx="12" cy="12" rx="9" ry="6"/>') },
  tri: { n: 'Dreieck', np: 3, ic: sv('<path d="M12 4l9 16H3z"/>') },
  brush: { n: 'Pinsel', np: -1, ic: sv('<path d="M3 17c3-1 4-5 7-6s4 4 7 2 3-6 4-7"/><path d="M3 21h4"/>') },
  text: { n: 'Text', np: 1, ic: sv('<path d="M5 6V4h14v2M12 4v16M9 20h6"/>') },
  long: { n: 'Long-Position', np: 1, ic: sv('<rect x="4" y="4" width="16" height="8" fill="#089981" fill-opacity=".35" stroke="none"/><rect x="4" y="12" width="16" height="7" fill="#f23645" fill-opacity=".35" stroke="none"/><path d="M4 12h16"/>') },
  short: { n: 'Short-Position', np: 1, ic: sv('<rect x="4" y="5" width="16" height="7" fill="#f23645" fill-opacity=".35" stroke="none"/><rect x="4" y="12" width="16" height="8" fill="#089981" fill-opacity=".35" stroke="none"/><path d="M4 12h16"/>') },
  prange: { n: 'Preisbereich', np: 2, ic: sv('<path d="M4 4h16M4 20h16M12 6v12M9 9l3-3 3 3M9 15l3 3 3-3"/>') },
  drange: { n: 'Datumsbereich', np: 2, ic: sv('<path d="M4 4v16M20 4v16M6 12h12M9 9l-3 3 3 3M15 9l3 3-3 3"/>') },
  dprange: { n: 'Datums- und Preisbereich', np: 2, ic: sv('<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="2 2"/><path d="M12 7v10M7 12h10"/>') }
};
const GROUPS = [
  ['lines', 'Linien', ['trend', 'ray', 'xline', 'hline', 'hray', 'vline', 'cross', 'arrow']],
  ['chan', 'Kanäle', ['channel']],
  ['fibs', 'Fibonacci', ['fib', 'fibext']],
  ['shapes', 'Formen', ['rect', 'ellipse', 'tri', 'brush']],
  ['text', 'Text', ['text']],
  ['proj', 'Prognose und Messen', ['long', 'short', 'prange', 'drange', 'dprange']]
];
const ICX = {
  magnet: sv('<path d="M6 3v9a6 6 0 0 0 12 0V3"/><path d="M6 7h4M14 7h4"/>'),
  lock: sv('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  unlock: sv('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>'),
  eye: sv('<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: sv('<path d="M3 3l18 18"/><path d="M10.6 5.6A10.6 10.6 0 0 1 12 5.5c6.4 0 10 6.5 10 6.5a17 17 0 0 1-3.1 3.9M6.6 6.6A16.5 16.5 0 0 0 2 12s3.6 6.5 10 6.5a9.7 9.7 0 0 0 5.4-1.6"/>'),
  trash: sv('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  more: '<svg class="more" viewBox="0 0 8 8"><path d="M8 0v8H0z" fill="currentColor"/></svg>'
};
const FIBR = [[0, '#787b86'], [0.236, '#f23645'], [0.382, '#ff9800'], [0.5, '#4caf50'], [0.618, '#089981'], [0.786, '#00bcd4'], [1, '#787b86']];
const FIBX = [[0, '#787b86'], [0.382, '#f23645'], [0.618, '#ff9800'], [1, '#4caf50'], [1.272, '#089981'], [1.618, '#2962ff'], [2, '#00bcd4'], [2.618, '#f23645'], [3.618, '#9c27b0']];
const DCOL = ['#2962ff', '#f23645', '#089981', '#ff9800', '#9c27b0', '#00bcd4', '#787b86', '#e91e63'];
let tool = null, tmp = null, selDraw = null, drag = null, noClickUntil = 0, clearArm = false, brushing = null;
const glast = store.get('glast', {});
const HIST = {}; // Rückgängig/Wiederholen je Symbol
const curDraws = () => S.draw[S.sym] || (S.draw[S.sym] = []);
const saveDraw = () => { store.set('draw', S.draw); undoState(); };
function snap() { const h = HIST[S.sym] || (HIST[S.sym] = { u: [], r: [] }); h.u.push(JSON.stringify(curDraws())); if (h.u.length > 80) h.u.shift(); h.r = []; undoState(); }
function undo() { const h = HIST[S.sym]; if (!h || !h.u.length) return; h.r.push(JSON.stringify(curDraws())); S.draw[S.sym] = JSON.parse(h.u.pop()); store.set('draw', S.draw); selectDraw(null); undoState(); }
function redo() { const h = HIST[S.sym]; if (!h || !h.r.length) return; h.u.push(JSON.stringify(curDraws())); S.draw[S.sym] = JSON.parse(h.r.pop()); store.set('draw', S.draw); selectDraw(null); undoState(); }
function undoState() {
  const h = HIST[S.sym] || { u: [], r: [] };
  document.querySelectorAll('[data-cmd=undo]').forEach(b => b.disabled = !h.u.length);
  document.querySelectorAll('[data-cmd=redo]').forEach(b => b.disabled = !h.r.length);
}
function resetDrawState() { tool = null; tmp = null; brushing = null; hint(''); selDraw = null; $('selBar').hidden = true; renderTools(); undoState(); }

/* Zeitanker in ms <-> logischer Index (auch vor/nach den geladenen Kerzen) */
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
function anchorAt(x, y, free) {
  if (!chart || !B.length) return null;
  let l = chart.timeScale().coordinateToLogical(x), p = cs.coordinateToPrice(y);
  if (l == null || p == null) return null;
  if (!free) l = Math.round(l);
  if (S.magnet && !free) {
    const b = B[l];
    if (b) { let best = p, bd = Infinity; for (const v of [b.open, b.high, b.low, b.close]) { const yy = cs.priceToCoordinate(v); if (yy != null && Math.abs(yy - y) < bd) { bd = Math.abs(yy - y); best = v; } } p = best; }
  }
  return { t: l2t(l), p: +p };
}
function paneSize() { const e = chart && chart.panes()[0].getHTMLElement(); return e ? { w: e.clientWidth, h: e.clientHeight } : { w: 0, h: 0 }; }
function far(ax, ay, bx, by, W) { // Linie über b hinaus bis zum Rand verlängern
  const dx = bx - ax, dy = by - ay;
  if (Math.abs(dx) < 1e-6) return [ax, dy >= 0 ? 1e5 : -1e5];
  const k = ((dx > 0 ? W + 60 : -60) - ax) / dx; return [ax + dx * k, ay + dy * k];
}
const pctOf = (a, b) => b ? (a / b - 1) * 100 : 0;
function durText(ms) {
  const m = Math.round(Math.abs(ms) / 6e4), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mi = m % 60;
  return [d ? d + 'T' : '', h ? h + 'h' : '', !d && mi ? mi + 'm' : ''].filter(Boolean).join(' ') || '0m';
}

/* Form einer Zeichnung in Bildschirmkoordinaten: Linien, Flächen, Texte, Griffe */
function shape(d, W, H) {
  const ts = chart.timeScale(), X = t => { const l = t2l(t); return l == null ? null : ts.logicalToCoordinate(l); }, Y = p => cs.priceToCoordinate(p);
  const P = d.pts.map(q => ({ x: X(q.t), y: Y(q.p) })), c = d.c, w = d.w || 2;
  const g = { segs: [], fills: [], texts: [], handles: [], ell: null };
  const ok = (...ps) => ps.every(q => q && q.x != null && q.y != null);
  const seg = (x1, y1, x2, y2, o = {}) => g.segs.push(Object.assign({ x1, y1, x2, y2, c, w }, o));
  const hd = (id, x, y) => g.handles.push({ id, x, y });
  const tag = (x, y, t, o = {}) => g.texts.push(Object.assign({ x, y, t, c: '#fff', bg: c, size: 12, align: 'center', base: 'middle' }, o));
  const [A, Bp, C] = P;
  switch (d.k) {
    case 'trend': if (ok(A, Bp)) { seg(A.x, A.y, Bp.x, Bp.y); hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); } break;
    case 'ray': if (ok(A, Bp)) { const [fx, fy] = far(A.x, A.y, Bp.x, Bp.y, W); seg(A.x, A.y, fx, fy); hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); } break;
    case 'xline': if (ok(A, Bp)) { const [fx, fy] = far(A.x, A.y, Bp.x, Bp.y, W), [gx, gy] = far(Bp.x, Bp.y, A.x, A.y, W); seg(gx, gy, fx, fy); hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); } break;
    case 'hline': if (A.y != null) { seg(-10, A.y, W + 10, A.y); hd(0, A.x != null && A.x > 0 && A.x < W ? A.x : W / 2, A.y); } break;
    case 'hray': if (ok(A)) { seg(A.x, A.y, W + 10, A.y); hd(0, A.x, A.y); } break;
    case 'vline': if (A.x != null) { seg(A.x, -10, A.x, H + 10); hd(0, A.x, H / 2); } break;
    case 'cross': if (ok(A)) { seg(-10, A.y, W + 10, A.y); seg(A.x, -10, A.x, H + 10); hd(0, A.x, A.y); } break;
    case 'arrow': if (ok(A, Bp)) {
      seg(A.x, A.y, Bp.x, Bp.y); const an = Math.atan2(Bp.y - A.y, Bp.x - A.x), L = 12 + w * 2;
      for (const s of [-0.45, 0.45]) seg(Bp.x, Bp.y, Bp.x - L * Math.cos(an + s), Bp.y - L * Math.sin(an + s));
      hd(0, A.x, A.y); hd(1, Bp.x, Bp.y);
    } break;
    case 'channel': if (ok(A, Bp)) {
      let off = 0;
      if (ok(C)) { const yl = Math.abs(Bp.x - A.x) < 1e-6 ? A.y : A.y + (Bp.y - A.y) * (C.x - A.x) / (Bp.x - A.x); off = C.y - yl; }
      seg(A.x, A.y, Bp.x, Bp.y); seg(A.x, A.y + off, Bp.x, Bp.y + off); seg(A.x, A.y + off / 2, Bp.x, Bp.y + off / 2, { dash: 1, w: 1 });
      g.fills.push({ poly: [[A.x, A.y], [Bp.x, Bp.y], [Bp.x, Bp.y + off], [A.x, A.y + off]], c, a: 0.12 });
      hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); if (ok(C)) hd(2, (A.x + Bp.x) / 2, (A.y + Bp.y) / 2 + off);
    } break;
    case 'fib': case 'fibext': {
      const ext = d.k === 'fibext'; if (!ok(A, Bp) || (ext && !ok(C))) { if (ok(A, Bp)) seg(A.x, A.y, Bp.x, Bp.y, { dash: 1, w: 1 }); if (ok(A)) hd(0, A.x, A.y); break; }
      const lv = ext ? FIBX : FIBR, base = ext ? d.pts[2].p : d.pts[1].p, diff = ext ? d.pts[1].p - d.pts[0].p : d.pts[0].p - d.pts[1].p;
      const x1 = ext ? C.x : Math.min(A.x, Bp.x), x2 = ext ? C.x + Math.max(60, Math.abs(Bp.x - A.x)) : Math.max(A.x, Bp.x);
      const ys = lv.map(([f]) => Y(base + diff * f));
      lv.forEach(([f, col], i) => {
        if (ys[i] == null) return;
        if (i < lv.length - 1 && ys[i + 1] != null) g.fills.push({ poly: [[x1, ys[i]], [x2, ys[i]], [x2, ys[i + 1]], [x1, ys[i + 1]]], c: lv[i + 1][1], a: 0.1 });
        seg(x1, ys[i], x2, ys[i], { c: col, w: 1 });
        tag(x1 - 6, ys[i], `${String(f).replace('.', ',')} (${fmt(base + diff * f)})`, { c: col, bg: null, align: 'right', size: 11 });
      });
      seg(A.x, A.y, Bp.x, Bp.y, { dash: 1, w: 1 }); if (ext) seg(Bp.x, Bp.y, C.x, C.y, { dash: 1, w: 1 });
      hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); if (ext) hd(2, C.x, C.y);
    } break;
    case 'rect': if (ok(A, Bp)) {
      g.fills.push({ poly: [[A.x, A.y], [Bp.x, A.y], [Bp.x, Bp.y], [A.x, Bp.y]], c, a: 0.16 });
      seg(A.x, A.y, Bp.x, A.y); seg(Bp.x, A.y, Bp.x, Bp.y); seg(Bp.x, Bp.y, A.x, Bp.y); seg(A.x, Bp.y, A.x, A.y);
      hd(0, A.x, A.y); hd(1, Bp.x, Bp.y);
    } break;
    case 'ellipse': if (ok(A, Bp)) { g.ell = { cx: (A.x + Bp.x) / 2, cy: (A.y + Bp.y) / 2, rx: Math.abs(Bp.x - A.x) / 2, ry: Math.abs(Bp.y - A.y) / 2, c, w }; hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); } break;
    case 'tri': {
      const q = P.filter(z => ok(z));
      if (q.length >= 2) seg(q[0].x, q[0].y, q[1].x, q[1].y);
      if (q.length === 3) { seg(q[1].x, q[1].y, q[2].x, q[2].y); seg(q[2].x, q[2].y, q[0].x, q[0].y); g.fills.push({ poly: q.map(z => [z.x, z.y]), c, a: 0.16 }); }
      q.forEach((z, i) => hd(i, z.x, z.y));
    } break;
    case 'brush': for (let i = 1; i < P.length; i++) if (ok(P[i - 1], P[i])) seg(P[i - 1].x, P[i - 1].y, P[i].x, P[i].y); break;
    case 'text': if (ok(A)) g.texts.push({ x: A.x, y: A.y, t: d.text || '', c, bg: null, size: d.fs || 14, align: 'left', base: 'top', box: true }); break;
    case 'long': case 'short': if (ok(A)) {
      const x2 = X(d.pts[1].t), yT = Y(d.tp), yS = Y(d.sl); if (x2 == null || yT == null || yS == null) break;
      const e = d.pts[0].p, x1 = A.x, lo = Math.min(x1, x2), hi = Math.max(x1, x2), ml = (lo + hi) / 2;
      g.fills.push({ poly: [[lo, A.y], [hi, A.y], [hi, yT], [lo, yT]], c: '#089981', a: 0.22 }, { poly: [[lo, A.y], [hi, A.y], [hi, yS], [lo, yS]], c: '#f23645', a: 0.22 });
      seg(lo, A.y, hi, A.y, { c: '#787b86', w: 1 });
      const rr = Math.abs(d.tp - e) / Math.max(1e-12, Math.abs(e - d.sl));
      const last = B.length ? B[B.length - 1].close : e, pl = (d.k === 'long' ? 1 : -1) * pctOf(last, e);
      tag(ml, yT + (yT < A.y ? -12 : 12), `Ziel: ${fmt(d.tp)} (${pf.format(pctOf(d.tp, e))} %)`, { bg: '#089981' });
      tag(ml, yS + (yS > A.y ? 12 : -12), `Stopp: ${fmt(d.sl)} (${pf.format(pctOf(d.sl, e))} %)`, { bg: '#f23645' });
      tag(ml, A.y, `${d.k === 'long' ? 'Long' : 'Short'} · CRV ${fmt(rr, 2)} · offen ${pf.format(pl)} %`, { bg: pl >= 0 ? '#089981' : '#f23645' });
      hd('E', x1, A.y); hd('tp', x1, yT); hd('sl', x1, yS); hd('end', x2, A.y);
    } break;
    case 'prange': case 'drange': case 'dprange': if (ok(A, Bp)) {
      const upP = d.pts[1].p >= d.pts[0].p, col = d.k === 'drange' ? '#2962ff' : upP ? '#2962ff' : '#f23645';
      const lo = Math.min(A.x, Bp.x), hi = Math.max(A.x, Bp.x), tp = Math.min(A.y, Bp.y), bt = Math.max(A.y, Bp.y), mx = (lo + hi) / 2, my = (tp + bt) / 2;
      const showP = d.k !== 'drange', showD = d.k !== 'prange';
      g.fills.push({ poly: [[lo, showP ? A.y : -10], [hi, showP ? A.y : -10], [hi, showP ? Bp.y : H + 10], [lo, showP ? Bp.y : H + 10]], c: col, a: 0.14 });
      if (showP) { seg(mx, A.y, mx, Bp.y, { c: col, w: 1 }); const dir = Bp.y < A.y ? 1 : -1; seg(mx, Bp.y, mx - 5, Bp.y + 6 * dir, { c: col, w: 1 }); seg(mx, Bp.y, mx + 5, Bp.y + 6 * dir, { c: col, w: 1 }); }
      if (showD) { seg(A.x, my, Bp.x, my, { c: col, w: 1 }); const dir = Bp.x > A.x ? -1 : 1; seg(Bp.x, my, Bp.x + 6 * dir, my - 5, { c: col, w: 1 }); seg(Bp.x, my, Bp.x + 6 * dir, my + 5, { c: col, w: 1 }); }
      const dp = d.pts[1].p - d.pts[0].p, bars = Math.round(t2l(d.pts[1].t) - t2l(d.pts[0].t));
      const lines = [];
      if (showP) lines.push(`${dp >= 0 ? '+' : ''}${fmt(dp)} (${pf.format(pctOf(d.pts[1].p, d.pts[0].p))} %)`);
      if (showD) lines.push(`${bars} Kerzen, ${durText(d.pts[1].t - d.pts[0].t)}`);
      tag(mx, (Bp.y < A.y ? tp - 16 : bt + 16) - (lines.length > 1 ? (Bp.y < A.y ? 8 : -8) : 0), lines.join('  ·  '), { bg: col });
      hd(0, A.x, A.y); hd(1, Bp.x, Bp.y);
    } break;
  }
  return g;
}

class DrawPrim {
  constructor() {
    this.items = []; this.pav = []; this.tav = []; this.band = null; const me = this;
    this.pv = [{ zOrder: () => 'top', renderer: () => ({ draw: t => me.draw(t) }) }];
    // Markierung des Preis- und Zeitbereichs der ausgewählten Zeichnung auf den Achsen (wie bei TradingView)
    this.ppv = [{ zOrder: () => 'bottom', renderer: () => ({ draw: t => me.drawBand(t, 'y') }) }];
    this.tpv = [{ zOrder: () => 'bottom', renderer: () => ({ draw: t => me.drawBand(t, 'x') }) }];
  }
  priceAxisPaneViews() { return this.ppv; }
  timeAxisPaneViews() { return this.tpv; }
  drawBand(target, ax) {
    const b = this.band; if (!b || b[ax] == null) return;
    target.useBitmapCoordinateSpace(sc => {
      const c = sc.context, [a1, a2] = b[ax], hr = sc.horizontalPixelRatio, vr = sc.verticalPixelRatio;
      c.fillStyle = rgba(b.c, 0.28);
      if (ax === 'y') c.fillRect(0, Math.min(a1, a2) * vr, sc.bitmapSize.width, Math.max(1, Math.abs(a2 - a1)) * vr);
      else c.fillRect(Math.min(a1, a2) * hr, 0, Math.max(1, Math.abs(a2 - a1)) * hr, sc.bitmapSize.height);
    });
  }
  attached(p) { this.req = p.requestUpdate; }
  detached() { this.req = null; }
  paneViews() { return this.pv; }
  priceAxisViews() { return this.pav; }
  timeAxisViews() { return this.tav; }
  updateAllViews() {
    this.items = []; this.pav = []; this.tav = [];
    if (!chart || !B.length) return;
    const { w: W, h: H } = paneSize(), list = S.hideDraw ? [] : curDraws().concat(tmp ? [tmp] : []);
    for (const d of list) { try { this.items.push({ d, g: shape(d, W, H) }); } catch (e) {} }
    const lab = (y, text, bg, fg = '#fff') => ({ coordinate: () => y, text: () => text, textColor: () => fg, backColor: () => bg, visible: () => true, tickVisible: () => true });
    // Preise jeder Zeichnung rechts an der Preisachse (wie bei TradingView)
    for (const { d } of this.items) {
      if (d === tmp && tmp.n != null && d.pts.length < 2) continue;
      for (const [p, col] of axisPrices(d)) { const y = p == null ? null : cs.priceToCoordinate(p); if (y != null) this.pav.push(lab(y, fmt(p), col)); }
      const selNow = d.id === selDraw || d === tmp;
      if (['vline', 'cross'].includes(d.k) || (selNow && !['hline', 'hray', 'text', 'brush'].includes(d.k))) {
        const ts = [...new Set(d.pts.map(q => q.t))];
        for (const t of ts) { const l = t2l(t), x = l == null ? null : chart.timeScale().logicalToCoordinate(l); if (x != null) this.tav.push(lab(x, dateText(t), d.c)); }
      }
    }
    // Bereich der ausgewählten Zeichnung auf den Achsen hervorheben
    this.band = null;
    const sd = tmp || (selDraw != null && curDraws().find(x => x.id === selDraw));
    if (sd && !S.hideDraw && !['hline', 'vline', 'cross', 'text'].includes(sd.k)) {
      const ps = axisPrices(sd).map(([p]) => p).concat(sd.pts.map(q => q.p)).filter(p => p != null && isFinite(p));
      const ys = ps.map(p => cs.priceToCoordinate(p)).filter(y => y != null);
      const xs = sd.k === 'hray' ? [] : sd.pts.map(q => { const l = t2l(q.t); return l == null ? null : chart.timeScale().logicalToCoordinate(l); }).filter(x => x != null);
      this.band = { c: sd.c && sd.c[0] === '#' ? sd.c : '#2962ff', y: ys.length > 1 ? [Math.min(...ys), Math.max(...ys)] : null, x: xs.length > 1 ? [Math.min(...xs), Math.max(...xs)] : null };
    }
    for (const a of S.alerts) if (a.sym === S.sym && !a.done) { const y = cs.priceToCoordinate(a.p); if (y != null) this.pav.push(lab(y, fmt(a.p), '#ff9800')); }
    // Countdown bis zum Kerzenschluss unter dem letzten Kurs
    if (S.cfg.countdown && lineCountdown()) { const b = B[B.length - 1], y = cs.priceToCoordinate(b.close); if (y != null) this.pav.push(lab(y + 18, lineCountdown(), b.close >= b.open ? S.cfg.up : S.cfg.dn)); }
  }
  draw(target) {
    target.useBitmapCoordinateSpace(sc => {
      const c = sc.context, hr = sc.horizontalPixelRatio, vr = sc.verticalPixelRatio, W = sc.bitmapSize.width / hr;
      const bg = tc('--bg');
      // Kursalarme als gestrichelte Linien
      for (const a of S.alerts) if (a.sym === S.sym && !a.done) {
        const y = cs.priceToCoordinate(a.p); if (y == null) continue;
        c.strokeStyle = '#ff9800'; c.lineWidth = Math.max(1, Math.round(hr)); c.setLineDash([6 * hr, 4 * hr]);
        c.beginPath(); c.moveTo(0, y * vr); c.lineTo(W * hr, y * vr); c.stroke(); c.setLineDash([]);
      }
      for (const { d, g } of this.items) {
        const sel = d.id === selDraw || d === tmp;
        for (const f of g.fills) {
          c.globalAlpha = f.a; c.fillStyle = f.c; c.beginPath();
          f.poly.forEach(([x, y], i) => i ? c.lineTo(x * hr, y * vr) : c.moveTo(x * hr, y * vr)); c.closePath(); c.fill(); c.globalAlpha = 1;
        }
        if (g.ell) {
          const e = g.ell; c.beginPath(); c.ellipse(e.cx * hr, e.cy * vr, Math.max(1, e.rx * hr), Math.max(1, e.ry * vr), 0, 0, Math.PI * 2);
          c.globalAlpha = 0.16; c.fillStyle = e.c; c.fill(); c.globalAlpha = 1; c.strokeStyle = e.c; c.lineWidth = Math.max(1, Math.round(e.w * hr)); c.stroke();
        }
        for (const s of g.segs) {
          c.strokeStyle = s.c; c.lineWidth = Math.max(1, Math.round(s.w * hr)); c.setLineDash(s.dash ? [4 * hr, 4 * hr] : []);
          c.beginPath(); c.moveTo(s.x1 * hr, s.y1 * vr); c.lineTo(s.x2 * hr, s.y2 * vr); c.stroke();
        }
        c.setLineDash([]);
        for (const t of g.texts) {
          c.font = `${t.box ? 500 : 600} ${Math.round(t.size * vr)}px -apple-system,BlinkMacSystemFont,"Trebuchet MS",sans-serif`;
          const lines = String(t.t).split('\n'), lh = t.size * 1.3, wd = Math.max(...lines.map(l => c.measureText(l).width)) / hr;
          let x = t.x, y = t.y;
          if (t.align === 'center') x -= wd / 2; else if (t.align === 'right') x -= wd;
          if (t.base === 'middle') y -= lh * lines.length / 2;
          t.bb = [x - 4, y - 2, x + wd + 4, y + lh * lines.length + 2];
          if (t.bg) { c.fillStyle = t.bg; const r = t.bb; c.beginPath(); c.roundRect ? c.roundRect(r[0] * hr, r[1] * vr, (r[2] - r[0]) * hr, (r[3] - r[1]) * vr, 3 * hr) : c.rect(r[0] * hr, r[1] * vr, (r[2] - r[0]) * hr, (r[3] - r[1]) * vr); c.fill(); }
          if (t.box && sel) { c.strokeStyle = t.c; c.lineWidth = Math.round(hr); c.setLineDash([3 * hr, 3 * hr]); c.strokeRect(t.bb[0] * hr, t.bb[1] * vr, (t.bb[2] - t.bb[0]) * hr, (t.bb[3] - t.bb[1]) * vr); c.setLineDash([]); }
          c.fillStyle = t.c; c.textBaseline = 'top';
          lines.forEach((l, i) => c.fillText(l, x * hr, (y + i * lh + t.size * 0.12) * vr));
        }
        if (sel) for (const h of g.handles) {
          c.beginPath(); c.arc(h.x * hr, h.y * vr, 5.5 * hr, 0, Math.PI * 2); c.fillStyle = bg; c.fill();
          c.lineWidth = Math.max(1, Math.round(1.6 * hr)); c.strokeStyle = d.c || '#2962ff'; c.stroke();
        }
      }
    });
  }
}
// Welche Preise eine Zeichnung an der Achse beschriftet: [Preis, Farbe]
function axisPrices(d) {
  const P = d.pts.map(q => q.p), c = d.c, uniq = arr => arr.filter(([p], i) => p != null && isFinite(p) && arr.findIndex(([q]) => Math.abs(q - p) < 1e-12) === i);
  switch (d.k) {
    case 'hline': case 'hray': case 'cross': return [[P[0], c]];
    case 'trend': case 'ray': case 'xline': case 'arrow': case 'tri': return uniq(P.map(p => [p, c]));
    case 'rect': case 'ellipse': return P.length > 1 ? uniq([[Math.max(...P), c], [Math.min(...P), c]]) : [];
    case 'channel': {
      const out = [[P[0], c], [P[1], c]];
      if (P.length > 2) { const l0 = t2l(d.pts[0].t), l1 = t2l(d.pts[1].t), l2 = t2l(d.pts[2].t), off = P[2] - (Math.abs(l1 - l0) < 1e-9 ? P[0] : P[0] + (P[1] - P[0]) * (l2 - l0) / (l1 - l0)); out.push([P[0] + off, c], [P[1] + off, c]); }
      return uniq(out);
    }
    case 'fib': return P.length > 1 ? FIBR.map(([f, col]) => [P[1] + (P[0] - P[1]) * f, col]) : [];
    case 'fibext': return P.length > 2 ? FIBX.map(([f, col]) => [P[2] + (P[1] - P[0]) * f, col]) : [];
    case 'long': case 'short': return [[P[0], '#787b86'], [d.tp, '#089981'], [d.sl, '#f23645']];
    case 'prange': case 'dprange': return uniq([[P[0], '#2962ff'], [P[1], P[1] >= P[0] ? '#2962ff' : '#f23645']]);
  }
  return [];
}
function dateText(t) {
  const d = new Date(t + (S.cfg.utc ? new Date(t).getTimezoneOffset() * 6e4 : 0));
  const p2 = n => String(n).padStart(2, '0'), ds = `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)}`;
  return intraday() ? `${ds} ${p2(d.getHours())}:${p2(d.getMinutes())}` : ds;
}
function lineCountdown() {
  if (!B.length) return '';
  const end = B[B.length - 1].t0 + tfMs(), ms = end - Date.now(); if (ms <= 0 || ms > 40 * 864e5) return '';
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60, p2 = n => String(n).padStart(2, '0');
  return d ? `${d}T ${h}h` : h ? `${p2(h)}:${p2(m)}:${p2(ss)}` : `${p2(m)}:${p2(ss)}`;
}
function redraw() { if (prim && prim.req) prim.req(); }
setInterval(() => { if (S.cfg.countdown && document.visibilityState === 'visible') redraw(); }, 1000);
function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi || 1e-9) + xi) inside = !inside;
  }
  return inside;
}
function hitTest(x, y, touch) {
  if (!prim || S.hideDraw) return null;
  const tol = touch ? 14 : 7;
  for (let i = prim.items.length - 1; i >= 0; i--) {
    const { d, g } = prim.items[i]; if (d === tmp) continue;
    if (d.id === selDraw) for (const h of g.handles) if (Math.hypot(x - h.x, y - h.y) < tol + 5) return { d, part: h.id };
    if (g.segs.some(s => segDist(x, y, s.x1, s.y1, s.x2, s.y2) < tol + (s.w || 1) / 2)) return { d, part: 'body' };
    if (g.fills.some(f => inPoly(x, y, f.poly))) return { d, part: 'body' };
    if (g.ell) { const e = g.ell, v = ((x - e.cx) / Math.max(e.rx, 1)) ** 2 + ((y - e.cy) / Math.max(e.ry, 1)) ** 2; if (v <= 1.15) return { d, part: 'body' }; }
    if (g.texts.some(t => t.bb && x >= t.bb[0] - 2 && x <= t.bb[2] + 2 && y >= t.bb[1] - 2 && y <= t.bb[3] + 2)) return { d, part: 'body' };
  }
  return null;
}

/* Werkzeugleiste */
function hint(t) { const h = $('hint'); h.hidden = !t; h.textContent = t || ''; }
const STEP_HINT = ['Ersten Punkt setzen', 'Zweiten Punkt setzen', 'Dritten Punkt setzen'];
function setTool(k) {
  tool = k === 'cursor' ? null : k; tmp = null; brushing = null; clearArm = false; closeFly();
  if (tool) { selectDraw(null); const g = GROUPS.find(x => x[2].includes(tool)); if (g) { glast[g[0]] = tool; store.set('glast', glast); } }
  hint(!tool ? '' : tool === 'brush' ? 'Zum Zeichnen über den Chart ziehen' : tool === 'text' ? 'Tippe, wo der Text stehen soll' : TOOL[tool].np === 1 ? 'Tippe in den Chart' : STEP_HINT[0]);
  if (tool && chart) chart.applyOptions({ handleScroll: tool !== 'brush', handleScale: tool !== 'brush' });
  else if (chart) chart.applyOptions({ handleScroll: true, handleScale: { axisPressedMouseMove: { time: true, price: true }, mouseWheel: true, pinch: true } });
  renderTools(); redraw();
}
function renderTools() {
  const el = $('tools'), desk = window.innerWidth >= 900;
  const tb = (k, title, ic, pressed, extra = '') => `<button class="tl${extra}" data-tool="${k}" aria-pressed="${!!pressed}" title="${esc(title)}" aria-label="${esc(title)}">${ic}</button>`;
  let h = tb('cursor', TOOL.cursor.n, TOOL.cursor.ic, !tool) + '<span class="hsep"></span>';
  if (desk) {
    for (const [g, gname, list] of GROUPS) {
      const cur = list.includes(tool) ? tool : glast[g] && list.includes(glast[g]) ? glast[g] : list[0];
      h += `<button class="tl" data-group="${g}" data-cur="${cur}" aria-pressed="${list.includes(tool)}" title="${esc(gname + ': ' + TOOL[cur].n)}" aria-label="${esc(gname)}">${TOOL[cur].ic}${list.length > 1 ? ICX.more : ''}</button>`;
    }
  } else for (const [, , list] of GROUPS) for (const k of list) h += tb(k, TOOL[k].n, TOOL[k].ic, tool === k);
  h += '<span class="hsep"></span>'
    + `<button class="tl" data-x="magnet" aria-pressed="${S.magnet}" title="Magnet: an Eröffnung/Hoch/Tief/Schluss einrasten" aria-label="Magnet">${ICX.magnet}</button>`
    + `<button class="tl" data-x="lock" aria-pressed="${S.lockDraw}" title="${S.lockDraw ? 'Zeichnungen entsperren' : 'Zeichnungen sperren'}" aria-label="Sperren">${S.lockDraw ? ICX.lock : ICX.unlock}</button>`
    + `<button class="tl" data-x="hide" aria-pressed="${S.hideDraw}" title="${S.hideDraw ? 'Zeichnungen einblenden' : 'Zeichnungen ausblenden'}" aria-label="Ausblenden">${S.hideDraw ? ICX.eyeOff : ICX.eye}</button>`
    + `<button class="tl${clearArm ? ' warn' : ''}" data-x="clear" title="${clearArm ? 'Nochmal tippen: alle Zeichnungen löschen' : 'Alle Zeichnungen löschen'}" aria-label="Alle Zeichnungen löschen">${ICX.trash}</button>`;
  el.innerHTML = h;
}
function openFly(btn, g) {
  const [, gname, list] = GROUPS.find(x => x[0] === g), f = $('fly');
  f.innerHTML = `<div class="ph">${esc(gname)}</div>` + list.map(k => `<button data-tool="${k}" aria-current="${tool === k}">${TOOL[k].ic}<span>${esc(TOOL[k].n)}</span>${TOOL[k].key ? `<kbd>Alt+${TOOL[k].key}</kbd>` : ''}</button>`).join('');
  f.hidden = false;
  const r = btn.getBoundingClientRect();
  f.style.left = (r.right + 6) + 'px'; f.style.top = Math.min(r.top, window.innerHeight - f.offsetHeight - 8) + 'px';
}
function closeFly() { $('fly').hidden = true; }
$('tools').addEventListener('click', e => {
  const gb = e.target.closest('[data-group]');
  if (gb) {
    const r = gb.getBoundingClientRect(), list = GROUPS.find(x => x[0] === gb.dataset.group)[2];
    const corner = e.clientX > r.right - 13 && e.clientY > r.bottom - 13;
    if (list.length > 1 && (corner || list.includes(tool))) { openFly(gb, gb.dataset.group); return; }
    setTool(gb.dataset.cur); return;
  }
  const t = e.target.closest('[data-tool]'); if (t) { setTool(t.dataset.tool === tool ? null : t.dataset.tool); return; }
  const x = e.target.closest('[data-x]'); if (!x) return;
  if (x.dataset.x === 'magnet') { S.magnet = !S.magnet; store.set('magnet', S.magnet); }
  else if (x.dataset.x === 'lock') { S.lockDraw = !S.lockDraw; store.set('lockDraw', S.lockDraw); }
  else if (x.dataset.x === 'hide') { S.hideDraw = !S.hideDraw; store.set('hideDraw', S.hideDraw); selectDraw(null); redraw(); }
  else if (x.dataset.x === 'clear') {
    if (!clearArm) { clearArm = true; renderTools(); setTimeout(() => { if (clearArm) { clearArm = false; renderTools(); } }, 3000); return; }
    clearArm = false; if (curDraws().length) { snap(); S.draw[S.sym] = []; saveDraw(); } selectDraw(null); toast('Alle Zeichnungen gelöscht', 'Mit „Rückgängig“ holst du sie zurück.');
  }
  renderTools();
});
// Rechtsklick oder langes Drücken auf eine Gruppe öffnet die Auswahl (wie bei TradingView)
$('tools').addEventListener('contextmenu', e => { const gb = e.target.closest('[data-group]'); if (gb) { e.preventDefault(); openFly(gb, gb.dataset.group); } });
$('fly').addEventListener('click', e => { const t = e.target.closest('[data-tool]'); if (t) setTool(t.dataset.tool); });
document.addEventListener('pointerdown', e => { if (!$('fly').hidden && !e.target.closest('#fly') && !e.target.closest('[data-group]')) closeFly(); });

/* Auswahl */
function selectDraw(id) {
  selDraw = id; const d = curDraws().find(x => x.id === id), b = $('selBar');
  if (!d) { selDraw = null; b.hidden = true; redraw(); return; }
  const colors = ['long', 'short'].includes(d.k) ? '' : DCOL.map(col => `<button class="sw2" data-col="${col}" aria-pressed="${d.c === col}" aria-label="Farbe ${col}"><i style="background:${col}"></i></button>`).join('') + '<span class="vs"></span>';
  const width = ['long', 'short', 'text', 'fib', 'fibext', 'prange', 'drange', 'dprange'].includes(d.k) ? '' : `<button class="sb" data-dw="1" title="Linienstärke">${d.w || 2} px</button>`;
  b.innerHTML = `<span class="sb" style="pointer-events:none;color:var(--dim)">${esc(TOOL[d.k].n)}</span><span class="vs"></span>` + colors + width
    + (d.k === 'text' ? '<button class="sb" data-dedit="1">Bearbeiten</button>' : '')
    + '<button class="sb" data-dclone="1" title="Duplizieren">Kopieren</button><button class="sb del" data-ddel="1">Löschen</button>';
  b.hidden = false; redraw();
}
function deleteDraw() {
  if (selDraw == null) return;
  snap(); S.draw[S.sym] = curDraws().filter(d => d.id !== selDraw); saveDraw(); selectDraw(null);
}
$('selBar').addEventListener('click', e => {
  const d = curDraws().find(x => x.id === selDraw); if (!d) return;
  const c = e.target.closest('[data-col]');
  if (c) { snap(); d.c = c.dataset.col; saveDraw(); selectDraw(d.id); return; }
  if (e.target.closest('[data-dw]')) { snap(); d.w = (d.w || 2) % 4 + 1; saveDraw(); selectDraw(d.id); return; }
  if (e.target.closest('[data-dedit]')) { openText(d); return; }
  if (e.target.closest('[data-dclone]')) {
    snap(); const n = clone(d); n.id = Date.now() + Math.random();
    n.pts = n.pts.map(q => ({ t: l2t(t2l(q.t) + 5), p: q.p })); curDraws().push(n); saveDraw(); selectDraw(n.id); return;
  }
  if (e.target.closest('[data-ddel]')) deleteDraw();
});

/* Erstellen */
function onClick(p) {
  if (selId != null) selectRow(selId);
  if (Date.now() < noClickUntil || tool) return; // Punkte setzen läuft über placeAt (eigene Tipp-Erkennung)
  if (!p || !p.point || (p.paneIndex || 0) !== 0) { selectDraw(null); return; }
  const h = hitTest(p.point.x, p.point.y, matchMedia('(hover:none)').matches);
  selectDraw(h ? h.d.id : null);
}
function newDraw(k, a) {
  const d = { id: Date.now() + Math.random(), k, pts: [a], c: k === 'text' ? '#2962ff' : DCOL[0], w: 2 };
  if (k === 'long' || k === 'short') {
    const top = cs.coordinateToPrice(10), bot = cs.coordinateToPrice(paneSize().h - 10), r = Math.abs(top - bot) * 0.06 || a.p * 0.01, s = k === 'long' ? 1 : -1;
    d.tp = a.p + s * 2 * r; d.sl = a.p - s * r; d.pts.push({ t: l2t(t2l(a.t) + 24), p: a.p });
  }
  return d;
}
function placeAt(x, y) {
  const a = anchorAt(x, y); if (!a) return;
  noClickUntil = Date.now() + 400; // der Klick desselben Tippens soll die neue Zeichnung nicht abwählen
  const T = TOOL[tool];
  if (tool === 'text') { openText(null, a); return; }
  if (T.np === 1) { finish(newDraw(tool, a)); return; }
  if (!tmp) { tmp = newDraw(tool, a); tmp.n = 1; tmp.pts.push({ ...a }); hint(STEP_HINT[1]); redraw(); return; }
  tmp.pts[tmp.n] = a; tmp.n++;
  if (tmp.n >= T.np) { const d = tmp; delete d.n; tmp = null; d.pts = d.pts.slice(0, T.np); finish(d); return; }
  tmp.pts[tmp.n] = { ...a }; hint(STEP_HINT[tmp.n]); redraw();
}
function finish(d) {
  snap(); curDraws().push(d); saveDraw();
  tool = null; tmp = null; hint(''); setTool(null); selectDraw(d.id);
}
function onCrossDraw(p) {
  if (!tmp || !p || !p.point || (p.paneIndex || 0) !== 0) return;
  const a = anchorAt(p.point.x, p.point.y); if (a) { tmp.pts[tmp.n] = a; redraw(); }
}
// Text-Dialog
let txtTarget = null, txtAnchor = null;
function openText(d, a) {
  txtTarget = d; txtAnchor = a || null;
  $('txtIn').value = d ? d.text || '' : ''; $('txtSize').value = String(d ? d.fs || 14 : 14);
  $('txt').hidden = false; setTimeout(() => $('txtIn').focus(), 50);
}
$('txtOk').addEventListener('click', () => {
  const t = $('txtIn').value.trim(), fs = +$('txtSize').value; $('txt').hidden = true;
  if (!t) { setTool(null); return; }
  if (txtTarget) { snap(); txtTarget.text = t; txtTarget.fs = fs; saveDraw(); selectDraw(txtTarget.id); }
  else if (txtAnchor) { const d = newDraw('text', txtAnchor); d.text = t; d.fs = fs; finish(d); }
  txtTarget = txtAnchor = null;
});

/* Zeiger: Tippen erkennen, Zeichnungen ziehen, Pinsel */
function panePos(e, clamp) {
  const el = chart && chart.panes()[0].getHTMLElement(); if (!el) return null;
  const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (clamp) return { x: Math.max(0, Math.min(r.width, x)), y: Math.max(0, Math.min(r.height, y)) };
  return x >= 0 && y >= 0 && x <= r.width && y <= r.height ? { x, y } : null;
}
let tap = null;
function onDown(e) {
  if (!chart || !B.length) return;
  if (tool) {
    tap = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId };
    if (tool === 'brush') { const pos = panePos(e), a = pos && anchorAt(pos.x, pos.y, true); if (a) { brushing = newDraw('brush', a); tmp = brushing; e.preventDefault(); } }
    return;
  }
  if (S.lockDraw) return;
  const pos = panePos(e); if (!pos) return;
  const touch = e.pointerType !== 'mouse', h = hitTest(pos.x, pos.y, touch);
  if (!h || (touch && h.d.id !== selDraw)) return;
  const d = h.d;
  drag = { d, part: h.part, orig: clone(d), l0: chart.timeScale().coordinateToLogical(pos.x), p0: cs.coordinateToPrice(pos.y), moved: false, id: e.pointerId };
  chart.applyOptions({ handleScroll: false, handleScale: false });
  if (selDraw !== d.id) selectDraw(d.id);
  e.preventDefault();
}
function onMove(e) {
  if (brushing && e.pointerId === (tap && tap.id)) {
    const pos = panePos(e, true), a = pos && anchorAt(pos.x, pos.y, true), lp = brushing.pts[brushing.pts.length - 1];
    if (a) { const ly = cs.priceToCoordinate(lp.p), lx = chart.timeScale().logicalToCoordinate(t2l(lp.t)); if (lx == null || Math.hypot(pos.x - lx, pos.y - ly) > 3) { brushing.pts.push(a); redraw(); } }
    return;
  }
  if (!drag || e.pointerId !== drag.id) return;
  const pos = panePos(e, true); if (!pos) return;
  const d = drag.d, o = drag.orig;
  if (!drag.moved) { snap(); drag.moved = true; }
  const part = drag.part;
  if (part === 'tp' || part === 'sl') { const p = cs.coordinateToPrice(pos.y); if (p != null) d[part] = p; }
  else if (part === 'end') { const a = anchorAt(pos.x, pos.y); if (a) d.pts[1] = { t: a.t, p: d.pts[0].p }; }
  else if (part === 'E') { const a = anchorAt(pos.x, pos.y); if (a) { const dt = t2l(a.t) - t2l(o.pts[0].t); d.pts[0] = a; d.pts[1] = { t: l2t(t2l(o.pts[1].t) + dt), p: a.p }; } }
  else if (typeof part === 'number') {
    const a = anchorAt(pos.x, pos.y); if (!a) return;
    if (d.k === 'hline') d.pts[0].p = a.p; else if (d.k === 'vline') d.pts[0].t = a.t; else d.pts[part] = a;
  } else {
    const l = chart.timeScale().coordinateToLogical(pos.x), p = cs.coordinateToPrice(pos.y);
    if (l == null || p == null || drag.l0 == null || drag.p0 == null) return;
    const dl = Math.round(l - drag.l0), dp = p - drag.p0;
    d.pts = o.pts.map(q => ({ t: d.k === 'hline' ? q.t : l2t(t2l(q.t) + dl), p: d.k === 'vline' ? q.p : q.p + dp }));
    if (o.tp != null) { d.tp = o.tp + dp; d.sl = o.sl + dp; }
  }
  redraw();
}
function onUp(e) {
  if (brushing && tap && e.pointerId === tap.id) {
    const d = brushing; brushing = null; tmp = null; tap = null;
    if (d.pts.length > 1) finish(d); else redraw();
    return;
  }
  if (tool && tap && e.pointerId === tap.id) {
    const ok = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8 && Date.now() - tap.t < 650; tap = null;
    if (ok) { const pos = panePos(e); if (pos) placeAt(pos.x, pos.y); }
    return;
  }
  if (!drag || (e && e.pointerId !== drag.id)) return;
  if (drag.moved) { saveDraw(); noClickUntil = Date.now() + 350; }
  drag = null;
  if (chart) chart.applyOptions({ handleScroll: true, handleScale: { axisPressedMouseMove: { time: true, price: true }, mouseWheel: true, pinch: true } });
  if (selDraw != null) selectDraw(selDraw);
}
$('chart').addEventListener('pointerdown', onDown, true);
window.addEventListener('pointermove', onMove);
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', e => { if (brushing) { brushing = null; tmp = null; redraw(); } onUp(e); });
$('chart').addEventListener('touchmove', e => { if (drag || brushing) e.preventDefault(); }, { passive: false });
