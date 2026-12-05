/* Chartwerk – Liquidations-Level: geschätzte Liquidationszonen aus dem Open Interest (Binance-Futures)
   und echte Live-Liquidationen. Schätzmodell, keine echten Positionsdaten. */
const FAPI = 'https://fapi.binance.com';
const FWS = 'wss://fstream.binance.com/ws/';
const LEV_W = [0.3, 0.3, 0.25, 0.15]; // Modus „4 feste Hebel“: Anteil je Hebel
// Modus „breite Verteilung“ (Standard, ähnlich CoinGlass): typische Hebel mit geschätztem Anteil an neuen Positionen.
// Die Anteile werden stufenlos zwischen den Stützstellen verteilt (gleichmäßig im Logarithmus des Hebels).
// So fächert sich jeder Positionsaufbau zu einer weichen, zusammenhängenden Fläche auf statt zu einzelnen Linien.
const LEV_PTS = [[3, 3], [5, 7], [7, 5], [10, 14], [12, 6], [15, 9], [20, 12], [25, 10], [30, 6], [40, 5], [50, 9], [75, 4], [100, 7], [125, 3]];
const LEV_CDF = (() => {
  const t = LEV_PTS.reduce((a, [, w]) => a + w, 0), lg = LEV_PTS.map(([L]) => Math.log(L)), n = lg.length;
  // Intervall je Stützstelle: von der Mitte zum linken bis zur Mitte zum rechten Nachbarn (im Log-Raum)
  const iv = lg.map((v, i) => [i ? (v + lg[i - 1]) / 2 : v - (lg[1] - lg[0]) / 2, i < n - 1 ? (v + lg[i + 1]) / 2 : v + (v - lg[n - 2]) / 2]);
  return L => { // Anteil der Positionen mit Hebel ≤ L
    if (!(L > 0)) return 0; if (L === Infinity) return 1; const x = Math.log(L); let c = 0;
    for (let i = 0; i < n; i++) { const [u, o] = iv[i]; if (x >= o) c += LEV_PTS[i][1]; else if (x > u) c += LEV_PTS[i][1] * (x - u) / (o - u); }
    return c / t;
  };
})();
const LEV_MIN = Math.exp(Math.log(3) - (Math.log(5) - Math.log(3)) / 2); // kleinster Hebel der Verteilung (≈ 2,3x)
const MMR = 0.004; // grobe Wartungsmarge: Liquidation etwas vor dem rechnerischen Totalverlust
const LIQ = { data: {}, state: {}, ver: 0, ev: store.get('liqev', {}) };

const usdQuote = q => ['USDT', 'USDC', 'FDUSD', 'USD'].includes(q);
function futSym(sym) { const [b, q] = split(sym); return usdQuote(q) ? b + 'USDT' : null; }
// Open-Interest-Intervall: unter 1h so fein wie die Kerzen, ab 1h stündlich. Auf großen Zeiteinheiten
// fließen so viele Datenpunkte in jede Kerze, statt nur einer pro Tag.
function oiPeriod(tf) { return { '1m': '5m', '3m': '5m', '5m': '5m', '15m': '15m', '30m': '30m' }[tf] || '1h'; }
// Preisstufe passend zur Zeiteinheit (0 = automatisch)
function liqStep(x) {
  if (x.p.pstep > 0) return x.p.pstep;
  const ms = tfMs();
  return ms <= 3e5 ? 0.1 : ms <= 9e5 ? 0.15 : ms <= 18e5 ? 0.2 : ms <= 36e5 ? 0.25 : ms <= 144e5 ? 0.4 : ms <= 432e5 ? 0.6 : ms <= 864e5 ? 0.8 : 1.5;
}
// Zeitraum, aus dem Positionen eingerechnet werden (wie die Auswahl „12 Std.“, „24 Std.“ … bei CoinGlass), in Stunden
function liqWin(x) {
  if (x.p.win > 0) return x.p.win;
  // automatisch: über die ganze geladene Historie, höchstens 30 Tage (mehr Open Interest gibt Binance nicht heraus)
  if (!B.length) return 24;
  return Math.max(6, Math.min(720, Math.ceil((Date.now() - B[0].t0) / 36e5)));
}
const PERIOD_MS = { '5m': 3e5, '15m': 9e5, '30m': 18e5, '1h': 36e5, '2h': 72e5, '4h': 144e5, '6h': 216e5, '12h': 432e5, '1d': 864e5 };

