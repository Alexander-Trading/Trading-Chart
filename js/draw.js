/* Chartwerk – Zeichenwerkzeuge (Primitive im Kurs-Chart).
   Bedienung angelehnt an gängige Chart-Apps, eigene Umsetzung, eigene Symbole und Texte. */
const sv = (p, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"${extra}>${p}</svg>`;
const dotc = (x, y) => `<circle cx="${x}" cy="${y}" r="1.8" fill="currentColor"/>`;
const TOOL = {
  cursor: { n: 'Fadenkreuz', ic: sv('<path d="M12 3v18M3 12h18"/>') },
  trend: { n: 'Trendlinie', np: 2, key: 'T', ic: sv('<path d="M5 19L19 5"/>' + dotc(5, 19) + dotc(19, 5)) },
  ray: { n: 'Strahl', np: 2, ic: sv('<path d="M4 20L22 3"/>' + dotc(4, 20) + dotc(11, 13.5)) },
  info: { n: 'Infolinie', np: 2, ic: sv('<path d="M4 19L15 8"/>' + dotc(4, 19) + dotc(15, 8) + '<rect x="14" y="3" width="8" height="5" rx="1"/>') },
  xline: { n: 'Erweiterte Linie', np: 2, ic: sv('<path d="M2 22L22 2"/>' + dotc(8, 16) + dotc(16, 8)) },
  angle: { n: 'Trendwinkel', np: 2, ic: sv('<path d="M4 19L18 6M4 19h16"/><path d="M11 19a7 7 0 0 0-2-4.6"/>') },
  arrow: { n: 'Pfeillinie', np: 2, ic: sv('<path d="M5 19L19 5M11 5h8v8"/>') },
  hline: { n: 'Horizontale Linie', np: 1, key: 'H', ic: sv('<path d="M2 12h20"/>' + dotc(12, 12)) },
  hray: { n: 'Horizontaler Strahl', np: 1, key: 'J', ic: sv('<path d="M6 12h16"/>' + dotc(6, 12)) },
  vline: { n: 'Vertikale Linie', np: 1, key: 'V', ic: sv('<path d="M12 2v20"/>' + dotc(12, 12)) },
  cross: { n: 'Kreuzlinie', np: 1, key: 'C', ic: sv('<path d="M12 2v20M2 12h20"/>' + dotc(12, 12)) },
  channel: { n: 'Paralleler Kanal', np: 3, ic: sv('<path d="M3 15L15 3M9 21L21 9"/><path d="M6 18l12-12" stroke-dasharray="2 2.5" opacity=".6"/>') },
  regch: { n: 'Regressionstrend', np: 2, ic: sv('<path d="M3 13L21 5M3 19l18-8" /><path d="M3 16l18-8" stroke-dasharray="2 2.5"/>') },
  flat: { n: 'Flacher Kanal', np: 3, ic: sv('<path d="M3 18L21 8M3 5h18"/>' + dotc(3, 18) + dotc(21, 8)) },
  pitch: { n: 'Pitchfork', np: 3, ic: sv('<path d="M3 13l9-1M12 6v12M12 12h10M12 6h10M12 18h10"/>' + dotc(3, 13)) },
  fib: { n: 'Fibonacci-Retracement', np: 2, key: 'F', ic: sv('<path d="M3 5h18M3 10h18M3 14h18M3 19h18"/><path d="M5 19L19 5" stroke-dasharray="2 2"/>') },
  fibext: { n: 'Trendbasierte Fib-Extension', np: 3, ic: sv('<path d="M10 4h12M10 9h12M10 14h12"/><path d="M2 20l5-12 3 8" stroke-dasharray="2 2"/>') },
  fibch: { n: 'Fib-Kanal', np: 3, ic: sv('<path d="M2 14L14 4M6 18L18 8M10 22L22 12"/>') },
  fibtz: { n: 'Fib-Zeitzonen', np: 2, ic: sv('<path d="M3 3v18M6 3v18M9 3v18M14 3v18M22 3v18"/>') },
  fibfan: { n: 'Fib-Speed-Fächer', np: 2, ic: sv('<path d="M3 21L21 3M3 21L21 9M3 21L21 15M3 21L9 3M3 21L15 3"/>') },
  xabcd: { n: 'XABCD-Muster', np: 5, ic: sv('<path d="M2 18L7 6l4 8 5-10 6 14"/><path d="M2 18l9-4M7 6l9-2" stroke-dasharray="2 2" opacity=".7"/>') },
  abcd: { n: 'ABCD-Muster', np: 4, ic: sv('<path d="M3 19L9 5l5 9 7-10"/>' + dotc(3, 19) + dotc(9, 5) + dotc(14, 14) + dotc(21, 4)) },
  hs: { n: 'Kopf-Schulter-Formation', np: 7, ic: sv('<path d="M1 20l4-9 3 4 4-11 4 11 3-4 4 9"/><path d="M1 15h22" stroke-dasharray="2 2"/>') },
  ell5: { n: 'Elliott-Impulswelle', np: 6, ic: sv('<path d="M2 20l4-7 3 3 5-11 3 5 5-7"/>') },
  ell3: { n: 'Elliott-Korrektur ABC', np: 4, ic: sv('<path d="M3 5l6 10 5-5 7 10"/>') },
  long: { n: 'Long-Position', np: 1, ic: sv('<rect x="4" y="4" width="16" height="8" fill="#089981" fill-opacity=".35" stroke="none"/><rect x="4" y="12" width="16" height="7" fill="#f23645" fill-opacity=".35" stroke="none"/><path d="M4 12h16"/>') },
  short: { n: 'Short-Position', np: 1, ic: sv('<rect x="4" y="5" width="16" height="7" fill="#f23645" fill-opacity=".35" stroke="none"/><rect x="4" y="12" width="16" height="8" fill="#089981" fill-opacity=".35" stroke="none"/><path d="M4 12h16"/>') },
  prange: { n: 'Preisbereich', np: 2, ic: sv('<path d="M4 4h16M4 20h16M12 6v12M9 9l3-3 3 3M9 15l3 3 3-3"/>') },
  drange: { n: 'Datumsbereich', np: 2, ic: sv('<path d="M4 4v16M20 4v16M6 12h12M9 9l-3 3 3 3M15 9l3 3-3 3"/>') },
  dprange: { n: 'Datums- und Preisbereich', np: 2, ic: sv('<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="2 2"/><path d="M12 7v10M7 12h10"/>') },
  measure: { n: 'Lineal', np: 2, temp: true, ic: sv('<path d="M3 16L16 3l5 5L8 21z"/><path d="M7 12l2 2M10 9l2 2M13 6l2 2"/>') },
  brush: { n: 'Pinsel', np: -1, ic: sv('<path d="M3 17c3-1 4-5 7-6s4 4 7 2 3-6 4-7"/><path d="M3 21h4"/>') },
  hilite: { n: 'Textmarker', np: -1, ic: sv('<path d="M4 20h6M14 4l6 6-8 8H6v-6z"/><path d="M11 7l6 6"/>') },
  rect: { n: 'Rechteck', np: 2, key: 'R', ic: sv('<rect x="4" y="6" width="16" height="12" rx="1"/>') },
  circle: { n: 'Kreis', np: 2, ic: sv('<circle cx="12" cy="12" r="8"/>' + dotc(12, 12)) },
  ellipse: { n: 'Ellipse', np: 2, ic: sv('<ellipse cx="12" cy="12" rx="9" ry="6"/>') },
  tri: { n: 'Dreieck', np: 3, ic: sv('<path d="M12 4l9 16H3z"/>') },
  path: { n: 'Pfad', np: 0, v: true, ic: sv('<path d="M3 18l5-9 5 5 8-9"/>' + dotc(3, 18) + dotc(8, 9) + dotc(13, 14) + dotc(21, 5)) },
  poly: { n: 'Polylinie', np: 0, v: true, ic: sv('<path d="M4 18L7 6l9 2 4 10z"/>') },
  mup: { n: 'Pfeil nach oben', np: 1, ic: sv('<path d="M12 4l6 7h-4v9h-4v-9H6z"/>') },
  mdn: { n: 'Pfeil nach unten', np: 1, ic: sv('<path d="M12 20l6-7h-4V4h-4v9H6z"/>') },
  text: { n: 'Text', np: 1, ic: sv('<path d="M5 6V4h14v2M12 4v16M9 20h6"/>') },
  note: { n: 'Notiz', np: 1, ic: sv('<path d="M4 4h16v12h-9l-4 4v-4H4z"/><path d="M8 8h8M8 12h5"/>') },
  callout: { n: 'Sprechblase', np: 2, ic: sv('<rect x="8" y="3" width="13" height="9" rx="2"/><path d="M11 12l-7 8 3-8"/>') },
  plabel: { n: 'Preisschild', np: 1, ic: sv('<path d="M3 12l5-6h13v12H8z"/><path d="M11 12h7"/>') },
  flag: { n: 'Flagge', np: 1, ic: sv('<path d="M6 21V4"/><path d="M6 4h11l-2.5 4L17 12H6"/>') }
};
const GROUPS = [
  ['lines', 'Linien', ['trend', 'ray', 'info', 'xline', 'angle', 'arrow', 'hline', 'hray', 'vline', 'cross']],
  ['chan', 'Kanäle', ['channel', 'regch', 'flat', 'pitch']],
  ['fibs', 'Fibonacci', ['fib', 'fibext', 'fibch', 'fibtz', 'fibfan']],
  ['pat', 'Muster', ['xabcd', 'abcd', 'hs', 'ell5', 'ell3']],
  ['proj', 'Prognose und Messen', ['long', 'short', 'prange', 'drange', 'dprange', 'measure']],
  ['shapes', 'Formen', ['brush', 'hilite', 'rect', 'circle', 'ellipse', 'tri', 'path', 'poly', 'mup', 'mdn']],
  ['text', 'Text und Notizen', ['text', 'note', 'callout', 'plabel', 'flag']]
];
const ICX = {
  magnet: sv('<path d="M6 3v9a6 6 0 0 0 12 0V3"/><path d="M6 7h4M14 7h4"/>'),
  magnet2: sv('<path d="M6 3v9a6 6 0 0 0 12 0V3h-4v9a2 2 0 0 1-4 0V3z" fill="currentColor" fill-opacity=".35"/><path d="M6 7h4M14 7h4"/>'),
  stay: sv('<path d="M4 20l1-4L14.5 6.5a2.1 2.1 0 0 1 3 3L8 19z"/><rect x="15" y="15" width="7" height="6" rx="1"/><path d="M16.5 15v-1.5a2 2 0 0 1 4 0V15"/>'),
  lock: sv('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  unlock: sv('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>'),
  eye: sv('<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: sv('<path d="M3 3l18 18"/><path d="M10.6 5.6A10.6 10.6 0 0 1 12 5.5c6.4 0 10 6.5 10 6.5a17 17 0 0 1-3.1 3.9M6.6 6.6A16.5 16.5 0 0 0 2 12s3.6 6.5 10 6.5a9.7 9.7 0 0 0 5.4-1.6"/>'),
  trash: sv('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  tree: sv('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'),
  gear: sv('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'),
  bell: sv('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
  dots: sv('<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>'),
  grip: '<svg viewBox="0 0 10 20" fill="currentColor"><circle cx="3" cy="5" r="1.2"/><circle cx="7" cy="5" r="1.2"/><circle cx="3" cy="10" r="1.2"/><circle cx="7" cy="10" r="1.2"/><circle cx="3" cy="15" r="1.2"/><circle cx="7" cy="15" r="1.2"/></svg>',
  pen: sv('<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/>'),
  bucket: sv('<path d="M5 11l7-7 7 7-7 7z"/><path d="M19 15s2 2.3 2 3.5a2 2 0 0 1-4 0c0-1.2 2-3.5 2-3.5z"/>'),
  tcol: sv('<path d="M6 17L12 4l6 13M8.5 12h7"/>'),
  back: sv('<path d="M15 5l-7 7 7 7"/>'),
  star: sv('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
  plus: sv('<path d="M12 5v14M5 12h14"/>'),
  more: '<svg class="more" viewBox="0 0 8 8"><path d="M8 0v8H0z" fill="currentColor"/></svg>'
};
// Fibonacci-Stufen: [Faktor, Farbe, an]
const FIB_R = [[0, '#787b86', 1], [0.236, '#f23645', 1], [0.382, '#ff9800', 1], [0.5, '#4caf50', 1], [0.618, '#089981', 1], [0.786, '#00bcd4', 1], [1, '#787b86', 1], [1.618, '#2962ff', 1], [2.618, '#f23645', 0], [3.618, '#9c27b0', 0], [4.236, '#e91e63', 0]];
const FIB_X = [[0, '#787b86', 1], [0.236, '#f23645', 0], [0.382, '#f23645', 1], [0.5, '#ff9800', 0], [0.618, '#ff9800', 1], [0.786, '#00bcd4', 0], [1, '#4caf50', 1], [1.272, '#089981', 1], [1.618, '#2962ff', 1], [2, '#00bcd4', 1], [2.618, '#f23645', 1], [3.618, '#9c27b0', 0], [4.236, '#e91e63', 0]];
const FIB_F = [[0.25, '#f23645', 1], [0.382, '#ff9800', 1], [0.5, '#4caf50', 1], [0.618, '#089981', 1], [0.75, '#2962ff', 1]];
const FIB_SEQ = [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233];
const DCOL = ['#2962ff', '#f23645', '#089981', '#ff9800', '#9c27b0', '#00bcd4', '#787b86', '#e91e63'];
// Einordnung der Werkzeuge für Optionen
const LINEK = new Set(['trend', 'ray', 'info', 'xline', 'angle', 'arrow', 'hline', 'hray', 'vline', 'cross']);
const FILLK = new Set(['rect', 'circle', 'ellipse', 'tri', 'poly', 'channel', 'regch', 'flat', 'pitch', 'xabcd', 'abcd', 'hs', 'fib', 'fibext', 'fibch']);
const TEXTK = new Set(['text', 'note', 'callout', 'plabel', 'mup', 'mdn', 'flag']);
const LABELK = new Set([...LINEK, 'rect', 'circle', 'ellipse', 'tri', 'channel', 'regch', 'flat', 'pitch', 'path', 'poly']);
const EXTK = new Set(['trend', 'info', 'angle', 'channel', 'regch', 'flat', 'fib', 'fibext', 'fibch']);
const STATK = new Set(['trend', 'ray', 'xline', 'info', 'angle']);
const FIBK = new Set(['fib', 'fibext', 'fibch', 'fibfan']);
const SNAPK = new Set(['trend', 'ray', 'info', 'xline', 'angle', 'arrow', 'measure', 'prange', 'drange', 'dprange', 'regch']);
const ORD = ['ersten', 'zweiten', 'dritten', 'vierten', 'fünften', 'sechsten', 'siebten'];

let tool = null, tmp = null, selDraw = null, hovId = null, drag = null, noClickUntil = 0, clearArm = false, brushing = null, tap = null, cur = null, touchMode = false, measure = null, savedCross = null;
let shiftDown = false, modDown = false, lastUp = null, longT = null, nudgeAt = 0;
if (S.magnet === true) S.magnet = 2; if (!S.magnet) S.magnet = 0;
S.stayDraw = store.get('stayDraw', false); S.favBar = store.get('favBar', false);
const glast = store.get('glast', {}), dfav = store.get('dfav', ['trend', 'hline', 'fib', 'rect', 'measure']), DSTY = store.get('dsty', {});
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
  const f = $('undoFab'); if (f) f.hidden = !h.u.length || window.innerWidth >= 900;
}
function resetDrawState() { tool = null; tmp = null; brushing = null; cur = null; measure = null; savedCross = null; hint(''); selDraw = null; hovId = null; $('selBar').hidden = true; closeDPop(); renderTools(); undoState(); syncPen(); }
const tfClass = () => /m$/.test(S.tf) ? 'min' : /h$/.test(S.tf) ? 'h' : /d$/.test(S.tf) ? 'd' : /w$/.test(S.tf) ? 'w' : 'M';
const visible = d => !d.hid && (!d.vis || d.vis[tfClass()] !== false);
const desk = () => window.innerWidth >= 900;

/* Zeitanker in ms <-> logischer Index (auch vor/nach den geladenen Kerzen) */
function t2l(t) {
  const n = B.length; if (!n) return null; const ms = tfMs();
  if (t <= B[0].t0) return (t - B[0].t0) / ms;
  if (t >= B[n - 1].t0) {
    if(S.tf!=='1M')return n-1+(t-B[n-1].t0)/ms;
    const a=new Date(B[n-1].t0),b=new Date(t);
    let j=Math.max(0,(b.getUTCFullYear()-a.getUTCFullYear())*12+b.getUTCMonth()-a.getUTCMonth());
    if(j&&futureRawTime(j)>t)j--;
    return n-1+j+(t-futureRawTime(j))/(futureRawTime(j+1)-futureRawTime(j));
  }
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (B[m].t0 <= t) lo = m; else hi = m; }
  return lo + (t - B[lo].t0) / (B[hi].t0 - B[lo].t0);
}
function l2t(l) {
  const n = B.length, ms = tfMs();
  if (l <= 0) return B[0].t0 + l * ms;
  if (l >= n - 1) {
    const j=l-n+1,k=Math.floor(j),a=futureRawTime(k),b=futureRawTime(k+1);
    return a+(j-k)*(b-a);
  }
  const i = Math.floor(l); return B[i].t0 + (l - i) * (B[i + 1].t0 - B[i].t0);
}
// Punkt im Chart; Magnet: schwach = nur in der Nähe, stark = immer an Eröffnung/Hoch/Tief/Schluss; Strg/Cmd kehrt um
function anchorAt(x, y, free) {
  if (!chart || !B.length) return null;
  let l = chart.timeScale().coordinateToLogical(x), p = cs.coordinateToPrice(y);
  if (l == null || p == null) return null;
  if (!free) l = Math.round(l);
  let mode = S.magnet; if (modDown) mode = mode ? 0 : 2;
  if (mode && !free) {
    const b = B[l];
    if (b) {
      let best = p, bd = Infinity;
      for (const v of [b.open, b.high, b.low, b.close]) { const yy = cs.priceToCoordinate(v); if (yy != null && Math.abs(yy - y) < bd) { bd = Math.abs(yy - y); best = v; } }
      if (mode === 2 || bd < (touchMode ? 26 : 16)) p = best;
    }
  }
  return { t: l2t(l), p: +p };
}
// Lightweight Charts 5.x accepts only integer logical indices; fractional
// indices return zero. Interpolate between adjacent candle coordinates so
// exact calendar dates (including future dates) remain distinct at every TF.
const X = t => {
  const l=t2l(t); if(l==null||!Number.isFinite(l)||!chart)return null;
  const ts=chart.timeScale(), lo=Math.floor(l), a=ts.logicalToCoordinate(lo);
  if(a==null||!Number.isFinite(a)||l===lo)return a;
  const b=ts.logicalToCoordinate(lo+1);
  return b==null||!Number.isFinite(b)?null:a+(b-a)*(l-lo);
};
const Y = p => cs.priceToCoordinate(p);
// Shift: Linie waagerecht, senkrecht oder im 45°-Winkel einrasten
function constrain(a, from) {
  if (!a || !from || !shiftDown) return a;
  const x0 = X(from.t), y0 = Y(from.p), x1 = X(a.t), y1 = Y(a.p); if ([x0, y0, x1, y1].some(v => v == null)) return a;
  const dx = x1 - x0, dy = y1 - y0, ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), L = Math.hypot(dx, dy);
  const nx = x0 + Math.cos(ang) * L, ny = y0 + Math.sin(ang) * L, l = chart.timeScale().coordinateToLogical(nx), p = cs.coordinateToPrice(ny);
  if (Math.abs(Math.sin(ang)) < 1e-6) return { t: a.t, p: from.p };
  if (Math.abs(Math.cos(ang)) < 1e-6) return { t: from.t, p: a.p };
  return l == null || p == null ? a : { t: l2t(Math.round(l)), p: +p };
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
const fx = v => String(+v.toFixed(3)).replace('.', ',');

/* ---------- Form einer Zeichnung in Bildschirmkoordinaten ---------- */
function shape(d, W, H) {
  const P = d.pts.map(q => ({ x: X(q.t), y: Y(q.p) })), c = d.c || '#2962ff', w = d.w || 2, ls = d.ls || 0;
  const g = { segs: [], fills: [], texts: [], handles: [], ells: [], paths: [] };
  const ok = (...ps) => ps.every(q => q && q.x != null && q.y != null);
  const seg = (x1, y1, x2, y2, o = {}) => g.segs.push(Object.assign({ x1, y1, x2, y2, c, w, ls, a: d.la ?? 1 }, o));
  const fill = (poly, o = {}) => { if (d.fill !== false) g.fills.push(Object.assign({ poly, c: d.fc || c, a: d.fa ?? 0.15 }, o)); };
  const hd = (id, x, y, set) => g.handles.push({ id, x, y, set });
  const tag = (x, y, t, o = {}) => g.texts.push(Object.assign({ x, y, t, c: '#fff', bg: c, size: 12, align: 'center', base: 'middle' }, o));
  const lbl = (x, y, t, up, col = c) => tag(x, y + (up ? -12 : 12), t, { bg: col, size: 11 });
  const [A, Bp, C] = P;
  // Beschriftung entlang einer Linie (gedreht wie die Linie)
  const lineLabel = (x1, y1, x2, y2) => {
    if (!d.text || !LABELK.has(d.k)) return;
    const al = d.tal || 'c', pos = d.tpos || 'top', f = d.k==='vline' && Number.isFinite(d.labelFraction) ? Math.max(0.1,Math.min(0.9,d.labelFraction)) : al === 'l' ? 0.04 : al === 'r' ? 0.96 : 0.5;
    let rot = Math.atan2(y2 - y1, x2 - x1); if (rot > Math.PI / 2) rot -= Math.PI; if (rot < -Math.PI / 2) rot += Math.PI;
    g.texts.push({ x: x1 + (x2 - x1) * f, y: y1 + (y2 - y1) * f, t: d.text, c: d.tc || c, bg: pos === 'mid' ? 'BG' : null, size: d.fs || 13, align: al === 'l' ? 'left' : al === 'r' ? 'right' : 'center', base: pos === 'top' ? 'bottom' : pos === 'bot' ? 'top' : 'middle', rot, bold: d.bold, it: d.it, off: pos === 'top' ? -4 : pos === 'bot' ? 4 : 0 });
  };
  const boxLabel = (lo, tp, hi, bt) => {
    if (!d.text) return; const al = d.tal || 'c', pos = d.tpos || 'top';
    g.texts.push({ x: al === 'l' ? lo + 6 : al === 'r' ? hi - 6 : (lo + hi) / 2, y: pos === 'top' ? tp + 6 : pos === 'bot' ? bt - 6 : (tp + bt) / 2, t: d.text, c: d.tc || c, bg: null, size: d.fs || 13, align: al === 'l' ? 'left' : al === 'r' ? 'right' : 'center', base: pos === 'top' ? 'top' : pos === 'bot' ? 'bottom' : 'middle', bold: d.bold, it: d.it });
  };
  const stats = (a, b) => { // Kursdifferenz, Prozent, Kerzen, Dauer, Winkel
    if (!(d.stats || d.k === 'info') || !ok(A, Bp)) return;
    const dp = d.pts[1].p - d.pts[0].p, bars = Math.round(t2l(d.pts[1].t) - t2l(d.pts[0].t)), ang = Math.atan2(A.y - Bp.y, Bp.x - A.x) * 180 / Math.PI;
    const t = `${dp >= 0 ? '+' : ''}${fmt(dp)} (${pf.format(pctOf(d.pts[1].p, d.pts[0].p))} %)\n${bars} Kerzen, ${durText(d.pts[1].t - d.pts[0].t)}\n${fmt(ang, 1)}°`;
    tag(b.x + (b.x >= a.x ? 10 : -10), b.y + (b.y <= a.y ? -10 : 10), t, { align: b.x >= a.x ? 'left' : 'right', base: b.y <= a.y ? 'bottom' : 'top', bg: 'PANEL', c: 'INK', size: 11.5, border: c });
  };
  const fibDraw = (lv, priceOf, x1, x2, labelX) => {
    const on = lv.filter(l => l[2]), ys = on.map(([f]) => Y(priceOf(f)));
    on.forEach(([f, col], i) => {
      if (ys[i] == null) return;
      if (i < on.length - 1 && ys[i + 1] != null && d.fill !== false) g.fills.push({ poly: [[x1, ys[i]], [x2, ys[i]], [x2, ys[i + 1]], [x1, ys[i + 1]]], c: on[i + 1][1], a: d.fa ?? 0.1 });
      seg(x1, ys[i], x2, ys[i], { c: col, w: d.w || 1 });
      if (d.flab !== 'off') tag(d.flab === 'r' ? x2 + 6 : labelX - 6, ys[i], `${fx(f)}${d.fpr !== false ? ` (${fmt(priceOf(f))})` : ''}`, { c: col, bg: null, align: d.flab === 'r' ? 'left' : 'right', size: 11 });
    });
  };
  switch (d.k) {
    case 'trend': case 'info': case 'angle': case 'arrow': case 'measure0': if (ok(A, Bp)) {
      let [x1, y1, x2, y2] = [A.x, A.y, Bp.x, Bp.y];
      if (d.er && d.k !== 'arrow') [x2, y2] = far(A.x, A.y, Bp.x, Bp.y, W);
      if (d.el && d.k !== 'arrow') [x1, y1] = far(Bp.x, Bp.y, A.x, A.y, W);
      seg(x1, y1, x2, y2);
      if (d.k === 'arrow') { const an = Math.atan2(Bp.y - A.y, Bp.x - A.x), L = 12 + w * 2; for (const s of [-0.45, 0.45]) seg(Bp.x, Bp.y, Bp.x - L * Math.cos(an + s), Bp.y - L * Math.sin(an + s), { ls: 0 }); }
      if (d.k === 'angle') {
        const r = 46, an = Math.atan2(Bp.y - A.y, Bp.x - A.x), deg = -an * 180 / Math.PI, arc = [];
        seg(A.x, A.y, A.x + r + 24, A.y, { ls: 1, w: 1 });
        for (let k = 0; k <= 16; k++) { const t = an * k / 16; arc.push([A.x + r * Math.cos(t), A.y + r * Math.sin(t)]); }
        g.paths.push({ pts: arc, c, w: 1 });
        tag(A.x + r + 30, A.y - 10, fmt(deg, 1) + '°', { bg: null, c, align: 'left', size: 12 });
      }
      if (d.mid) hd('m', (A.x + Bp.x) / 2, (A.y + Bp.y) / 2, 'body');
      lineLabel(A.x, A.y, Bp.x, Bp.y); stats(A, Bp);
      hd(0, A.x, A.y); hd(1, Bp.x, Bp.y);
    } break;
    case 'ray': if (ok(A, Bp)) { const [fx2, fy] = far(A.x, A.y, Bp.x, Bp.y, W); seg(A.x, A.y, fx2, fy); lineLabel(A.x, A.y, Bp.x, Bp.y); stats(A, Bp); hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); } break;
    case 'xline': if (ok(A, Bp)) { const [fx2, fy] = far(A.x, A.y, Bp.x, Bp.y, W), [gx, gy] = far(Bp.x, Bp.y, A.x, A.y, W); seg(gx, gy, fx2, fy); lineLabel(A.x, A.y, Bp.x, Bp.y); stats(A, Bp); hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); } break;
    case 'hline': if (A.y != null) { seg(-10, A.y, W + 10, A.y); lineLabel(0, A.y, W, A.y); hd(0, A.x != null && A.x > 0 && A.x < W ? A.x : W / 2, A.y, [[0, 'p']]); } break;
    case 'hray': if (ok(A)) { seg(A.x, A.y, W + 10, A.y); lineLabel(A.x, A.y, W, A.y); hd(0, A.x, A.y); } break;
    case 'vline': if (A.x != null) { seg(A.x, -10, A.x, H + 10); if (d.text) lineLabel(A.x, H, A.x, 0); hd(0, A.x, H / 2, [[0, 't']]); } break;
    case 'cross': if (ok(A)) { seg(-10, A.y, W + 10, A.y); seg(A.x, -10, A.x, H + 10); lineLabel(0, A.y, W, A.y); hd(0, A.x, A.y); } break;
    case 'channel': if (ok(A, Bp)) {
      let off = 0;
      if (ok(C)) { const yl = Math.abs(Bp.x - A.x) < 1e-6 ? A.y : A.y + (Bp.y - A.y) * (C.x - A.x) / (Bp.x - A.x); off = C.y - yl; }
      let [x1, y1, x2, y2] = [A.x, A.y, Bp.x, Bp.y];
      if (d.er) [x2, y2] = far(A.x, A.y, Bp.x, Bp.y, W); if (d.el) [x1, y1] = far(Bp.x, Bp.y, A.x, A.y, W);
      seg(x1, y1, x2, y2); seg(x1, y1 + off, x2, y2 + off); if (d.mid !== false) seg(x1, y1 + off / 2, x2, y2 + off / 2, { ls: 1, w: 1 });
      fill([[x1, y1], [x2, y2], [x2, y2 + off], [x1, y1 + off]]);
      lineLabel(A.x, A.y, Bp.x, Bp.y);
      hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); if (ok(C)) { hd(2, A.x, A.y + off); hd(2, Bp.x, Bp.y + off); hd(2, (A.x + Bp.x) / 2, (A.y + Bp.y) / 2 + off); }
    } break;
    case 'regch': if (ok(A, Bp)) {
      const n = B.length; let i0 = Math.round(t2l(d.pts[0].t)), i1 = Math.round(t2l(d.pts[1].t)); if (i0 > i1) [i0, i1] = [i1, i0];
      i0 = Math.max(0, i0); i1 = Math.min(n - 1, i1);
      if (i1 - i0 < 2) { seg(A.x, A.y, Bp.x, Bp.y); hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); break; }
      let sx = 0, sy = 0, sxx = 0, sxy = 0; const m = i1 - i0 + 1;
      for (let i = i0; i <= i1; i++) { const v = B[i].close; sx += i; sy += v; sxx += i * i; sxy += i * v; }
      const k = (m * sxy - sx * sy) / (m * sxx - sx * sx || 1), b0 = (sy - k * sx) / m; let ss = 0;
      for (let i = i0; i <= i1; i++) ss += (B[i].close - (b0 + k * i)) ** 2;
      const sd = Math.sqrt(ss / m) * (d.dev ?? 2), ts = chart.timeScale(), xa = ts.logicalToCoordinate(i0), xb = ts.logicalToCoordinate(i1);
      const ie = d.er ? ts.coordinateToLogical(W + 40) : i1, xe = ts.logicalToCoordinate(ie);
      const yy = (i, o) => Y(b0 + k * i + o);
      if (xa == null || xe == null) break;
      for (const o of [sd, 0, -sd]) { const ya = yy(i0, o), ye = yy(ie, o); if (ya != null && ye != null) seg(xa, ya, xe, ye, o ? {} : { ls: 1, w: 1 }); }
      const u1 = yy(i0, sd), u2 = yy(ie, sd), l1 = yy(i0, -sd), l2 = yy(ie, -sd);
      if ([u1, u2, l1, l2].every(v => v != null)) fill([[xa, u1], [xe, u2], [xe, l2], [xa, l1]]);
      d._rc = { hi: b0 + k * i1 + sd, mid: b0 + k * i1, lo: b0 + k * i1 - sd };
      lineLabel(xa, yy(i0, sd), xb, yy(i1, sd));
      hd(0, xa, yy(i0, 0)); hd(1, xb, yy(i1, 0));
    } break;
    case 'flat': if (ok(A, Bp)) {
      seg(A.x, A.y, Bp.x, Bp.y); const yc = ok(C) ? C.y : null;
      if (yc != null) { seg(A.x, yc, Bp.x, yc); fill([[A.x, A.y], [Bp.x, Bp.y], [Bp.x, yc], [A.x, yc]]); hd(2, (A.x + Bp.x) / 2, yc, [[2, 'p']]); }
      lineLabel(A.x, A.y, Bp.x, Bp.y); hd(0, A.x, A.y); hd(1, Bp.x, Bp.y);
    } break;
    case 'pitch': if (ok(A, Bp)) {
      if (!ok(C)) { seg(A.x, A.y, Bp.x, Bp.y); hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); break; }
      const mx = (Bp.x + C.x) / 2, my = (Bp.y + C.y) / 2, vx = mx - A.x, vy = my - A.y;
      const [ex, ey] = far(A.x, A.y, mx, my, W), [e1x, e1y] = far(Bp.x, Bp.y, Bp.x + vx, Bp.y + vy, W), [e2x, e2y] = far(C.x, C.y, C.x + vx, C.y + vy, W);
      seg(A.x, A.y, ex, ey); seg(Bp.x, Bp.y, e1x, e1y); seg(C.x, C.y, e2x, e2y); seg(Bp.x, Bp.y, C.x, C.y, { w: 1 });
      fill([[Bp.x, Bp.y], [e1x, e1y], [e2x, e2y], [C.x, C.y]]);
      lineLabel(A.x, A.y, mx, my); hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); hd(2, C.x, C.y);
    } break;
    case 'fib': if (ok(A, Bp)) {
      const lv = d.lv || FIB_R, rev = !!d.rev, base = rev ? d.pts[0].p : d.pts[1].p, diff = rev ? d.pts[1].p - d.pts[0].p : d.pts[0].p - d.pts[1].p;
      let x1 = Math.min(A.x, Bp.x), x2 = Math.max(A.x, Bp.x); const lx = x1; if (d.er) x2 = W + 10; if (d.el) x1 = -10;
      fibDraw(lv, f => base + diff * f, x1, x2, lx);
      if (d.ftl !== false) seg(A.x, A.y, Bp.x, Bp.y, { ls: 1, w: 1, c: '#787b86' });
      hd(0, A.x, A.y); hd(1, Bp.x, Bp.y);
    } else if (ok(A)) hd(0, A.x, A.y); break;
    case 'fibext': if (ok(A, Bp)) {
      seg(A.x, A.y, Bp.x, Bp.y, { ls: 1, w: 1, c: '#787b86' }); hd(0, A.x, A.y); hd(1, Bp.x, Bp.y);
      if (!ok(C)) break;
      seg(Bp.x, Bp.y, C.x, C.y, { ls: 1, w: 1, c: '#787b86' }); hd(2, C.x, C.y);
      const diff = d.pts[1].p - d.pts[0].p, base = d.pts[2].p;
      let x1 = C.x, x2 = C.x + Math.max(60, Math.abs(Bp.x - A.x)); if (d.er) x2 = W + 10; if (d.el) x1 = -10;
      fibDraw(d.lv || FIB_X, f => base + diff * f, x1, x2, C.x);
    } break;
    case 'fibch': if (ok(A, Bp)) {
      hd(0, A.x, A.y); hd(1, Bp.x, Bp.y);
      if (!ok(C)) { seg(A.x, A.y, Bp.x, Bp.y); break; }
      const yl = Math.abs(Bp.x - A.x) < 1e-6 ? A.y : A.y + (Bp.y - A.y) * (C.x - A.x) / (Bp.x - A.x), off = C.y - yl;
      const on = (d.lv || FIB_R.slice(0, 8)).filter(l => l[2]); let prev = null;
      for (const [f, col] of on) {
        let [x1, y1, x2, y2] = [A.x, A.y + off * f, Bp.x, Bp.y + off * f];
        if (d.er !== false) [x2, y2] = far(x1, y1, x2, y2, W);
        if (prev && d.fill !== false) g.fills.push({ poly: [[prev[0], prev[1]], [prev[2], prev[3]], [x2, y2], [x1, y1]], c: col, a: d.fa ?? 0.1 });
        seg(x1, y1, x2, y2, { c: col, w: 1 }); if (d.flab !== 'off') tag(x1 - 6, y1, fx(f), { c: col, bg: null, align: 'right', size: 11 });
        prev = [x1, y1, x2, y2];
      }
      hd(2, (A.x + Bp.x) / 2, (A.y + Bp.y) / 2 + off);
    } break;
    case 'fibtz': if (ok(A, Bp)) {
      const l0 = t2l(d.pts[0].t), u = t2l(d.pts[1].t) - l0, ts = chart.timeScale();
      if (Math.abs(u) > 1e-6) FIB_SEQ.forEach((s, i) => { const x = ts.logicalToCoordinate(l0 + s * u); if (x == null || x < -50 || x > W + 50) return; seg(x, -10, x, H + 10, { w: 1, c: i % 2 ? c : '#787b86' }); tag(x + 4, 14, String(s), { bg: null, c, align: 'left', size: 11 }); });
      seg(A.x, A.y, Bp.x, Bp.y, { ls: 1, w: 1 }); hd(0, A.x, A.y); hd(1, Bp.x, Bp.y);
    } break;
    case 'fibfan': if (ok(A, Bp)) {
      seg(A.x, A.y, Bp.x, A.y, { w: 1, c: '#787b86' }); seg(Bp.x, A.y, Bp.x, Bp.y, { w: 1, c: '#787b86' }); seg(A.x, A.y, A.x, Bp.y, { w: 1, c: '#787b86' }); seg(A.x, Bp.y, Bp.x, Bp.y, { w: 1, c: '#787b86' });
      for (const [f, col, on] of d.lv || FIB_F) {
        if (!on) continue;
        const py = A.y + (Bp.y - A.y) * f, tx = A.x + (Bp.x - A.x) * f, [e1x, e1y] = far(A.x, A.y, Bp.x, py, W), [e2x, e2y] = far(A.x, A.y, tx, Bp.y, W);
        seg(A.x, A.y, e1x, e1y, { c: col, w: 1 }); seg(A.x, A.y, e2x, e2y, { c: col, w: 1 });
        tag(Bp.x + 4, py, fx(f), { c: col, bg: null, align: 'left', size: 10.5 }); tag(tx, Bp.y + (Bp.y > A.y ? 10 : -10), fx(f), { c: col, bg: null, size: 10.5 });
      }
      seg(A.x, A.y, Bp.x, Bp.y, { w: 1 }); hd(0, A.x, A.y); hd(1, Bp.x, Bp.y);
    } break;
    case 'xabcd': case 'abcd': case 'hs': case 'ell5': case 'ell3': {
      const q = P.map((z, i) => ok(z) ? [z.x, z.y, i] : null).filter(Boolean), pp = d.pts.map(z => z.p);
      for (let i = 1; i < q.length; i++) seg(q[i - 1][0], q[i - 1][1], q[i][0], q[i][1]);
      const names = { xabcd: ['X', 'A', 'B', 'C', 'D'], abcd: ['A', 'B', 'C', 'D'], ell5: ['(0)', '(1)', '(2)', '(3)', '(4)', '(5)'], ell3: ['(0)', '(A)', '(B)', '(C)'], hs: ['', 'Linke Schulter', '', 'Kopf', '', 'Rechte Schulter', ''] }[d.k];
      const up = i => { const a = pp[i - 1] ?? pp[i + 1], b = pp[i + 1] ?? pp[i - 1]; return a == null ? true : pp[i] >= (a + b) / 2; };
      q.forEach(([x, y, i]) => { if (names[i]) lbl(x, y, names[i], up(i)); hd(i, x, y); });
      const ratio = (i, j, k, l, ia, ib) => { // gestrichelte Hilfslinie mit Verhältnis |k-l| / |i-j|
        if (!ok(P[ia], P[ib])) return; const r = Math.abs(pp[k] - pp[l]) / Math.max(1e-12, Math.abs(pp[i] - pp[j]));
        seg(P[ia].x, P[ia].y, P[ib].x, P[ib].y, { ls: 1, w: 1 }); tag((P[ia].x + P[ib].x) / 2, (P[ia].y + P[ib].y) / 2, fx(r), { bg: 'PANEL', c: 'INK', size: 10.5, border: c });
      };
      if (d.k === 'xabcd') {
        if (q.length >= 3) fill([[P[0].x, P[0].y], [P[1].x, P[1].y], [P[2].x, P[2].y]]);
        if (q.length >= 5) fill([[P[2].x, P[2].y], [P[3].x, P[3].y], [P[4].x, P[4].y]]);
        if (q.length >= 3) ratio(0, 1, 1, 2, 0, 2); if (q.length >= 4) ratio(1, 2, 2, 3, 1, 3); if (q.length >= 5) { ratio(2, 3, 3, 4, 2, 4); ratio(0, 1, 1, 4, 0, 4); }
      } else if (d.k === 'abcd') { if (q.length >= 3) ratio(0, 1, 1, 2, 0, 2); if (q.length >= 4) ratio(1, 2, 2, 3, 1, 3); }
      else if (d.k === 'hs' && ok(P[2], P[4])) {
        const [n1x, n1y] = far(P[4].x, P[4].y, P[2].x, P[2].y, W), [n2x, n2y] = far(P[2].x, P[2].y, P[4].x, P[4].y, W);
        seg(n1x, n1y, n2x, n2y, { ls: 1, w: 1 }); if (q.length >= 6) fill(q.slice(1, 6).map(z => [z[0], z[1]]));
        tag((P[2].x + P[4].x) / 2, (P[2].y + P[4].y) / 2 + 12, 'Nackenlinie', { bg: null, c, size: 10.5 });
      }
    } break;
    case 'long': case 'short': if (ok(A)) {
      const x2 = X(d.pts[1].t), yT = Y(d.tp), yS = Y(d.sl); if (x2 == null || yT == null || yS == null) break;
      const e = d.pts[0].p, x1 = A.x, lo = Math.min(x1, x2), hi = Math.max(x1, x2), ml = (lo + hi) / 2;
      g.fills.push({ poly: [[lo, A.y], [hi, A.y], [hi, yT], [lo, yT]], c: '#089981', a: 0.22 }, { poly: [[lo, A.y], [hi, A.y], [hi, yS], [lo, yS]], c: '#f23645', a: 0.22 });
      seg(lo, A.y, hi, A.y, { c: '#787b86', w: 1, ls: 0 });
      const rr = Math.abs(d.tp - e) / Math.max(1e-12, Math.abs(e - d.sl)), acc = d.acc ?? 10000, risk = d.risk ?? 1, qty = acc * risk / 100 / Math.max(1e-12, Math.abs(e - d.sl));
      const last = B.length ? B[B.length - 1].close : e, pl = (d.k === 'long' ? 1 : -1) * pctOf(last, e);
      tag(ml, yT + (yT < A.y ? -12 : 12), `Ziel: ${fmt(d.tp)} (${pf.format(pctOf(d.tp, e))} %) · +${fmt(qty * Math.abs(d.tp - e), 2)}`, { bg: '#089981' });
      tag(ml, yS + (yS > A.y ? 12 : -12), `Stopp: ${fmt(d.sl)} (${pf.format(pctOf(d.sl, e))} %) · −${fmt(acc * risk / 100, 2)}`, { bg: '#f23645' });
      tag(ml, A.y, `${d.k === 'long' ? 'Long' : 'Short'} · CRV ${fmt(rr, 2)} · Menge ${fmt(qty, qty < 10 ? 4 : 2)} · offen ${pf.format(pl)} %`, { bg: pl >= 0 ? '#089981' : '#f23645' });
      hd('E', x1, A.y); hd('tp', x1, yT); hd('sl', x1, yS); hd('end', x2, A.y);
    } break;
    case 'prange': case 'drange': case 'dprange': case 'measure': if (ok(A, Bp)) {
      const upP = d.pts[1].p >= d.pts[0].p, col = d.k === 'drange' ? '#2962ff' : upP ? '#2962ff' : '#f23645';
      const lo = Math.min(A.x, Bp.x), hi = Math.max(A.x, Bp.x), tp = Math.min(A.y, Bp.y), bt = Math.max(A.y, Bp.y), mx = (lo + hi) / 2, my = (tp + bt) / 2;
      const showP = d.k !== 'drange', showD = d.k !== 'prange';
      g.fills.push({ poly: [[lo, showP ? A.y : -10], [hi, showP ? A.y : -10], [hi, showP ? Bp.y : H + 10], [lo, showP ? Bp.y : H + 10]], c: col, a: 0.14 });
      if (showP) { seg(mx, A.y, mx, Bp.y, { c: col, w: 1, ls: 0 }); const dir = Bp.y < A.y ? 1 : -1; seg(mx, Bp.y, mx - 5, Bp.y + 6 * dir, { c: col, w: 1, ls: 0 }); seg(mx, Bp.y, mx + 5, Bp.y + 6 * dir, { c: col, w: 1, ls: 0 }); }
      if (showD) { seg(A.x, my, Bp.x, my, { c: col, w: 1, ls: 0 }); const dir = Bp.x > A.x ? -1 : 1; seg(Bp.x, my, Bp.x + 6 * dir, my - 5, { c: col, w: 1, ls: 0 }); seg(Bp.x, my, Bp.x + 6 * dir, my + 5, { c: col, w: 1, ls: 0 }); }
      const dp = d.pts[1].p - d.pts[0].p, bars = Math.round(t2l(d.pts[1].t) - t2l(d.pts[0].t)), lines = [];
      if (showP) lines.push(`${dp >= 0 ? '+' : ''}${fmt(dp)} (${pf.format(pctOf(d.pts[1].p, d.pts[0].p))} %)`);
      if (showD) lines.push(`${bars} Kerzen, ${durText(d.pts[1].t - d.pts[0].t)}`);
      if (d.k === 'measure' || d.k === 'dprange') { let vol = 0; const [i0, i1] = [Math.round(t2l(d.pts[0].t)), Math.round(t2l(d.pts[1].t))].sort((a, b) => a - b); for (let i = Math.max(0, i0); i <= Math.min(B.length - 1, i1); i++) vol += B[i].volume || 0; if (vol) lines.push('Vol ' + fmtN(vol)); }
      tag(mx, Bp.y < A.y ? tp - 8 : bt + 8, lines.join('\n'), { bg: col, base: Bp.y < A.y ? 'bottom' : 'top' });
      hd(0, A.x, A.y); hd(1, Bp.x, Bp.y);
    } break;
    case 'brush': case 'hilite': { const q = P.filter(z => ok(z)).map(z => [z.x, z.y]); if (q.length > 1) g.paths.push({ pts: q, c, w: d.k === 'hilite' ? (d.w || 14) : w, a: d.k === 'hilite' ? (d.la ?? 0.35) : (d.la ?? 1), round: true }); } break;
    case 'path': case 'poly': {
      const q = P.filter(z => ok(z)).map(z => [z.x, z.y]); if (q.length < 1) break;
      if (d.k === 'poly' && q.length > 2) fill(q);
      g.paths.push({ pts: d.k === 'poly' && q.length > 2 && d !== tmp ? q.concat([q[0]]) : q, c, w, ls, a: d.la ?? 1 });
      if (d.text && q.length > 1) lineLabel(q[0][0], q[0][1], q[1][0], q[1][1]);
      P.forEach((z, i) => ok(z) && hd(i, z.x, z.y));
    } break;
    case 'rect': if (ok(A, Bp)) {
      fill([[A.x, A.y], [Bp.x, A.y], [Bp.x, Bp.y], [A.x, Bp.y]]);
      let lo = Math.min(A.x, Bp.x), hi = Math.max(A.x, Bp.x); const tp = Math.min(A.y, Bp.y), bt = Math.max(A.y, Bp.y);
      if (d.er) hi = W + 10; if (d.el) lo = -10;
      if (d.er || d.el) fill([[lo, tp], [hi, tp], [hi, bt], [lo, bt]], { a: (d.fa ?? 0.15) * 0.5 });
      seg(A.x, A.y, Bp.x, A.y); seg(Bp.x, A.y, Bp.x, Bp.y); seg(Bp.x, Bp.y, A.x, Bp.y); seg(A.x, Bp.y, A.x, A.y);
      if (d.er || d.el) { seg(lo, tp, hi, tp, { w: 1 }); seg(lo, bt, hi, bt, { w: 1 }); }
      if (d.mid) seg(Math.min(A.x, Bp.x), (tp + bt) / 2, Math.max(A.x, Bp.x), (tp + bt) / 2, { ls: 1, w: 1 });
      boxLabel(Math.min(A.x, Bp.x), tp, Math.max(A.x, Bp.x), bt);
      hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); hd('c', A.x, Bp.y, [[0, 't'], [1, 'p']]); hd('c', Bp.x, A.y, [[1, 't'], [0, 'p']]);
      hd('e', (A.x + Bp.x) / 2, A.y, [[0, 'p']]); hd('e', (A.x + Bp.x) / 2, Bp.y, [[1, 'p']]); hd('e', A.x, (A.y + Bp.y) / 2, [[0, 't']]); hd('e', Bp.x, (A.y + Bp.y) / 2, [[1, 't']]);
    } break;
    case 'circle': if (ok(A, Bp)) { const r = Math.hypot(Bp.x - A.x, Bp.y - A.y); g.ells.push({ cx: A.x, cy: A.y, rx: r, ry: r }); boxLabel(A.x - r, A.y - r, A.x + r, A.y + r); hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); } break;
    case 'ellipse': if (ok(A, Bp)) {
      g.ells.push({ cx: (A.x + Bp.x) / 2, cy: (A.y + Bp.y) / 2, rx: Math.abs(Bp.x - A.x) / 2, ry: Math.abs(Bp.y - A.y) / 2 });
      boxLabel(Math.min(A.x, Bp.x), Math.min(A.y, Bp.y), Math.max(A.x, Bp.x), Math.max(A.y, Bp.y));
      hd(0, A.x, A.y); hd(1, Bp.x, Bp.y); hd('c', A.x, Bp.y, [[0, 't'], [1, 'p']]); hd('c', Bp.x, A.y, [[1, 't'], [0, 'p']]);
    } break;
    case 'tri': {
      const q = P.filter(z => ok(z));
      if (q.length >= 2) seg(q[0].x, q[0].y, q[1].x, q[1].y);
      if (q.length === 3) { seg(q[1].x, q[1].y, q[2].x, q[2].y); seg(q[2].x, q[2].y, q[0].x, q[0].y); fill(q.map(z => [z.x, z.y])); boxLabel(Math.min(...q.map(z => z.x)), Math.min(...q.map(z => z.y)), Math.max(...q.map(z => z.x)), Math.max(...q.map(z => z.y))); }
      q.forEach((z, i) => hd(i, z.x, z.y));
    } break;
    case 'mup': case 'mdn': if (ok(A)) {
      const s = d.k === 'mup' ? 1 : -1, y0 = A.y + 4 * s, L = 26, hw = 8, bw = 3.5;
      g.fills.push({ poly: [[A.x, y0], [A.x + hw, y0 + 10 * s], [A.x + bw, y0 + 10 * s], [A.x + bw, y0 + L * s], [A.x - bw, y0 + L * s], [A.x - bw, y0 + 10 * s], [A.x - hw, y0 + 10 * s]], c, a: 1 });
      if (d.text) g.texts.push({ x: A.x, y: y0 + (L + 4) * s, t: d.text, c: d.tc || c, bg: null, size: d.fs || 13, align: 'center', base: s > 0 ? 'top' : 'bottom', bold: d.bold, it: d.it });
      hd(0, A.x, A.y);
    } break;
    case 'flag': if (ok(A)) {
      seg(A.x, A.y, A.x, A.y - 30, { w: 2, ls: 0 });
      g.fills.push({ poly: [[A.x, A.y - 30], [A.x + 20, A.y - 30], [A.x + 15, A.y - 24], [A.x + 20, A.y - 18], [A.x, A.y - 18]], c, a: 1 });
      if (d.text) g.texts.push({ x: A.x + 24, y: A.y - 24, t: d.text, c: d.tc || c, bg: null, size: d.fs || 13, align: 'left', base: 'middle', bold: d.bold, it: d.it });
      hd(0, A.x, A.y);
    } break;
    case 'plabel': if (ok(A)) {
      const t = (d.text ? d.text + '  ' : '') + fmt(d.pts[0].p);
      g.texts.push({ x: A.x + 14, y: A.y, t, c: d.tc || '#fff', bg: c, size: d.fs || 12, align: 'left', base: 'middle', bold: d.bold, it: d.it, ptr: [A.x, A.y] });
      hd(0, A.x, A.y);
    } break;
    case 'text': if (ok(A)) { g.texts.push({ x: A.x, y: A.y, t: d.text || '', c: d.tc || c, bg: d.tbg ? (d.fc || '#2962ff') : null, bga: d.fa ?? 0.85, border: d.bd ? c : null, size: d.fs || 14, align: 'left', base: 'top', box: true, bold: d.bold, it: d.it }); hd(0, A.x, A.y); } break;
    case 'note': if (ok(A)) {
      g.ells.push({ cx: A.x, cy: A.y, rx: 5, ry: 5, fillOnly: c });
      g.texts.push({ x: A.x, y: A.y - 14, t: d.text || 'Notiz', c: d.tc || 'INK', bg: d.fc || 'PANEL', bga: 0.96, border: c, size: d.fs || 13, align: 'center', base: 'bottom', bold: d.bold, it: d.it, ptr: [A.x, A.y - 6], pad: 7 });
      hd(0, A.x, A.y);
    } break;
    case 'callout': if (ok(A)) {
      const bx = ok(Bp) ? Bp : { x: A.x + 40, y: A.y - 50 };
      g.texts.push({ x: bx.x, y: bx.y, t: d.text || 'Text', c: d.tc || '#fff', bg: d.fc || c, bga: d.fa ?? 1, size: d.fs || 13, align: 'center', base: 'middle', bold: d.bold, it: d.it, ptr: [A.x, A.y], pad: 8 });
      hd(0, A.x, A.y); if (ok(Bp)) hd(1, Bp.x, Bp.y);
    } break;
  }
  return g;
}

