/* Chartwerk – Bitcoin-Zyklus: lange Kurshistorie, On-Chain-Werte (BGeometrics), Stimmung, Zyklus-Score,
   Zyklus-Linien mit Halving-Phasen, Board und Zonen-Alarm. Logik übernommen aus dem Zyklus-Board des Krypto-Trackers.
   Erfahrungswerte früherer Zyklen, keine Anlageberatung. */
const CY = { P: null, bg: {}, fng: null, der: null, model: null, loading: null, err: null, built: false };
const CY_H = 3600e3;
const GENESIS = Date.UTC(2009, 0, 3);
const HALVINGS = ['2012-11-28', '2016-07-09', '2020-05-11', '2024-04-20', '2028-04-15'];
const BGEO = 'https://bitcoin-data.com/v1/';
const BG_EPS = ['mvrv-zscore', 'nupl', 'puell-multiple', 'sth-mvrv', 'profit-loss'];

const cyClamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lin = (v, lo, hi) => cyClamp((v - lo) / (hi - lo) * 100, 0, 100);
const logm = (v, lo, hi) => v > 0 ? cyClamp(Math.log(v / lo) / Math.log(hi / lo) * 100, 0, 100) : 0;
const dayStr = ms => new Date(ms).toISOString().slice(0, 10);
const dayMs = d => Date.parse(d + 'T00:00:00Z');
const dDE = d => d ? d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4) : '–';
const usd0 = v => v == null || !isFinite(v) ? '–' : '$' + Math.round(v).toLocaleString('de-DE');
function cyCache(k, maxAge) { try { const r = JSON.parse(localStorage.getItem('cw.cy.' + k)); if (r && (maxAge == null || Date.now() - r.t < maxAge)) return r; } catch (e) {} return null; }
function cySet(k, v) { try { localStorage.setItem('cw.cy.' + k, JSON.stringify({ t: Date.now(), v })); } catch (e) {} }
async function getJSON(url, ms = 25000) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(url, { signal: ac.signal, cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(to); }
}
function cySma(a, n) { const o = new Array(a.length).fill(null); let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; }
function cyEma(a, n) { const o = new Array(a.length).fill(null), k = 2 / (n + 1); if (a.length < n) return o; let s = 0; for (let i = 0; i < n; i++) s += a[i]; let e = s / n; o[n - 1] = e; for (let i = n; i < a.length; i++) { e = a[i] * k + e * (1 - k); o[i] = e; } return o; }
const gma = (a, n) => cySma(a.map(Math.log), n).map(v => v == null ? null : Math.exp(v));
function cyRsi(a, n = 14) {
  const o = new Array(a.length).fill(null); let g = 0, l = 0;
  for (let i = 1; i < a.length; i++) {
    const ch = a[i] - a[i - 1], up = Math.max(ch, 0), dn = Math.max(-ch, 0);
    if (i <= n) { g += up / n; l += dn / n; if (i === n) o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); }
    else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); }
  }
  return o;
}

