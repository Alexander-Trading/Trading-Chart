/* Chartwerk – Liquidations-Level: geschätzte Liquidationszonen aus dem Open Interest (Binance-Futures)
   und echte Live-Liquidationen. Schätzmodell, keine echten Positionsdaten. */
const FAPI = 'https://fapi.binance.com';
const FWS = 'wss://fstream.binance.com/ws/';
const LEV_W = [0.3, 0.3, 0.25, 0.15]; // angenommene Verteilung der neuen Positionen auf die vier Hebel
const MMR = 0.004; // grobe Wartungsmarge: Liquidation etwas vor dem rechnerischen Totalverlust
const LIQ = { data: {}, state: {}, ver: 0, ev: store.get('liqev', {}) };

const usdQuote = q => ['USDT', 'USDC', 'FDUSD', 'USD'].includes(q);
function futSym(sym) { const [b, q] = split(sym); return usdQuote(q) ? b + 'USDT' : null; }
function oiPeriod(tf) {
  return { '1m': '5m', '3m': '5m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1h', '2h': '2h', '4h': '4h', '6h': '6h', '8h': '6h', '12h': '12h' }[tf] || '1d';
}
const PERIOD_MS = { '5m': 3e5, '15m': 9e5, '30m': 18e5, '1h': 36e5, '2h': 72e5, '4h': 144e5, '6h': 216e5, '12h': 432e5, '1d': 864e5 };

/* Open-Interest-Verlauf laden (Binance hält nur die letzten 30 Tage vor) */
async function liqFetch(fs, period) {
  const key = fs + '|' + period, st = LIQ.state[key] || (LIQ.state[key] = {});
  if (st.loading || (st.at && Date.now() - st.at < 5 * 6e4)) return;
  st.loading = true; st.err = null;
  try {
    const from = Math.max(Date.now() - 30 * 864e5 + PERIOD_MS[period], B.length ? B[0].t0 - PERIOD_MS[period] : 0);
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
    st.at = Date.now(); LIQ.ver++;
  } catch (e) {
    st.err = /Futures/.test(e.message) ? 'Für dieses Symbol gibt es keinen Binance-Futures-Kontrakt.' : 'Binance-Futures-Daten gerade nicht abrufbar.';
    st.at = Date.now() - 4 * 6e4; // in einer Minute erneut versuchen
  } finally { st.loading = false; liqReq(); legend(hoverIdx); }
}

/* Schätzmodell: Jeder Anstieg des Open Interest sind neue Positionen beim damaligen Kurs.
   Je Hebel liegt deren Liquidation bei Kurs × (1 ∓ 1/Hebel). Eine Zone gilt als abgeräumt,
   sobald der Kurs sie danach erreicht. */
function liqModel(x, rows) {
  const levs = [x.p.l1, x.p.l2, x.p.l3, x.p.l4], last = B[B.length - 1].close, bs = last * x.p.bin / 100;
  const map = new Map();
  for (let k = 1; k < rows.length; k++) {
    const d = rows[k].oi - rows[k - 1].oi; if (!(d > 0)) continue;
    const l = t2l(rows[k].t); if (l == null || l < 0 || l > B.length - 1) continue;
    const j = Math.min(B.length - 1, Math.max(0, Math.round(l))), b = B[j], p = (b.high + b.low + b.close) / 3, val = d * p;
    levs.forEach((L, li) => {
      if (!(L > 1)) return;
      for (const side of ['L', 'S']) {
        const lp = side === 'L' ? p * (1 - 1 / L + MMR) : p * (1 + 1 / L - MMR), pb = Math.round(lp / bs) * bs;
        const key = side + j + '|' + pb, cur = map.get(key);
        if (cur) cur.v += val * LEV_W[li] / 2; else map.set(key, { side, p: pb, i0: j, v: val * LEV_W[li] / 2, hit: null });
      }
    });
  }
  const segs = [...map.values()];
  for (const s of segs) for (let k = s.i0 + 1; k < B.length; k++) if (s.side === 'L' ? B[k].low <= s.p : B[k].high >= s.p) { s.hit = k; break; }
  const vs = segs.map(s => s.v).sort((a, b) => a - b), vmax = vs.length ? vs[Math.floor(vs.length * 0.97)] || vs[vs.length - 1] : 1;
  return { segs, bs, vmax };
}
// Farbskala wie bei Heatmaps: dunkelviolett (wenig) über Blau und Türkis bis Gelb (viel)
const HEAT = [[59, 31, 110], [41, 98, 255], [0, 188, 212], [76, 175, 80], [247, 208, 56]];
function heat(t) {
  t = Math.max(0, Math.min(1, t)); const f = t * (HEAT.length - 1), i = Math.min(HEAT.length - 2, Math.floor(f)), r = f - i;
  const c = HEAT[i].map((v, k) => Math.round(v + (HEAT[i + 1][k] - v) * r));
  return `rgba(${c[0]},${c[1]},${c[2]},${(0.06 + 0.86 * Math.pow(t, 1.3)).toFixed(3)})`;
}
const usd = v => '$' + cf.format(v);
function liqReq() { if (LIQ.prim && LIQ.prim.req) LIQ.prim.req(); }