/* ---------- Zeichnen auf dem Canvas ---------- */
function dash(ls, w, r) { return ls === 1 ? [6 * r, 4 * r] : ls === 2 ? [Math.max(1, w * 0.8) * r, 3 * r] : []; }
class DrawPrim {
  constructor() {
    this.items = []; this.pav = []; this.tav = []; this.band = null; const me = this;
    this.pv = [{ zOrder: () => 'top', renderer: () => ({ draw: t => me.draw(t) }) }];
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
    this.items = []; this.pav = []; this.tav = []; this.cross = null;
    if (!chart || !B.length) return;
    const { w: W, h: H } = paneSize(), extra = [tmp, measure].filter(Boolean), list = (S.hideDraw ? [] : curDraws().filter(visible)).concat(extra);
    for (const d of list) { try { this.items.push({ d, g: shape(d, W, H) }); } catch (e) {} }
    const lab = (y, text, bg, fg = '#fff') => ({ coordinate: () => y, text: () => text, textColor: () => fg, backColor: () => bg, visible: () => true, tickVisible: () => true });
    for (const { d } of this.items) {
      if (S.cfg.drawingPriceLabels === true && d.axis !== false) for (const [p, col] of axisPrices(d)) { const y = p == null ? null : Y(p); if (y != null) this.pav.push(lab(y, fmt(p), col)); }
      const selNow = d.id === selDraw || d === tmp || d === measure;
      if ((['vline', 'cross'].includes(d.k) && d.axis !== false) || (selNow && !['hline', 'hray', 'text', 'brush', 'hilite', 'note', 'flag', 'plabel'].includes(d.k))) {
        for (const t of [...new Set(d.pts.map(q => q.t))]) { const x = X(t); if (x != null) this.tav.push(lab(x, dateText(t), d.c && d.c[0] === '#' ? d.c : '#2962ff')); }
      }
    }
    // Fadenkreuz-Cursor beim Zeichnen mit dem Finger
    if (tool && touchMode && cur) {
      const a = anchorAt(cur.x, cur.y, TOOL[tool].np < 0); const x = a ? X(a.t) : cur.x, y = a ? Y(a.p) : cur.y;
      this.cross = { x: x ?? cur.x, y: y ?? cur.y };
      if (a) { if (S.cfg.drawingPriceLabels === true) this.pav.push(lab(this.cross.y, fmt(a.p), '#2962ff')); this.tav.push(lab(this.cross.x, dateText(a.t), '#2962ff')); }
    }
    this.band = null;
    const sd = tmp || measure || (selDraw != null && curDraws().find(x => x.id === selDraw));
    if (sd && !S.hideDraw && !['hline', 'vline', 'cross', 'text', 'note', 'flag', 'plabel'].includes(sd.k)) {
      const ps = axisPrices(sd).map(([p]) => p).concat(sd.pts.map(q => q.p)).filter(p => p != null && isFinite(p));
      const ys = ps.map(p => Y(p)).filter(y => y != null);
      const xs = sd.k === 'hray' ? [] : sd.pts.map(q => X(q.t)).filter(x => x != null);
      this.band = { c: sd.c && sd.c[0] === '#' ? sd.c : '#2962ff', y: ys.length > 1 ? [Math.min(...ys), Math.max(...ys)] : null, x: xs.length > 1 ? [Math.min(...xs), Math.max(...xs)] : null };
    }
    for (const a of S.alerts) if (a.sym === S.sym && !a.done) { const y = Y(a.p); if (y != null) this.pav.push(lab(y, fmt(a.p), '#ff9800')); }
    if (S.cfg.countdown && lineCountdown()) { const b = B[B.length - 1], y = Y(b.close); if (y != null) this.pav.push(lab(y + 18, lineCountdown(), b.close >= b.open ? S.cfg.up : S.cfg.dn)); }
  }
  draw(target) {
    target.useBitmapCoordinateSpace(sc => {
      const c = sc.context, hr = sc.horizontalPixelRatio, vr = sc.verticalPixelRatio, W = sc.bitmapSize.width / hr, Hh = sc.bitmapSize.height / vr;
      const bg = tc('--bg'), panel = tc('--panel'), ink = tc('--ink'), col = v => v === 'BG' ? bg : v === 'PANEL' ? panel : v === 'INK' ? ink : v;
      for (const a of S.alerts) if (a.sym === S.sym && !a.done) {
        const y = Y(a.p); if (y == null) continue;
        c.strokeStyle = '#ff9800'; c.lineWidth = Math.max(1, Math.round(hr)); c.setLineDash([6 * hr, 4 * hr]);
        c.beginPath(); c.moveTo(0, y * vr); c.lineTo(W * hr, y * vr); c.stroke(); c.setLineDash([]);
      }
      for (const { d, g } of this.items) {
        const sel = d.id === selDraw || d === tmp || d === measure, hov = !sel && d.id === hovId;
        for (const f of g.fills) {
          c.globalAlpha = f.a; c.fillStyle = col(f.c); c.beginPath();
          f.poly.forEach(([x, y], i) => i ? c.lineTo(x * hr, y * vr) : c.moveTo(x * hr, y * vr)); c.closePath(); c.fill(); c.globalAlpha = 1;
        }
        for (const e of g.ells) {
          c.beginPath(); c.ellipse(e.cx * hr, e.cy * vr, Math.max(1, e.rx * hr), Math.max(1, e.ry * vr), 0, 0, Math.PI * 2);
          if (e.fillOnly) { c.fillStyle = e.fillOnly; c.fill(); continue; }
          if (d.fill !== false) { c.globalAlpha = d.fa ?? 0.15; c.fillStyle = d.fc || d.c; c.fill(); }
          c.globalAlpha = d.la ?? 1; c.strokeStyle = d.c; c.lineWidth = Math.max(1, Math.round((d.w || 2) * hr)); c.setLineDash(dash(d.ls, d.w || 2, hr)); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
        }
        for (const p of g.paths) {
          c.globalAlpha = p.a ?? 1; c.strokeStyle = p.c; c.lineWidth = Math.max(1, Math.round(p.w * hr)); c.lineCap = c.lineJoin = 'round'; c.setLineDash(dash(p.ls, p.w, hr));
          c.beginPath(); p.pts.forEach(([x, y], i) => i ? c.lineTo(x * hr, y * vr) : c.moveTo(x * hr, y * vr)); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; c.lineCap = 'butt'; c.lineJoin = 'miter';
        }
        for (const s of g.segs) {
          c.globalAlpha = s.a ?? 1; c.strokeStyle = s.c; c.lineWidth = Math.max(1, Math.round(s.w * hr)); c.setLineDash(dash(s.ls, s.w, hr)); if (s.ls === 2) c.lineCap = 'round';
          c.beginPath(); c.moveTo(s.x1 * hr, s.y1 * vr); c.lineTo(s.x2 * hr, s.y2 * vr); c.stroke(); c.lineCap = 'butt'; c.globalAlpha = 1;
        }
        c.setLineDash([]);
        for (const t of g.texts) {
          c.font = `${t.it ? 'italic ' : ''}${t.bold ? 700 : t.box ? 500 : 600} ${Math.round(t.size * vr)}px -apple-system,BlinkMacSystemFont,"Trebuchet MS",sans-serif`;
          const lines = String(t.t).split('\n'), lh = t.size * 1.3, wd = Math.max(...lines.map(l => c.measureText(l).width)) / hr, pad = t.pad || 4, hh = lh * lines.length;
          c.save();
          let x = t.x, y = t.y;
          if (t.rot) { c.translate(x * hr, y * vr); c.rotate(t.rot); c.translate(-x * hr, -y * vr); y += t.off || 0; }
          if (t.align === 'center') x -= wd / 2; else if (t.align === 'right') x -= wd;
          if (t.base === 'middle') y -= hh / 2; else if (t.base === 'bottom') y -= hh + (t.bg && !t.rot ? pad : 0); else if (t.base === 'top' && t.bg && !t.box && !t.rot) y += pad;
          t.bb = [x - pad, y - pad / 2, x + wd + pad, y + hh + pad / 2];
          if (t.rot) { const cx = t.x, cy = t.y; t.bb = [cx - wd / 2 - 6, cy - hh - 6, cx + wd / 2 + 6, cy + hh + 6]; }
          const r = [x - pad, y - pad / 2, x + wd + pad, y + hh + pad / 2];
          if (t.ptr && t.bg) { // Zeiger von der Box zum Punkt
            const [px, py] = t.ptr, bx = Math.max(r[0] + 6, Math.min(r[2] - 6, px)), by = py < r[1] ? r[1] : py > r[3] ? r[3] : null;
            c.fillStyle = col(t.bg); c.globalAlpha = t.bga ?? 1; c.beginPath();
            if (by != null) { c.moveTo((bx - 6) * hr, by * vr); c.lineTo(px * hr, py * vr); c.lineTo((bx + 6) * hr, by * vr); }
            else { const sx = px < r[0] ? r[0] : r[2], my = (r[1] + r[3]) / 2; c.moveTo(sx * hr, (my - 6) * vr); c.lineTo(px * hr, py * vr); c.lineTo(sx * hr, (my + 6) * vr); }
            c.fill(); c.globalAlpha = 1;
          }
          if (t.bg) { c.fillStyle = col(t.bg); c.globalAlpha = t.bga ?? 1; c.beginPath(); c.roundRect ? c.roundRect(r[0] * hr, r[1] * vr, (r[2] - r[0]) * hr, (r[3] - r[1]) * vr, 4 * hr) : c.rect(r[0] * hr, r[1] * vr, (r[2] - r[0]) * hr, (r[3] - r[1]) * vr); c.fill(); c.globalAlpha = 1; }
          if (t.border) { c.strokeStyle = col(t.border); c.lineWidth = Math.round(hr); c.beginPath(); c.roundRect ? c.roundRect(r[0] * hr, r[1] * vr, (r[2] - r[0]) * hr, (r[3] - r[1]) * vr, 4 * hr) : c.rect(r[0] * hr, r[1] * vr, (r[2] - r[0]) * hr, (r[3] - r[1]) * vr); c.stroke(); }
          if (t.box && sel && !t.border) { c.strokeStyle = col(t.c); c.lineWidth = Math.round(hr); c.setLineDash([3 * hr, 3 * hr]); c.strokeRect(r[0] * hr, r[1] * vr, (r[2] - r[0]) * hr, (r[3] - r[1]) * vr); c.setLineDash([]); }
          c.fillStyle = col(t.c); c.textBaseline = 'top';
          lines.forEach((l, i) => c.fillText(l, x * hr, (y + i * lh + t.size * 0.12) * vr));
          c.restore();
        }
        if (sel || hov) for (const h of g.handles) {
          if (h.set === 'body') continue;
          const small = typeof h.id === 'string' && (h.id === 'c' || h.id === 'e'), R = (small ? 4 : 5.5) * (touchMode ? 1.25 : 1);
          c.globalAlpha = hov ? 0.6 : 1; c.beginPath(); c.arc(h.x * hr, h.y * vr, R * hr, 0, Math.PI * 2); c.fillStyle = bg; c.fill();
          c.lineWidth = Math.max(1, Math.round(1.6 * hr)); c.strokeStyle = d.c && d.c[0] === '#' ? d.c : '#2962ff'; c.stroke(); c.globalAlpha = 1;
        }
      }
      // Fadenkreuz-Cursor (Finger-Modus)
      if (this.cross) {
        const { x, y } = this.cross; c.strokeStyle = '#2962ff'; c.lineWidth = Math.max(1, Math.round(hr)); c.setLineDash([4 * hr, 4 * hr]);
        c.beginPath(); c.moveTo(0, y * vr); c.lineTo(W * hr, y * vr); c.moveTo(x * hr, 0); c.lineTo(x * hr, Hh * vr); c.stroke(); c.setLineDash([]);
        c.beginPath(); c.arc(x * hr, y * vr, 4 * hr, 0, Math.PI * 2); c.fillStyle = '#2962ff'; c.fill();
        c.beginPath(); c.arc(x * hr, y * vr, 11 * hr, 0, Math.PI * 2); c.strokeStyle = 'rgba(41,98,255,.45)'; c.stroke();
      }
    });
  }
}
// Welche Preise eine Zeichnung an der Achse beschriftet: [Preis, Farbe]
function axisPrices(d) {
  const P = d.pts.map(q => q.p), c = d.c, uniq = arr => arr.filter(([p], i) => p != null && isFinite(p) && arr.findIndex(([q]) => Math.abs(q - p) < 1e-12) === i);
  const lvPrices = (lv, f) => lv.filter(l => l[2]).map(([k, col]) => [f(k), col]);
  switch (d.k) {
    case 'hline': case 'hray': case 'cross': case 'plabel': return [[P[0], c]];
    case 'trend': case 'ray': case 'info': case 'xline': case 'angle': case 'arrow': case 'tri': case 'flat': case 'pitch': case 'abcd': case 'xabcd': case 'ell5': case 'ell3': return uniq(P.map(p => [p, c]));
    case 'rect': case 'ellipse': return P.length > 1 ? uniq([[Math.max(...P), c], [Math.min(...P), c]]) : [];
    case 'channel': {
      const out = [[P[0], c], [P[1], c]];
      if (P.length > 2) { const l0 = t2l(d.pts[0].t), l1 = t2l(d.pts[1].t), l2 = t2l(d.pts[2].t), off = P[2] - (Math.abs(l1 - l0) < 1e-9 ? P[0] : P[0] + (P[1] - P[0]) * (l2 - l0) / (l1 - l0)); out.push([P[0] + off, c], [P[1] + off, c]); }
      return uniq(out);
    }
    case 'regch': return d._rc ? [[d._rc.hi, c], [d._rc.mid, c], [d._rc.lo, c]] : [];
    case 'fib': if (P.length < 2) return []; { const rev = !!d.rev, base = rev ? P[0] : P[1], diff = rev ? P[1] - P[0] : P[0] - P[1]; return lvPrices(d.lv || FIB_R, f => base + diff * f); }
    case 'fibext': return P.length > 2 ? lvPrices(d.lv || FIB_X, f => P[2] + (P[1] - P[0]) * f) : [];
    case 'long': case 'short': return [[P[0], '#787b86'], [d.tp, '#089981'], [d.sl, '#f23645']];
    case 'prange': case 'dprange': case 'measure': return uniq([[P[0], '#2962ff'], [P[1], P[1] >= P[0] ? '#2962ff' : '#f23645']]);
    case 'mup': case 'mdn': return [[P[0], c]];
  }
  return [];
}
function dateText(t) {
  const d = new Date(t + (S.cfg.utc ? new Date(t).getTimezoneOffset() * 6e4 : 0));
  const p2 = n => String(n).padStart(2, '0'), ds = `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)}`;
  return intraday() ? `${ds} ${p2(d.getHours())}:${p2(d.getMinutes())}` : ds;
}
function lineCountdown() {
  if (isEquity(S.sym)||!B.length) return '';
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
  const tol = touch ? 14 : 6;
  for (let i = prim.items.length - 1; i >= 0; i--) {
    const { d, g } = prim.items[i]; if (d === tmp || d === measure) continue;
    if (d.id === selDraw || d.id === hovId) for (const h of g.handles) if (h.set !== 'body' && Math.hypot(x - h.x, y - h.y) < tol + 5) return { d, part: h.id, set: h.set };
    if (g.segs.some(s => segDist(x, y, s.x1, s.y1, s.x2, s.y2) < tol + (s.w || 1) / 2)) return { d, part: 'body' };
    if (g.paths.some(p => p.pts.some((q, k) => k && segDist(x, y, p.pts[k - 1][0], p.pts[k - 1][1], q[0], q[1]) < tol + p.w / 2))) return { d, part: 'body' };
    if (g.fills.some(f => inPoly(x, y, f.poly))) return { d, part: 'body' };
    if (g.ells.some(e => { const v = ((x - e.cx) / Math.max(e.rx, 1)) ** 2 + ((y - e.cy) / Math.max(e.ry, 1)) ** 2; return v <= 1.15 || (e.rx < 8 && Math.hypot(x - e.cx, y - e.cy) < tol + 6); })) return { d, part: 'body' };
    if (g.texts.some(t => t.bb && x >= t.bb[0] - 2 && x <= t.bb[2] + 2 && y >= t.bb[1] - 2 && y <= t.bb[3] + 2)) return { d, part: 'body' };
  }
  return null;
}