/* ---------- Daten ---------- */
// Tageskurse seit 2010 (blockchain.com), die letzten Tage frisch von Binance
async function cyPrices() {
  const c = cyCache('price', 12 * CY_H); let map = {}, src = c ? c.v.src : null;
  if (c) c.v.d.forEach((d, i) => map[d] = c.v.p[i]);
  else {
    try {
      const j = await getJSON('https://api.blockchain.info/charts/market-price?timespan=all&sampled=false&format=json&cors=true', 30000);
      (j.values || []).forEach(v => { if (v.y > 0) map[dayStr(v.x * 1000)] = v.y; }); src = 'blockchain.com';
    } catch (e) { map = {}; }
    if (Object.keys(map).length < 1500) { // Ersatz: Binance-Tageskerzen ab 2017
      let start = Date.UTC(2017, 7, 1);
      for (let k = 0; k < 6; k++) {
        let d; try { d = await api(`/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=1000&startTime=${start}`); } catch (e) { break; }
        if (!d.length) break; d.forEach(r => { map[dayStr(r[0])] = +r[4]; }); start = d[d.length - 1][0] + 864e5; if (d.length < 1000) break;
      }
      if (Object.keys(map).length) src = 'Binance';
    }
    const keys = Object.keys(map).sort(); cySet('price', { d: keys, p: keys.map(k => map[k]), src });
  }
  try { const d = await api('/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=90'); d.forEach(r => { map[dayStr(r[0])] = +r[4]; }); } catch (e) {}
  const keys = Object.keys(map).sort(); if (!keys.length) throw new Error('Kurs-Historie nicht erreichbar');
  const days = [], p = []; let last = null;
  for (let t = dayMs(keys[0]); t <= dayMs(keys[keys.length - 1]); t += 864e5) { const d = dayStr(t); if (map[d] != null) last = map[d]; days.push(d); p.push(last); }
  return { days, p, src };
}
// BGeometrics (kostenlos, 15 Abrufe/Tag): 20 Stunden zwischenspeichern, bei Fehler alten Stand nehmen
async function cyBgeo(ep) {
  const c = cyCache('bg-' + ep, 20 * CY_H); if (c) return { s: c.v, at: c.t };
  try {
    const j = await getJSON(BGEO + ep), arr = Array.isArray(j) ? j : (j && j.data) || [], s = {};
    arr.forEach(o => {
      const d = o.d || o.day || o.date || (o.unixTs ? dayStr(o.unixTs * 1000) : null); if (!d) return;
      for (const k in o) { if (['d', 'day', 'date', 'unixTs', 'time', 'timestamp'].includes(k)) continue; const v = parseFloat(o[k]); if (isFinite(v)) { s[d.slice(0, 10)] = v; break; } }
    });
    if (!Object.keys(s).length) throw new Error('leer');
    cySet('bg-' + ep, s); return { s, at: Date.now() };
  } catch (e) { const old = cyCache('bg-' + ep); if (old) return { s: old.v, at: old.t, stale: true }; throw e; }
}
async function cyFng() {
  const c = cyCache('fng', 6 * CY_H); if (c) return c.v;
  const j = await getJSON('https://api.alternative.me/fng/?limit=0'), s = {};
  (j.data || []).forEach(o => { s[dayStr(+o.timestamp * 1000)] = +o.value; }); cySet('fng', s); return s;
}
async function cyDeriv() {
  const c = cyCache('deriv', CY_H); if (c) return c.v;
  const out = {};
  try {
    const rows = (await getJSON('https://fapi.binance.com/fapi/v1/fundingRate?symbol=BTCUSDT&limit=100')).map(r => ({ t: +r.fundingTime, r: +r.fundingRate })).filter(r => isFinite(r.r));
    if (rows.length > 3) { const span = (rows[rows.length - 1].t - rows[0].t) / 864e5 || 1, sum = rows.reduce((a, r) => a + r.r, 0); out.funding = sum / (span * rows.length / (rows.length - 1)) * 365 * 100; out.fundingDays = Math.round(span); out.fundingLast = rows[rows.length - 1].r * 100; }
  } catch (e) {}
  try {
    const rows = (await getJSON('https://fapi.binance.com/futures/data/openInterestHist?symbol=BTCUSDT&period=1d&limit=31')).map(r => ({ t: +r.timestamp, v: +r.sumOpenInterestValue }));
    if (rows.length > 7) { out.oi = rows[rows.length - 1].v; out.oiChg = (rows[rows.length - 1].v / rows[0].v - 1) * 100; }
  } catch (e) {}
  try { const r = await getJSON('https://fapi.binance.com/futures/data/globalLongShortAccountRatio?symbol=BTCUSDT&period=1d&limit=1'); if (r && r[0]) out.ls = +r[0].longShortRatio; } catch (e) {}
  if (Object.keys(out).length) cySet('deriv', out);
  return out;
}
function cyEnsure(force) {
  if (CY.model && !force) return Promise.resolve(CY.model);
  if (CY.loading) return CY.loading;
  CY.loading = (async () => {
    CY.err = null; CY.errors = [];
    try { CY.P = await cyPrices(); } catch (e) { CY.err = 'Kurs-Historie gerade nicht abrufbar.'; throw e; }
    await Promise.all(BG_EPS.map(async ep => { try { const r = await cyBgeo(ep); CY.bg[ep] = r; if (r.stale) CY.errors.push('On-Chain „' + ep + '“: Stand vom ' + new Date(r.at).toLocaleDateString('de-DE')); } catch (e) { CY.errors.push('On-Chain-Wert „' + ep + '“ gerade nicht abrufbar.'); } }));
    try { CY.fng = await cyFng(); } catch (e) { CY.errors.push('Fear & Greed gerade nicht abrufbar.'); }
    try { CY.der = await cyDeriv(); } catch (e) { CY.der = {}; }
    CY.model = cyBuild(CY.P, CY.bg, CY.fng, CY.der); CY.at = Date.now();
    cyAlertCheck();
    return CY.model;
  })().finally(() => { CY.loading = null; });
  return CY.loading;
}