/* Open-Interest-Verlauf laden (Binance hält nur die letzten 30 Tage vor) */
async function liqFetch(fs, period, hours) {
  const key = fs + '|' + period, st = LIQ.state[key] || (LIQ.state[key] = {});
  const need = Math.max(Date.now() - 30 * 864e5 + PERIOD_MS[period], Date.now() - (hours + 2) * 36e5);
  if (st.loading || (st.at && Date.now() - st.at < 5 * 6e4 && st.from <= need + 6e4)) return;
  st.loading = true; st.err = null;
  try {
    const from = need;
    const pages = Math.min(8, Math.ceil((Date.now() - from) / (PERIOD_MS[period] * 500)));
    let start = from, out = [];
    for (let i = 0; i < pages; i++) {
      const r = await fetch(`${FAPI}/futures/data/openInterestHist?symbol=${fs}&period=${period}&limit=500&startTime=${Math.round(start)}`, { cache: 'no-store' });
      if (!r.ok) throw new Error(r.status === 400 ? 'kein Futures-Kontrakt' : 'HTTP ' + r.status);
      const d = await r.json(); if (!Array.isArray(d) || !d.length) break;
      out = out.concat(d.map(x => ({ t: +x.timestamp, oi: +x.sumOpenInterest })));
      start = +d[d.length - 1].timestamp + 1;
      if (d.length < 500) break;
    }
    LIQ.data[key] = out.filter((x, i, a) => !i || x.t > a[i - 1].t);
    st.at = Date.now(); st.from = from; LIQ.ver++;
  } catch (e) {
    st.err = /Futures/.test(e.message) ? 'Für dieses Symbol gibt es keinen Binance-Futures-Kontrakt.' : 'Binance-Futures-Daten gerade nicht abrufbar.';
    st.at = Date.now() - 4 * 6e4; // in einer Minute erneut versuchen
  } finally { st.loading = false; liqReq(); legend(hoverIdx); }
}

/* Schätzmodell (Raster wie die CoinGlass-Heatmap):
   Jeder Anstieg des Open Interest sind neue Positionen beim damaligen Kurs. Je Hebel liegt deren
   Liquidation bei Kurs × (1 ∓ 1/Hebel). Sinkt das Open Interest, werden alle offenen Zonen anteilig
   kleiner; zusätzlich bauen sie mit der eingestellten Halbwertszeit ab. Eine Zone verschwindet ab der
   Kerze, in der der Kurs sie erreicht. Ergebnis: für jede Kerze (Spalte) und Preisstufe (Zeile) ein Wert. */
