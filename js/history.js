/* BTC/USD historical daily OHLCV from Bitstamp. USD is a proxy for BTC/USDT
   before Binance's first candle, never a replacement for Binance data. */
const HIST_DAY = 864e5, HIST_START = Date.UTC(2011,7,18);
const HIST_SOURCE = 'Bitstamp BTC/USD';
const histEligible = (sym, tf) => sym === 'BTCUSDT' && ['1d','3d','1w','1M'].includes(tf);
const histCache = new Map();
async function histPage(end, days) {
  const u = new URL('https://www.bitstamp.net/api/v2/ohlc/btcusd/');
  u.search = new URLSearchParams({step:'86400', limit:String(days), end:String(Math.floor((end-1)/1000)), exclude_current_candle:'true'});
  const j = await getJSON(u.href, 12000);
  if (!Array.isArray(j?.data?.ohlc)) throw new Error('Bitstamp: ungültige Daten');
  const start = end-days*HIST_DAY;
  return j.data.ohlc.flatMap(r => {
    const t = Number(r.timestamp)*1000, o = Number(r.open), h = Number(r.high), l = Number(r.low), c = Number(r.close), v = Number(r.volume);
    if (!Number.isSafeInteger(t) || t%HIST_DAY || t<start || t>=end || t<HIST_START ||
        ![o,h,l,c,v].every(Number.isFinite) || Math.min(o,h,l,c)<=0 || v<0 || h<Math.max(o,c,l) || l>Math.min(o,c)) return [];
    return [{t,o,h,l,c,v}];
  });
}
async function histDaily(cutoff) {
  const end = Math.floor(cutoff/HIST_DAY)*HIST_DAY;
  if (end<=HIST_START) return [];
  if (histCache.has(end)) return histCache.get(end);
  const task = (async () => {
    const pages = [];
    for(let e=end;e>HIST_START;) {
      const n=Math.min(1000,Math.ceil((e-HIST_START)/HIST_DAY));
      pages.push(histPage(e,n)); e-=n*HIST_DAY;
    }
    const result = await Promise.all(pages);
    const rows = [...new Map(result.flat().map(r=>[r.t,r])).values()].sort((a,b)=>a.t-b.t);
    if (!rows.length || rows.at(-1).t < end-7*HIST_DAY || rows[0].t > HIST_START+90*HIST_DAY ||
        rows.length < 0.9*(end-rows[0].t)/HIST_DAY) throw new Error('Bitstamp: unvollständige Historie');
    return rows;
  })();
  histCache.set(end,task);
  try { return await task; } catch(e) { histCache.delete(end); throw e; }
}
function histAggregate(rows, tf, cutoff) {
  const bins = new Map();
  for (const r of rows) {
    if(r.t>=cutoff) continue;
    const d = new Date(r.t);
    const step = tf==='3d'?3*HIST_DAY:tf==='1w'?7*HIST_DAY:HIST_DAY;
    const t = tf==='1M'?Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1):cutoff+Math.floor((r.t-cutoff)/step)*step;
    if(t>=cutoff) continue;
    const b=bins.get(t);
    if(b) { b.high=Math.max(b.high,r.h); b.low=Math.min(b.low,r.l); b.close=r.c; b.volume+=r.v; }
    else bins.set(t,{...mkBar(t,r.o,r.h,r.l,r.c,r.v,tf),historySource:HIST_SOURCE});
  }
  return [...bins.values()].sort((a,b)=>a.t0-b.t0);
}
// Continue only once Binance has returned its last/oldest page. Daily, weekly,
// monthly and 3-day bins align to the earliest Binance candle boundary.
async function mainKlines(sym, tf, endTime) {
  const bars = await klines(sym,tf,endTime);
  if(isEquity(sym))return {bars,done:true};
  if(bars.length>=1000 || !histEligible(sym,tf)) return {bars,done:bars.length<1000};
  const cutoff=bars[0]?.t0 ?? (endTime == null ? null : endTime+1);
  if(cutoff==null || cutoff<=HIST_START) return {bars,done:true};
  try {
    const older=histAggregate(await histDaily(cutoff),tf,cutoff);
    return {bars:older.concat(bars),done:true};
  } catch(e) {
    // Keep valid Binance data and allow a retry on another scroll.
    return {bars,done:false,historyError:true};
  }
}