/* ---------- Indikatoren und Score ---------- */
function cyBuild(P, bg, fng, der) {
  const n = P.p.length, p = P.p, last = n - 1, ind = [];
  const s200 = cySma(p, 200), s111 = cySma(p, 111), s350 = cySma(p, 350), s730 = cySma(p, 730), s1400 = cySma(p, 1400), s471 = cySma(p, 471), e150 = cyEma(p, 150), g200 = gma(p, 200);
  const age = P.days.map(d => (dayMs(d) - GENESIS) / 864e5), plaw = age.map(a => Math.pow(10, 5.84 * Math.log10(a) - 17.01));
  const wk = [], wkIdx = []; for (let i = n - 1; i >= 0; i -= 7) { wk.unshift(p[i]); wkIdx.unshift(i); }
  const wr = cyRsi(wk, 14), wrsi = new Array(n).fill(null); wkIdx.forEach((i, k) => { for (let j = i; j > i - 7 && j >= 0; j--) wrsi[j] = wr[k]; });
  const add = o => {
    const at = i => typeof o.series === 'function' ? o.series(i) : o.series[i];
    o.value = at(last); o.score = o.value == null || !isFinite(o.value) ? null : o.map(o.value);
    if (o.hist !== false) o.scoreAt = i => { const v = at(i); return v == null || !isFinite(v) ? null : o.map(v); };
    o.valueAt = at; ind.push(o);
  };
  const fromMap = m => i => { const v = m[P.days[i]]; return v == null ? null : v; };
  const lastOf = m => { const k = Object.keys(m).sort(); return k.length ? { d: k[k.length - 1], v: m[k[k.length - 1]] } : null; };
  const withLast = m => { const l = lastOf(m), f = fromMap(m); return i => i === last && l ? l.v : f(i); };
  if (bg['mvrv-zscore']) add({ id: 'mvrvz', g: 'chain', name: 'MVRV Z-Score', series: withLast(bg['mvrv-zscore'].s), fmt: v => fmt(v, 2), map: v => lin(v, 0, 5), loT: '≤ 0', hiT: '≥ 5',
    info: 'Marktwert gegen den Realized Value (Durchschnittskosten aller Coins), normiert. Unter 0 lag BTC bisher immer im Boden-Bereich (2015, 2018, 2020, 2022), Werte ab etwa 5–7 markierten frühere Tops; im letzten Zyklus lag das Top tiefer (~3,5).' });
  if (bg['nupl']) add({ id: 'nupl', g: 'chain', name: 'NUPL', series: withLast(bg['nupl'].s), fmt: v => fmt(v * 100, 1) + ' %', map: v => lin(v, 0, 0.7), loT: '≤ 0 %', hiT: '≥ 70 %',
    info: 'Net Unrealized Profit/Loss: Anteil des unrealisierten Gewinns am Marktwert. Unter 0 = Kapitulation (Mehrheit im Verlust), über 70 % = Euphorie.' });
  if (bg['puell-multiple']) add({ id: 'puell', g: 'chain', name: 'Puell Multiple', series: withLast(bg['puell-multiple'].s), fmt: v => fmt(v, 2), map: v => logm(v, 0.5, 2.2), loT: '≤ 0,5', hiT: '≥ 2,2',
    info: 'Tägliche Miner-Einnahmen gegen ihren 365-Tage-Schnitt. Niedrig = Miner unter Druck (Boden-Phasen), hoch = überdurchschnittliche Einnahmen (Top-Phasen).' });
  if (bg['sth-mvrv']) add({ id: 'sthmvrv', g: 'chain', name: 'STH-MVRV', series: withLast(bg['sth-mvrv'].s), fmt: v => fmt(v, 2), map: v => logm(v, 0.85, 1.35), loT: '≤ 0,85', hiT: '≥ 1,35',
    info: 'Kurs gegen die Einstandskosten der Kurzfrist-Halter (unter 155 Tagen). Unter 0,85 = neue Käufer tief im Minus (Kapitulation), über 1,35 = stark im Plus (überhitzt).' });
  if (bg['profit-loss']) add({ id: 'inprofit', g: 'chain', name: 'Angebot im Gewinn', series: withLast(bg['profit-loss'].s), fmt: v => fmt(v > 1.5 ? v : v * 100, 1) + ' %', map: v => lin(v > 1.5 ? v : v * 100, 50, 95), loT: '≤ 50 %', hiT: '≥ 95 %',
    info: 'Anteil aller Bitcoin, deren Kurs heute über dem Kaufkurs liegt. Böden lagen bei rund 45–55 %, Tops über 95 %.' });
  add({ id: 'pi', g: 'ma', name: 'Pi Cycle Top', series: i => s111[i] != null && s350[i] != null ? s111[i] / (2 * s350[i]) : null, fmt: v => fmt(v, 2), map: v => lin(v, 0.5, 1.0), loT: '≤ 0,5', hiT: '≥ 1,0 (Kreuzung)',
    info: '111-Tage-Schnitt geteilt durch das Doppelte des 350-Tage-Schnitts. Kreuzt der kurze den langen (Wert ≥ 1), lag BTC bisher innerhalb weniger Tage am Zyklus-Top (2013, 2017, 2021).' });
  add({ id: 'mayer', g: 'ma', name: 'Mayer Multiple', series: i => s200[i] ? p[i] / s200[i] : null, fmt: v => fmt(v, 2), map: v => logm(v, 0.8, 2.4), loT: '≤ 0,8', hiT: '≥ 2,4',
    info: 'Kurs geteilt durch den 200-Tage-Schnitt. Unter 0,8 = historisch günstige Kaufzonen, über 2,4 = Übertreibung.' });
  add({ id: 'w200', g: 'ma', name: 'Abstand 200-Wochen-Linie', series: i => s1400[i] ? p[i] / s1400[i] : null, fmt: v => fmt(v, 2) + '×', map: v => logm(v, 1.0, 3.5), loT: '≤ 1,0× (auf der Linie)', hiT: '≥ 3,5×',
    extra: () => s1400[last] ? '200-Wochen-Linie: ' + usd0(s1400[last]) : '', info: 'Der 200-Wochen-Schnitt war in jedem Bärenmarkt die Untergrenze – Böden lagen auf oder knapp unter der Linie.' });
  add({ id: 'ma2y', g: 'ma', name: '2-Jahres-MA-Multiplikator', series: i => s730[i] ? p[i] / s730[i] : null, fmt: v => fmt(v, 2) + '×', map: v => logm(v, 1.0, 5.0), loT: '≤ 1× (unter 2J-MA)', hiT: '≥ 5×',
    extra: () => s730[last] ? `2J-MA ${usd0(s730[last])} · ×5 = ${usd0(s730[last] * 5)}` : '', info: 'Unter dem 2-Jahres-Schnitt = Kaufzone, über dem Fünffachen = Verkaufszone.' });
  add({ id: 'plaw', g: 'ma', name: 'Power-Law-Abweichung', series: i => p[i] / plaw[i], fmt: v => fmt(v, 2) + '×', map: v => logm(v, 0.45, 2.5), loT: '≤ 0,45×', hiT: '≥ 2,5×',
    extra: () => 'Modellpreis heute: ' + usd0(plaw[last]), info: 'Kurs gegen das langfristige Potenzgesetz-Wachstum. Böden lagen bei etwa 0,4–0,55× des Modells, Tops weit darüber – mit abnehmender Übertreibung je Zyklus.' });
  add({ id: 'ahr', g: 'ma', name: 'AHR999', series: i => g200[i] ? (p[i] / g200[i]) * (p[i] / plaw[i]) : null, fmt: v => fmt(v, 2), map: v => logm(v, 0.45, 4.0), loT: '≤ 0,45 (Kaufzone)', hiT: '≥ 4',
    info: 'Abweichung von den 200-Tage-Sparplankosten mal Power-Law-Bewertung. Unter 0,45 = Kaufzone, 0,45–1,2 = Sparplan-Zone, deutlich darüber = teuer.' });
  add({ id: 'wrsi', g: 'ma', name: 'Wochen-RSI', series: wrsi, fmt: v => fmt(v, 1), map: v => lin(v, 30, 85), loT: '≤ 30', hiT: '≥ 85',
    info: 'Relative Stärke auf Wochenbasis (14 Wochen). Unter 30 nur in Kapitulationsphasen, über 85 in Euphorie-Phasen.' });
  if (fng) add({ id: 'fng', g: 'sent', name: 'Fear & Greed', series: withLast(fng), fmt: v => fmt(v, 0), map: v => lin(v, 15, 85), loT: '≤ 15 (extreme Angst)', hiT: '≥ 85 (extreme Gier)',
    info: 'Stimmungsindex aus Volatilität, Volumen, Social Media, Dominanz und Trends. Kurzfristig, eher Bestätigung als Signal.' });
  if (der && der.funding != null) add({ id: 'fund', g: 'sent', name: 'Funding-Rate (Ø ' + der.fundingDays + ' Tage)', series: i => i === last ? der.funding : null, hist: false,
    fmt: v => fmt(v, 1) + ' % p.a.', map: v => lin(v, 0, 25), loT: '≤ 0 % (Shorts zahlen)', hiT: '≥ 25 % p.a.', extra: () => der.fundingLast != null ? 'Letzter Satz: ' + fmt(der.fundingLast, 4) + ' %' : '',
    info: 'Durchschnittliche Funding-Rate des Binance BTC-USDT-Perpetuals aufs Jahr gerechnet. 0,01 % je 8 Stunden ≈ 11 % p.a. (neutral). Dauerhaft negativ = Pessimismus, sehr hoch = gehebelte Gier.' });
  // Info ohne Score
  const info = []; let ath = 0, athD = null; p.forEach((v, i) => { if (v > ath) { ath = v; athD = P.days[i]; } });
  info.push({ name: 'Abstand zum Allzeithoch', value: fmt((p[last] / ath - 1) * 100, 1) + ' %', sub: 'ATH ' + usd0(ath) + ' am ' + dDE(athD) + ' · frühere Böden: −77 bis −86 %' });
  const today = dayMs(P.days[last]), hs = HALVINGS.map(dayMs); let hi = hs.findIndex(t => t > today) - 1; if (hi < 0) hi = hs.length - 1;
  const since = Math.round((today - hs[hi]) / 864e5), until = Math.round((hs[hi + 1] - today) / 864e5);
  info.push({ name: 'Tage seit dem Halving', value: since.toLocaleString('de-DE'), sub: `Halving ${dDE(HALVINGS[hi])} · nächstes ca. ${dDE(HALVINGS[hi + 1])} (in ${until} Tagen) · Tops bisher ca. 370–550 Tage nach dem Halving, Böden ca. 780–940 Tage danach`,
    phase: since < 370 ? 'Aufwärtsphase' : since < 550 ? 'historisches Top-Fenster' : since < 780 ? 'Abwärtsphase' : since < 940 ? 'historisches Boden-Fenster' : 'Erholung vor dem Halving' });
  if (der && der.oi != null) info.push({ name: 'Open Interest (Binance, BTC)', value: '$' + fmt(der.oi / 1e9, 2) + ' Mrd.', sub: '30 Tage: ' + (der.oiChg >= 0 ? '+' : '') + fmt(der.oiChg, 1) + ' %' });
  if (der && der.ls != null) info.push({ name: 'Long/Short-Verhältnis (Konten)', value: fmt(der.ls, 2), sub: der.ls > 1 ? 'mehr Konten long als short' : 'mehr Konten short als long' });
  // Score-Verlauf je Tag
  const score = new Array(n).fill(null), cnt = new Array(n).fill(0);
  for (let i = 0; i < n; i++) { let s = 0, k = 0; for (const o of ind) { if (!o.scoreAt) continue; const v = o.scoreAt(i); if (v != null) { s += v; k++; } } if (k >= 3) { score[i] = s / k; cnt[i] = k; } }
  const now = cyComposite(ind); if (now) { score[last] = now.score; cnt[last] = now.n; }
  // Pi-Cycle-Signale (Kreuzungen) für die Markierungen
  const sig = [];
  for (let i = 1; i < n; i++) {
    if (s111[i] != null && s350[i] != null && s111[i - 1] != null && s350[i - 1] != null && s111[i - 1] < 2 * s350[i - 1] && s111[i] >= 2 * s350[i]) sig.push({ d: P.days[i], k: 'top', p: p[i] });
    if (e150[i] != null && s471[i] != null && e150[i - 1] != null && s471[i - 1] != null && e150[i - 1] > s471[i - 1] * 0.745 && e150[i] <= s471[i] * 0.745) sig.push({ d: P.days[i], k: 'bot', p: p[i] });
  }
  return { ind, info, last, P, score, cnt, sig, lines: { w200: s1400, m2: s730, m5: s730.map(v => v == null ? null : v * 5), p111: s111, p350: s350.map(v => v == null ? null : v * 2), b150: e150, b471: s471.map(v => v == null ? null : v * 0.745) } };
}
function cyComposite(ind, i) {
  const s = ind.map(o => i == null ? o.score : (o.scoreAt ? o.scoreAt(i) : null)).filter(v => v != null);
  return s.length ? { score: s.reduce((a, b) => a + b, 0) / s.length, n: s.length } : null;
}
const CY_ZONES = [[20, 'Boden-Zone', 'Historisch eine der günstigsten Phasen im Zyklus.'], [40, 'Günstig', 'Unterdurchschnittlich bewertet – eher Akkumulation.'], [60, 'Neutral', 'Weder Boden noch Top – mittlere Phase im Zyklus.'], [80, 'Heiß', 'Überdurchschnittlich bewertet – Gewinnmitnahmen gewinnen an Bedeutung.'], [101, 'Top-Zone', 'Historisch nahe an früheren Zyklus-Tops.']];
const cyZone = s => CY_ZONES.find(z => s < z[0]);
function cyColor(s) {
  const st = [[0, [8, 153, 129]], [50, [224, 180, 78]], [100, [242, 54, 69]]], k = s <= 50 ? 0 : 1, a = st[k], b = st[k + 1], t = cyClamp((s - a[0]) / (b[0] - a[0]), 0, 1);
  return 'rgb(' + a[1].map((c, j) => Math.round(c + (b[1][j] - c) * t)).join(',') + ')';
}