/* ---------- Werkzeug wählen, Schritt-Banner ---------- */
function hint(html) { const h = $('hint'); h.hidden = !html; h.innerHTML = html || ''; }
function stepHint() {
  if (!tool) { hint(''); return; }
  const T = TOOL[tool], i = tmp ? tmp.n : 0, moved = cur && cur.moved;
  const bar = (chip, text, done) => `<span class="hs">${chip}</span><span class="ht">${esc(text)}</span>${done ? '<button class="hb ok" data-hx="done">Fertig</button>' : ''}<button class="hb" data-hx="cancel" aria-label="Abbrechen">${ICX.trash}</button>`;
  if (T.np < 0) return hint(bar(esc(T.n), touchMode ? 'Mit dem Finger über den Chart ziehen' : 'Mit gedrückter Maustaste zeichnen'));
  if (T.v) return hint(bar(`${i} Punkte`, touchMode ? (moved ? 'Tippen setzt den Punkt' : 'Fadenkreuz zum nächsten Punkt ziehen') : 'Klicken setzt Punkte · Doppelklick oder Enter beendet', i >= 2));
  const name = i === 0 ? 'Startpunkt' : i === T.np - 1 ? 'Endpunkt' : `${i + 1}. Punkt`;
  if (touchMode) {
    const N = T.np * 2, st = i * 2 + (moved ? 2 : 1);
    return hint(bar(`${st} von ${N}`, moved ? `Tippen setzt den ${T.np === 1 ? '' : ORD[i] + ' '}Punkt`.replace('  ', ' ') : `Fadenkreuz zum ${name} ziehen`));
  }
  hint(bar(`${i + 1} von ${T.np}`, `Klicke auf den ${name}${i > 0 && SNAPK.has(tool) ? ' · Shift rastet den Winkel ein' : ''}`));
}
function chartLock(on) {
  if (!chart) return;
  if (on) {
    if (!savedCross) savedCross = clone(chart.options().crosshair);
    chart.applyOptions({ handleScroll: false, handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: { time: true, price: true } } });
    chart.applyOptions({ crosshair: touchMode ? { vertLine: { visible: false, labelVisible: false }, horzLine: { visible: false, labelVisible: false } } : savedCross });
  } else {
    chart.applyOptions({ handleScroll: true, handleScale: { axisPressedMouseMove: { time: true, price: true }, mouseWheel: true, pinch: true } });
    if (savedCross) { chart.applyOptions({ crosshair: savedCross }); savedCross = null; }
  }
}
function setTool(k) {
  tool = !k || k === 'cursor' ? null : k; tmp = null; brushing = null; clearArm = false; tap = null; closeFly();
  if (tool) {
    selectDraw(null); measure = null;
    const g = GROUPS.find(x => x[2].includes(tool)); if (g) { glast[g[0]] = tool; store.set('glast', glast); }
    touchMode = matchMedia('(hover:none)').matches;
    if (touchMode) { const { w, h } = paneSize(); cur = { x: w * 0.55, y: h * 0.5, moved: false }; } else cur = null;
  } else cur = null;
  chartLock(!!tool); stepHint(); renderTools(); syncPen(); redraw();
}
function syncPen() { const p = $('penBtn'); if (p) p.setAttribute('aria-pressed', !!tool || !$('dsheet').hidden); }