class LiqPrim {
  constructor(x) {
    this.x = x; this.m = null; this.sig = ''; const me = this;
    this.pv = [{ zOrder: () => 'bottom', renderer: () => ({ draw: t => me.drawHeat(t) }) }, { zOrder: () => 'top', renderer: () => ({ draw: t => me.drawLive(t) }) }];
  }
  attached(p) { this.series = p.series; this.req = p.requestUpdate; LIQ.prim = this; }
  detached() { this.series = null; if (LIQ.prim === this) LIQ.prim = null; }
  paneViews() { return this.pv; }
  key() { const fs = futSym(S.sym); return fs ? fs + '|' + oiPeriod(S.tf) : null; }
  updateAllViews() {
    const x = this.x, key = this.key(); if (!key || !B.length) { this.m = null; return; }
    liqFetch(key.split('|')[0], key.split('|')[1]);
    const rows = LIQ.data[key]; if (!rows || rows.length < 2) { this.m = null; return; }
    const sig = [key, LIQ.ver, B[0].t0, B.length, x.p.l1, x.p.l2, x.p.l3, x.p.l4, x.p.bin].join('|');
    if (sig !== this.sig) { this.m = liqModel(x, rows); this.sig = sig; x.liq = this.m; if (!hovering) setTimeout(() => legend(), 0); }
    else { // laufende Kerze: neu erreichte Zonen abräumen
      const k = B.length - 1, b = B[k];
      for (const s of this.m.segs) if (s.hit == null && s.i0 < k && (s.side === 'L' ? b.low <= s.p : b.high >= s.p)) s.hit = k;
    }
    x.liq = this.m;
  }
  drawHeat(target) {
    const x = this.x, m = this.m, s = this.series; if (!m || !s || x.hide || !chart) return;
    const ts = chart.timeScale(), vr = ts.getVisibleLogicalRange(); if (!vr) return;
    target.useBitmapCoordinateSpace(sc => {
      const c = sc.context, hr = sc.horizontalPixelRatio, vr2 = sc.verticalPixelRatio, W = sc.bitmapSize.width / hr;
      const hpx = Math.max(2, Math.abs((s.priceToCoordinate(B[B.length - 1].close) || 0) - (s.priceToCoordinate(B[B.length - 1].close + m.bs) || 0)));
      for (const g of m.segs) {
        if (g.i0 > vr.to || (g.hit != null && g.hit < vr.from) || g.v < m.vmax * 0.06) continue; // schwache Zonen ausblenden
        const y = s.priceToCoordinate(g.p); if (y == null) continue;
        const x1 = ts.logicalToCoordinate(Math.max(g.i0, Math.floor(vr.from) - 1)), x2 = g.hit == null ? W : ts.logicalToCoordinate(g.hit);
        if (x1 == null || x2 == null) continue;
        c.fillStyle = heat(g.v / m.vmax);
        c.fillRect(x1 * hr, (y - hpx / 2) * vr2, Math.max(1, (x2 - x1)) * hr, hpx * vr2);
      }
      if (!x.p.prof) return;
      // Profil rechts: noch offene Liquidationen je Preisstufe
      const prof = new Map();
      for (const g of m.segs) if (g.hit == null) { const k = g.side + g.p, cur = prof.get(k); if (cur) cur.v += g.v; else prof.set(k, { side: g.side, p: g.p, v: g.v }); }
      const arr = [...prof.values()], pm = Math.max(1, ...arr.map(a => a.v)), maxW = Math.min(160, W * 0.22);
      for (const a of arr) {
        const y = s.priceToCoordinate(a.p); if (y == null) continue;
        const w = maxW * a.v / pm; c.fillStyle = rgba(x.c[a.side === 'L' ? 'lo' : 'sh'], 0.55);
        c.fillRect((W - w) * hr, (y - hpx / 2) * vr2, w * hr, Math.max(1, hpx - 1) * vr2);
      }
    });
  }
  drawLive(target) {
    const x = this.x, s = this.series; if (!s || x.hide || !x.p.live || !chart || !B.length) return;
    const ev = LIQ.ev[S.sym] || []; if (!ev.length) return;
    const ts = chart.timeScale();
    target.useBitmapCoordinateSpace(sc => {
      const c = sc.context, hr = sc.horizontalPixelRatio, vr2 = sc.verticalPixelRatio;
      for (const e of ev) {
        if (e.t < B[0].t0) continue;
        const l = t2l(e.t), X = l == null ? null : ts.logicalToCoordinate(Math.round(l)), Y = s.priceToCoordinate(e.p);
        if (X == null || Y == null) continue;
        const r = Math.max(3, Math.min(18, 3 + 2.4 * Math.log10(Math.max(1, e.v / 1000)))), col = x.c[e.side === 'L' ? 'lo' : 'sh'];
        c.beginPath(); c.arc(X * hr, Y * vr2, r * hr, 0, Math.PI * 2); c.fillStyle = rgba(col, 0.45); c.fill();
        c.lineWidth = Math.max(1, Math.round(hr)); c.strokeStyle = col; c.stroke();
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
  const last = B[B.length - 1].close, bin = new Map();
  for (const g of m.segs) if (g.hit == null) bin.set(g.side + g.p, (bin.get(g.side + g.p) || 0) + g.v);
  let up = null, dn = null;
  for (const [k, v] of bin) { const p = +k.slice(1); if (p > last && (!up || v > up.v)) up = { p, v }; if (p < last && (!dn || v > dn.v)) dn = { p, v }; }
  const ev = (LIQ.ev[S.sym] || []).filter(e => Date.now() - e.t < 864e5), sum = side => ev.filter(e => e.side === side).reduce((a, e) => a + e.v, 0);
  return (up ? `<span style="color:${x.c.sh}">▲ ${fmt(up.p)} (${usd(up.v)})</span>` : '') + (dn ? `<span style="color:${x.c.lo}">▼ ${fmt(dn.p)} (${usd(dn.v)})</span>` : '')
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