/* ---------- Abbildung auf die Kerzen jeder Zeiteinheit ---------- */
const cyBtc = () => { const [b, q] = split(S.sym); return b === 'BTC' && ['USDT', 'USDC', 'FDUSD', 'USD'].includes(q); };
function cyDayIdx(m, t0) { const i = Math.floor((Math.floor(t0 / 864e5) * 864e5 - dayMs(m.P.days[0])) / 864e5); return i >= 0 && i < m.P.days.length ? i : null; }
function cyReady() {
  if (CY.model || !cyBtc()) return CY.model;
  cyEnsure().then(() => { if (S.inds.some(x => CAT[x.t].cat === 'cycle') && B.length) build(); else renderCycle(); }).catch(() => { if (B.length) buildLegend(); });
  return null;
}
function cyLinesCalc(Bars) {
  const m = cyReady(), out = {}; if (!m || !cyBtc()) return out;
  for (const [k, arr] of Object.entries(m.lines)) out[k] = Bars.map(b => { const i = cyDayIdx(m, b.t0); return i == null ? null : arr[i]; });
  return out;
}
function cyScoreCalc(Bars) {
  const m = cyReady(); if (!m || !cyBtc()) return {};
  return { l: Bars.map(b => { const i = cyDayIdx(m, b.t0); return i == null ? null : m.score[i]; }) };
}
function cyLinesVals() {
  if (!cyBtc()) return '<span>nur für Bitcoin (BTC/USDT, BTC/USDC)</span>';
  if (CY.err) return `<span style="color:var(--down)">${esc(CY.err)}</span>`;
  if (!CY.model) return '<span>lädt Kurshistorie …</span>';
  return null; // normale Werte der Linien
}
function cyScoreVals(x, i) {
  const pre = cyLinesVals(); if (pre) return pre;
  const m = CY.model, b = B[i], di = b ? cyDayIdx(m, b.t0) : null, s = di == null ? null : m.score[di];
  if (s == null) return '<span>keine Daten für diesen Zeitpunkt</span>';
  const z = cyZone(s);
  return `<span style="color:${cyColor(s)};font-weight:600">${fmt(s, 0)} · ${esc(z[1])}</span><span>${m.cnt[di]} Indikatoren</span>`;
}

