/* Chartwerk – P2V Percentile (Tagesdaten-Näherung nach Plan C, keine Originalserie).
   Quelle: Coin Metrics Community, BTC PriceUSD (UTC-Tagesabschluss).
   Die Daten und Parameter werden nicht aus künftigen Schlusskursen kalibriert. */
const P2V_DAY = 864e5, P2V_GENESIS = Date.UTC(2009, 0, 3), P2V_RANK_START = Date.UTC(2011, 6, 1);
const P2V = { rows: null, at: 0, pending: null, attempted: 0, err: false, initialized: false, models: new Map() };
const p2vLower = (a, v) => { let l = 0, r = a.length; while (l < r) { const m = (l + r) >>> 1; if (a[m] < v) l = m + 1; else r = m; } return l; };
function p2vNormalize(rows, now = Date.now()) {
  const clean = new Map();
  for (const r of rows || []) {
    const t = +r.t, p = +r.p;
    if (Number.isFinite(t) && t % P2V_DAY === 0 && t >= Date.UTC(2010, 6, 1) && t <= now && Number.isFinite(p) && p > 0) clean.set(t, p);
  }
  return [...clean].sort((a,b) => a[0]-b[0]).map(([t,p]) => ({t,p}));
}
function p2vValid(rows) {
  return rows.length >= 1000 && rows[0].t <= Date.UTC(2011, 0, 1) &&
    rows.length >= 0.9 * ((rows.at(-1).t - rows[0].t) / P2V_DAY + 1);
}
// V = [m * ln(P/A) + ln(P/ATH)] / sigma. A: arithmetischer
// Durchschnitt der verfügbaren Tageskurse im zurückliegenden halben
// Bitcoin-Alter (Kalenderzeit); ATH: größter bisheriger Tagesabschluss.
// sigma: 365-Tage-StdAbw der täglichen Logrenditen, exponentiell
// geglättete Varianz (730 Tage Halbwertszeit), Parameter einstellbar.
// Rang: Anteil strikt niedrigerer bisheriger V-Werte seit Juli 2011.
// Mind. 30 frühere Rangwerte, >= 90% beobachtete Tagesrenditen im Fenster.
function p2vCompute(rows, p) {
  const m = Math.max(0.1, Math.min(10, Number(p.m) || 1));
  const n = Math.max(30, Math.min(730, Math.round(Number(p.n) || 365)));
  const hl = Math.max(30, Math.min(1460, Math.round(Number(p.hl) || 730)));
  const rank = [], res = [], returns = [];
  let ath = 0, sum = 0, a = 0, rs = 0, sq = 0, r0 = 0, variance = null, vt = 0;
  for (let i=0; i<rows.length; i++) {
    const {t, p: price} = rows[i]; ath = Math.max(ath, price); sum += price;
    const start = t - (t - P2V_GENESIS) / 2;
    while (a < i && rows[a].t < start) sum -= rows[a++].p;
    const avg = sum / (i-a+1);
    if (i && t - rows[i-1].t === P2V_DAY) {
      const r = Math.log(price / rows[i-1].p);
      returns.push({t, r}); rs += r; sq += r*r;
    }
    while (r0 < returns.length && returns[r0].t <= t-n*P2V_DAY) {
      const r = returns[r0++].r; rs -= r; sq -= r*r;
    }
    const count = returns.length-r0;
    let value = null;
    if (t-rows[0].t >= n*P2V_DAY && count >= Math.ceil(n*0.9)) {
      const v = Math.max(0, sq/count-(rs/count)**2);
      const decay = variance == null ? 0 : Math.exp(-Math.LN2*(t-vt)/P2V_DAY/hl);
      variance = variance == null ? v : decay*variance+(1-decay)*v; vt = t;
      if (t >= P2V_RANK_START && variance > 1e-14) {
        const score = (m*Math.log(price/avg)+Math.log(price/ath))/Math.sqrt(variance);
        const j = p2vLower(rank, score);
        if (rank.length >= 30) value = 100*j/rank.length;
        rank.splice(j,0,score);
      }
    }
    res.push({t, value});
  }
  return res;
}
const p2vBtc = () => typeof S !== 'undefined' && split(S.sym)[0] === 'BTC' && ['USD','USDT','USDC','FDUSD','EUR'].includes(split(S.sym)[1]);
function p2vInstall(rows, at) { P2V.rows=rows; P2V.at=at; P2V.models.clear(); }
async function p2vFetch() {
  const origin='https://community-api.coinmetrics.io';
  let url=origin+'/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2010-07-01&page_size=10000';
  const rows=[];
  for (let i=0; url && i<12; i++) {
    const u=new URL(url,origin);
    if (![origin,'https://api.coinmetrics.io'].includes(u.origin) || u.pathname!=='/v4/timeseries/asset-metrics') throw new Error('Datenquelle');
    const page=await getJSON(u.href,20000);
    if (!Array.isArray(page.data)) throw new Error('Format');
    for (const item of page.data) {
      if (item.asset !== 'btc' || item.PriceUSD == null) continue;
      // PriceUSD is labeled with the UTC day; only available at its end.
      rows.push({t: Date.parse(item.time)+P2V_DAY, p: +item.PriceUSD});
    }
    url=page.next_page_url || null;
  }
  if (url) throw new Error('Unvollständige Historie');
  const clean=p2vNormalize(rows);
  if (!p2vValid(clean)) throw new Error('Historie zu kurz oder lückenhaft');
  return clean;
}
function p2vEnsure() {
  if (!P2V.initialized) {
    P2V.initialized=true;
    const c=store.get('p2v.daily.v1',null);
    if (c && Array.isArray(c.rows)) { const r=p2vNormalize(c.rows); if (p2vValid(r)) p2vInstall(r,Math.min(Date.now(), Number(c.at)||0)); }
  }
  const now=Date.now();
  if (P2V.pending || (P2V.rows && now-P2V.at < 6*3600e3) || (P2V.attempted && now-P2V.attempted < 120e3)) return;
  P2V.attempted=now; P2V.err=false;
  P2V.pending=p2vFetch().then(rows=>{
    p2vInstall(rows,Date.now()); store.set('p2v.daily.v1',{at:P2V.at,rows});
  }).catch(()=>{P2V.err=true;}).finally(()=>{
    P2V.pending=null;
    if (typeof chart!=='undefined' && chart && p2vBtc() && S.inds.some(x=>x.t==='P2V'||['MAYER','MAYERP','BPT','BPTP','BOTTOM'].includes(x.t))) setAll();
  });
}
function p2vBarEnd(bar,tf,now) {
  const d=new Date(bar.t0);
  const end=tf==='1M' ? Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1) : bar.t0+TF(tf)[4];
  return Math.min(end,now);
}
function p2vCalc(bars,p) {
  const l=Array(bars.length).fill(null), stamps=Array(bars.length).fill(null);
  if (!p2vBtc() || !bars.length) return {l,stamps};
  p2vEnsure();
  if (!P2V.rows) return {l,stamps};
  const key=[p.m,p.n,p.hl].join('/');
  let model=P2V.models.get(key);
  if (!model) {
    model=p2vCompute(P2V.rows,p);
    if (P2V.models.size>=12) P2V.models.clear();
    P2V.models.set(key,model);
  }
  const now=Date.now();
  for (let i=0;i<bars.length;i++) {
    const t=p2vBarEnd(bars[i],S.tf,now);
    let lo=0, hi=model.length;
    while (lo<hi) {const mid=(lo+hi)>>>1; if (model[mid].t<=t) lo=mid+1; else hi=mid;}
    const r=model[lo-1];
    // No silent carry-forward over a missing market-data period.
    if (r && t-r.t<3*P2V_DAY && r.value!=null) {l[i]=r.value;stamps[i]=r.t;}
  }
  return {l,stamps};
}
function p2vVals(x,i) {
  if (!p2vBtc()) return '<span>nur für BTC</span>';
  if (!P2V.rows) return '<span>'+(P2V.err?'Tagesdaten nicht erreichbar':'lädt BTC/USD-Tagesdaten …')+'</span>';
  const v=x.R?.l?.[i], t=x.R?.stamps?.[i];
  if (v==null) return '<span>keine gültigen Tagesdaten</span>';
  const current=i===B.length-1, stale=current&&Date.now()-t>2*P2V_DAY;
  const date=new Date(t-P2V_DAY).toISOString().slice(0,10);
  const color=v<=5?x.c.lower:v>=95?x.c.upper:x.c.l;
  return '<span style="color:'+esc(color)+'" title="Coin Metrics · UTC-Tagesabschluss '+date+' · Tagesdaten-Näherung">'+fmt(v,3)+' %</span>'+(stale?' <span>Stand '+date+'</span>':'');
}