/* ---------- Werkzeugleisten ---------- */
function utilButtons() {
  const mt = ['Magnet aus', 'Magnet schwach: rastet in der Nähe von Eröffnung/Hoch/Tief/Schluss ein', 'Magnet stark: rastet immer ein'][S.magnet];
  return `<button class="tl" data-x="magnet" aria-pressed="${!!S.magnet}" title="${mt} (Strg/Cmd halten kehrt um)" aria-label="Magnet">${S.magnet === 2 ? ICX.magnet2 : ICX.magnet}</button>`
    + `<button class="tl" data-x="stay" aria-pressed="${S.stayDraw}" title="Zeichenmodus beibehalten: Werkzeug bleibt nach dem Zeichnen aktiv" aria-label="Zeichenmodus beibehalten">${ICX.stay}</button>`;
}
function renderTools() {
  const el = $('tools'), dk = desk();
  $('app').classList.toggle('cw-drawing', !dk && !!tool);
  const tb = (k, title, ic, pressed, extra = '') => `<button class="tl${extra}" data-tool="${k}" aria-pressed="${!!pressed}" title="${esc(title)}" aria-label="${esc(title)}">${ic}</button>`;
  let h = '';
  if (dk) {
    h = tb('cursor', TOOL.cursor.n, TOOL.cursor.ic, !tool) + '<span class="hsep"></span>';
    for (const [g, gname, list] of GROUPS) {
      const c = list.includes(tool) ? tool : glast[g] && list.includes(glast[g]) ? glast[g] : list[0];
      h += `<button class="tl" data-group="${g}" data-cur="${c}" aria-pressed="${list.includes(tool)}" title="${esc(gname + ': ' + TOOL[c].n)}" aria-label="${esc(gname)}">${TOOL[c].ic}${list.length > 1 ? ICX.more : ''}</button>`;
    }
    h += '<span class="hsep"></span>' + utilButtons()
      + `<button class="tl" data-x="lock" aria-pressed="${S.lockDraw}" title="${S.lockDraw ? 'Alle Zeichnungen entsperren' : 'Alle Zeichnungen sperren'}" aria-label="Sperren">${S.lockDraw ? ICX.lock : ICX.unlock}</button>`
      + `<button class="tl" data-x="hide" aria-pressed="${S.hideDraw}" title="${S.hideDraw ? 'Zeichnungen einblenden' : 'Zeichnungen ausblenden'}" aria-label="Ausblenden">${S.hideDraw ? ICX.eyeOff : ICX.eye}</button>`
      + `<button class="tl" data-x="tree" title="Objektbaum: alle Zeichnungen" aria-label="Objektbaum">${ICX.tree}</button>`
      + `<button class="tl${clearArm ? ' warn' : ''}" data-x="clear" title="${clearArm ? 'Nochmal klicken: alle Zeichnungen löschen' : 'Alle Zeichnungen löschen'}" aria-label="Alle Zeichnungen löschen">${ICX.trash}</button>`;
    el.classList.remove('open');
  } else if (tool) { // Zeichenleiste unten (Finger)
    h = `<button class="tl" data-x="back" aria-label="Zeichnen beenden">${ICX.back}</button>`
      + `<button class="tl" data-x="sheet" aria-pressed="true" title="${esc(TOOL[tool].n)}" aria-label="Werkzeug wechseln">${TOOL[tool].ic}</button><span class="hsep"></span>`
      + utilButtons().replace(/data-x="stay"/, 'data-x="stay"')
      + `<button class="tl" data-x="hide" aria-pressed="${S.hideDraw}" aria-label="Ausblenden">${S.hideDraw ? ICX.eyeOff : ICX.eye}</button>
      <button class="tl" data-x="lock" aria-pressed="${S.lockDraw}" aria-label="Sperren">${S.lockDraw ? ICX.lock : ICX.unlock}</button>`;
    el.classList.add('open', 'drawbar');
  } else { el.classList.remove('open', 'drawbar'); }
  el.innerHTML = h;
  renderFavBar(); undoState();
}
function renderFavBar() {
  const f = $('favBar'); if (!f) return;
  const show = S.favBar && dfav.length && !(tool && !desk());
  f.hidden = !show; if (!show) return;
  f.innerHTML = `<span class="grip" data-fgrip="1">${ICX.grip}</span>` + dfav.filter(k => TOOL[k]).map(k => `<button class="tl" data-tool="${k}" aria-pressed="${tool === k}" title="${esc(TOOL[k].n)}" aria-label="${esc(TOOL[k].n)}">${TOOL[k].ic}</button>`).join('');
  const pos = store.get('favPos', null); if (pos) { f.style.left = pos[0] + 'px'; f.style.top = pos[1] + 'px'; f.style.transform = 'none'; }
}
function openFly(btn, g) {
  const [, gname, list] = GROUPS.find(x => x[0] === g), f = $('fly');
  f.innerHTML = `<div class="ph">${esc(gname)}</div>` + list.map(k => `<button data-tool="${k}" aria-current="${tool === k}">${TOOL[k].ic}<span>${esc(TOOL[k].n)}</span>${TOOL[k].key ? `<kbd>Alt+${TOOL[k].key}</kbd>` : ''}<span class="fav${dfav.includes(k) ? ' on' : ''}" data-dfav="${k}" title="Favorit">${ICX.star}</span></button>`).join('');
  f.hidden = false;
  const r = btn.getBoundingClientRect();
  f.style.left = (r.right + 6) + 'px'; f.style.top = Math.max(8, Math.min(r.top, window.innerHeight - f.offsetHeight - 8)) + 'px';
}
function closeFly() { $('fly').hidden = true; closeDPop(); }
function toggleFav(k) { const i = dfav.indexOf(k); if (i >= 0) dfav.splice(i, 1); else dfav.push(k); store.set('dfav', dfav); renderFavBar(); }
document.addEventListener('click', e => {
  const fv = e.target.closest('[data-dfav]');
  if (fv) { e.stopPropagation(); e.preventDefault(); toggleFav(fv.dataset.dfav); fv.classList.toggle('on', dfav.includes(fv.dataset.dfav));fv.setAttribute('aria-pressed',String(dfav.includes(fv.dataset.dfav))); return; }
}, true);
function onToolbarClick(e) {
  const gb = e.target.closest('[data-group]');
  if (gb) {
    const r = gb.getBoundingClientRect(), list = GROUPS.find(x => x[0] === gb.dataset.group)[2];
    const corner = e.clientX > r.right - 13 && e.clientY > r.bottom - 13;
    if (list.length > 1 && (corner || list.includes(tool))) { openFly(gb, gb.dataset.group); return; }
    setTool(gb.dataset.cur); return;
  }
  const t = e.target.closest('[data-tool]'); if (t) { setTool(t.dataset.tool === tool ? null : t.dataset.tool); return; }
  const x = e.target.closest('[data-x]'); if (!x) return;
  const k = x.dataset.x;
  if (k === 'magnet') { S.magnet = (S.magnet + 1) % 3; store.set('magnet', S.magnet); toast(['Magnet aus', 'Magnet schwach', 'Magnet stark'][S.magnet], S.magnet ? ' Punkte rasten an Eröffnung, Hoch, Tief oder Schluss ein.' : ''); }
  else if (k === 'stay') { S.stayDraw = !S.stayDraw; store.set('stayDraw', S.stayDraw); toast(S.stayDraw ? 'Zeichenmodus bleibt an' : 'Zeichenmodus endet nach jeder Zeichnung', ''); }
  else if (k === 'lock') { S.lockDraw = !S.lockDraw; store.set('lockDraw', S.lockDraw); }
  else if (k === 'hide') { S.hideDraw = !S.hideDraw; store.set('hideDraw', S.hideDraw); selectDraw(null); redraw(); }
  else if (k === 'tree') { openTree(); return; }
  else if (k === 'back') { setTool(null); return; }
  else if (k === 'sheet') { openSheet(); return; }
  else if (k === 'clear') {
    if (!clearArm) { clearArm = true; renderTools(); setTimeout(() => { if (clearArm) { clearArm = false; renderTools(); } }, 3000); return; }
    clearArm = false; if (curDraws().length) { snap(); S.draw[S.sym] = []; saveDraw(); } selectDraw(null); toast('Alle Zeichnungen gelöscht', 'Mit „Rückgängig“ holst du sie zurück.');
  }
  renderTools();
}
$('tools').addEventListener('click', onToolbarClick);
$('tools').addEventListener('contextmenu', e => { const gb = e.target.closest('[data-group]'); if (gb) { e.preventDefault(); openFly(gb, gb.dataset.group); } });
$('fly').addEventListener('click', e => { if (e.target.closest('[data-dfav]')) return; const t = e.target.closest('[data-tool]'); if (t) setTool(t.dataset.tool); });
document.addEventListener('pointerdown', e => {
  if (!$('fly').hidden && !e.target.closest('#fly') && !e.target.closest('[data-group]')) $('fly').hidden = true;
  if (!$('dpop').hidden && !e.target.closest('#dpop') && !e.target.closest('[data-pop]')) closeDPop();
});
$('hint').addEventListener('click', e => {
  const b = e.target.closest('[data-hx]'); if (!b) return;
  if (b.dataset.hx === 'cancel') setTool(null);
  else if (b.dataset.hx === 'done') finishVar();
});