/* Halving-Linien, Top-/Boden-Fenster und Pi-Cycle-Signale im Kurschart */
class CyclePrim {
  constructor(x) { this.x = x; const me = this; this.pv = [{ zOrder: () => 'bottom', renderer: () => ({ draw: t => me.drawBg(t) }) }, { zOrder: () => 'top', renderer: () => ({ draw: t => me.drawTop(t) }) }]; }
  attached(p) { this.series = p.series; }
  detached() { this.series = null; }
  paneViews() { return this.pv; }
  X(ms) { const l = t2l(ms); return l == null ? null : chart.timeScale().logicalToCoordinate(l); }
  drawBg(target) {
    const x = this.x; if (!x.p.halv || x.hide || !chart || !B.length || !cyBtc()) return;
    target.useBitmapCoordinateSpace(sc => {
      const c = sc.context, hr = sc.horizontalPixelRatio, H = sc.bitmapSize.height;
      for (const h of HALVINGS) {
        const t = dayMs(h);
        for (const [a, b, col] of [[370, 550, 'rgba(242,54,69,.10)'], [780, 940, 'rgba(8,153,129,.10)']]) {
          const x1 = this.X(t + a * 864e5), x2 = this.X(t + b * 864e5); if (x1 == null || x2 == null) continue;
          c.fillStyle = col; c.fillRect(x1 * hr, 0, Math.max(1, x2 - x1) * hr, H);
        }
      }
    });
  }
  drawTop(target) {
    const x = this.x, s = this.series; if (x.hide || !chart || !B.length || !cyBtc() || !s) return;
    target.useBitmapCoordinateSpace(sc => {
      const c = sc.context, hr = sc.horizontalPixelRatio, vr = sc.verticalPixelRatio, H = sc.bitmapSize.height / vr;
      c.font = `600 ${Math.round(11 * vr)}px -apple-system,BlinkMacSystemFont,sans-serif`; c.textBaseline = 'top';
      if (x.p.halv) for (const h of HALVINGS) {
        const t = dayMs(h), xh = this.X(t); if (xh == null) continue;
        c.setLineDash([5 * hr, 4 * hr]); c.strokeStyle = 'rgba(247,166,0,.85)'; c.lineWidth = Math.max(1, Math.round(hr));
        c.beginPath(); c.moveTo(xh * hr, 0); c.lineTo(xh * hr, H * vr); c.stroke(); c.setLineDash([]);
        c.fillStyle = '#f7a600'; c.fillText(`Halving ${h.slice(0, 4)}${t > Date.now() ? ' (geschätzt)' : ''}`, (xh + 4) * hr, (H - 52) * vr);
        const wx1 = this.X(t + 370 * 864e5), wx2 = this.X(t + 780 * 864e5);
        c.fillStyle = 'rgba(242,54,69,.9)'; if (wx1 != null) c.fillText('Top-Fenster', (wx1 + 4) * hr, (H - 36) * vr);
        c.fillStyle = 'rgba(8,153,129,.95)'; if (wx2 != null) c.fillText('Boden-Fenster', (wx2 + 4) * hr, (H - 36) * vr);
      }
      if (x.p.marks && CY.model) for (const g of CY.model.sig) {
        const xx = this.X(dayMs(g.d)), y = s.priceToCoordinate(g.p); if (xx == null || y == null) continue;
        const top = g.k === 'top', col = top ? '#f23645' : '#089981', yy = top ? y - 26 : y + 26, txt = top ? 'Pi Top' : 'Pi Boden';
        c.fillStyle = col; c.beginPath();
        if (top) { c.moveTo(xx * hr, (y - 6) * vr); c.lineTo((xx - 6) * hr, (y - 16) * vr); c.lineTo((xx + 6) * hr, (y - 16) * vr); }
        else { c.moveTo(xx * hr, (y + 6) * vr); c.lineTo((xx - 6) * hr, (y + 16) * vr); c.lineTo((xx + 6) * hr, (y + 16) * vr); }
        c.closePath(); c.fill();
        const tw = c.measureText(txt).width / hr + 10; c.fillRect((xx - tw / 2) * hr, (yy - (top ? 10 : -2)) * vr, tw * hr, 16 * vr);
        c.fillStyle = '#fff'; c.fillText(txt, (xx - tw / 2 + 5) * hr, (yy - (top ? 8 : -4)) * vr);
      }
    });
  }
}

