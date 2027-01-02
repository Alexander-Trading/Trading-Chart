/* Chartwerk – Kern: Zustand, Daten, Chart, Indikatoren, Legende. Kurse: Binance öffentliche Marktdaten. Charts: TradingView Lightweight Charts (Apache 2.0). */
const LC = window.LightweightCharts;
const VERSION = '2027-01-02.9';
const HALVING_TEMPLATE_ID = 'bitcoin-halving-p2v-v1';
const HALVING_ESTIMATE = Date.UTC(2028,3,13);
const isEquity = s => typeof s === 'string' && /^(XETRA[A-Z]{2}[A-Z0-9]{10}|INDEX(?:DAX|MDAX|SDAX)|EQ[A-Z0-9]{1,8}_[A-Z0-9_.-]{1,24})$/.test(s);
const API = ['https://data-api.binance.vision', 'https://api.binance.com'];
const WSS = ['wss://data-stream.binance.vision', 'wss://stream.binance.com:9443'];
// [Binance-Intervall, Kurzname, Langname, Gruppe, Dauer in ms]
const TFS = [
  ['1m', '1m', '1 Minute', 'Minuten', 6e4], ['3m', '3m', '3 Minuten', 'Minuten', 18e4], ['5m', '5m', '5 Minuten', 'Minuten', 3e5],
  ['15m', '15m', '15 Minuten', 'Minuten', 9e5], ['30m', '30m', '30 Minuten', 'Minuten', 18e5],
  ['1h', '1h', '1 Stunde', 'Stunden', 36e5], ['2h', '2h', '2 Stunden', 'Stunden', 72e5], ['4h', '4h', '4 Stunden', 'Stunden', 144e5],
  ['6h', '6h', '6 Stunden', 'Stunden', 216e5], ['8h', '8h', '8 Stunden', 'Stunden', 288e5], ['12h', '12h', '12 Stunden', 'Stunden', 432e5],
  ['1d', '1T', '1 Tag', 'Tage', 864e5], ['3d', '3T', '3 Tage', 'Tage', 2592e5], ['1w', '1W', '1 Woche', 'Tage', 6048e5], ['1M', '1M', '1 Monat', 'Tage', 2629746e3]
];
const TF = k => TFS.find(t => t[0] === k) || TFS[5];
// Zeiträume wie bei TradingView: [Kürzel, Name, passende Zeiteinheit, Tage (−1 = seit Jahresbeginn, 0 = alles)]
const RANGES = [['1T', '1 Tag', '5m', 1], ['5T', '5 Tage', '15m', 5], ['1M', '1 Monat', '1h', 30], ['3M', '3 Monate', '4h', 91], ['6M', '6 Monate', '12h', 182], ['YTD', 'Seit Jahresbeginn', '1d', -1], ['1J', '1 Jahr', '1d', 365], ['5J', '5 Jahre', '1w', 1826], ['Alle', 'Gesamte Historie', '1M', 0]];
const CTYPES = [
  ['candles', 'Kerzen', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 3v4M7 15v6M17 3v6M17 17v4"/><rect x="4.5" y="7" width="5" height="8" rx="1"/><rect x="14.5" y="9" width="5" height="8" rx="1" fill="currentColor"/></svg>'],
  ['hollow', 'Hohle Kerzen', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 3v4M7 15v6M17 3v6M17 17v4"/><rect x="4.5" y="7" width="5" height="8" rx="1"/><rect x="14.5" y="9" width="5" height="8" rx="1"/></svg>'],
  ['bars', 'Balken', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M7 4v16M4 8h3M7 15h3M17 4v16M14 12h3M17 7h3"/></svg>'],
  ['ha', 'Heikin Ashi', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 3v18M17 3v18"/><rect x="4.5" y="6" width="5" height="10" rx="1" fill="currentColor"/><rect x="14.5" y="8" width="5" height="9" rx="1"/></svg>'],
  ['line', 'Linie', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l5-6 4 3 8-9"/></svg>'],
  ['step', 'Stufenlinie', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 18h4v-6h5v3h4V7h5"/></svg>'],
  ['area', 'Fläche', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 17l5-6 4 3 8-9v16H3z" fill="currentColor" fill-opacity=".25"/><path d="M3 17l5-6 4 3 8-9"/></svg>'],
  ['baseline', 'Basislinie', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 12h18" stroke-dasharray="2 2"/><path d="M3 15l4-6 4 2 4 5 6-9"/></svg>']
];
const QUOTES = ['USDT', 'USDC', 'FDUSD', 'EUR', 'BTC', 'ETH', 'BNB', 'TRY', 'BRL', 'JPY'];
const FILTERS = ['Alle', 'USDT', 'USDC', 'EUR', 'BTC'];
const MAX_BARS = 20000;
const CAT = CWI.CAT;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
/* Each page is bound to one template for its entire lifetime. In-flight data
   requests and pagehide writes can never target the newly selected template. */
const CW_EMBED=(()=>{try{const q=new URLSearchParams(location.search),i=q.get('cwPane'),template=q.get('cwTemplate');if(parent!==window&&parent.location.origin===location.origin&&/^[0-4]$/.test(i||'')&&/^[a-z0-9-]{1,80}$/.test(template||'')){document.documentElement.dataset.cwEmbed='true';return {slot:i,template};}}catch{}return null;})();
const CT = (() => {
  const registryKey = 'cw.chartTemplatesV1', prefix = 'cw.chartTemplate.';
  const keys = new Set('sym tf inds draw ctype scale favs coll magnet lockDraw hideDraw cfg lowerPanesCollapsed chartViews paneStretch workspaceCfg workspaces workspaceActive workspaceAuto sideClosed sideWidth stayDraw favBar favPos selPos lines paneStates'.split(' '));
  const read = (key, fallback) => { try { const raw=localStorage.getItem(key); return raw===null ? fallback : JSON.parse(raw); } catch { return fallback; } };
  const put=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
  const registry = () => {
    const raw=read(registryKey,null);
    const list=Array.isArray(raw?.list)?raw.list.filter(x=>x&&typeof x.name==='string'&&typeof x.id==='string'&&/^[a-z0-9-]{1,80}$/.test(x.id)):[];
    const unique=[...new Map(list.map(x=>[x.id,x])).values()];
    // V1 stored the original layout directly in cw.* and always reinserted
    // "standard". V2 keeps that backing store but treats it like any other
    // entry. Never resurrect it after an explicit deletion.
    if(raw?.version!==2){
      const legacy=unique.find(x=>x.id==='standard');
      if(!legacy)unique.unshift({id:'standard',name:'Meine Vorlage'});
      else if(legacy.name==='Standard')legacy.name='Meine Vorlage';
    }
    const available=unique.filter(x=>x.id==='standard'||read(prefix+x.id,null));
    // Recovery only if the entire registry is missing or unusable.
    if(!available.length){
      if(!unique.some(x=>x.id==='standard'))unique.unshift({id:'standard',name:'Meine Vorlage'});
      available.push(unique.find(x=>x.id==='standard'));
    }
    return {version:2,active:available.some(x=>x.id===raw?.active)?raw.active:available[0].id,list:unique};
  };
  // Provision the requested independent template once per device. Never
  // select it automatically, overwrite edits, or recreate it after deletion.
  function halvingLines(){
    const dates=[Date.UTC(2012,10,28),Date.UTC(2016,6,9),Date.UTC(2020,4,11),Date.UTC(2024,3,20),HALVING_ESTIMATE];
    return dates.flatMap((t,i)=>[0,150,500,550].map((days,j)=>{
      const c=days===0?'#089981':'#f23645';
      const label=days===0?'Halving':days+' Tage nach Halving';
      return {id:10000+i*4+j,k:'vline',pts:[{t:t+days*864e5,p:1}],c,tc:c,w:2,fs:11,
        text:label+(i===4?' (geschätzt)':''),tal:'c',tpos:j===3?'bot':'top',labelFraction:[0.24,0.50,0.76,0.35][j],ls:i===4?2:0,axis:false,lock:true};
    }));
  }
  function seedHalvingTemplate(){
    const marker='cw.halvingTemplateInstalledV1', id=HALVING_TEMPLATE_ID;
    if(CW_EMBED || read(marker,false))return;
    const r=registry();
    if(r.list.some(x=>x.id===id)){put(marker,true);return;}
    if(r.list.length>=50)return;
    const lines=halvingLines();
    const state={sym:'BTCUSDT',tf:'1w',ctype:'candles',scale:'log',inds:[{t:'P2V',w:2,hide:false}],
      draw:{BTCUSDT:lines},coll:false,lowerPanesCollapsed:false,chartViews:{},workspaceCfg:{count:1},
      workspaces:[],workspaceActive:null,workspaceAuto:false,hideDraw:false,lockDraw:false};
    put(prefix+id,state);
    try{r.list.push({id,name:'Halving-Top'});put(registryKey,r);}
    catch(e){localStorage.removeItem(prefix+id);throw e;}
    put(marker,true);
  }
  try{seedHalvingTemplate();}catch(e){console.warn('Halving-Vorlage konnte nicht angelegt werden',e);}
  // Repair only the existing Halving-Top preset once. Preserve all user edits
  // and other saved templates. Never resurrect an intentionally deleted preset.
  function repairHalvingTemplate(){
    const marker='cw.halvingTemplateRepairedV2',id=HALVING_TEMPLATE_ID;
    if(CW_EMBED||read(marker,false))return;
    const state=read(prefix+id,null);
    if(state&&registry().list.some(x=>x.id===id)){
      const old=Array.isArray(state.draw?.BTCUSDT)?state.draw.BTCUSDT:[];
      for(const line of halvingLines()){
        const match=old.find(x=>x.k==='vline'&&(x.id===line.id||x.pts?.[0]?.t===line.pts[0].t));
        if(!match)old.push(line);
        else if(match.id===line.id&&match.labelFraction==null)match.labelFraction=line.labelFraction;
      }
      state.draw={...state.draw,BTCUSDT:old};
      // Discard only the problematic weekly viewport so the full cycle is
      // fitted again, including the estimated dates. No other zoom is touched.
      if(state.chartViews)delete state.chartViews['BTCUSDT|1w'];
      put(prefix+id,state);
    }
    put(marker,true);
  }
  try{repairHalvingTemplate();}catch(e){console.warn('Halving-Übersicht konnte nicht repariert werden',e);}
  // Upgrade existing presets once, without changing dates, drawings, zoom or
  // an intentional unlock made after this upgrade.
  function lockHalvingTemplate(){
    const marker='cw.halvingTemplateLockedV3',id=HALVING_TEMPLATE_ID;
    if(CW_EMBED||read(marker,false))return;
    const state=read(prefix+id,null);
    if(state&&registry().list.some(x=>x.id===id)&&Array.isArray(state.draw?.BTCUSDT)){
      const canonical=halvingLines();
      let changed=false;
      for(const d of state.draw.BTCUSDT){
        if(d?.k==='vline'&&canonical.some(l=>l.id===d.id||l.pts[0].t===d.pts?.[0]?.t)&&d.lock!==true){
          d.lock=true;changed=true;
        }
      }
      if(changed)put(prefix+id,state);
    }
    put(marker,true);
  }
  try{lockHalvingTemplate();}catch(e){console.warn('Halving-Linien konnten nicht gesperrt werden',e);}
  const initial=registry(), active=CW_EMBED?.template||initial.active;
  try{if(read(registryKey,null)?.version!==2)put(registryKey,initial);}catch{}
  let failed=new Map(), warning=false;
  const warn=()=>{if(warning)return;warning=true;setTimeout(()=>{warning=false;if(typeof toast==='function')toast('Speicherfehler','Vorlage konnte nicht vollständig gespeichert werden. Bitte Speicher freigeben.');},0);};
  function rootGet(k,d){if(active==='standard'||!keys.has(k))return read('cw.'+k,d);const state=read(prefix+active,null);return state&&Object.hasOwn(state,k)?state[k]:d;}
  function rootSet(k,v){
    try{
      if(!keys.has(k))put('cw.'+k,v);
      else if(active==='standard'){
        const raw=read(registryKey,null);
        if(raw?.version===2&&!raw.list?.some(x=>x.id===active))throw Error('Vorlage nicht mehr vorhanden.');
        put('cw.'+k,v);
      }else{const state=read(prefix+active,null);if(!state)throw Error('Vorlage nicht mehr vorhanden.');state[k]=v;put(prefix+active,state);}
      failed.delete(k);return true;
    }catch{if(keys.has(k))failed.set(k,v);warn();return false;}
  }
  function get(k,d){if(!CW_EMBED||!keys.has(k))return rootGet(k,d);const pane=rootGet('paneStates',{})[CW_EMBED.slot];return pane&&Object.hasOwn(pane,k)?pane[k]:d;}
  function set(k,v){if(!CW_EMBED||!keys.has(k))return rootSet(k,v);if(k==='paneStates'||k==='lines')return false;const panes=rootGet('paneStates',{});if(!panes[CW_EMBED.slot])return false;panes[CW_EMBED.slot][k]=v;return rootSet('paneStates',panes);}
  function ensure(){if(failed.size)throw Error('Nicht alle Änderungen konnten gespeichert werden. Bitte zuerst Speicher freigeben und erneut Speichern drücken.');}
  function snapshot(strict=true){if(strict)ensure();const state={};for(const k of keys){if(k==='lines')continue;const v=failed.has(k)?failed.get(k):get(k,undefined);if(v!==undefined)state[k]=v;}return state;}
  // Explicit Save also writes the complete in-memory chart snapshot, not
  // merely a confirmation toast. Non-legacy profiles use one atomic write.
  function saveAll(state){
    if(!registry().list.some(x=>x.id===active))throw Error('Vorlage nicht mehr vorhanden.');
    if(active==='standard'){
      for(const [k,v] of Object.entries(state))if(keys.has(k))set(k,v);
      ensure();
    }else{
      const previous=read(prefix+active,null);
      if(!previous)throw Error('Vorlage nicht mehr vorhanden.');
      try{put(prefix+active,{...previous,...Object.fromEntries(Object.entries(state).filter(([k])=>keys.has(k)))});failed.clear();}
      catch(e){for(const [k,v] of Object.entries(state))if(keys.has(k))failed.set(k,v);warn();throw e;}
    }
  }
  function name(n){n=String(n).trim().slice(0,60);if(!n)throw Error('Bitte einen Namen eingeben.');return n;}
  function create(n,state){ensure();const r=registry(),id=crypto.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    if(r.list.length>=50)throw Error('Maximal 50 Vorlagen.');
    const title=name(n);put(prefix+id,state);
    try{r.list.push({id,name:title});r.active=id;put(registryKey,r);}catch(e){localStorage.removeItem(prefix+id);throw e;}return id;
  }
  function select(id){ensure();const r=registry();if(!r.list.some(x=>x.id===id)||id!=='standard'&&!read(prefix+id,null))throw Error('Vorlage nicht gefunden.');r.active=id;put(registryKey,r);}
  function rename(id,n){const r=registry(),x=r.list.find(x=>x.id===id);if(!x)throw Error('Vorlage nicht gefunden.');x.name=name(n);put(registryKey,r);}
  function remove(id){
    ensure();const r=registry();
    if(!r.list.some(x=>x.id===id))throw Error('Vorlage nicht gefunden.');
    if(r.list.length<=1)throw Error('Erstelle zuerst eine weitere Vorlage.');
    const remaining=r.list.filter(x=>x.id!==id);
    const fallback=remaining.find(x=>x.id==='standard'||read(prefix+x.id,null));
    if(!fallback)throw Error('Keine andere verwendbare Vorlage vorhanden.');
    r.list=remaining;if(r.active===id)r.active=fallback.id;
    put(registryKey,r);
    if(id==='standard'){for(const k of keys)localStorage.removeItem('cw.'+k);}
    else localStorage.removeItem(prefix+id);
    return r.active;
  }
  return {active,registry,keys,get,set,snapshot,saveAll,create,select,rename,remove,ensure};
})();
const store = {get:CT.get,set:CT.set};

// Remove only the seven indicators retired in 2026-12-20.2, including
// references in older saved layouts. Preserve all remaining settings and drawings.
(() => {
  const retired = new Set(['MAYER','MAYERP','BPT','BPTP','MVRV','MVRVP','BOTTOM']);
  const clean = (arr, key) => Array.isArray(arr) ? arr.filter(x => !retired.has(key(x))) : arr;
  const inds = store.get('inds', null), next = clean(inds, x => x?.t);
  if (Array.isArray(inds) && next.length !== inds.length) store.set('inds', next);
  const favs = store.get('ifav', null), nextFavs = clean(favs, x => x);
  if (Array.isArray(favs) && nextFavs.length !== favs.length) store.set('ifav', nextFavs);
  const workspaces = store.get('workspaces', null);
  let changed = false;
  if (Array.isArray(workspaces)) {
    for (const w of workspaces) {
      const arr = w?.state?.inds, filtered = clean(arr, x => x?.t);
      if (Array.isArray(arr) && filtered.length !== arr.length) {
        w.state.inds = filtered; changed = true;
      }
    }
    if (changed) store.set('workspaces', workspaces);
  }
  try { localStorage.removeItem('cw.bottom.mvrv.v1'); } catch (e) {}
})();

/* ---------- Indikator-Instanzen ---------- */
let nextId = 1;
function mkInd(t, over = {}) {
  const C = CAT[t], o = { id: nextId++, t, p: {}, c: {}, w: 2, hide: false, off: {} };
  C.p.forEach(q => o.p[q[0]] = q[2]);
  C.c.forEach(([k, , d]) => o.c[k] = d);
  if (over.p) for (const q of C.p) if (over.p[q[0]] != null) o.p[q[0]] = over.p[q[0]];
  if (over.c) for (const [k] of C.c) if (over.c[k]) o.c[k] = over.c[k];
  if (over.off) o.off = Object.assign({}, over.off); else if (C.offDef) o.off = Object.assign({}, C.offDef);
  return o;
}
function loadInds() {
  const s = store.get('inds', null);
  if (Array.isArray(s)) return s.filter(x => x && CAT[x.t]).map(x => { const o = mkInd(x.t, x); o.w = [1, 2, 3, 4].includes(x.w) ? x.w : 2; o.hide = !!x.hide; return o; });
  return [mkInd('VOL'), mkInd('EMA', { p: { n: 20 } }), mkInd('SMA', { p: { n: 50 } }), mkInd('SMA', { p: { n: 200 }, c: { l: '#7e57c2' } }), mkInd('RSI')];
}
const saveInds = () => store.set('inds', S.inds.map(({ t, p, c, w, hide, off }) => ({ t, p, c, w, hide, off })));

/* ---------- Zustand ---------- */
const S = {
  sym: store.get('sym', 'BTCUSDT'), tf: store.get('tf', '1h'), inds: loadInds(),
  watch: store.get('watch', ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT']),
  draw: store.get('draw', {}), filter: store.get('filter', 'USDT'), ctype: store.get('ctype', 'candles'),
  scale: store.get('scale', 'normal'), favs: store.get('favs', ['15m', '1h', '4h', '1d']), coll: store.get('coll', false),
  magnet: store.get('magnet', false), lockDraw: store.get('lockDraw', false), hideDraw: store.get('hideDraw', false),
  ifav: store.get('ifav', ['RSI', 'MACD', 'BB', 'EMA']), alerts: store.get('alerts', []),
  cfg: Object.assign({ theme: 'dark', up: '#089981', dn: '#f23645', grid: false, cross: 0, countdown: true, utc: false, ohlc: true, canvasColor: '', gridVert: true, gridHorz: true, fontSize: 12, rightOffset: 8, priceLine: true, lastPrice: true, drawingPriceLabels: false, wick: true, borders: false }, store.get('cfg', {}))
};
if (!TFS.some(t => t[0] === S.tf)) S.tf = '1h';
if (!CTYPES.some(t => t[0] === S.ctype)) S.ctype = 'candles';
// Zeichnungen älterer Versionen ({a, b} bzw. Linienliste) in das neue Format bringen
(() => {
  const old = store.get('lines', null);
  if (old) { for (const [sym, arr] of Object.entries(old)) (arr || []).forEach(p => (S.draw[sym] = S.draw[sym] || []).push({ id: Math.random(), k: 'hline', pts: [{ t: 0, p }], c: '#2962ff' }));  }
  for (const arr of Object.values(S.draw)) for (const d of arr || []) if (!d.pts) { d.pts = [d.a]; if (d.b) d.pts.push(d.b); delete d.a; delete d.b; }
  if(store.set('draw', S.draw) && old && !CW_EMBED && CT.active==='standard')try{localStorage.removeItem('cw.lines');}catch{}
})();
const saveCfg = () => store.set('cfg', S.cfg);
if (!S.cfg.v2) { S.cfg.grid = false; S.cfg.v2 = true; saveCfg(); } // Gitterlinien standardmäßig aus (Wunsch: ohne Linien im Hintergrund)

/* ---------- Format ---------- */
let P = 2;
const nf = {};
function fmt(v, d = P) {
  if (v == null || !isFinite(v)) return '–';
  d = Math.max(0, Math.min(10, d));
  nf[d] = nf[d] || new Intl.NumberFormat('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
  return nf[d].format(v);
}
const cf = new Intl.NumberFormat('de-DE', { notation: 'compact', maximumFractionDigits: 2 });
const pf = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'always' });
function fmtN(v) { if (v == null || !isFinite(v)) return '–'; const a = Math.abs(v); return a >= 1e5 ? cf.format(v) : fmt(v, a >= 100 ? 2 : a >= 1 ? 3 : Math.min(8, P + 2)); }
function fmtBy(kind, v) { return kind === 'pct3' ? fmt(v, 3) : kind === 'pct' ? fmt(v, 2) : kind === 'num' ? fmtN(v) : kind === 'vol' ? (v == null ? '–' : cf.format(v)) : fmt(v); }
function guessDec(p) { return p >= 10 ? 2 : p >= 1 ? 4 : p >= 0.01 ? 5 : p >= 0.0001 ? 7 : 8; }
const META = store.get('meta', {});
function split(sym) {
  if(isEquity(sym))return [CWE.label(sym),CWE.unit(sym)];
  const m = META[sym]; if (m) return [m.b, m.q];
  for (const q of QUOTES) if (sym.endsWith(q) && sym.length > q.length) return [sym.slice(0, -q.length), q];
  return [sym, ''];
}
const COIN = { BTC: '#f7931a', ETH: '#627eea', SOL: '#9945ff', XRP: '#23292f', BNB: '#f3ba2f', DOGE: '#c2a633', ADA: '#0033ad', TRX: '#ff060a', AVAX: '#e84142', LINK: '#2a5ada', DOT: '#e6007a', LTC: '#345d9d', PEPE: '#3d9a3a', SHIB: '#ffa409', TON: '#0098ea', SUI: '#4da2ff' };
function coinColor(b) { if (COIN[b]) return COIN[b]; let h = 0; for (const ch of b) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsl(${h} 55% 45%)`; }
const COIN_NAME = {BTC:'Bitcoin',ETH:'Ethereum',SOL:'Solana',XRP:'XRP',BNB:'BNB',DOGE:'Dogecoin',ADA:'Cardano',TRX:'TRON',AVAX:'Avalanche',LINK:'Chainlink',DOT:'Polkadot',LTC:'Litecoin',PEPE:'Pepe',SHIB:'Shiba Inu',TON:'Toncoin',SUI:'Sui',BCH:'Bitcoin Cash',XLM:'Stellar',XMR:'Monero',UNI:'Uniswap',AAVE:'Aave'};
const coinGlyph = (b, cls = 'dot') => b === 'BTC' ? '₿' : b.slice(0, cls === 'logo' ? 1 : 2);
const coinDot = (b, cls = 'dot') => `<span class="${cls}" style="background:${coinColor(b)}">${esc(coinGlyph(b,cls))}</span>`;

/* ---------- Netzwerk ---------- */
let apiIdx = 0;
async function api(path) {
  let err;
  for (let i = 0; i < API.length; i++) {
    const j = (apiIdx + i) % API.length;
    try { const r = await fetch(API[j] + path, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); const d = await r.json(); apiIdx = j; return d; }
    catch (e) { err = e; }
  }
  throw err;
}
const tz = ms => S.cfg.utc ? 0 : -new Date(ms).getTimezoneOffset() * 60;
const intraday = () => !/[dwM]$/.test(S.tf);
const tfMs = () => TF(S.tf)[4];
function mkBar(t0, o, h, l, c, v, tf = S.tf) { return { t0, time: t0 / 1000 + (!/[dwM]$/.test(tf) ? tz(t0) : 0), open: +o, high: +h, low: +l, close: +c, volume: +v }; }
// Bei der Zeitumstellung fallen zwei Stunden auf dieselbe Ortszeit – Zeiten müssen aber streng steigen.
function fixTimes(arr, tf = S.tf) {
  for (let i = 0; i < arr.length; i++) {
    arr[i].time = arr[i].t0 / 1000 + (!/[dwM]$/.test(tf) ? tz(arr[i].t0) : 0);
    if (i && arr[i].time <= arr[i - 1].time) arr[i].time = arr[i - 1].time + 1;
  }
  return arr;
}
async function klines(sym, tf, endTime) {
  if(isEquity(sym))return CWE.bars(sym,tf,endTime);
  const d = await api(`/api/v3/klines?symbol=${sym}&interval=${tf}&limit=1000${endTime ? '&endTime=' + endTime : ''}`);
  return fixTimes(d.map(k => mkBar(k[0], k[1], k[2], k[3], k[4], k[5], tf)), tf);
}

/* ---------- Chart ---------- */
let lowerPanesCollapsed = store.get('lowerPanesCollapsed', false) === true, lowerPaneSizes = null;
// The new interface is the only mode. Migrate just this preference; leave all chart/user storage untouched.
const studioMode = 'pro';
if (store.get('studioMode') !== 'pro') store.set('studioMode', 'pro');
let viewReady = false, viewTimer, viewOwner = '';
const viewKey = () => S.sym + '|' + S.tf;
function savePaneStretch() {
  if(chart && !lowerPanesCollapsed && chart.panes().length>1) {
    const factors=chart.panes().map(p=>p.getStretchFactor());
    if(factors.every(f=>Number.isFinite(f)&&f>0))store.set('paneStretch',factors);
  }
}
function saveView() {
  savePaneStretch();
  clearTimeout(viewTimer);
  if (!viewReady || !chart || !B.length || loadingMore || viewOwner !== viewKey()) return;
  const r = chart.timeScale().getVisibleLogicalRange();
  if (!r || !Number.isFinite(r.from) || !Number.isFinite(r.to) || r.to <= r.from) return;
  const saved = store.get('chartViews', {}) || {};
  const anchor = B.length - 1;
  saved[viewKey()] = { anchor:B[anchor].t0, from:r.from-anchor, to:r.to-anchor, updated:Date.now() };
  const entries = Object.entries(saved).sort((a,b)=>(b[1]?.updated||0)-(a[1]?.updated||0)).slice(0,40);
  store.set('chartViews', Object.fromEntries(entries));
}
function restoreView() {
  const v = store.get('chartViews', {})?.[viewKey()];
  if (!v || !B.length || !Number.isFinite(v.from) || !Number.isFinite(v.to) || v.to<=v.from) return false;
  const i = B.findIndex(b=>b.t0===v.anchor);
  if (i<0 || i+v.from<0 || i+v.to<0 || i+v.from>=B.length) return false;
  chart.timeScale().setVisibleLogicalRange({from:i+v.from,to:i+v.to});
  return true;
}
addEventListener('pagehide', saveView);
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveView();});
let B = [], idx = new Map(), chart = null, cs = null, prim = null;
let futureAxis = null, futureAxisCount = 512, futureAxisKey = '', futureAxisData = [], futureAxisFrame = 0;
const MAX_FUTURE_AXIS = 10000;
let historyError = false, loadingMore = false, noMore = false, loadSeq = 0, hovering = false, pendingRange = null, hoverIdx = null, selId = null, paneRO = null;
const probe = document.createElement('span'); probe.style.display = 'none'; document.body.appendChild(probe);
function tc(v) { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; }
function rgba(col, a) {
  if (col && col[0] === '#') { const n = parseInt(col.slice(1, 7), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
  return col;
}
function applyTheme() {
  const t = S.cfg.theme === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : S.cfg.theme;
  document.documentElement.dataset.theme = t;
  document.documentElement.dataset.studio = studioMode;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
}
const priceFmt = (d = P) => ({ type: 'custom', minMove: 10 ** -Math.min(d, 10), formatter: v => fmt(v, d) });
function pfFor(kind) {
  if (kind === 'pct3') return { type: 'price', precision: 3, minMove: 0.001 };
  if (kind === 'pct') return { type: 'price', precision: 2, minMove: 0.01 };
  if (kind === 'num') return { type: 'custom', minMove: 1e-10, formatter: fmtN };
  if (kind === 'vol') return { type: 'volume' };
  return priceFmt();
}
const scaleMode = () => S.scale === 'log' ? 1 : S.scale === 'pct' ? 2 : 0;
function disposeMainChart() {
  viewReady = false; clearTimeout(viewTimer);
  cancelAnimationFrame(futureAxisFrame); futureAxisFrame = 0; futureAxis = null; futureAxisKey = ''; futureAxisData = []; futureAxisCount = 512;
  const old = chart;
  chart = null;
  if (paneRO) { paneRO.disconnect(); paneRO = null; }
  if (old) {
    old.unsubscribeCrosshairMove(onCross);
    old.unsubscribeClick(onClick);
    old.timeScale().unsubscribeVisibleLogicalRangeChange(onRange);
    old.remove();
  }
}
// Keep the main chart, candles, overlays and drawing primitive alive when
// focusing the price pane. Removing the whole chart during an iOS tap could
// leave an already queued canvas paint pointing at a disposed chart.
function toggleLowerPanes() {
  if (!chart || !B.length || !S.inds.some(x => !CAT[x.t].overlay)) return false;
  const ps = chart.panes(), ts = chart.timeScale(), range = ts.getVisibleLogicalRange();
  if (!lowerPanesCollapsed && ps.length < 2) return false;
  // Intermediate changes to the timeline must not start a history request.
  ts.unsubscribeVisibleLogicalRangeChange(onRange);
  try {
    chart.clearCrosshairPosition();
    if (!lowerPanesCollapsed) {
      savePaneStretch();
      lowerPaneSizes = new Map([[0, ps[0].getStretchFactor()]]);
      for (const x of S.inds) if (x.pane > 0 && ps[x.pane]) lowerPaneSizes.set(x.id, ps[x.pane].getStretchFactor());
      lowerPanesCollapsed = true;
      for (const x of [...S.inds].reverse()) {
        if (CAT[x.t].overlay) continue;
        for (const [, series] of [...x.s].reverse()) chart.removeSeries(series);
        x.s = []; x.pane = -1;
      }
      // removeSeries normally drops empty panes; explicitly clear any
      // series-less pane left by an indicator without enough history.
      for (let i = chart.panes().length - 1; i > 0; i--) chart.removePane(i);
    } else {
      lowerPanesCollapsed = false;
      for (const x of S.inds) {
        if (CAT[x.t].overlay) continue;
        x.R = CAT[x.t].calc(B, x.p, { week: /[wM]$/.test(S.tf) });
        attachIndicator(x, chart.panes().length);
        for (const [, series, o] of x.s) series.setData(seriesData(x, o));
      }
      sizeIndicatorPanes();
    }
    if (range) ts.setVisibleLogicalRange(range);
    // The existing price scale retains its manual (including logarithmic)
    // range. Do not feed getVisibleRange() back to setVisibleRange(): in log
    // mode their coordinate units can differ in Lightweight Charts 5.2.
  } finally {
    ts.subscribeVisibleLogicalRangeChange(onRange);
  }
  store.set('lowerPanesCollapsed', lowerPanesCollapsed);
  buildLegend();
  observeMainPanes();
  if (typeof autoState === 'function') autoState();
  return true;
}
function build() {
  const range = chart ? chart.timeScale().getVisibleLogicalRange() : null;
  disposeMainChart();
  const el = $('chart'), line = tc('--line'), grid = tc('--grid');
  const volOn = S.inds.some(x => x.t === 'VOL' && !x.hide);
  chart = LC.createChart(el, {
    autoSize: true,
    layout: { background: { type: 'solid', color: S.cfg.canvasColor || tc('--bg') }, textColor: tc('--ink'), fontSize: +S.cfg.fontSize || 12, fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
      panes: { separatorColor: line, separatorHoverColor: tc('--accT'), enableResize: true }, attributionLogo: true },
    grid: { vertLines: { color: grid, visible: S.cfg.grid && S.cfg.gridVert !== false }, horzLines: { color: grid, visible: S.cfg.grid && S.cfg.gridHorz !== false } },
    crosshair: { mode: S.cfg.cross, vertLine: { color: tc('--dim'), labelBackgroundColor: tc('--raise') }, horzLine: { color: tc('--dim'), labelBackgroundColor: tc('--raise') } },
    rightPriceScale: { borderColor: line, borderVisible: !matchMedia('(max-width:899px)').matches, mode: scaleMode(), scaleMargins: { top: 0.08, bottom: volOn ? 0.18 : 0.08 } },
    timeScale: { borderColor: line, borderVisible: !matchMedia('(max-width:899px)').matches, timeVisible: intraday(), secondsVisible: false, ignoreWhitespaceIndices: false, allowShiftVisibleRangeOnWhitespaceReplacement: true, rightOffset: +S.cfg.rightOffset || 0, minBarSpacing: CT.active===HALVING_TEMPLATE_ID ? 0.1 : 0.5, lockVisibleTimeRangeOnResize: CT.active===HALVING_TEMPLATE_ID },
    localization: { locale: 'de-DE', dateFormat: 'dd MMM \'yy' },
    handleScale: { axisPressedMouseMove: { time: true, price: true } }
  });
  cs = mkMain();
  // Whitespace-only series provides calendar ticks without any price data.
  futureAxis = chart.addSeries(LC.LineSeries, {visible:false,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false});
  prim = new DrawPrim(); cs.attachPrimitive(prim);
  for (const x of S.inds) {
    const C = CAT[x.t]; x.R = C.calc(B, x.p, { week: /[wM]$/.test(S.tf) });
    x.s = []; x.hasShift = C.out.some(o => o.sh);
    if (lowerPanesCollapsed && !C.overlay) { x.pane = -1; continue; }
    attachIndicator(x, C.overlay ? 0 : chart.panes().length);
  }
  sizeIndicatorPanes();
  chart.subscribeCrosshairMove(onCross);
  chart.subscribeClick(onClick);
  chart.timeScale().subscribeVisibleLogicalRangeChange(onRange);
  setAll();
  if (pendingRange != null && B.length) applyRange(pendingRange);
  else if (range && B.length) chart.timeScale().setVisibleLogicalRange(range);
  else if (!restoreView()) {
    if (CT.active===HALVING_TEMPLATE_ID && S.sym==='BTCUSDT' && S.tf==='1w' && B.length) {
      // Show the available full history and the projected 2028 cycle.
      const last=B.at(-1).t0, end=HALVING_ESTIMATE+550*864e5;
      const start=Math.min(0,Math.floor((Date.UTC(2012,10,28)-B[0].t0)/tfMs())-8);
      chart.priceScale('right').applyOptions({autoScale:true});
      chart.timeScale().setVisibleLogicalRange({from:start,to:B.length+Math.max(8,Math.ceil((end-last)/tfMs())+8)});
    } else showRecent();
  }
  pendingRange = null;
  buildLegend(); if (typeof autoState === 'function') autoState(); if (typeof liqLive === 'function') liqLive();
  observeMainPanes();
  if (typeof CW !== "undefined") CW.mainBuilt();
  viewOwner = viewKey(); viewReady = true;
  if (B.length) viewTimer = setTimeout(saveView, 350);
}
// Shared by initial builds and restoring lower panes.
function attachIndicator(x, pi) {
  const C = CAT[x.t]; x.s = []; x.pane = pi; x.hasShift = C.out.some(o => o.sh);
  // A pane without enough data still needs its legend (and its own index).
  if (!C.overlay && chart.panes().length === pi) chart.addPane();
  const pfm = pfFor(C.fmt);
  for (const o of C.out) {
    const arr = x.R[o.k]; if (!arr || (!C.keepEmpty && arr.every(v => v == null))) continue;
    const base = { visible: !x.hide && !x.off[o.k], priceLineVisible: false, lastValueVisible: C.axisValues !== false && C.scale !== 'vol', priceFormat: pfm };
    if (C.range) base.autoscaleInfoProvider = () => ({ priceRange: { minValue: C.range[0], maxValue: C.range[1] } });
    if (C.scale === 'vol') base.priceScaleId = 'vol';
    let s;
    if (o.t === 'hist') s = chart.addSeries(LC.HistogramSeries, Object.assign(base, { lastValueVisible: C.axisValues !== false && C.scale !== 'vol' && C.overlay !== true }), pi);
    else s = chart.addSeries(LC.LineSeries, Object.assign(base, {
      color: x.c[o.c], lineWidth: o.w || x.w, crosshairMarkerVisible: false, lineType: o.t === 'step' ? 1 : 0,
      lineVisible: o.t !== 'dots', pointMarkersVisible: o.t === 'dots', pointMarkersRadius: 1.6
    }), pi);
    x.s.push([o.k, s, o]);
  }
  if (C.scale === 'vol') chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });
  if (C.liq) { cs.attachPrimitive(new LiqPrim(x)); return; }
  if (C.cycPrim && typeof CyclePrim === 'function') cs.attachPrimitive(new CyclePrim(x));
  const host = x.s[0] && x.s[0][1];
  if (host) {
    if (!C.overlay && ['LOGOSC','P2V','RSISTOCH'].includes(x.t)) host.priceScale().applyOptions({ mode: 0 });
    if (C.lv) {
      const lv = C.lv(x.p);
      lv.forEach((p, i) => host.createPriceLine({ price: p, color: C.lvColors?.[i] ? x.c[C.lvColors[i]] : rgba('#787b86', 0.7), lineWidth: 1, lineStyle: C.lvStyles?.[i] ?? 2, axisLabelVisible: C.lvAxisLabels !== false && !!C.lvColors?.[i] }));
      if (C.lvFill && lv.length > 1) host.attachPrimitive(new FillPrim(x, { lv: [lv[0], lv[lv.length - 1]], c: C.lvFill, o: 0.08 }));
      for (const f of C.lvFills || []) host.attachPrimitive(new FillPrim(x, f));
    }
    for (const f of C.fill || []) host.attachPrimitive(new FillPrim(x, f));
  }
}
function sizeIndicatorPanes() {
  const ps = chart.panes();
  if (ps.length > 1) { ps[0].setStretchFactor(ps.length > 3 ? 2.2 : ps.length > 2 ? 2.6 : 3); for (let i = 1; i < ps.length; i++) ps[i].setStretchFactor(1); }
  const savedFactors=store.get('paneStretch',null);
  if(!lowerPanesCollapsed&&Array.isArray(savedFactors)&&savedFactors.length===ps.length&&savedFactors.every(f=>Number.isFinite(f)&&f>0))ps.forEach((p,i)=>p.setStretchFactor(savedFactors[i]));
  if (!lowerPanesCollapsed && lowerPaneSizes) {
    for (const [id, factor] of lowerPaneSizes) {
      const i = id === 0 ? 0 : S.inds.find(x => x.id === id)?.pane;
      if (ps[i] && Number.isFinite(factor) && factor > 0) ps[i].setStretchFactor(factor);
    }
    lowerPaneSizes = null;
  }
}
function observeMainPanes() {
  if (paneRO) paneRO.disconnect();
  const current = chart, observer = new ResizeObserver(placeLegends);
  paneRO = observer;
  observer.observe($('chart'));
  const observe = () => {
    if (chart !== current || paneRO !== observer) return;
    current.panes().forEach(p => { const e = p.getHTMLElement(); if (e) observer.observe(e); });
    placeLegends();
  };
  observe();
  // Newly added panes may get DOM elements only on the next library paint.
  requestAnimationFrame(observe);
}
function mkMain() {
  const o = { priceFormat: priceFmt(), priceLineVisible: S.cfg.priceLine !== false, lastValueVisible: S.cfg.lastPrice !== false }, up = S.cfg.up, dn = S.cfg.dn;
  switch (S.ctype) {
    case 'line': return chart.addSeries(LC.LineSeries, Object.assign(o, { color: '#2962ff', lineWidth: 2 }));
    case 'step': return chart.addSeries(LC.LineSeries, Object.assign(o, { color: '#2962ff', lineWidth: 2, lineType: 1 }));
    case 'area': return chart.addSeries(LC.AreaSeries, Object.assign(o, { lineColor: '#2962ff', topColor: 'rgba(41,98,255,.28)', bottomColor: 'rgba(41,98,255,0)', lineWidth: 2 }));
    case 'baseline': return chart.addSeries(LC.BaselineSeries, Object.assign(o, { baseValue: { type: 'price', price: B.length ? B[Math.max(0, B.length - 150)].close : 0 },
      topLineColor: up, topFillColor1: rgba(up, 0.28), topFillColor2: rgba(up, 0.05), bottomLineColor: dn, bottomFillColor1: rgba(dn, 0.05), bottomFillColor2: rgba(dn, 0.28) }));
    case 'bars': return chart.addSeries(LC.BarSeries, Object.assign(o, { upColor: up, downColor: dn, thinBars: false }));
  }
  return chart.addSeries(LC.CandlestickSeries, Object.assign(o, { upColor: up, downColor: dn, wickUpColor: up, wickDownColor: dn, wickVisible: S.cfg.wick !== false, borderVisible: S.ctype === 'hollow' || !!S.cfg.borders, borderUpColor: up, borderDownColor: dn }));
}
function heikin(bars) {
  const o = []; let po, pc;
  for (const b of bars) {
    const c = (b.open + b.high + b.low + b.close) / 4, op = po == null ? (b.open + b.close) / 2 : (po + pc) / 2;
    o.push({ time: b.time, open: op, close: c, high: Math.max(b.high, op, c), low: Math.min(b.low, op, c) }); po = op; pc = c;
  }
  return o;
}
const lineType = () => ['line', 'step', 'area', 'baseline'].includes(S.ctype);
function hollowBar(b) { return b.close >= b.open ? Object.assign({}, b, { color: 'rgba(0,0,0,0)' }) : b; }
function mainData() {
  if (lineType()) return B.map(b => ({ time: b.time, value: b.close }));
  if (S.ctype === 'ha') return heikin(B);
  if (S.ctype === 'hollow') return B.map(hollowBar);
  return B;
}
function mainPoint(i) {
  const b = B[i];
  if (lineType()) return { time: b.time, value: b.close };
  if (S.ctype === 'ha') { const h = heikin(B.slice(Math.max(0, i - 300), i + 1)); return h[h.length - 1]; }
  if (S.ctype === 'hollow') return hollowBar(b);
  return b;
}
// Future dates use the same interval grid as drawings and shifted indicators.
// Monthly intervals advance by calendar months (not a fixed 30-day duration).
function futureRawTime(n) {
  const last=B.at(-1)?.t0;
  if(last==null)return null;
  if(S.tf!=='1M')return last+n*tfMs();
  const date=new Date(last),target=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+n,1,date.getUTCHours(),date.getUTCMinutes(),date.getUTCSeconds()));
  const max=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(),max));
  return +target;
}
function futureDisplayTime(n) {
  if(n<=0)return B.at(-1)?.time;
  if(futureAxisData[n-1])return futureAxisData[n-1].time;
  const raw=futureRawTime(n);
  return raw/1000+(intraday()?tz(raw):0);
}
function refreshFutureAxis(count=futureAxisCount) {
  if(!futureAxis||!B.length)return;
  count=Math.min(MAX_FUTURE_AXIS,Math.max(512,Math.ceil(count)));
  const last=B.at(-1),key=[last.t0,last.time,S.tf,count].join('|');
  if(key===futureAxisKey)return;
  let previous=last.time;
  futureAxisData=Array.from({length:count},(_,i)=>{
    const raw=futureRawTime(i+1),time=Math.max(previous+1,raw/1000+(intraday()?tz(raw):0));
    previous=time;return {time};
  });
  futureAxisCount=count;futureAxisKey=key;
  futureAxis.setData(futureAxisData);
}
function extendFutureAxis(r) {
  if(!r||!futureAxis||!B.length||futureAxisFrame||futureAxisCount>=MAX_FUTURE_AXIS)return;
  const needed=Math.ceil(r.to-(B.length-1))+128;
  if(needed<=futureAxisCount)return;
  futureAxisFrame=requestAnimationFrame(()=>{
    futureAxisFrame=0;
    if(chart&&futureAxis&&B.length)refreshFutureAxis(Math.max(needed,futureAxisCount*2));
  });
}
function applyRange(days) {
  const ts = chart.timeScale(), last = B[B.length - 1].time;
  if (!days) { ts.setVisibleLogicalRange({from:0,to:B.length-1+(+S.cfg.rightOffset||0)}); return; }
  let from = last - days * 86400;
  if (days < 0) from = Date.UTC(new Date().getUTCFullYear(), 0, 1) / 1000;
  ts.setVisibleRange({ from: Math.max(B[0].time, from), to: last });
}
function showRecent() {
  if (!chart || !B.length) return;
  const n = window.innerWidth < 600 ? 90 : 160;
  chart.timeScale().setVisibleLogicalRange({ from: B.length - n, to: B.length + 8 });
}
// Datenpunkt eines Indikators (mit Farbe bei Histogrammen)
function indPoint(x, o, i, time) {
  const v = x.R[o.k][i];
  if (v == null || !isFinite(v)) return { time };
  if (o.pc === 'p2v') return {time, value:v, color:v<=5?x.c.lower:v>=95?x.c.upper:x.c.l};
  if (o.t !== 'hist') return o.pc === 'score' && typeof cyColor === 'function' ? { time, value: v, color: cyColor(v) } : { time, value: v };
  const [c0, c1] = o.c; let up;
  if (o.m === 'candle') up = B[i].close >= B[i].open; else if (o.m === 'rise') up = i === 0 || x.R[o.k][i - 1] == null || v >= x.R[o.k][i - 1]; else up = v >= 0;
  return { time, value: v, color: rgba(x.c[up ? c0 : c1], o.m === 'candle' ? 0.5 : 0.85) };
}
function seriesData(x, o) {
  const sh = o.sh ? o.sh(x.p) : 0, n = B.length, out = [];
  for (let i = 0; i < n; i++) {
    const j = i + sh; if (j < 0) continue;
    out.push(indPoint(x, o, i, j < n ? B[j].time : futureDisplayTime(j - n + 1)));
  }
  return out;
}
function setAll() {
  if (!chart) return;
  idx = new Map(B.map((b, i) => [b.time, i]));
  cs.setData(mainData());
  refreshFutureAxis();
  for (const x of S.inds) { x.R = CAT[x.t].calc(B, x.p, { week: /[wM]$/.test(S.tf) }); for (const [, s, o] of x.s) s.setData(seriesData(x, o)); }
  legend(hoverIdx);
  if (typeof CW !== "undefined") CW.mainData();
}
function tick(bar) {
  const last = B[B.length - 1];
  if (!last || bar.t0 < last.t0) return;
  if (bar.t0 === last.t0) { bar.time = last.time; B[B.length - 1] = bar; }
  else { if (bar.time <= last.time) bar.time = last.time + 1; B.push(bar); idx.set(bar.time, B.length - 1); }
  const i = B.length - 1;
  cs.update(mainPoint(i));
  refreshFutureAxis();
  for (const x of S.inds) {
    x.R = CAT[x.t].calc(B, x.p, { week: /[wM]$/.test(S.tf) });
    for (const [, s, o] of x.s) { if (o.sh) s.setData(seriesData(x, o)); else s.update(indPoint(x, o, i, B[i].time)); }
  }
  head();
  if (!hovering) legend();
  if(!CW_EMBED)checkAlerts(S.sym, bar.close);
}
// Füllflächen (Bänder, Wolke, Level-Bereiche) als Chart-Primitive
class FillPrim {
  constructor(x, f) { this.x = x; this.f = f; const me = this; this.pv = [{ zOrder: () => 'bottom', renderer: () => ({ draw: t => me.draw(t) }) }]; }
  attached(p) { this.series = p.series; }
  detached() { this.series = null; }
  paneViews() { return this.pv; }
  draw(target) {
    const x = this.x, f = this.f, s = this.series;
    if (!chart || !s || !B.length || x.hide || !x.R) return;
    const ts = chart.timeScale(), vr = ts.getVisibleLogicalRange(); if (!vr) return;
    target.useBitmapCoordinateSpace(sc => {
      const c = sc.context, hr = sc.horizontalPixelRatio, vrr = sc.verticalPixelRatio;
      if (f.lv) {
        const y1 = s.priceToCoordinate(f.lv[0]), y2 = s.priceToCoordinate(f.lv[1]); if (y1 == null || y2 == null) return;
        c.fillStyle = rgba(x.c[f.c], f.o); c.fillRect(0, Math.min(y1, y2) * vrr, sc.bitmapSize.width, Math.abs(y2 - y1) * vrr); return;
      }
      const A = x.R[f.a], Bv = x.R[f.b]; if (!A || !Bv || x.off[f.a] || x.off[f.b]) return;
      const oa = CAT[x.t].out.find(o => o.k === f.a), sh = oa && oa.sh ? oa.sh(x.p) : 0;
      const from = Math.max(0, Math.floor(vr.from) - 2), to = Math.min(B.length - 1 + Math.max(sh, 0), Math.ceil(vr.to) + 2);
      let prev = null;
      for (let j = from; j <= to; j++) {
        const i = j - sh; const a = A[i], b = Bv[i];
        if (i < 0 || i >= A.length || a == null || b == null) { prev = null; continue; }
        const X = ts.logicalToCoordinate(j), ya = s.priceToCoordinate(a), yb = s.priceToCoordinate(b);
        if (X == null || ya == null || yb == null) { prev = null; continue; }
        if (prev) {
          c.fillStyle = rgba(Array.isArray(f.c) ? x.c[prev.a >= prev.b ? f.c[0] : f.c[1]] : x.c[f.c], f.o);
          c.beginPath(); c.moveTo(prev.X * hr, prev.ya * vrr); c.lineTo(X * hr, ya * vrr); c.lineTo(X * hr, yb * vrr); c.lineTo(prev.X * hr, prev.yb * vrr); c.closePath(); c.fill();
        }
        prev = { X, ya, yb, a, b };
      }
    });
  }
}

/* ---------- Mehr Historie beim Zurückscrollen ---------- */
function onRange(r) {
  extendFutureAxis(r);
  if (viewReady && viewOwner === viewKey()) { clearTimeout(viewTimer); viewTimer = setTimeout(saveView, 350); }
  if (!viewReady || !r || loadingMore || noMore || !B.length || r.from > 40 || B.length >= MAX_BARS) return;
  if (histEligible(S.sym,S.tf) && B[0].t0<=HIST_START) { noMore=true; return; }
  loadMore();
}
async function loadMore() {
  loadingMore = true;
  const seq = loadSeq, sym = S.sym, tf = S.tf;
  try {
    const result = await mainKlines(sym, tf, B[0].t0 - 1);
    const older = result.bars;
    if (seq !== loadSeq) return;
    const fresh = older.filter(b => b.t0 < B[0].t0);
    historyError = !!result.historyError; noMore = result.done;
    if (!fresh.length) { legend(hoverIdx); return; }
    const r = chart.timeScale().getVisibleLogicalRange();
    B = fixTimes(fresh.concat(B));
    setAll();
    if (r) chart.timeScale().setVisibleLogicalRange({ from: r.from + fresh.length, to: r.to + fresh.length });
  } catch (e) { /* nächster Scroll versucht es erneut */ } finally { if (seq === loadSeq) { loadingMore = false; if(viewReady) {clearTimeout(viewTimer);viewTimer=setTimeout(saveView,350);} } }
}

/* ---------- Legende ---------- */
const ICON = {
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 5.6A10.6 10.6 0 0 1 12 5.5c6.4 0 10 6.5 10 6.5a17 17 0 0 1-3.1 3.9M6.6 6.6A16.5 16.5 0 0 0 2 12s3.6 6.5 10 6.5a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z"/></svg>'
};
function label(x) {
  const C = CAT[x.t], parts = [C.short];
  if (x.t === 'P2V') return 'P2V Percentile ≈ 1T';
  if (x.t === 'RSISTOCH') return 'RSI + Stoch ' + [x.p.r, x.p.n, x.p.sm, x.p.d].join(' ');
  if (C.liq) return C.short + (x.p.mode === 'four' ? ' ' + [x.p.l1, x.p.l2, x.p.l3, x.p.l4].filter(v => v > 0).join('/') + 'x' : '');
  for (const q of C.p) {
    const v = x.p[q[0]];
    if (Array.isArray(q[3])) { if (q[0] === 'src' && v !== 'close') parts.push(v); else if (q[0] === 'mt' && v !== q[2]) parts.push(v); continue; }
    if (['ob', 'os', 'ma', 'ex', 'halv', 'marks'].includes(q[0])) continue;
    parts.push(String(v).replace('.', ','));
  }
  return parts.join(' ');
}
function lrow(x) {
  return `<div class="lrow${x.hide ? ' off' : ''}${selId === x.id ? ' sel' : ''}" data-id="${x.id}">
    <button class="lname" data-act="sel">${esc(label(x))}</button><span class="lval num" data-v="${x.id}"></span>
    <span class="lbtns"><button data-act="eye" aria-label="${x.hide ? 'Einblenden' : 'Ausblenden'}" title="${x.hide ? 'Einblenden' : 'Ausblenden'}">${x.hide ? ICON.eyeOff : ICON.eye}</button><button data-act="set" aria-label="Einstellungen" title="Einstellungen">${ICON.gear}</button><button data-act="del" aria-label="Entfernen" title="Entfernen">${ICON.x}</button></span></div>`;
}
function buildLegend() {
  const [base, q] = split(S.sym), tf = TF(S.tf)[1], ov = S.inds.filter(x => CAT[x.t].overlay);
  const chev = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${S.coll ? 'M4 6l4 4 4-4' : 'M4 10l4-4 4 4'}"/></svg>`;
  $('legend').innerHTML = `<div class="row ttl"><b><span class="cw-legend-instrument">${esc(base)} / ${esc(q)} · ${esc(tf)} · </span><span id="chartSource" data-crypto="${!isEquity(S.sym)}">${isEquity(S.sym)?esc(CWE.source(S.sym)):"Binance"}</span></b></div>${S.cfg.ohlc ? '<div class="row num" id="ohlc"></div>' : ''}`
    + (S.coll ? '' : ov.map(lrow).join(''))
    + (S.inds.length ? `<button class="lcoll" data-act="coll" aria-expanded="${!S.coll}" aria-label="${S.coll ? 'Indikator-Beschriftungen einblenden' : 'Indikator-Beschriftungen ausblenden'}" title="${S.coll ? 'Indikator-Beschriftungen einblenden' : 'Indikator-Beschriftungen ausblenden'}">${chev}${S.coll ? S.inds.length : ''}</button>` : '');
  const lowerCount = S.inds.filter(x => !CAT[x.t].overlay).length;
  const btn = $('paneToggle');
  btn.hidden = !lowerCount;
  btn.setAttribute('aria-expanded', String(!lowerPanesCollapsed));
  btn.setAttribute('aria-label', lowerPanesCollapsed ? 'Untere Indikatorfenster anzeigen' : 'Untere Indikatorfenster einklappen');
  btn.title = btn.getAttribute('aria-label') + ' (Doppeltipp im Chart)';
  btn.classList.toggle('collapsed', lowerPanesCollapsed);
  $('paneLegends').innerHTML = S.inds.filter(x => !S.coll && !lowerPanesCollapsed && !CAT[x.t].overlay).map(x => `<div class="plg" data-pane="${x.pane}">${lrow(x)}</div>`).join('');
  legend(hoverIdx); placeLegends();
}
function placeLegends() {
  if (!chart) return;
  const top = $('chartWrap').getBoundingClientRect().top, ps = chart.panes();
  for (const d of $('paneLegends').children) {
    const p = ps[+d.dataset.pane], e = p && p.getHTMLElement();
    if (!e) { d.hidden = true; continue; }
    d.hidden = false; d.style.top = (e.getBoundingClientRect().top - top + 3) + 'px';
  }
}
function vals(x, i) {
  const C = CAT[x.t]; let h = '';
  if (C.liq) return typeof liqVals === 'function' ? liqVals(x) : '';
  if (C.valsFn && typeof window[C.valsFn] === 'function') { const r = window[C.valsFn](x, i); if (r != null) return r; }
  for (const o of C.out) {
    if (x.off[o.k] || !x.R || !x.R[o.k]) continue;
    const sh = o.sh ? o.sh(x.p) : 0, j = i - sh, v = j >= 0 && j < B.length ? x.R[o.k][j] : null;
    if (v == null && x.R[o.k].every(z => z == null)) continue;
    let col;
    if (o.t === 'hist') { const p = indPoint(x, o, Math.max(0, Math.min(B.length - 1, j)), 0); col = p.color ? p.color.replace(/[\d.]+\)$/, '1)') : x.c[o.c[0]]; }
    else col = x.c[o.c];
    h += `<span style="color:${col}">${fmtBy(C.fmt, v)}</span>`;
  }
  return h;
}
function onCross(p) {
  if (!chart) return;
  onCrossDraw(p);
  hovering = !!(p && p.time !== undefined && p.point && idx.has(p.time));
  hoverIdx = hovering ? idx.get(p.time) : null;
  legend(hoverIdx);
  if (typeof CW !== "undefined") CW.syncFrom(null,p);
}
function legend(i) {
  if (!B.length) return;
  if (i == null || i < 0 || i >= B.length) i = B.length - 1;
  const source = $('chartSource');
  if (source) {
    const mixed = !!B[0]?.historySource;
    const name = B[i]?.historySource || 'Binance';
    const label = isEquity(S.sym) ? CWE.source(S.sym) + (CWE.dateFor(S.sym) ? ' · '+CWE.dateFor(S.sym) : '') : mixed ? name + (B[i]?.historySource ? ' (Historie)' : ' + USD-Historie') :
      (historyError ? 'Binance · ältere Daten nicht erreichbar' : 'Binance');
    if (source.textContent !== label) source.textContent = label;
    source.dataset.crypto = String(!isEquity(S.sym) && label === 'Binance');
    source.title = mixed ? 'Historische Kerzen: Bitstamp BTC/USD als Näherung für BTC/USDT; ab Binance-Start echte Binance-Kurse. Handelsvolumen stammt jeweils vom angezeigten Anbieter.' : label;
  }
  const o = $('ohlc');
  if (o) {
    o.classList.toggle('cw-inspect', hovering);
    const b = B[i], prev = B[i - 1], ch = prev ? b.close - prev.close : null, chp = prev ? (b.close / prev.close - 1) * 100 : null;
    const cls = b.close >= b.open ? 'up' : 'down';
    o.innerHTML = `<span>E<span class="${cls}"> ${fmt(b.open)}</span></span><span>H<span class="${cls}"> ${fmt(b.high)}</span></span><span>T<span class="${cls}"> ${fmt(b.low)}</span></span><span>S<span class="${cls}"> ${fmt(b.close)}</span></span>${ch == null ? '' : `<span class="${ch >= 0 ? 'up' : 'down'}">${ch >= 0 ? '+' : ''}${fmt(ch)} (${pf.format(chp)} %)</span>`}`;
  }
  for (const x of S.inds) { const e = document.querySelector(`[data-v="${x.id}"]`); if (e) e.innerHTML = x.hide || CAT[x.t].legendValues === false ? '' : vals(x, i); }
}
function selectRow(id) {
  selId = selId === id ? null : id;
  document.querySelectorAll('.lrow').forEach(r => r.classList.toggle('sel', +r.dataset.id === selId));
}
function onLegendClick(e) {
  const b = e.target.closest('[data-act]'); if (!b) return;
  e.stopPropagation();
  if (b.dataset.act === 'coll') { S.coll = !S.coll; selId = null; store.set('coll', S.coll); buildLegend(); return; }
  const row = b.closest('.lrow'), id = +row.dataset.id, x = S.inds.find(y => y.id === id); if (!x) return;
  const act = b.dataset.act;
  if (act === 'sel') return selectRow(id);
  if (act === 'eye') {
    x.hide = !x.hide; saveInds();
    if (x.t === 'VOL') build(); else { x.s.forEach(([k, s]) => s.applyOptions({ visible: !x.hide && !x.off[k] })); buildLegend(); }
  } else if (act === 'set') openSettings(x);
  else if (act === 'del') { S.inds = S.inds.filter(y => y !== x); selId = null; saveInds(); build(); }
}

/* ---------- Kopfzeile ---------- */
const PX = {}; // Symbol -> {c, o, h, l, v, q}
// Binance daily candles use UTC. Compare against the actual, completed prior
// candle's close (not the rolling ticker open or today's first trade).
const UTC_DAY_MS = 86400000;
let changeMode = store.get('changeMode', 'day') === '24h' ? '24h' : 'day';
const dayRefs = new Map(), dayQueue = [], dayPending = new Set(), dayRetry = new Map();
let dayWorkers = 0, lastRefDay = Math.floor(Date.now()/UTC_DAY_MS)*UTC_DAY_MS;
const utcDay = () => Math.floor(Date.now()/UTC_DAY_MS)*UTC_DAY_MS;
function marketChange(sym, price = PX[sym]?.c) {
  if(isEquity(sym))return CWE.change(sym,price);
  const ref = dayRefs.get(sym), base = changeMode === '24h' ? PX[sym]?.o : ref?.day === utcDay() ? ref.close : null;
  if (!Number.isFinite(price) || !Number.isFinite(base) || base <= 0) return { delta:null, pct:null };
  return { delta:price-base, pct:(price/base-1)*100 };
}
function requestDayRefs(symbols) {
  if (changeMode !== 'day') return;
  const day = utcDay();
  for (const sym of new Set(symbols)) {
    const key = day + ':' + sym;
    if (!sym || isEquity(sym) || dayRefs.get(sym)?.day === day || dayPending.has(key) || (dayRetry.get(key)||0)>Date.now()) continue;
    dayPending.add(key); dayQueue.push({sym,day,key});
  }
  pumpDayRefs();
}
function pumpDayRefs() {
  while (dayWorkers < 4 && dayQueue.length) {
    const {sym,day,key} = dayQueue.shift();
    if (day !== utcDay() || changeMode !== 'day') { dayPending.delete(key); continue; }
    dayWorkers++;
    api('/api/v3/klines?symbol='+encodeURIComponent(sym)+'&interval=1d&limit=1&endTime='+(day-1)).then(rows => {
      const row = Array.isArray(rows) && rows.find(k => +k[0]===day-UTC_DAY_MS && +k[6]===day-1 && Number.isFinite(+k[4]) && +k[4]>0);
      if (!row) throw Error('Previous daily close unavailable');
      if (day === utcDay()) { dayRefs.set(sym,{day,close:+row[4]}); listDirty=true; if(sym===S.sym) head(); }
    }).catch(()=>dayRetry.set(key,Date.now()+60000)).finally(()=>{dayPending.delete(key);dayWorkers--;pumpDayRefs();});
  }
}
function drawWatchSpark() {
  const el=$('cwWatchSpark'); if (!el || !sideVisible()) return;
  const ctx=el.getContext('2d'); if (!ctx) return;
  ctx.clearRect(0,0,el.width,el.height);
  const a=B.slice(-24).map(b=>b.close).filter(Number.isFinite);
  if(a.length<2)return;
  const lo=Math.min(...a),hi=Math.max(...a),span=hi-lo,w=el.width,h=el.height;
  ctx.strokeStyle=a.at(-1)>=a[0]?S.cfg.up:S.cfg.dn;ctx.lineWidth=2.8;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();a.forEach((v,i)=>{const x=3+(w-6)*i/(a.length-1),y=span?4+(h-8)*(hi-v)/span:h/2;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke();
}

function head() {
  const [base, q] = split(S.sym);
  $('symName').innerHTML = `${esc(base)}<span class="sub">${esc(q)}</span>`;
  $('symLogo').textContent = coinGlyph(base,'logo'); $('symLogo').style.background = coinColor(base);
  const last = B[B.length - 1], t = PX[S.sym];
  const c = isEquity(S.sym) ? t?.c ?? null : last ? last.close : t ? t.c : null;
  $('symPx').textContent = c == null ? '–' : fmt(c);
  $('cwMobileSymbolText').textContent = isEquity(S.sym)?CWE.display(S.sym):base + '/' + q;
  const dockLogo=$('cwDockLogo');dockLogo.textContent=coinGlyph(base,'logo');dockLogo.style.background=coinColor(base);
  $('cwWatchCurrent').textContent = isEquity(S.sym)?CWE.display(S.sym):base + '/' + q;
  const quote = t?.c ?? c;
  $('cwWatchCurrentPrice').textContent = quote == null ? '–' : fmt(quote, META[S.sym]?.d ?? guessDec(quote));
  const ch = marketChange(S.sym, c).pct, watchPct = marketChange(S.sym, quote).pct;
  requestDayRefs([S.sym]);
  const watchLogo = $('cwWatchCurrentLogo'), watchChange = $('cwWatchChange');
  watchLogo.textContent = coinGlyph(base,'logo'); watchLogo.style.background = coinColor(base);
  const period = isEquity(S.sym) ? (CWE.dateFor(S.sym)||'Tagesschluss') : changeMode === 'day' ? 'heute' : '24 h';
  watchChange.textContent = (watchPct == null ? '–' : pf.format(watchPct) + ' %') + ' · ' + period;
  watchChange.className = 'num ' + (watchPct == null ? '' : watchPct >= 0 ? 'up' : 'down');
  $('symChg').title = isEquity(S.sym)?'Letzter Handelsschluss gegenüber dem vorherigen Handelsschluss':changeMode === 'day' ? 'Seit vorherigem Tagesschluss (UTC)' : 'Letzte 24 Stunden';
  drawWatchSpark();
  const e = $('symChg'); e.textContent = ch == null ? '' : pf.format(ch) + ' %'; e.className = 'chg num ' + (ch == null ? '' : ch >= 0 ? 'up' : 'down');
  $('star').setAttribute('aria-pressed', S.watch.includes(S.sym));
  document.title = c == null ? 'Chartwerk' : `${base} ${fmt(c)} ${ch == null ? '' : pf.format(ch) + ' %'} · Chartwerk`;
  detailsDirty = true;
  if(typeof CW!=='undefined')CW.dockUpdate();
}

/* ---------- Laden ---------- */
function status(t) { const s = $('status'); s.hidden = !t; s.textContent = t || ''; }
async function load() {
  if(isEquity(S.sym)&&!CWE.allowed(S.tf)){S.tf=CWE.safeTf(S.tf);store.set('tf',S.tf);renderBar();}
  const seq = ++loadSeq, sym = S.sym, tf = S.tf;
  viewReady = false; clearTimeout(viewTimer);
  noMore = false; historyError = false; loadingMore = false; B = []; resetDrawState();
  if(isEquity(sym))disposeMainChart();
  status('Lade Kursdaten …'); head();
  try {
    const [result, info] = await Promise.all([mainKlines(sym, tf), isEquity(sym)||META[sym] ? Promise.resolve(null) : api(`/api/v3/exchangeInfo?symbol=${sym}`).catch(() => null)]);
    if (seq !== loadSeq) return;
    const bars = result.bars;
    if (info && info.symbols && info.symbols[0]) {
      const s = info.symbols[0], f = (s.filters || []).find(x => x.filterType === 'PRICE_FILTER'), tk = f ? f.tickSize.replace(/0+$/, '') : '';
      META[sym] = { b: s.baseAsset, q: s.quoteAsset, d: tk.includes('.') ? tk.split('.')[1].length : 0 }; store.set('meta', META);
    }
    P = isEquity(sym)?2:META[sym] && META[sym].d != null ? META[sym].d : (bars.length ? guessDec(bars[bars.length - 1].close) : 2);
    noMore = result.done; historyError = !!result.historyError;
    B = bars;
    disposeMainChart();
    build();
    status(bars.length ? '' : 'Für dieses Symbol gibt es keine Kursdaten.');
    head();
  } catch (e) {
    if (seq !== loadSeq) return;
    if(isEquity(sym)){status(e.message||'Keine Aktienkursdaten verfügbar.');head();connect();return;}
    status('Keine Verbindung zu den Kursdaten. Prüfe deine Internetverbindung – die App versucht es automatisch erneut.');
    setTimeout(() => { if (seq === loadSeq) load(); }, 8000);
  }
  connect();
}
async function refreshRecent() {
  if(isEquity(S.sym))return; // manual EOD refresh prevents consuming free quota on every focus
  if (!B.length) return load();
  const seq = loadSeq;
  try {
    const bars = await klines(S.sym, S.tf);
    if (seq !== loadSeq || !bars.length) return;
    const first = bars[0].t0;
    if (first > B[B.length - 1].t0) { B = bars; noMore = false; } else B = fixTimes(B.filter(b => b.t0 < first).concat(bars));
    setAll(); head();
  } catch (e) {}
}

/* ---------- Live-Daten (WebSocket) ---------- */
let ws = null, wsIdx = 0, wsTimer = null, wsBack = 1000, wsKey = '';
function connect() {
  clearTimeout(wsTimer);
  const syms = new Set((CW_EMBED?[S.sym]:S.watch.concat(S.sym, S.alerts.filter(a => !a.done).map(a => a.sym))).filter(s=>!isEquity(s)));
  const key = [...new Set([...(isEquity(S.sym)?[]:[`${S.sym.toLowerCase()}@kline_${S.tf}`]), ...[...syms].map(s => s.toLowerCase() + '@miniTicker'), ...(typeof CW !== 'undefined' ? CW.streams() : [])])].join('/');
  if (ws && ws.readyState <= 1 && key === wsKey) return;
  if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} ws = null; }
  wsKey = key;
  if(!key)return;
  let sock;
  try { sock = new WebSocket(`${WSS[wsIdx]}/stream?streams=${key}`); } catch (e) { return retry(); }
  ws = sock;
  sock.onopen = () => { wsBack = 1000; if (typeof CW !== 'undefined') CW.refresh(); };
  sock.onmessage = ev => {
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    const d = m.data; if (!d) return;
    if (d.e === 'kline') { const k = d.k; if (k.s === S.sym && k.i === S.tf && B.length) tick(mkBar(k.t, k.o, k.h, k.l, k.c, k.v)); if (typeof CW !== 'undefined') CW.stream(k); }
    else if (d.e === '24hrMiniTicker') {
      PX[d.s] = { c: +d.c, o: +d.o, h: +d.h, l: +d.l, v: +d.v, q: +d.q };
      if (d.s === S.sym) head(); else if(!CW_EMBED)checkAlerts(d.s, +d.c);
      listDirty = true;
    }
  };
  sock.onerror = () => {};
  sock.onclose = () => { if (ws === sock) { ws = null; retry(); } };
}
function retry() { wsIdx = (wsIdx + 1) % WSS.length; wsTimer = setTimeout(connect, wsBack); wsBack = Math.min(wsBack * 2, 30000); }