/* ---------- Zeichnen-Blatt (Werkzeugauswahl mit Kacheln, Favoriten, Reitern) ---------- */
let sheetTab = 'fav';
function renderDrawSheet(){
  const q=$('dq').value.trim().toLocaleLowerCase('de');
  const tabs = [['fav', 'Favoriten'], ...GROUPS.map(g => [g[0], g[1]])];
  const tile=k=>'<div class="dtile'+(tool===k?' active':'')+'"><button class="dt-main" data-tool="'+esc(k)+'" aria-pressed="'+(tool===k)+'">'+TOOL[k].ic+'<span>'+esc(TOOL[k].n)+'</span></button><button class="fav'+(dfav.includes(k)?' on':'')+'" data-dfav="'+esc(k)+'" aria-label="'+esc(TOOL[k].n)+' als Favorit" aria-pressed="'+dfav.includes(k)+'">'+ICX.star+'</button></div>';
  let body='';
  if(q){
    const hits=GROUPS.flatMap(([,gn,list])=>list.filter(k=>(TOOL[k].n+' '+gn).toLocaleLowerCase('de').includes(q)));
    body=hits.length?'<div class="dgrid">'+hits.map(tile).join('')+'</div>':'<div class="empty">Kein Zeichenwerkzeug gefunden.</div>';
  }else if(sheetTab==='fav'){
    const favs=dfav.filter(k=>TOOL[k]);
    body=favs.length?GROUPS.map(([,gn,list])=>{const f=list.filter(k=>favs.includes(k));return f.length?'<div class="dsec">'+esc(gn)+'</div><div class="dgrid">'+f.map(tile).join('')+'</div>':'';}).join(''):'<div class="empty">Noch keine Favoriten. Tippe auf den Stern eines Werkzeugs.</div>';
  }else{
    const g=GROUPS.find(x=>x[0]===sheetTab);body='<div class="dgrid">'+g[2].map(tile).join('')+'</div>';
  }
  $('dsheetBody').innerHTML='<div class="dchips">'+tabs.map(([k,n])=>'<button data-stab="'+k+'" aria-pressed="'+(!q&&k===sheetTab)+'">'+esc(n)+'</button>').join('')+'</div><div class="dscroll">'+body+'</div>';
}
function openSheet(tab) {
  if(tab){sheetTab=tab;$('dq').value='';}
  else if($('dsheet').hidden){$('dq').value='';if(!dfav.length&&sheetTab==='fav')sheetTab='lines';}
  renderDrawSheet();
  $('favTog').checked=S.favBar;$('dsheet').hidden=false;syncPen();
  const act=$('dsheetBody').querySelector('.dchips [aria-pressed=true]');if(act)act.scrollIntoView({inline:'center',block:'nearest'});
}
$('dq').addEventListener('input',renderDrawSheet);
function expandDrawSheet(expanded) {
  const panel=$('dsheet').querySelector('.sheet'), btn=$('cwDrawExpand');
  panel.classList.toggle('cw-draw-expanded',expanded);
  btn.setAttribute('aria-expanded',String(expanded));
  btn.setAttribute('aria-label',expanded?'Zeichnungsmenü verkleinern':'Zeichnungsmenü vergrößern');
  btn.textContent=expanded?'↓':'↑';
}
$('cwDrawExpand').addEventListener('click',()=>expandDrawSheet($('cwDrawExpand').getAttribute('aria-expanded')!=='true'));
function closeSheet() { $('dsheet').hidden = true; expandDrawSheet(false); syncPen(); }