/* ---------- Zyklus-Board ---------- */
let cyOpenIds = new Set();
function openCycle() { $('cyc').hidden = false; renderCycle(); cyEnsure().then(renderCycle).catch(renderCycle); }
function gauge(s) {
  const cx = 150, cy = 132, r = 108, pt = (v, rr = r) => { const a = Math.PI * (1 - v / 100); return [cx + rr * Math.cos(a), cy - rr * Math.sin(a)]; };
  let segs = ''; for (let v = 0; v < 100; v += 2) { const [x1, y1] = pt(v), [x2, y2] = pt(v + 2); segs += `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${cyColor(v + 1)}" stroke-width="16"/>`; }
  const [nx, ny] = pt(s, r - 26);
  return `<svg viewBox="0 0 300 150" style="width:100%;max-width:320px;display:block;margin:0 auto">${segs}<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="7" fill="var(--ink)"/>
    <text x="22" y="148" font-size="12" fill="var(--dim)">Boden</text><text x="278" y="148" font-size="12" fill="var(--dim)" text-anchor="end">Top</text></svg>`;
}
function renderCycle() {
  const el = $('cycBody'); if (!el || $('cyc').hidden) return;
  if (!CY.model) { el.innerHTML = `<div class="empty">${CY.err ? esc(CY.err) : 'Lade Kurshistorie, On-Chain-Werte und Stimmung …'}</div>`; return; }
  const m = CY.model, s = m.score[m.last], z = cyZone(s), wkAgo = m.score[Math.max(0, m.last - 7)];
  const grp = { chain: 'On-Chain-Bewertung', ma: 'Gleitende Durchschnitte und Modelle', sent: 'Stimmung und Derivate' };
  // was den Score zuletzt am stärksten bewegt hat (7 Tage)
  const mov = m.ind.filter(o => o.scoreAt && o.score != null).map(o => ({ o, d: o.score - (o.scoreAt(Math.max(0, m.last - 7)) ?? o.score) })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 3);
  const row = o => {
    const sc = o.score, open = cyOpenIds.has(o.id);
    return `<div class="cyrow"><div class="cyh"><b>${esc(o.name)}</b><span class="num">${o.value == null ? '–' : esc(o.fmt(o.value))}</span></div>
      <div class="cybar"><i style="left:calc(${sc == null ? 50 : sc}% - 2px);background:${sc == null ? 'var(--dim)' : cyColor(sc)}"></i></div>
      <div class="cyth"><span>Boden ${esc(o.loT)}</span><span>${sc == null ? '' : 'Score ' + fmt(sc, 0)}</span><span>Top ${esc(o.hiT)}</span></div>
      ${o.extra && o.extra() ? `<div class="cyex">${esc(o.extra())}</div>` : ''}
      <button class="cymore" data-cyi="${o.id}">${open ? 'Weniger' : 'Was bedeutet das?'}</button>${open ? `<p class="cyinfo">${esc(o.info)}</p>` : ''}</div>`;
  };
  el.innerHTML = `<div class="cytop">${gauge(s)}<div class="cyscore num" style="color:${cyColor(s)}">${fmt(s, 0)}</div><div class="cyzone" style="color:${cyColor(s)}">${esc(z[1])}</div><div class="cyzt">${esc(z[2])}</div>
      <div class="cykpi"><div><span>Vor 7 Tagen</span><b class="num">${wkAgo == null ? '–' : fmt(wkAgo, 0)}</b></div><div><span>Veränderung</span><b class="num" style="color:${wkAgo == null ? 'inherit' : s - wkAgo <= 0 ? 'var(--up)' : 'var(--down)'}">${wkAgo == null ? '–' : (s - wkAgo >= 0 ? '+' : '') + fmt(s - wkAgo, 1)}</b></div><div><span>Indikatoren</span><b class="num">${m.cnt[m.last]}</b></div></div></div>
    ${mov.length ? `<div class="hsec">Das bewegt den Score (7 Tage)</div>${mov.map(({ o, d }) => `<div class="alrow"><span class="t">${esc(o.name)}<small>${esc(o.fmt(o.value))}</small></span><b class="num" style="color:${d <= 0 ? 'var(--up)' : 'var(--down)'}">${d >= 0 ? '+' : ''}${fmt(d, 1)} ${d <= 0 ? '→ Boden' : '→ Top'}</b></div>`).join('')}` : ''}
    ${Object.entries(grp).map(([g, t]) => { const list = m.ind.filter(o => o.g === g); return list.length ? `<div class="hsec">${t}</div>${list.map(row).join('')}` : ''; }).join('')}
    <div class="hsec">Zyklus-Timing und Markt</div>${m.info.map(o => `<div class="alrow"><span class="t">${esc(o.name)}${o.phase ? ` <b style="color:var(--acc)">· ${esc(o.phase)}</b>` : ''}<small>${esc(o.sub)}</small></span><b class="num">${esc(o.value)}</b></div>`).join('')}
    <div class="hsec">Benachrichtigung</div><div class="irow"><label class="t" for="cyAl">Alarm, wenn der Score die Boden-Zone (unter 20) oder Top-Zone (ab 80) erreicht</label><input type="checkbox" class="cb" id="cyAl" ${S.cfg.cycAlert ? 'checked' : ''}></div>
    <div class="ver" style="padding:12px 16px 4px;line-height:1.5">Score = Mittelwert aller Indikatoren; je Indikator 0 an der historischen Boden-Schwelle und 100 an der Top-Schwelle. Kurs-Historie: ${esc(m.P.src || '–')} und Binance · On-Chain: BGeometrics (einmal täglich) · Fear & Greed: alternative.me · Derivate: Binance.
      ${CY.errors && CY.errors.length ? '<br>' + CY.errors.map(esc).join('<br>') : ''}<br>Frühere Zyklen sind keine Garantie – die Tops wurden von Zyklus zu Zyklus flacher. Keine Anlageberatung.</div>
    <div class="sfoot"><button class="left" id="cyRefresh">Aktualisieren</button><button class="ok" id="cyAdd">Score und Linien in den Chart</button></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-cyi]'); if (b) { const id = b.dataset.cyi; if (cyOpenIds.has(id)) cyOpenIds.delete(id); else cyOpenIds.add(id); renderCycle(); return; }
  if (e.target.id === 'cyRefresh') { ['price', 'fng', 'deriv'].forEach(k => { try { localStorage.removeItem('cw.cy.' + k); } catch (x) {} }); CY.model = null; // On-Chain bleibt zwischengespeichert (15 Abrufe/Tag)
    renderCycle(); cyEnsure(true).then(() => { renderCycle(); if (B.length) build(); }).catch(renderCycle); return; }
  if (e.target.id === 'cyAdd') {
    if (!cyBtc()) { S.sym = 'BTCUSDT'; store.set('sym', S.sym); }
    for (const t of ['CYL', 'CYS']) if (!S.inds.some(x => x.t === t)) S.inds.push(mkInd(t));
    saveInds(); $('cyc').hidden = true;
    if (S.sym !== 'BTCUSDT' && !cyBtc()) load(); else if (!B.length || split(S.sym)[0] !== 'BTC') load(); else build();
    toast('Zyklus-Linien und Zyklus-Score hinzugefügt', ' Am besten im Tages- oder Wochenchart ansehen.');
  }
});
document.addEventListener('change', e => { if (e.target.id === 'cyAl') { S.cfg.cycAlert = e.target.checked; saveCfg(); if (e.target.checked && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); cyAlertCheck(); } });

function cyNotify(title, body) {
  toast(title, ' ' + body, '#ff9800');
  try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {}
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      if (navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(r => r ? r.showNotification(title, { body, icon: 'icons/icon-192.png' }) : new Notification(title, { body })).catch(() => {});
      else new Notification(title, { body });
    }
  } catch (e) {}
}
/* Alarm beim Wechsel in die Boden- oder Top-Zone (geprüft beim Öffnen und alle 6 Stunden) */
function cyAlertCheck() {
  if (!S.cfg.cycAlert || !CY.model) return;
  const s = CY.model.score[CY.model.last]; if (s == null) return;
  const zone = s < 20 ? 'bottom' : s >= 80 ? 'top' : 'mid', last = store.get('cyZone', 'mid');
  if (zone !== last) {
    store.set('cyZone', zone);
    if (zone !== 'mid') cyNotify(zone === 'bottom' ? 'Bitcoin-Zyklus: Boden-Zone erreicht' : 'Bitcoin-Zyklus: Top-Zone erreicht', `Zyklus-Score ${fmt(s, 0)} – ${cyZone(s)[2]}`);
  }
}
setInterval(() => { if (S.cfg.cycAlert) { CY.model = null; cyEnsure(true).then(renderCycle).catch(() => {}); } }, 6 * CY_H);
if (S.cfg.cycAlert) setTimeout(() => cyEnsure().catch(() => {}), 4000);