function liqModel(x, rows) {
  const four = x.p.mode === 'four', n = B.length, last = B[n - 1].close, bs = last * liqStep(x) / 100;
  const decay = x.p.dec > 0 ? Math.pow(0.5, tfMs() / (x.p.dec * 864e5)) : 1;
  const oiAt = new Map(); let c0 = n;
  const tStart = B[n - 1].t0 + tfMs() - liqWin(x) * 36e5; // nur Positionen aus dem gewählten Zeitraum
  for (let k = 1; k < rows.length; k++) {
    if (rows[k].t < tStart) continue;
    const l = t2l(rows[k].t); if (l == null || l < 0 || l > n - 1) continue;
    const j = Math.min(n - 1, Math.max(0, Math.round(l))); c0 = Math.min(c0, j);
    const prev = oiAt.get(j); oiAt.set(j, { d: (prev ? prev.d : 0) + rows[k].oi - rows[k - 1].oi, r: (prev ? prev.r : 1) * (rows[k].oi / rows[k - 1].oi) });
  }
  if (c0 >= n) return null;
  // Hebel: stufenlose Verteilung oder 4 feste Hebel
  const fixed = four ? [x.p.l1, x.p.l2, x.p.l3, x.p.l4].map((L, i) => [L, LEV_W[i]]).filter(([L]) => L > 1) : null;
  if (four && !fixed.length) return null;
  const Lmin = four ? Math.min(...fixed.map(([L]) => L)) : LEV_MIN, dmax = 1 / Lmin - MMR + 0.002;
  let pLo = Infinity, pHi = -Infinity; for (let j = c0; j < n; j++) { if (B[j].low < pLo) pLo = B[j].low; if (B[j].high > pHi) pHi = B[j].high; }
  const bmin = Math.floor(pLo * (1 - dmax) / bs), bmax = Math.ceil(pHi * (1 + dmax) / bs), nb = bmax - bmin + 1, cols = n - c0;
  if (nb * cols > 8e6) return null;
  // Verteilung neuer Positionen auf Preisstufen relativ zum Einstieg (Abstand k Stufen), getrennt für Longs (darunter) und Shorts (darüber)
  const kern = p => {
    const out = [], h = 0.5 * bs / p, K = Math.ceil(p * dmax / bs);
    if (four) { for (const [L, w] of fixed) { const d = 1 / L - MMR; out.push([Math.max(1, Math.round(d * p / bs)), w]); } return out; }
    for (let k = 1; k <= K; k++) {
      const d = k * bs / p, hiL = d - h + MMR <= 0 ? Infinity : 1 / (d - h + MMR), loL = 1 / (d + h + MMR);
      const w = LEV_CDF(hiL) - LEV_CDF(loL); if (w > 1e-6) out.push([k, w]);
    }
    return out;
  };
  const grid = new Float32Array(cols * nb), side = new Int8Array(cols * nb), cur = new Float64Array(nb);
  let kc = null, kp = 0;
  for (let c = 0; c < cols; c++) {
    const j = c0 + c, b = B[j];
    // 1) erreichte Zonen dieser Kerze abräumen (alles zwischen Tief und Hoch)
    if (c > 0) { const r0 = Math.max(0, Math.ceil(b.low / bs) - bmin), r1 = Math.min(nb - 1, Math.floor(b.high / bs) - bmin); for (let r = r0; r <= r1; r++) cur[r] = 0; }
    // 2) Abbau und geschlossene Positionen (fallendes Open Interest) verkleinern alle Zonen anteilig
    const o = oiAt.get(j), f = (c > 0 ? decay : 1) * (o && o.d < 0 ? o.r : 1);
    // 3) Spalte schreiben
    const close = b.close, o2 = c * nb;
    for (let r = 0; r < nb; r++) { if (f !== 1) cur[r] *= f; grid[o2 + r] = cur[r] > 1e-9 ? cur[r] : 0; side[o2 + r] = (bmin + r) * bs > close ? 1 : -1; }
    // 4) neue Positionen dieser Kerze: sichtbar ab der nächsten Kerze
    if (o && o.d > 0) {
      const p = (b.high + b.low + b.close) / 3, val = o.d * p, pb = Math.round(p / bs) - bmin;
      if (!kc || Math.abs(p / kp - 1) > 0.01) { kc = kern(p); kp = p; } // Verteilung nur bei merklich anderem Kurs neu berechnen
      for (const [k, w] of kc) { const v = val * w / 2; if (pb - k >= 0) cur[pb - k] += v; if (pb + k < nb) cur[pb + k] += v; }
    }
  }
  blurGrid(grid, cols, nb, x.p.soft);
  let gmax = 0; for (let i = 0; i < grid.length; i++) if (grid[i] > gmax) gmax = grid[i];
  if (!(gmax > 0)) return null;
  return { grid, side, nb, cols, c0, bmin, bs, gmax, img: null, imgKey: null };
}
// Raster nur leicht in Preisrichtung weichzeichnen (Stärke einstellbar, 0 = gestochen scharf)
function blurGrid(g, cols, nb, sg) {
  if (!(sg > 0)) return;
  const R = Math.max(1, Math.ceil(sg * 2.5)), k = []; for (let i = -R; i <= R; i++) k.push(Math.exp(-i * i / (2 * sg * sg)));
  const t = k.reduce((a, b) => a + b); for (let i = 0; i < k.length; i++) k[i] /= t;
  const col = new Float64Array(nb);
  for (let c = 0; c < cols; c++) {
    const o = c * nb; for (let r = 0; r < nb; r++) col[r] = g[o + r];
    for (let r = 0; r < nb; r++) { let s = 0; for (let j = -R; j <= R; j++) { const rr = r + j; if (rr >= 0 && rr < nb) s += col[rr] * k[j + R]; } g[o + r] = s; }
  }
}
// Farbskala wie bei CoinGlass: dunkelviolett (wenig) über Blau und Türkis bis Gelb (viel)
const HEAT = [[59, 10, 82], [68, 57, 131], [49, 104, 142], [33, 145, 140], [53, 183, 121], [144, 215, 67], [240, 230, 70]];
function heatRGB(t) {
  t = Math.max(0, Math.min(1, t)); const f = t * (HEAT.length - 1), i = Math.min(HEAT.length - 2, Math.floor(f)), r = f - i;
  return HEAT[i].map((v, k) => Math.round(v + (HEAT[i + 1][k] - v) * r));
}
// Raster einmal als Bild malen (Spalte = Kerze, Zeile = Preisstufe, oben = höchster Preis)
// Wie bei CoinGlass: deckende Fläche, Farbskala zwischen „ab“ und „bis“ (in % des größten Werts);
// alles darüber leuchtet voll gelb, alles darunter bleibt dunkelviolett
function liqImage(m, lo, hi, ref) {
  // ref = größter Wert im sichtbaren Ausschnitt; in 15-%-Schritten gerundet, damit beim Verschieben nicht ständig neu gemalt wird
  const step = Math.round(Math.log(Math.max(ref, 1e-9)) / Math.log(1.15)), top = Math.pow(1.15, step);
  const key = lo + '|' + hi + '|' + step; if (m.img && m.imgKey === key) return m.img;
  const cv = m.cv || (m.cv = document.createElement('canvas')); cv.width = m.cols; cv.height = m.nb;
  const g = cv.getContext('2d'), im = g.createImageData(m.cols, m.nb), d = im.data, a = top * lo / 100, b = Math.max(a + 1e-12, top * hi / 100);
  for (let c = 0; c < m.cols; c++) for (let r = 0; r < m.nb; r++) {
    const v = m.grid[c * m.nb + r]; if (!(v > a)) continue; // nichts bzw. sehr wenig: schwarzer Chart-Hintergrund bleibt
    const t = Math.min(1, (v - a) / (b - a)), [R, G, Bc] = heatRGB(t), o = ((m.nb - 1 - r) * m.cols + c) * 4;
    d[o] = R; d[o + 1] = G; d[o + 2] = Bc; d[o + 3] = Math.round(255 * Math.min(1, 0.3 + t * 1.4)); // schwache Zonen dunkel, starke deckend
  }
  g.putImageData(im, 0, 0); m.img = cv; m.imgKey = key; return cv;
}
const usd = v => '$' + cf.format(v);
function liqReq() { if (LIQ.prim && LIQ.prim.req) LIQ.prim.req(); }
// letzte Spalte: Werte je Preisstufe, stärkste Short-Zone darüber und Long-Zone darunter
function liqNow(m) {
  const c = m.cols - 1, close = B[B.length - 1].close, out = { up: null, dn: null };
  for (let r = 0; r < m.nb; r++) {
    const v = m.grid[c * m.nb + r], p = (m.bmin + r) * m.bs; if (!(v > 0)) continue;
    if (p > close) { if (!out.up || v > out.up.v) out.up = { p, v }; } else if (!out.dn || v > out.dn.v) out.dn = { p, v };
  }
  return out;
}