/* ---------- Auswahl und schwebende Bearbeitungsleiste ---------- */
const PAL_H = ['#f23645', '#ff9800', '#ffeb3b', '#4caf50', '#089981', '#00bcd4', '#2962ff', '#673ab7', '#9c27b0', '#e91e63'];
const PAL_G = ['#ffffff', '#d1d4dc', '#b2b5be', '#9598a1', '#787b86', '#5d606b', '#434651', '#2a2e39', '#131722', '#000000'];
function mixHex(h, t) { const n = parseInt(h.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, m = t > 0 ? 255 : 0, a = Math.abs(t); return '#' + [r, g, b].map(v => Math.round(v + (m - v) * a).toString(16).padStart(2, '0')).join(''); }
const PALETTE = [PAL_G, ...[0.7, 0.45, 0.2, 0, -0.25, -0.5].map(t => PAL_H.map(h => mixHex(h, t)))];
const hasLine = d => !['long', 'short', 'text', 'note', 'callout', 'plabel', 'mup', 'mdn', 'flag', 'fibtz'].includes(d.k) && !FIBK.has(d.k);
const hasFill = d => FILLK.has(d.k) || ['text', 'note', 'callout'].includes(d.k);
const hasText = d => TEXTK.has(d.k) || LABELK.has(d.k);
const sel = () => curDraws().find(x => x.id === selDraw);
function selectDraw(id) {
  selDraw = id; const d = curDraws().find(x => x.id === id), b = $('selBar');
  if (!d) { selDraw = null; b.hidden = true; closeDPop(); redraw(); return; }
  const sw = (key, icon, title, col) => `<button class="sb ic" data-pop="${key}" title="${title}" aria-label="${title}">${icon}<i class="cbar" style="background:${col}"></i></button>`;
  const lsIc = ['<path d="M3 12h18"/>', '<path d="M3 12h4M10 12h4M17 12h4"/>', '<path d="M3 12h.5M7.5 12h.5M12 12h.5M16.5 12h.5M21 12h.5"/>'];
  let h = `<span class="grip" data-sgrip="1" title="Leiste verschieben">${ICX.grip}</span>`;
  if (hasLine(d)) h += sw('c', ICX.pen, 'Linienfarbe', d.c);
  if (hasFill(d) && d.k !== 'callout') h += sw('fc', ICX.bucket, 'Hintergrundfarbe', d.fill === false && !['text', 'note'].includes(d.k) ? 'transparent' : d.fc || d.c);
  if (d.k === 'callout' || d.k === 'plabel' || d.k === 'mup' || d.k === 'mdn' || d.k === 'flag' || d.k === 'note') h += sw('c', ICX.bucket, 'Farbe', d.c);
  if (hasText(d) && (TEXTK.has(d.k) || d.text)) h += sw('tc', ICX.tcol, 'Textfarbe', d.tc || (d.k === 'callout' || d.k === 'plabel' ? '#fff' : d.c));
  if (hasLine(d)) h += `<button class="sb ic" data-pop="w" title="Linienstärke" aria-label="Linienstärke"><svg viewBox="0 0 24 24" stroke="currentColor"><path d="M4 12h16" stroke-width="${Math.min(4, d.w || 2)}"/></svg><small>${d.w || 2}px</small></button>`
    + `<button class="sb ic" data-pop="ls" title="Linienart" aria-label="Linienart">${sv(lsIc[d.ls || 0])}</button>`;
  h += `<span class="vs"></span><button class="sb ic" data-sx="set" title="Einstellungen" aria-label="Einstellungen">${ICX.gear}</button>`;
  if (['hline', 'hray', 'plabel', 'trend', 'ray'].includes(d.k)) h += `<button class="sb ic" data-sx="alert" title="Alarm auf diese Linie" aria-label="Alarm">${ICX.bell}</button>`;
  h += `<button class="sb ic" data-sx="lock" aria-pressed="${!!d.lock}" title="${d.lock ? 'Entsperren' : 'Sperren'}" aria-label="Sperren">${d.lock ? ICX.lock : ICX.unlock}</button>`
    + `<button class="sb ic del" data-sx="del" title="Löschen (Entf)" aria-label="Löschen">${ICX.trash}</button>`
    + `<button class="sb ic" data-pop="more" title="Mehr" aria-label="Mehr">${ICX.dots}</button>`;
  b.innerHTML = h; b.hidden = false;
  const pos = store.get('selPos', null);
  if (pos && desk()) { b.style.left = Math.min(pos[0], $('chartWrap').clientWidth - 60) + 'px'; b.style.top = pos[1] + 'px'; b.style.transform = 'none'; } else { b.style.left = b.style.top = b.style.transform = ''; }
  redraw();
}
function deleteDraw() {
  if (selDraw == null) return;
  snap(); S.draw[S.sym] = curDraws().filter(d => d.id !== selDraw); saveDraw(); selectDraw(null);
}
function closeDPop() { const p = $('dpop'); if (p) { p.hidden = true; p.dataset.k = ''; } }
function openDPop(anchor, html, k, at) {
  const p = $('dpop'); if (p.dataset.k === k && !p.hidden && !at) { closeDPop(); return; }
  p.innerHTML = html; p.dataset.k = k; p.hidden = false;
  const r = at || anchor.getBoundingClientRect(), W = window.innerWidth, Hh = window.innerHeight;
  let left = (at ? at.x : r.left), top = (at ? at.y : r.bottom + 6);
  left = Math.max(8, Math.min(left, W - p.offsetWidth - 8)); if (top + p.offsetHeight > Hh - 8) top = Math.max(8, (at ? at.y : r.top) - p.offsetHeight - 6);
  p.style.left = left + 'px'; p.style.top = top + 'px';
}
function colorPop(d, key) {
  const curC = (key === 'tc' ? d.tc : key === 'fc' ? d.fc : d.c) || d.c, aKey = key === 'fc' ? 'fa' : key === 'c' ? 'la' : null;
  const aVal = aKey ? Math.round((d[aKey] ?? (key === 'fc' ? (['text', 'note'].includes(d.k) ? 0.85 : 0.15) : d.k === 'hilite' ? 0.35 : 1)) * 100) : null;
  return `<div class="pal">${PALETTE.map(row => `<div>${row.map(c => `<button data-pc="${c}" aria-pressed="${c.toLowerCase() === String(curC).toLowerCase()}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>`).join('')}</div>
    <div class="palx"><label>Eigene <input type="color" data-pcc="1" value="${/^#[0-9a-f]{6}$/i.test(curC) ? curC : '#2962ff'}"></label>
    ${aKey ? `<label class="op">Deckkraft <input type="range" min="0" max="100" value="${aVal}" data-pa="${aKey}"><b>${aVal} %</b></label>` : ''}
    ${key === 'fc' && FILLK.has(d.k) ? `<label class="op"><input type="checkbox" data-pfill="1" ${d.fill !== false ? 'checked' : ''}> Hintergrund</label>` : ''}</div>`;
}
const MORE = d => [['set', 'Einstellungen …'], ['clone', 'Klonen'], ['copy', 'Kopieren (Strg+C)'], ['front', 'In den Vordergrund'], ['back', 'In den Hintergrund'], ['hide', 'Ausblenden'], ['lock', d.lock ? 'Entsperren' : 'Sperren'], ['tpl', `Als Standard für „${TOOL[d.k].n}“ speichern`], ['tree', 'Objektbaum'], ['del', 'Löschen']];
const menuHtml = items => items.map(([k, n]) => `<button class="mi${k === 'del' ? ' del' : ''}" data-mx="${k}">${esc(n)}</button>`).join('');
$('selBar').addEventListener('click', e => {
  const d = sel(); if (!d) return;
  const pb = e.target.closest('[data-pop]');
  if (pb) {
    const k = pb.dataset.pop;
    if (k === 'c' || k === 'fc' || k === 'tc') { snap(); openDPop(pb, colorPop(d, k), 'col:' + k); }
    else if (k === 'w') openDPop(pb, [1, 2, 3, 4].map(n => `<button class="mi" data-pw="${n}" aria-pressed="${(d.w || 2) === n}"><svg viewBox="0 0 60 12"><path d="M4 6h52" stroke="currentColor" stroke-width="${n}"/></svg>${n} px</button>`).join(''), 'w');
    else if (k === 'ls') openDPop(pb, [['Durchgezogen', ''], ['Gestrichelt', '6 4'], ['Gepunktet', '1.5 3.5']].map(([n, da], i) => `<button class="mi" data-pls="${i}" aria-pressed="${(d.ls || 0) === i}"><svg viewBox="0 0 60 12"><path d="M4 6h52" stroke="currentColor" stroke-width="2" stroke-dasharray="${da}" stroke-linecap="round"/></svg>${n}</button>`).join(''), 'ls');
    else if (k === 'more') openDPop(pb, menuHtml(MORE(d)), 'more');
    return;
  }
  const sx = e.target.closest('[data-sx]'); if (!sx) return;
  doAction(sx.dataset.sx, d);
});
function doAction(k, d) {
  closeDPop();
  if (k === 'paste') { pasteDraw(); return; }
  if (k === 'tree') { openTree(); return; }
  if (k === 'hideall') { S.hideDraw = !S.hideDraw; store.set('hideDraw', S.hideDraw); selectDraw(null); renderTools(); redraw(); return; }
  if (k === 'clearall') { if (curDraws().length) { snap(); S.draw[S.sym] = []; saveDraw(); } selectDraw(null); toast('Alle Zeichnungen gelöscht', 'Mit „Rückgängig“ holst du sie zurück.'); return; }
  if (!d) return;
  const arr = curDraws(), i = arr.indexOf(d);
  if (k === 'set') openDSet(d);
  else if (k === 'del') deleteDraw();
  else if (k === 'lock') { snap(); d.lock = !d.lock; saveDraw(); selectDraw(d.id); }
  else if (k === 'hide') { snap(); d.hid = true; saveDraw(); selectDraw(null); toast('Zeichnung ausgeblendet', ' Im Objektbaum wieder einblenden.'); }
  else if (k === 'front') { snap(); arr.splice(i, 1); arr.push(d); saveDraw(); redraw(); }
  else if (k === 'back') { snap(); arr.splice(i, 1); arr.unshift(d); saveDraw(); redraw(); }
  else if (k === 'clone') { snap(); const n = clone(d); n.id = Date.now() + Math.random(); n.pts = n.pts.map(q => ({ t: l2t(t2l(q.t) + 5), p: q.p })); arr.push(n); saveDraw(); selectDraw(n.id); }
  else if (k === 'copy') { copyDraw(d); }
  else if (k === 'tpl') { saveTpl(d); }
  else if (k === 'alert') {
    const p = d.k === 'trend' || d.k === 'ray' ? priceOnLine(d, B.length - 1) : d.pts[0].p; if (p == null || !isFinite(p)) return;
    const last = B.length ? B[B.length - 1].close : null;
    S.alerts.push({ id: Date.now(), sym: S.sym, cond: last != null && p > last ? 'up' : 'down', p, msg: TOOL[d.k].n + (d.text ? ': ' + d.text : ''), done: false, last });
    store.set('alerts', S.alerts); redraw(); if (typeof connect === 'function') connect(); if (typeof syncTabs === 'function') syncTabs();
    toast('Alarm erstellt', ` ${split(S.sym).join('/')} ${last != null && p > last ? 'steigt über' : 'fällt unter'} ${fmt(p)}`);
  }
}
function priceOnLine(d, l) { const l0 = t2l(d.pts[0].t), l1 = t2l(d.pts[1].t); if (Math.abs(l1 - l0) < 1e-9) return d.pts[1].p; return d.pts[0].p + (d.pts[1].p - d.pts[0].p) * (l - l0) / (l1 - l0); }
function saveTpl(d) {
  const keep = ['c', 'w', 'ls', 'la', 'fc', 'fa', 'fill', 'tc', 'fs', 'bold', 'it', 'tpos', 'tal', 'el', 'er', 'stats', 'mid', 'axis', 'lv', 'rev', 'flab', 'fpr', 'ftl', 'tbg', 'bd', 'dev', 'acc', 'risk'];
  DSTY[d.k] = {}; for (const k of keep) if (d[k] !== undefined) DSTY[d.k][k] = clone(d[k]);
  store.set('dsty', DSTY); toast('Als Standard gespeichert', ` Neue „${TOOL[d.k].n}“ sehen jetzt so aus.`);
}
$('dpop').addEventListener('click', e => {
  const d = sel(), m = e.target.closest('[data-mx]');
  if (m) { const k = m.dataset.mx; closeDPop(); if (k === 'set' || k === 'del' || !d) doAction(k, ctxDraw || d); else doAction(k, ctxDraw || d); ctxDraw = null; return; }
  if (!d) return;
  const pc = e.target.closest('[data-pc]'), pw = e.target.closest('[data-pw]'), pl = e.target.closest('[data-pls]');
  const key = ($('dpop').dataset.k || '').replace('col:', '');
  if (pc) { setColor(d, key, pc.dataset.pc); $('dpop').querySelectorAll('[data-pc]').forEach(b => b.setAttribute('aria-pressed', b === pc)); return; }
  if (pw) { snap(); d.w = +pw.dataset.pw; saveDraw(); selectDraw(d.id); closeDPop(); return; }
  if (pl) { snap(); d.ls = +pl.dataset.pls; saveDraw(); selectDraw(d.id); closeDPop(); }
});
$('dpop').addEventListener('input', e => {
  const d = sel(); if (!d) return; const key = ($('dpop').dataset.k || '').replace('col:', '');
  if (e.target.dataset.pcc) setColor(d, key, e.target.value);
  if (e.target.dataset.pa) { d[e.target.dataset.pa] = +e.target.value / 100; e.target.nextElementSibling.textContent = e.target.value + ' %'; saveDraw(); redraw(); }
  if (e.target.dataset.pfill) { d.fill = e.target.checked; saveDraw(); redraw(); }
});
function setColor(d, key, c) {
  if (key === 'c') { d.c = c; if (!d._fcSet && FILLK.has(d.k)) d.fc = c; }
  else if (key === 'fc') { d.fc = c; d._fcSet = true; if (d.fill === false) d.fill = true; }
  else d.tc = c;
  saveDraw(); redraw();
  const b = $('selBar').querySelector(`[data-pop="${key}"] .cbar`) || ($('selBar').querySelector(`[data-pop="c"] .cbar`)); if (b) b.style.background = c;
}

/* ---------- Kopieren / Einfügen ---------- */
function copyDraw(d) { store.set('dclip', clone(d)); toast('Zeichnung kopiert', ' Mit Strg+V (auch bei einem anderen Symbol) einfügen.'); }
function pasteDraw() {
  const c = store.get('dclip', null); if (!c || !chart || !B.length) return;
  const n = clone(c); n.id = Date.now() + Math.random(); delete n.lock; delete n.hid;
  const { w, h } = paneSize(), ps = n.pts.map(q => q.p), top = cs.coordinateToPrice(0), bot = cs.coordinateToPrice(h);
  const inView = ps.some(p => p <= Math.max(top, bot) && p >= Math.min(top, bot));
  if (!inView) { const mid = cs.coordinateToPrice(h / 2), k = mid / ps[0]; n.pts = n.pts.map(q => ({ t: q.t, p: q.p * k })); if (n.tp != null) { n.tp *= k; n.sl *= k; } }
  const xs = n.pts.map(q => X(q.t)); if (xs.every(x => x == null || x < 0 || x > w)) { const cl = chart.timeScale().coordinateToLogical(w / 2), dl = cl - t2l(n.pts[0].t); n.pts = n.pts.map(q => ({ t: l2t(Math.round(t2l(q.t) + dl)), p: q.p })); }
  else n.pts = n.pts.map(q => ({ t: l2t(t2l(q.t) + 3), p: q.p }));
  snap(); curDraws().push(n); saveDraw(); selectDraw(n.id);
}

/* ---------- Kontextmenü (Rechtsklick, langes Drücken) ---------- */
let ctxDraw = null;
function openCtx(clientX, clientY, d) {
  ctxDraw = d || null;
  const items = d ? MORE(d) : [['paste', 'Einfügen (Strg+V)'], ['tree', 'Objektbaum'], ['hideall', S.hideDraw ? 'Zeichnungen einblenden' : 'Alle Zeichnungen ausblenden'], ['clearall', 'Alle Zeichnungen löschen']];
  if (d && selDraw !== d.id) selectDraw(d.id);
  openDPop(null, menuHtml(items.filter(([k]) => k !== 'paste' || store.get('dclip', null))), 'ctx', { x: clientX, y: clientY });
}
$('chart').addEventListener('contextmenu', e => {
  const pos = panePos(e); if (!pos || tool) return;
  e.preventDefault(); const h = hitTest(pos.x, pos.y, false); openCtx(e.clientX, e.clientY, h && h.d);
});
$('chart').addEventListener('dblclick', e => {
  if (tool) { if (TOOL[tool].v) { e.stopPropagation(); finishVar(); } return; }
  const pos = panePos(e); if (!pos) return; const h = hitTest(pos.x, pos.y, false);
  if (h) { e.stopPropagation(); openDSet(h.d); }
}, true);

/* ---------- Einstellungen einer Zeichnung ---------- */
let setD = null, setBak = null, dsTab = 'style';
function openDSet(d) {
  setD = d; setBak = JSON.stringify(d); dsTab = 'style'; selectDraw(d.id); closeDPop(); renderDSet(); $('dset').hidden = false;
}
function renderDSet() {
  const d = setD; if (!d) return;
  const tabs = [['style', 'Stil'], hasText(d) ? ['text', 'Text'] : null, !['brush', 'hilite'].includes(d.k) ? ['coord', 'Koordinaten'] : null, ['vis', 'Sichtbarkeit']].filter(Boolean);
  if (!tabs.some(t => t[0] === dsTab)) dsTab = 'style';
  const colI = (k, v) => `<input type="color" data-sk="${k}" value="${/^#[0-9a-f]{6}$/i.test(v) ? v : '#2962ff'}">`;
  const opI = (k, v) => `<input type="range" class="op" min="0" max="100" data-sk="${k}" data-pct="1" value="${Math.round(v * 100)}">`;
  const cb = (k, label, v) => `<div class="irow"><label class="t" for="sk_${k}">${label}</label><input type="checkbox" class="cb" id="sk_${k}" data-sk="${k}" data-bool="1" ${v ? 'checked' : ''}></div>`;
  const selI = (k, opts, v) => `<select data-sk="${k}">${opts.map(([val, n]) => `<option value="${val}" ${String(v) === String(val) ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  const row = (label, inner) => `<div class="irow"><span class="t">${label}</span>${inner}</div>`;
  const num = (k, v, step = 'any') => `<input type="number" step="${step}" data-sk="${k}" data-num="1" value="${v}">`;
  let h = '';
  if (dsTab === 'style') {
    if (hasLine(d)) {
      h += row('Linie', colI('c', d.c) + opI('la', d.la ?? (d.k === 'hilite' ? 0.35 : 1)));
      h += row('Stärke', selI('w', (d.k === 'hilite' ? [6, 10, 14, 20, 30] : [1, 2, 3, 4]).map(n => [n, n + ' px']), d.w || 2) + selI('ls', [[0, 'Durchgezogen'], [1, 'Gestrichelt'], [2, 'Gepunktet']], d.ls || 0));
    } else if (!FIBK.has(d.k) && !['long', 'short', 'fibtz'].includes(d.k)) h += row('Farbe', colI('c', d.c));
    if (FIBK.has(d.k) || d.k === 'fibtz') h += row('Linienfarbe (Hilfslinie)', colI('c', d.c));
    if (FILLK.has(d.k)) h += `<div class="irow"><label class="t" for="sk_fill">Hintergrund</label><input type="checkbox" class="cb" id="sk_fill" data-sk="fill" data-bool="1" data-def="1" ${d.fill !== false ? 'checked' : ''}>${FIBK.has(d.k) ? '' : colI('fc', d.fc || d.c)}${opI('fa', d.fa ?? (FIBK.has(d.k) ? 0.1 : 0.15))}</div>`;
    if (EXTK.has(d.k) || d.k === 'rect') h += cb('el', 'Nach links verlängern', d.el) + cb('er', 'Nach rechts verlängern', d.k === 'fibch' ? d.er !== false : d.er);
    if (STATK.has(d.k)) h += cb('stats', 'Statistik anzeigen (Differenz, %, Kerzen, Winkel)', d.stats || d.k === 'info');
    if (d.k === 'trend' || d.k === 'rect' || d.k === 'channel') h += cb('mid', d.k === 'channel' ? 'Mittellinie' : 'Mittelpunkt / Mittellinie', d.k === 'channel' ? d.mid !== false : d.mid);
    if (FIBK.has(d.k)) {
      if (d.k === 'fib') h += cb('rev', 'Umkehren', d.rev);
      if (d.k === 'fib' || d.k === 'fibext') h += `<div class="irow"><label class="t" for="sk_ftl">Trendlinie</label><input type="checkbox" class="cb" id="sk_ftl" data-sk="ftl" data-bool="1" data-def="1" ${d.ftl !== false ? 'checked' : ''}></div>`;
      if (d.k !== 'fibfan') h += row('Beschriftung', selI('flab', [['l', 'Links'], ['r', 'Rechts'], ['off', 'Aus']], d.flab || 'l')) + `<div class="irow"><label class="t" for="sk_fpr">Preise in der Beschriftung</label><input type="checkbox" class="cb" id="sk_fpr" data-sk="fpr" data-bool="1" data-def="1" ${d.fpr !== false ? 'checked' : ''}></div>`;
      const lv = d.lv || (d.k === 'fib' ? FIB_R : d.k === 'fibext' ? FIB_X : d.k === 'fibch' ? FIB_R.slice(0, 8) : FIB_F);
      h += '<div class="hsec">Stufen</div><div class="lvgrid">' + lv.map(([f, col, on], i) => `<div class="lv"><input type="checkbox" class="cb" data-lvon="${i}" ${on ? 'checked' : ''}><input type="number" step="any" data-lvf="${i}" value="${f}"><input type="color" data-lvc="${i}" value="${col}"></div>`).join('') + '</div>';
    }
    if (d.k === 'regch') h += row('Abweichung (Standardabweichungen)', num('dev', d.dev ?? 2, '0.1'));
    if (d.k === 'long' || d.k === 'short') h += row('Kontogröße', num('acc', d.acc ?? 10000)) + row('Risiko in %', num('risk', d.risk ?? 1, '0.1'));
    if (S.cfg.drawingPriceLabels === true && axisPrices(d).length) h += `<div class="irow"><label class="t" for="sk_axis">Preise an der Preisachse</label><input type="checkbox" class="cb" id="sk_axis" data-sk="axis" data-bool="1" data-def="1" ${d.axis !== false ? 'checked' : ''}></div>`;
  } else if (dsTab === 'text') {
    h += `<div class="irow"><textarea data-sk="text" placeholder="${TEXTK.has(d.k) ? 'Text eingeben' : 'Beschriftung (optional)'}">${esc(d.text || '')}</textarea></div>`;
    h += row('Schrift', colI('tc', d.tc || (['callout', 'plabel'].includes(d.k) ? '#ffffff' : d.c)) + selI('fs', [10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 32, 40].map(n => [n, n]), d.fs || (d.k === 'text' ? 14 : 13)));
    h += cb('bold', 'Fett', d.bold) + cb('it', 'Kursiv', d.it);
    if (LABELK.has(d.k)) h += row('Position', selI('tpos', [['top', 'Oben'], ['mid', 'Mitte'], ['bot', 'Unten']], d.tpos || 'top') + selI('tal', [['l', 'Links'], ['c', 'Mitte'], ['r', 'Rechts']], d.tal || 'c'));
    if (d.k === 'text') h += `<div class="irow"><label class="t" for="sk_tbg">Hintergrund</label><input type="checkbox" class="cb" id="sk_tbg" data-sk="tbg" data-bool="1" ${d.tbg ? 'checked' : ''}>${colI('fc', d.fc || '#2962ff')}${opI('fa', d.fa ?? 0.85)}</div>` + cb('bd', 'Rahmen', d.bd);
    if (d.k === 'note' || d.k === 'callout') h += row('Hintergrund', colI('fc', d.fc || (d.k === 'note' ? '#1e222d' : d.c)));
  } else if (dsTab === 'coord') {
    const isoL = t => { const z = new Date(t - (S.cfg.utc ? 0 : new Date(t).getTimezoneOffset() * 6e4)); return z.toISOString().slice(0, 16); };
    const n = d.k === 'long' || d.k === 'short' ? 1 : d.pts.length;
    for (let i = 0; i < n; i++) {
      h += `<div class="hsec">${n === 1 ? (d.k === 'long' || d.k === 'short' ? 'Einstieg' : 'Punkt') : 'Punkt ' + (i + 1)}</div>`;
      if (d.k !== 'vline') h += row('Preis', `<input type="number" step="any" data-cp="${i}" value="${+d.pts[i].p.toPrecision(10)}">`);
      if (!['hline'].includes(d.k)) h += row('Zeit' + (S.cfg.utc ? ' (UTC)' : ''), `<input type="datetime-local" data-ct="${i}" value="${isoL(d.pts[i].t)}">`);
    }
    if (d.k === 'long' || d.k === 'short') h += '<div class="hsec">Ziel und Stopp</div>' + row('Ziel', `<input type="number" step="any" data-sk="tp" data-num="1" value="${+d.tp.toPrecision(10)}">`) + row('Stopp', `<input type="number" step="any" data-sk="sl" data-num="1" value="${+d.sl.toPrecision(10)}">`);
  } else {
    const v = d.vis || {};
    h += '<div class="ver" style="padding:10px 16px 2px">In welchen Zeiteinheiten die Zeichnung zu sehen ist:</div>' + [['min', 'Minuten'], ['h', 'Stunden'], ['d', 'Tage'], ['w', 'Wochen'], ['M', 'Monate']].map(([k, n]) => `<div class="irow"><label class="t" for="vis_${k}">${n}</label><input type="checkbox" class="cb" id="vis_${k}" data-vis="${k}" ${v[k] !== false ? 'checked' : ''}></div>`).join('');
  }
  $('dsetBody').innerHTML = `<div class="stabs">${tabs.map(([k, n]) => `<button data-dst="${k}" aria-pressed="${k === dsTab}">${n}</button>`).join('')}</div><div class="dsetIn">${h}</div>`;
  $('dsetTitle').textContent = TOOL[d.k].n;
}
function setInput(e) {
  const d = setD, t = e.target; if (!d) return;
  if (t.dataset.sk) {
    const k = t.dataset.sk; let v = t.value;
    if (t.dataset.bool) v = t.checked; else if (t.dataset.pct) v = +t.value / 100; else if (t.dataset.num || ['w', 'ls', 'fs'].includes(k)) v = parseFloat(String(v).replace(',', '.'));
    if (typeof v === 'number' && !isFinite(v)) return;
    d[k] = v; if (k === 'c' && FILLK.has(d.k) && !d._fcSet) d.fc = v; if (k === 'fc') d._fcSet = true;
  }
  const lvKey = ['lvon', 'lvf', 'lvc'].find(k => t.dataset[k] != null);
  if (lvKey) {
    if (!d.lv) d.lv = clone(d.k === 'fib' ? FIB_R : d.k === 'fibext' ? FIB_X : d.k === 'fibch' ? FIB_R.slice(0, 8) : FIB_F);
    const i = +t.dataset[lvKey]; if (lvKey === 'lvon') d.lv[i][2] = t.checked ? 1 : 0; else if (lvKey === 'lvc') d.lv[i][1] = t.value; else { const f = parseFloat(t.value); if (isFinite(f)) d.lv[i][0] = f; }
  }
  if (t.dataset.cp != null) { const p = parseFloat(String(t.value).replace(',', '.')); if (isFinite(p)) { const i = +t.dataset.cp, dp = p - d.pts[i].p; d.pts[i].p = p; if ((d.k === 'long' || d.k === 'short') && i === 0) { d.tp += dp; d.sl += dp; d.pts[1].p = p; } } }
  if (t.dataset.ct != null && t.value) { const ms = Date.parse(t.value + (S.cfg.utc ? 'Z' : '')); if (isFinite(ms)) d.pts[+t.dataset.ct].t = ms; }
  if (t.dataset.vis) { d.vis = d.vis || {}; d.vis[t.dataset.vis] = t.checked; }
  redraw();
}
function closeSettings2(okk) {
  if (!setD) { $('dset').hidden = true; return; }
  const now = JSON.stringify(setD);
  if (!okk) { const o = JSON.parse(setBak); for (const k of Object.keys(setD)) delete setD[k]; Object.assign(setD, o); }
  else if (now !== setBak) { const cur2 = JSON.parse(now), o = JSON.parse(setBak); for (const k of Object.keys(setD)) delete setD[k]; Object.assign(setD, o); snap(); for (const k of Object.keys(setD)) delete setD[k]; Object.assign(setD, cur2); saveDraw(); }
  const id = setD.id; setD = null; $('dset').hidden = true; if (curDraws().some(x => x.id === id)) selectDraw(id); redraw();
}

/* ---------- Objektbaum ---------- */
function openTree() {
  const arr = curDraws().slice().reverse(), groups = new Map();
  for (const d of arr) { const g = d.group || ''; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(d); }
  const row = d => `<div class="trow${d.id === selDraw ? ' on' : ''}" data-tid="${d.id}"><span class="ti">${TOOL[d.k] ? TOOL[d.k].ic : ''}</span><button class="tn" data-tsel="${d.id}">${esc(TOOL[d.k] ? TOOL[d.k].n : d.k)}${d.text ? `<small>${esc(d.text.slice(0, 40))}</small>` : ''}</button>
      <button class="tb2" data-tgroup="${d.id}" title="Gruppe zuweisen" aria-label="Gruppe zuweisen">▤</button><button class="tb2" data-thide="${d.id}" aria-label="Ein-/Ausblenden">${d.hid ? ICX.eyeOff : ICX.eye}</button><button class="tb2" data-tlock="${d.id}" aria-label="Sperren">${d.lock ? ICX.lock : ICX.unlock}</button><button class="tb2 del" data-tdel="${d.id}" aria-label="Löschen">${ICX.trash}</button></div>`;
  $('dtreeBody').innerHTML = '<div class="cw-group"><span>Zeichnungen</span><span>' + arr.length + '</span></div>' +
    (arr.length ? [...groups].map(([g, a]) => `<details class="cw-tree-group" open><summary>${esc(g || 'Ohne Gruppe')} <small>(${a.length})</small></summary>${a.map(row).join('')}</details>`).join('') : '<div class="empty">Keine Zeichnungen bei diesem Symbol.</div>') +
    '<div class="cw-group"><span>Indikatoren</span><span>' + S.inds.length + '</span></div>' + S.inds.map(x => `<div class="trow"><span class="ti">ƒx</span><span class="tn">${esc(label(x))}</span><button class="tb2" data-tree-ind="${x.id}" aria-label="Indikator ein-/ausblenden">${x.hide ? ICX.eyeOff : ICX.eye}</button><button class="tb2" data-tree-set="${x.id}" aria-label="Indikator einstellen">${ICX.gear}</button></div>`).join('');
  $('dtreeCount').textContent = `${split(S.sym).join('/')} · ${arr.length} Zeichnung${arr.length === 1 ? '' : 'en'}`;
  $('dtree').hidden = false;
}
$('dtree').addEventListener('click', e => {
  const g = (a) => { const b = e.target.closest(`[data-${a}]`); return b ? curDraws().find(x => String(x.id) === b.dataset[a]) : null; };
  let d;
  if ((d = g('tgroup'))) { const name = prompt('Gruppenname (leer = ohne Gruppe)', d.group || ''); if (name !== null) { snap(); d.group = name.trim().slice(0, 60); saveDraw(); openTree(); } return; }
  const ib = e.target.closest('[data-tree-ind],[data-tree-set]');
  if(ib){const x=S.inds.find(v=>v.id===+(ib.dataset.treeInd || ib.dataset.treeSet));if(!x)return;if(ib.dataset.treeSet){$('dtree').hidden=true;openSettings(x);}else{x.hide=!x.hide;saveInds();if(B.length)build();openTree();}return;}
  if ((d = g('tsel'))) { if (d.hid) { d.hid = false; saveDraw(); } selectDraw(d.id); if (!desk()) $('dtree').hidden = true; else openTree(); return; }
  if ((d = g('thide'))) { snap(); d.hid = !d.hid; saveDraw(); if (d.hid && selDraw === d.id) selectDraw(null); redraw(); openTree(); return; }
  if ((d = g('tlock'))) { snap(); d.lock = !d.lock; saveDraw(); openTree(); return; }
  if ((d = g('tdel'))) { snap(); S.draw[S.sym] = curDraws().filter(x => x !== d); saveDraw(); if (selDraw === d.id) selectDraw(null); redraw(); openTree(); return; }
  if (e.target === $('dtree')) $('dtree').hidden = true;
});

/* ---------- Erstellen ---------- */
function onClick(p) { if (selId != null) selectRow(selId); }
function newDraw(k, a) {
  const d = Object.assign({ id: Date.now() + Math.random(), k, pts: [a], c: k === 'mup' ? '#089981' : k === 'mdn' ? '#f23645' : k === 'hilite' ? '#ffeb3b' : DCOL[0], w: k === 'hilite' ? 14 : 2 }, clone(DSTY[k] || {}));
  if (k === 'info' && d.stats == null) d.stats = true;
  if (k === 'long' || k === 'short') {
    const top = cs.coordinateToPrice(10), bot = cs.coordinateToPrice(paneSize().h - 10), r = Math.abs(top - bot) * 0.06 || a.p * 0.01, s = k === 'long' ? 1 : -1;
    d.tp = a.p + s * 2 * r; d.sl = a.p - s * r; d.pts.push({ t: l2t(t2l(a.t) + 24), p: a.p });
  }
  return d;
}
// Punkt setzen (Index tmp.n) – gemeinsam für Maus und Finger
function commitPoint(a) {
  const T = TOOL[tool]; if (!a) return;
  if (!tmp) {
    tmp = newDraw(tool, a);
    if (T.np === 1) { finish(tmp); return; }
    tmp.n = 1; tmp.pts[1] = { ...a }; stepHint(); redraw(); return;
  }
  tmp.pts[tmp.n] = a; tmp.n++;
  if (!T.v && tmp.n >= T.np) { const d = tmp; delete d.n; d.pts = d.pts.slice(0, T.np); tmp = null; finish(d); return; }
  tmp.pts[tmp.n] = { ...a }; stepHint(); redraw();
}
function finishVar() {
  if (!tmp || !TOOL[tmp.k].v) return;
  const d = tmp; d.pts = d.pts.slice(0, d.n); delete d.n;
  // doppelte Endpunkte (Doppelklick) entfernen
  while (d.pts.length > 1 && Math.abs(t2l(d.pts[d.pts.length - 1].t) - t2l(d.pts[d.pts.length - 2].t)) < 0.01 && Math.abs(d.pts[d.pts.length - 1].p - d.pts[d.pts.length - 2].p) < 1e-12) d.pts.pop();
  tmp = null; if (d.pts.length >= 2) finish(d); else { stepHint(); redraw(); }
}
function finish(d) {
  noClickUntil = Date.now() + 400;
  if (TOOL[d.k].temp) { measure = d; tmp = null; setTool(null); redraw(); return; }
  snap(); curDraws().push(d); saveDraw();
  const k = d.k; tmp = null;
  if (['text', 'note', 'callout'].includes(k)) { setTool(null); selectDraw(d.id); openText(d, null, true); return; }
  if (S.stayDraw) { if (touchMode && cur) cur.moved = false; stepHint(); selectDraw(null); redraw(); return; }
  setTool(null); selectDraw(d.id);
}
function onCrossDraw(p) {
  if (!tmp || touchMode || !p || !p.point || (p.paneIndex || 0) !== 0 || brushing) return;
  let a = anchorAt(p.point.x, p.point.y); if (!a) return;
  if (SNAPK.has(tmp.k) && tmp.n >= 1) a = constrain(a, tmp.pts[tmp.n - 1]);
  tmp.pts[tmp.n] = a; redraw();
}
// Text-Dialog (Text, Notiz, Sprechblase)
let txtTarget = null, txtNew = false;
function openText(d, a, isNew) {
  txtTarget = d; txtNew = !!isNew;
  $('txtIn').value = d ? d.text || '' : ''; $('txtSize').value = String(d ? d.fs || 14 : 14);
  $('txt').hidden = false; setTimeout(() => $('txtIn').focus(), 50);
}
$('txtOk').addEventListener('click', () => {
  const t = $('txtIn').value.trim(), fs = +$('txtSize').value; $('txt').hidden = true;
  if (!txtTarget) return;
  if (!t && txtNew && txtTarget.k === 'text') { S.draw[S.sym] = curDraws().filter(x => x !== txtTarget); saveDraw(); selectDraw(null); }
  else { txtTarget.text = t; txtTarget.fs = fs; saveDraw(); selectDraw(txtTarget.id); }
  txtTarget = null; redraw();
});

/* ---------- Zeiger: Punkte setzen, Fadenkreuz schieben, Zeichnungen ziehen, Pinsel ---------- */
function panePos(e, clamp) {
  const el = chart && chart.panes()[0].getHTMLElement(); if (!el) return null;
  const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (clamp) return { x: Math.max(0, Math.min(r.width, x)), y: Math.max(0, Math.min(r.height, y)) };
  return x >= 0 && y >= 0 && x <= r.width && y <= r.height ? { x, y } : null;
}
const fingers = new Set();
function onDown(e) {
  if (!chart || !B.length) return;
  if (e.pointerType === 'touch') fingers.add(e.pointerId);
  if (measure && !tool) { measure = null; redraw(); }
  if (tool) {
    if (fingers.size > 1) { tap = null; return; } // zwei Finger: zoomen
    const pos = panePos(e); if (!pos) return;
    const wasTouch = touchMode; touchMode = e.pointerType !== 'mouse';
    if (touchMode !== wasTouch) { if (touchMode) cur = { x: pos.x, y: pos.y, moved: false }; else cur = null; chartLock(true); }
    tap = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId, moved: false, cx: cur ? cur.x : 0, cy: cur ? cur.y : 0 };
    const T = TOOL[tool];
    if (T.np < 0) { const a = anchorAt(pos.x, pos.y, true); if (a) { brushing = newDraw(tool, a); tmp = brushing; } e.preventDefault(); return; }
    if (!touchMode) { // Maus: Drücken setzt den Punkt, Ziehen bei gedrückter Taste geht auch
      let a = anchorAt(pos.x, pos.y); if (tmp && SNAPK.has(tmp.k) && tmp.n >= 1) a = constrain(a, tmp.pts[tmp.n - 1]);
      tap.mouse = true;
      if (!tmp) { commitPoint(a); if (tmp) tap.first = true; }
      else if (T.v) { tmp.pts[tmp.n] = a; }
      else tmp.pts[tmp.n] = a;
      redraw();
    }
    e.preventDefault(); return;
  }
  const pos = panePos(e); if (!pos) return;
  const touch = e.pointerType !== 'mouse', h = hitTest(pos.x, pos.y, touch);
  // Shift+Klick: Lineal
  if (!touch && e.shiftKey && !h && e.button === 0) { setTool('measure'); tap = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId, mouse: true }; commitPoint(anchorAt(pos.x, pos.y)); tap.first = true; e.preventDefault(); return; }
  tap = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId, sel: true, h };
  if (touch) { clearTimeout(longT); longT = setTimeout(() => { if (tap && tap.sel && !tap.moved) { tap.long = true; openCtx(tap.x, tap.y, h && h.d); } }, 520); }
  if (e.button === 2 || !h || S.lockDraw || h.d.lock || (touch && h.d.id !== selDraw)) return;
  let d = h.d;
  if (!touch && (e.altKey || e.ctrlKey || e.metaKey) && h.part === 'body') { snap(); d = clone(d); d.id = Date.now() + Math.random(); curDraws().push(d); saveDraw(); }
  drag = { d, part: h.part, set: h.set, orig: clone(d), l0: chart.timeScale().coordinateToLogical(pos.x), p0: cs.coordinateToPrice(pos.y), moved: false, id: e.pointerId };
  chart.applyOptions({ handleScroll: false, handleScale: false });
  if (selDraw !== d.id) selectDraw(d.id);
  e.preventDefault();
}
function onMove(e) {
  // Mauszeiger: Zeichnung unter dem Zeiger hervorheben
  if (e.pointerType === 'mouse' && !tool && !drag && e.buttons === 0 && chart) {
    const pos = panePos(e), h = pos ? hitTest(pos.x, pos.y, false) : null, id = h ? h.d.id : null;
    $('chart').classList.toggle('dhov', !!h); $('chart').classList.toggle('dhand', !!(h && h.part !== 'body'));
    if (id !== hovId) { hovId = id; redraw(); }
  }
  if (tap && e.pointerId === tap.id && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 6) { tap.moved = true; clearTimeout(longT); }
  if (brushing && tap && e.pointerId === tap.id) {
    const pos = panePos(e, true), a = pos && anchorAt(pos.x, pos.y, true), lp = brushing.pts[brushing.pts.length - 1];
    if (a) { const ly = Y(lp.p), lx = X(lp.t); if (lx == null || Math.hypot(pos.x - lx, pos.y - ly) > 3) { brushing.pts.push(a); redraw(); } }
    return;
  }
  if (tool && tap && e.pointerId === tap.id && fingers.size <= 1) {
    if (touchMode && cur) { // Fadenkreuz relativ zur Fingerbewegung verschieben
      const { w, h } = paneSize();
      cur.x = Math.max(0, Math.min(w, tap.cx + (e.clientX - tap.x))); cur.y = Math.max(0, Math.min(h, tap.cy + (e.clientY - tap.y)));
      if (tap.moved && !cur.moved) { cur.moved = true; stepHint(); }
      if (tmp) { let a = anchorAt(cur.x, cur.y); if (SNAPK.has(tmp.k) && tmp.n >= 1) a = constrain(a, tmp.pts[tmp.n - 1]); if (a) tmp.pts[tmp.n] = a; }
      redraw(); e.preventDefault(); return;
    }
    if (tap.mouse && tmp && tap.moved) { const pos = panePos(e, true); let a = pos && anchorAt(pos.x, pos.y); if (a && SNAPK.has(tmp.k) && tmp.n >= 1) a = constrain(a, tmp.pts[tmp.n - 1]); if (a) { tmp.pts[tmp.n] = a; redraw(); } }
    return;
  }
  if (!drag || e.pointerId !== drag.id) return;
  const pos = panePos(e, true); if (!pos) return;
  const d = drag.d, o = drag.orig;
  if (!drag.moved) { snap(); drag.moved = true; }
  const part = drag.part;
  if (part === 'tp' || part === 'sl') { const p = cs.coordinateToPrice(pos.y); if (p != null) d[part] = p; }
  else if (part === 'end') { const a = anchorAt(pos.x, pos.y); if (a) d.pts[1] = { t: a.t, p: d.pts[0].p }; }
  else if (part === 'E') { const a = anchorAt(pos.x, pos.y); if (a) { const dt = t2l(a.t) - t2l(o.pts[0].t), dp = a.p - o.pts[0].p; d.pts[0] = a; d.pts[1] = { t: l2t(t2l(o.pts[1].t) + dt), p: a.p }; d.tp = o.tp + dp; d.sl = o.sl + dp; } }
  else if (part !== 'body' && drag.set !== 'body') {
    let a = anchorAt(pos.x, pos.y); if (!a) return;
    if (Array.isArray(drag.set)) { for (const [i, f] of drag.set) d.pts[i][f] = a[f]; }
    else if (typeof part === 'number') { if (SNAPK.has(d.k) && d.pts.length === 2) a = constrain(a, o.pts[1 - part]); d.pts[part] = a; }
  } else {
    const l = chart.timeScale().coordinateToLogical(pos.x), p = cs.coordinateToPrice(pos.y);
    if (l == null || p == null || drag.l0 == null || drag.p0 == null) return;
    let dl = Math.round(l - drag.l0), dp = p - drag.p0;
    if (shiftDown) { if (Math.abs(pos.x - X(o.pts[0].t) - dl) > 0 && Math.abs(dl) * 4 > Math.abs(cs.priceToCoordinate(p) - cs.priceToCoordinate(drag.p0))) dp = 0; else dl = 0; }
    d.pts = o.pts.map(q => ({ t: d.k === 'hline' ? q.t : l2t(t2l(q.t) + dl), p: d.k === 'vline' ? q.p : q.p + dp }));
    if (o.tp != null) { d.tp = o.tp + dp; d.sl = o.sl + dp; }
  }
  redraw();
}
function onUp(e) {
  if (e && e.pointerType === 'touch') fingers.delete(e.pointerId);
  clearTimeout(longT);
  if (brushing && tap && e.pointerId === tap.id) {
    const d = brushing; brushing = null; tmp = null; tap = null;
    if (d.pts.length > 1) finish(d); else redraw();
    return;
  }
  if (tool && tap && e.pointerId === tap.id) {
    const t = tap; tap = null; const T = TOOL[tool];
    if (touchMode) {
      if (t.moved) return; // nur Fadenkreuz verschoben
      const now = Date.now();
      if (T.v && tmp && lastUp && now - lastUp.t < 380 && Math.hypot(t.x - lastUp.x, t.y - lastUp.y) < 24 && tmp.n >= 2) { lastUp = null; finishVar(); return; }
      lastUp = { t: now, x: t.x, y: t.y };
      let a = anchorAt(cur.x, cur.y); if (tmp && SNAPK.has(tmp.k) && tmp.n >= 1) a = constrain(a, tmp.pts[tmp.n - 1]);
      if (cur) cur.moved = false; commitPoint(a); return;
    }
    // Maus
    const now = Date.now();
    const near = lastUp && now - lastUp.t < 350 && Math.hypot(t.x - lastUp.x, t.y - lastUp.y) < 6;
    if (t.first && !t.moved) { lastUp = { t: now, x: t.x, y: t.y }; return; } // erster Klick: Punkt steht, warten auf den nächsten
    if (T.v) {
      if (near && tmp && tmp.n >= 2) { lastUp = null; finishVar(); return; }
      lastUp = { t: now, x: t.x, y: t.y }; if (tmp) commitPoint(tmp.pts[tmp.n]); return;
    }
    lastUp = { t: now, x: t.x, y: t.y }; if (tmp) commitPoint(tmp.pts[tmp.n]);
    return;
  }
  if (tap && tap.sel && e && e.pointerId === tap.id) {
    const t = tap; tap = null;
    if (!t.moved && !t.long && !drag?.moved && Date.now() >= noClickUntil && e.button !== 2) {
      const pos = panePos(e), h = pos ? hitTest(pos.x, pos.y, e.pointerType !== 'mouse') : null, now = Date.now();
      if (h && lastUp && lastUp.id === h.d.id && now - lastUp.t < 380) { lastUp = null; openDSet(h.d); }
      else { if (pos) selectDraw(h ? h.d.id : null); lastUp = h ? { id: h.d.id, t: now } : null; }
    }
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
$('chart').addEventListener('touchmove', e => { if (drag || brushing || (tool && fingers.size <= 1)) e.preventDefault(); }, { passive: false });
$('chart').addEventListener('pointerleave', () => { if (hovId != null) { hovId = null; $('chart').classList.remove('dhov', 'dhand'); redraw(); } });

/* ---------- Tastatur ---------- */
window.addEventListener('keydown', e => {
  shiftDown = e.shiftKey; modDown = e.ctrlKey || e.metaKey;
  if (!$('cwDialog').hidden) return;
  if (/INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) return;
  if (e.key === 'Escape') { if (!$('dset').hidden) { closeSettings2(false); e.stopImmediatePropagation(); return; } if (!$('dtree').hidden || !$('dsheet').hidden) { $('dtree').hidden = true; closeSheet(); e.stopImmediatePropagation(); return; } if (measure) { measure = null; redraw(); } return; }
  if (e.key === 'Enter' && tmp && TOOL[tmp.k].v) { e.preventDefault(); finishVar(); return; }
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'c' && sel()) { e.preventDefault(); copyDraw(sel()); return; }
  if (mod && e.key.toLowerCase() === 'v' && store.get('dclip', null)) { e.preventDefault(); pasteDraw(); return; }
  const d = sel();
  if (d && !d.lock && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && !mod) {
    e.preventDefault(); e.stopImmediatePropagation();
    if (Date.now() - nudgeAt > 800) snap(); nudgeAt = Date.now();
    const st = e.shiftKey ? 10 : 1, dl = e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0;
    const y0 = Y(d.pts[0].p), dp = e.key === 'ArrowUp' || e.key === 'ArrowDown' ? (cs.coordinateToPrice(y0 + (e.key === 'ArrowUp' ? -st : st)) - d.pts[0].p) : 0;
    d.pts = d.pts.map(q => ({ t: d.k === 'hline' ? q.t : l2t(t2l(q.t) + dl), p: d.k === 'vline' ? q.p : q.p + dp })); if (d.tp != null) { d.tp += dp; d.sl += dp; }
    saveDraw(); redraw();
  }
}, true);
window.addEventListener('keyup', e => { shiftDown = e.shiftKey; modDown = e.ctrlKey || e.metaKey; });
window.addEventListener('blur', () => { shiftDown = modDown = false; });

/* ---------- Dialog-Ereignisse ---------- */
$('dsheet').addEventListener('click', e => {
  if (e.target === $('dsheet') || e.target.closest('[data-close-sheet]')) { closeSheet(); return; }
  if (e.target.closest('[data-dfav]')) { if (sheetTab === 'fav') openSheet(); return; }
  const tb = e.target.closest('[data-stab]'); if (tb) { openSheet(tb.dataset.stab); return; }
  const t = e.target.closest('[data-tool]'); if (t) { closeSheet(); setTool(t.dataset.tool); }
});
$('favTog').addEventListener('change', e => { S.favBar = e.target.checked; store.set('favBar', S.favBar); renderFavBar(); });
$('favBar').addEventListener('click', e => { const t = e.target.closest('[data-tool]'); if (t) setTool(t.dataset.tool === tool ? null : t.dataset.tool); });
$('dset').addEventListener('click', e => {
  const tb = e.target.closest('[data-dst]'); if (tb) { dsTab = tb.dataset.dst; renderDSet(); return; }
  if (e.target === $('dset') || e.target.closest('[data-dsx=cancel]')) { closeSettings2(false); return; }
  if (e.target.closest('[data-dsx=ok]')) { closeSettings2(true); return; }
});
$('dset').addEventListener('input', setInput);
$('dset').addEventListener('change', e => {
  if (e.target.id === 'dsetTpl') {
    const v = e.target.value; e.target.value = '';
    if (v === 'save' && setD) saveTpl(setD);
    else if (v === 'reset' && setD) { delete DSTY[setD.k]; store.set('dsty', DSTY); toast('Standard zurückgesetzt', ''); }
    else if (v === 'apply' && setD && DSTY[setD.k]) { Object.assign(setD, clone(DSTY[setD.k])); renderDSet(); redraw(); }
    return;
  }
  setInput(e);
});
// Leisten verschieben (Bearbeitungsleiste, Favoriten)
function dragBar(el, key, e) {
  const wrap = $('chartWrap').getBoundingClientRect(), r = el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
  const mv = ev => { const x = Math.max(0, Math.min(wrap.width - r.width, ev.clientX - wrap.left - ox)), y = Math.max(0, Math.min(wrap.height - r.height, ev.clientY - wrap.top - oy)); el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.transform = 'none'; el._p = [x, y]; };
  const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (el._p) store.set(key, el._p); };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); e.preventDefault();
}
$('selBar').addEventListener('pointerdown', e => { if (e.target.closest('[data-sgrip]')) dragBar($('selBar'), 'selPos', e); });
$('favBar').addEventListener('pointerdown', e => { if (e.target.closest('[data-fgrip]')) dragBar($('favBar'), 'favPos', e); });
$('undoFab').addEventListener('click', () => undo());
// Abbrechen im Text-Dialog: neue, leere Textzeichnung wieder entfernen
document.addEventListener('click', e => {
  const c = e.target.closest('[data-close=txt]'); if (!c || !txtTarget) return;
  if (txtNew && !txtTarget.text) { S.draw[S.sym] = curDraws().filter(x => x !== txtTarget); saveDraw(); selectDraw(null); }
  txtTarget = null;
}, true);