class LiqPrim {
  constructor(x) {
    this.x = x; this.m = null; this.sig = ''; this.av = []; const me = this;
    this.pv = [{ zOrder: () => 'bottom', renderer: () => ({ draw: t => me.drawHeat(t) }) }, { zOrder: () => 'top', renderer: () => ({ draw: t => me.drawTop(t) }) }];
  }
  attached(p) {
    this.series = p.series; this.req = p.requestUpdate; LIQ.prim = this; this.chart = p.chart;
    this.onX = q => { const y = q && q.point && (q.paneIndex || 0) === 0 ? q.point.y : null; if (y !== this.hy) { this.hy = y; if (this.req) this.req(); } };
    p.chart.subscribeCrosshairMove(this.onX);
  }
  detached() { if (this.chart && this.onX) this.chart.unsubscribeCrosshairMove(this.onX); this.series = null; if (LIQ.prim === this) LIQ.prim = null; }
  paneViews() { return this.pv; }
  priceAxisViews() { return this.av; }
  key() { const fs = futSym(S.sym); return fs ? fs + '|' + oiPeriod(S.tf) : null; }
  updateAllViews() {
    const x = this.x, key = this.key(); this.av = [];
    if (!key || !B.length) { this.m = null; return; }
    liqFetch(key.split('|')[0], key.split('|')[1], liqWin(x));
    const rows = LIQ.data[key]; if (!rows || rows.length < 2) { this.m = null; return; }
    // neu rechnen bei neuen Daten, neuer Kerze oder geänderten Einstellungen; laufende Kerze alle 15 s
    const sig = [key, LIQ.ver, B[0].t0, B.length, x.p.mode, x.p.l1, x.p.l2, x.p.l3, x.p.l4, liqStep(x), liqWin(x), S.tf, x.p.dec, x.p.soft, Math.floor(Date.now() / 15000)].join('|');
    if (sig !== this.sig) { this.m = liqModel(x, rows); this.sig = sig; x.liq = this.m; if (!hovering) setTimeout(() => legend(), 0); }
    if (this.m && x.p.prof && !x.hide) {
      const now = liqNow(this.m), lab = (p, txt, col) => ({ coordinate: () => this.series.priceToCoordinate(p), text: () => txt, textColor: () => '#fff', backColor: () => col, visible: () => true, tickVisible: () => true });
      if (now.up) this.av.push(lab(now.up.p, fmt(now.up.p), x.c.sh));
      if (now.dn) this.av.push(lab(now.dn.p, fmt(now.dn.p), x.c.lo));
    }
  }
  // größter Wert im sichtbaren Ausschnitt (Spalten und Preisbereich) – danach richtet sich die Farbskala, wie bei CoinGlass
  visMax(m, a, b, s, H) {
    const pTop = s.coordinateToPrice(0), pBot = s.coordinateToPrice(H); if (pTop == null || pBot == null) return m.gmax;
    let r0 = Math.max(0, Math.floor(Math.min(pTop, pBot) / m.bs) - m.bmin), r1 = Math.min(m.nb - 1, Math.ceil(Math.max(pTop, pBot) / m.bs) - m.bmin);
    const key = [a, b, r0, r1, m.gmax].join('|'); if (key === this.vkey) return this.vmax;
    let mx = 0; const cs = Math.max(1, Math.floor((b - a + 1) / 400)); // bei sehr vielen Spalten nur jede n-te prüfen
    for (let c = a - m.c0; c <= b - m.c0; c += cs) { const o = c * m.nb; for (let r = r0; r <= r1; r++) if (m.grid[o + r] > mx) mx = m.grid[o + r]; }
    this.vkey = key; this.vmax = mx || m.gmax; return this.vmax;
  }
  drawHeat(target) {
    const x = this.x, m = this.m, s = this.series; if (!m || !s || x.hide || !chart) return;
    const ts = chart.timeScale(), vr = ts.getVisibleLogicalRange(); if (!vr) return;
    target.useBitmapCoordinateSpace(sc => {
      const c = sc.context, hr = sc.horizontalPixelRatio, vrr = sc.verticalPixelRatio, W = sc.bitmapSize.width / hr, H = sc.bitmapSize.height / vrr;
      const a = Math.max(m.c0, Math.floor(vr.from) - 1), b = Math.min(m.c0 + m.cols - 1, Math.ceil(vr.to) + 1); if (b < a) return;
      const xa = ts.logicalToCoordinate(a), xb = ts.logicalToCoordinate(b), bw = b > a ? (xb - xa) / (b - a) : 6;
      if (xa == null || xb == null) return;
      const img = liqImage(m, x.p.lo, x.p.hi, this.visMax(m, a, b, s, H));
      c.imageSmoothingEnabled = x.p.soft >= 2; // scharfe Zellen wie die CoinGlass-Ansicht „Heat“
      const dx = (xa - bw / 2) * hr, dw = (xb - xa + bw) * hr, projX = (xb + bw / 2) * hr, projW = (W - xb - bw / 2) * hr, proj = b === m.c0 + m.cols - 1 && projW > 0;
      if (S.scale === 'normal') {
        // lineare Preisachse: ganzes Raster in einem Stück
        const yTop = s.priceToCoordinate((m.bmin + m.nb - 0.5) * m.bs), yBot = s.priceToCoordinate((m.bmin - 0.5) * m.bs); if (yTop == null || yBot == null) return;
        c.drawImage(img, a - m.c0, 0, b - a + 1, m.nb, dx, yTop * vrr, dw, (yBot - yTop) * vrr);
        if (proj) c.drawImage(img, m.cols - 1, 0, 1, m.nb, projX, yTop * vrr, projW, (yBot - yTop) * vrr); // aktueller Stand rechts fortgeschrieben
      } else {
        // log- oder Prozent-Skala: Zeile für Zeile, damit jede Preisstufe genau auf ihrem Preis sitzt
        for (let r = 0; r < m.nb; r++) {
          const y1 = s.priceToCoordinate((m.bmin + r + 0.5) * m.bs), y2 = s.priceToCoordinate((m.bmin + r - 0.5) * m.bs);
          if (y1 == null || y2 == null || Math.max(y1, y2) < 0 || Math.min(y1, y2) > H) continue;
          const sy = m.nb - 1 - r, hh = Math.max(1, Math.abs(y2 - y1)) * vrr, yy = Math.min(y1, y2) * vrr;
          c.drawImage(img, a - m.c0, sy, b - a + 1, 1, dx, yy, dw, hh);
          if (proj) c.drawImage(img, m.cols - 1, sy, 1, 1, projX, yy, projW, hh);
        }
      }
    });
  }
  drawTop(target) {
    const x = this.x, s = this.series; if (!s || x.hide || !chart || !B.length) return;
    const ts = chart.timeScale(), m = this.m;
    target.useBitmapCoordinateSpace(sc => {
      const c = sc.context, hr = sc.horizontalPixelRatio, vrr = sc.verticalPixelRatio, W = sc.bitmapSize.width / hr;
      // kumulierte Flächen rechts: ab dem aktuellen Kurs Shorts nach oben, Longs nach unten aufsummiert,
      // skaliert auf den sichtbaren Preisbereich
      if (m && x.p.prof) {
        const H = sc.bitmapSize.height / vrr, col = m.cols - 1, close = B[B.length - 1].close, yC = s.priceToCoordinate(close);
        const pTop = s.coordinateToPrice(0), pBot = s.coordinateToPrice(H);
        if (yC != null && pTop != null && pBot != null) {
          const up = [], dn = []; let su = 0, sd = 0;
          for (let r = 0; r < m.nb; r++) { const p = (m.bmin + r) * m.bs; if (p > close && p <= pTop) up.push({ p, v: m.grid[col * m.nb + r] }); }
          for (let r = m.nb - 1; r >= 0; r--) { const p = (m.bmin + r) * m.bs; if (p <= close && p >= pBot) dn.push({ p, v: m.grid[col * m.nb + r] }); }
          up.forEach(z => z.cum = (su += z.v)); dn.forEach(z => z.cum = (sd += z.v));
          const mx = Math.max(su, sd, 1), w = Math.min(180, W * 0.26), x0 = W - 2;
          const pt = z => [x0 - w * z.cum / mx, s.priceToCoordinate(z.p)];
          c.font = `600 ${Math.round(11 * vrr)}px -apple-system,BlinkMacSystemFont,sans-serif`;
          for (const [arr, colr, tot, dir] of [[up, x.c.sh, su, -1], [dn, x.c.lo, sd, 1]]) {
            if (!arr.length) continue;
            const pts = arr.map(pt).filter(q => q[1] != null);
            // Fläche mit Verlauf
            const yEnd = pts.length ? pts[pts.length - 1][1] : yC, gr = c.createLinearGradient(0, yC * vrr, 0, yEnd * vrr);
            gr.addColorStop(0, rgba(colr, 0.05)); gr.addColorStop(1, rgba(colr, 0.32));
            c.beginPath(); c.moveTo(x0 * hr, yC * vrr);
            for (const [X, Y] of pts) c.lineTo(X * hr, Y * vrr);
            c.lineTo(x0 * hr, yEnd * vrr); c.closePath(); c.fillStyle = gr; c.fill();
            c.beginPath(); c.moveTo(x0 * hr, yC * vrr); for (const [X, Y] of pts) c.lineTo(X * hr, Y * vrr);
            c.strokeStyle = colr; c.lineWidth = Math.max(1, Math.round(2 * hr)); c.lineJoin = 'round'; c.stroke();
            // Summe am Ende der Kurve (Rand des sichtbaren Bereichs)
            if (pts.length) {
              const [X, Y] = pts[pts.length - 1], txt = `Σ ${usd(tot)}`, tw = c.measureText(txt).width / hr;
              c.fillStyle = colr; c.textBaseline = dir < 0 ? 'top' : 'bottom';
              c.fillText(txt, Math.min(X, x0 - tw - 4) * hr, (Y + (dir < 0 ? 4 : -4)) * vrr);
            }
          }
          // Abstandsmarken ±1 %, ±2 %, ±5 % an der Kurve
          c.textBaseline = 'middle';
          for (const pc of [1, 2, 5]) for (const [arr, sign, colr] of [[up, 1, x.c.sh], [dn, -1, x.c.lo]]) {
            const tp = close * (1 + sign * pc / 100); let z = null; for (const q of arr) { if ((sign > 0 && q.p <= tp) || (sign < 0 && q.p >= tp)) z = q; else break; }
            const Y = s.priceToCoordinate(tp); if (!z || Y == null || Y < 10 || Y > H - 10) continue;
            const X = x0 - w * z.cum / mx; c.fillStyle = rgba(colr, 0.9); c.fillRect((X - 3) * hr, (Y - 0.5) * vrr, 6 * hr, Math.max(1, vrr));
            c.fillStyle = 'rgba(255,255,255,.75)'; const t = `${sign > 0 ? '+' : '−'}${pc} %`; c.fillText(t, (X - 8 - c.measureText(t).width / hr) * hr, Y * vrr);
          }
          // Anzeige für den Preis unter Finger/Maus: wie viel bis dorthin liquidiert würde
          if (this.hy != null && this.hy > 0 && this.hy < H) {
            const hp = s.coordinateToPrice(this.hy), isUp = hp > close, arr = isUp ? up : dn; let z = null;
            for (const q of arr) { if (isUp ? q.p <= hp : q.p >= hp) z = q; else break; }
            if (z) {
              const X = x0 - w * z.cum / mx, colr = isUp ? x.c.sh : x.c.lo;
              c.beginPath(); c.arc(X * hr, this.hy * vrr, 4 * hr, 0, Math.PI * 2); c.fillStyle = colr; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = Math.round(hr); c.stroke();
              const t = `${isUp ? 'Shorts' : 'Longs'} bis hier: ${usd(z.cum)} (${pf.format((hp / close - 1) * 100)} %)`, tw = c.measureText(t).width / hr + 12, bx = Math.max(4, X - tw - 10);
              c.fillStyle = 'rgba(0,0,0,.8)'; c.fillRect(bx * hr, (this.hy - 10) * vrr, tw * hr, 20 * vrr);
              c.strokeStyle = colr; c.strokeRect(bx * hr, (this.hy - 10) * vrr, tw * hr, 20 * vrr);
              c.fillStyle = '#fff'; c.fillText(t, (bx + 6) * hr, this.hy * vrr);
            }
          }
        }
        const now = liqNow(m);
        c.font = `600 ${Math.round(11 * vrr)}px -apple-system,BlinkMacSystemFont,sans-serif`; c.textBaseline = 'middle';
        for (const [z, colr, txt] of [[now.up, x.c.sh, 'Max. Short-Liq'], [now.dn, x.c.lo, 'Max. Long-Liq']]) {
          if (!z) continue; const y = s.priceToCoordinate(z.p); if (y == null) continue;
          const t = `${txt} ${usd(z.v)}`, tw = c.measureText(t).width / hr + 12, X = Math.max(8, W - Math.min(180, W * 0.26) - tw - 14);
          c.fillStyle = colr; c.beginPath(); c.roundRect ? c.roundRect(X * hr, (y - 9) * vrr, tw * hr, 18 * vrr, 3 * hr) : c.rect(X * hr, (y - 9) * vrr, tw * hr, 18 * vrr); c.fill();
          c.fillStyle = '#fff'; c.fillText(t, (X + 6) * hr, y * vrr);
          c.setLineDash([3 * hr, 3 * hr]); c.strokeStyle = rgba(colr, 0.8); c.lineWidth = Math.max(1, Math.round(hr));
          c.beginPath(); c.moveTo((X + tw) * hr, y * vrr); c.lineTo(W * hr, y * vrr); c.stroke(); c.setLineDash([]);
        }
      }
      // Hinweis, ab wann es Daten gibt (Binance gibt nur 30 Tage Open Interest heraus)
      if (m) {
        const vr = ts.getVisibleLogicalRange(), xs = ts.logicalToCoordinate(m.c0);
        if (vr && m.c0 > vr.from + 2 && xs != null && xs > 40) {
          const H = sc.bitmapSize.height / vrr;
          c.setLineDash([4 * hr, 4 * hr]); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = Math.max(1, Math.round(hr));
          c.beginPath(); c.moveTo(xs * hr, 0); c.lineTo(xs * hr, H * vrr); c.stroke(); c.setLineDash([]);
          const d = new Date(B[m.c0].t0), t = `Heatmap ab ${liqWin(x) < 48 ? String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' Uhr' : String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.'} (Binance liefert max. 30 Tage)`;
          c.font = `500 ${Math.round(11 * vrr)}px -apple-system,BlinkMacSystemFont,sans-serif`; c.textBaseline = 'bottom'; c.fillStyle = 'rgba(255,255,255,.6)';
          c.fillText(t, (xs - 6) * hr - c.measureText(t).width, (H - 8) * vrr);
        }
      }
      // echte Liquidationen als Blasen
      if (!x.p.live) return;
      for (const e of LIQ.ev[S.sym] || []) {
        if (e.t < B[0].t0) continue;
        const l = t2l(e.t), X = l == null ? null : ts.logicalToCoordinate(Math.round(l)), Y = s.priceToCoordinate(e.p);
        if (X == null || Y == null) continue;
        const r = Math.max(3, Math.min(18, 3 + 2.4 * Math.log10(Math.max(1, e.v / 1000)))), col = e.side === 'L' ? x.c.lo : x.c.sh;
        c.beginPath(); c.arc(X * hr, Y * vrr, r * hr, 0, Math.PI * 2); c.fillStyle = rgba(col, 0.5); c.fill();
        c.lineWidth = Math.max(1, Math.round(hr)); c.strokeStyle = '#fff'; c.stroke();
      }
    });
  }
}

/* Legende: stärkste offene Zone darüber und darunter */
function liqVals(x) {
  const fs = futSym(S.sym); if (!fs) return '<span>nur für USD-Paare (USDT/USDC)</span>';
  const st = LIQ.state[fs + '|' + oiPeriod(S.tf)] || {};
  if (st.err) return `<span style="color:var(--down)">${esc(st.err)}</span>`;
  const m = x.liq; if (!m) return '<span>lädt Open Interest …</span>';
  const now = liqNow(m), ev = (LIQ.ev[S.sym] || []).filter(e => Date.now() - e.t < 864e5), sum = side => ev.filter(e => e.side === side).reduce((a, e) => a + e.v, 0);
  return (now.up ? `<span style="color:${x.c.sh}">▲ ${fmt(now.up.p)} (${usd(now.up.v)})</span>` : '') + (now.dn ? `<span style="color:${x.c.lo}">▼ ${fmt(now.dn.p)} (${usd(now.dn.v)})</span>` : '')
    + (x.p.live && ev.length ? `<span>24 h: Longs ${usd(sum('L'))} · Shorts ${usd(sum('S'))}</span>` : '');
}

/* Live-Liquidationen über den Binance-Futures-Datenstrom (pro Symbol höchstens eine je Sekunde) */
let lws = null, lwsSym = null, lwsTimer = null;
function liqLive() {
  const x = S.inds.find(y => CAT[y.t].liq && !y.hide && y.p.live), fs = x ? futSym(S.sym) : null;
  if (lwsSym === fs && lws && lws.readyState <= 1) return;
  if (lws) { lws.onclose = null; try { lws.close(); } catch (e) {} lws = null; }
  clearTimeout(lwsTimer); lwsSym = fs; if (!fs) return;
  const sym = S.sym, sock = new WebSocket(FWS + fs.toLowerCase() + '@forceOrder'); lws = sock;
  sock.onmessage = m => {
    let d; try { d = JSON.parse(m.data); } catch (e) { return; }
    const o = d && d.o; if (!o) return;
    const p = +o.ap || +o.p, q = +o.z || +o.q;
    // SELL = eine Long-Position wurde zwangsverkauft, BUY = eine Short-Position wurde zwangsgekauft
    const e = { t: +o.T || +d.E, p, v: p * q, side: o.S === 'SELL' ? 'L' : 'S' };
    const arr = LIQ.ev[sym] || (LIQ.ev[sym] = []); arr.push(e);
    const cut = Date.now() - 3 * 864e5; LIQ.ev[sym] = arr.filter(z => z.t > cut).slice(-500);
    liqSave(); liqReq(); if (!hovering) legend();
  };
  sock.onclose = () => { if (lws === sock) { lws = null; lwsTimer = setTimeout(liqLive, 5000); } };
}
let liqSaveT = null;
function liqSave() { clearTimeout(liqSaveT); liqSaveT = setTimeout(() => store.set('liqev', LIQ.ev), 2000); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') liqLive(); });
