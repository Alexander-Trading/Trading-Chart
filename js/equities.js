/* Private bring-your-own EODHD key. No stock prices or credentials are served
   by Chartwerk. Daily data only; never confuse stock IDs with Binance pairs. */
const CWE = (() => {
  const members=new Map(), instruments=new Map(), quotes=new Map(), cache=new Map(), pending=new Map();
  const ISIN=/^[A-Z]{2}[A-Z0-9]{10}$/, CODE=/^[A-Z0-9_-]{1,24}$/i;
  const tabs=['DAX','MDAX','SDAX','Aktien','ETFs','Indizes'];
  const day=864e5, date=t=>new Date(t).toISOString().slice(0,10);
  const known={DE0007164600:'SAP',DE0007030009:'RHM',DE0007236101:'SIE',DE0008404005:'ALV',DE0005557508:'DTE',DE0007100000:'MBG',DE0005190003:'BMW',DE0005140008:'DBK',DE000A1EWWW0:'ADS',DE000BASF111:'BAS',DE0007664039:'VOW3',DE000ENER6Y0:'ENR'};
  for(const [group,rows] of Object.entries(CW_EQUITY_GROUPS))for(const [isin,name] of rows){
    const id='XETRA'+isin, m={id,isin,name,group,code:known[isin]||'',exchange:'XETRA',currency:'EUR',type:'Aktie'};
    members.set(isin,m);instruments.set(id,m);
  }
  for(const [isin,code,name] of [
    ['IE00B4L5Y983','EUNL','iShares Core MSCI World UCITS ETF'],
    ['IE00B5BMR087','SXR8','iShares Core S&P 500 UCITS ETF'],
    ['IE00BK5BQT80','VWCE','Vanguard FTSE All-World UCITS ETF'],
    ['DE0005933931','EXS1','iShares Core DAX UCITS ETF'],
    ['DE0005933923','EXS3','iShares MDAX UCITS ETF'],
    ['IE00BF4RFH31','IUSN','iShares MSCI World Small Cap UCITS ETF']
  ]) instruments.set('XETRA'+isin,{id:'XETRA'+isin,isin,code,name,group:'ETFs',exchange:'XETRA',currency:'EUR',type:'ETF'});
  for(const [name,isin] of [['DAX','DE0008469008'],['MDAX','DE0008467416'],['SDAX','DE0009653386']]){
    const id='INDEX'+name;instruments.set(id,{id,isin,code:'',name,group:'Indizes',exchange:'INDX',currency:'Pkt.',type:'Index'});
  }
  // Persist only instrument metadata selected on this device, not vendor prices.
  for(const m of store.get('equityMeta',[])||[])if(m&&typeof m.id==='string'&&isEquity(m.id)&&CODE.test(m.code)&&['XETRA','INDX'].includes(m.exchange)&&typeof m.name==='string'){
    const original=instruments.get(m.id);
    if(original&&original.exchange!==m.exchange)continue;
    instruments.set(m.id,{...m,...(original?{group:original.group,isin:original.isin}:{}),currency:m.exchange==='INDX'?'Pkt.':'EUR'});
  }
  const get=id=>instruments.get(id);
  const label=id=>get(id)?.code||get(id)?.name||id;
  const display=id=>get(id)?.exchange==='INDX'?get(id).name:label(id)+' · EUR';
  const displayName=id=>get(id)?.name||id;
  const unit=id=>get(id)?.currency||'EUR';
  const useXetra=id=>get(id)?.exchange==='XETRA'&&!enabled();
  const canPick=id=>enabled()||useXetra(id)&&CWX.opted();
  const source=id=>useXetra(id)?'Xetra · verzögert'+(quotes.get(id)?.partial?' · Teilkurse':''):get(id)?.exchange==='INDX'?'EODHD · Index · Tagesschluss':'EODHD · Xetra · Tagesschluss';
  let token='';try{token=sessionStorage.getItem('cw.equity.key')||''}catch{}
  let keyEpoch=0;
  const enabled=()=>!!token;
  function setKey(key){if(!/^[A-Za-z0-9._-]{8,120}$/.test(key)||key==='demo')throw Error('Bitte persönlichen EODHD-API-Key eingeben.');
    keyEpoch++;token=key;try{sessionStorage.setItem('cw.equity.key',key)}catch{} cache.clear();quotes.clear();for(const id of Object.keys(PX))if(isEquity(id))delete PX[id];}
  function clearKey(){keyEpoch++;token='';try{sessionStorage.removeItem('cw.equity.key')}catch{}cache.clear();quotes.clear();for(const id of Object.keys(PX))if(isEquity(id))delete PX[id];}
  const today=()=>date(Date.now());
  function budget(){const b=store.get('equityBudget',{});return b.date===today()&&Number.isInteger(b.used)?Math.max(0,Math.min(20,b.used)):0;}
  async function req(path,params={}){
    if(!enabled())throw Error('EODHD: Bitte persönlichen kostenlosen API-Key unter Symbolsuche → Aktien einrichten.');
    const epoch=keyEpoch;
    const reserve=()=>{const used=budget();if(used>=20)throw Error('Kostenloses Tageslimit (20 Abfragen auf diesem Gerät) erreicht.');localStorage.setItem('cw.equityBudget',JSON.stringify({date:today(),used:used+1}));};
    if(navigator.locks?.request)await navigator.locks.request('chartwerk-equity-limit',reserve);else reserve();
    if(epoch!==keyEpoch)throw Error('EODHD-Verbindung wurde geändert.');
    const u=new URL('https://eodhd.com/api/'+path);u.search=new URLSearchParams({api_token:token,fmt:'json',...params});
    let r;try{r=await fetch(u,{cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)})}catch{throw Error('EODHD nicht erreichbar (Netzwerk oder Browser-Freigabe).');}
    if(epoch!==keyEpoch)throw Error('EODHD-Verbindung wurde geändert.');
    if(!r.ok)throw Error(r.status===429?'EODHD-Abruflimit erreicht.':r.status===401||r.status===403?'EODHD: Key oder Tarif erlaubt diese Daten nicht.':'EODHD: Kursdaten derzeit nicht verfügbar (HTTP '+r.status+').');
    let body;try{body=await r.json()}catch{throw Error('EODHD: Ungültige Antwort.');}
    if(!Array.isArray(body))throw Error('EODHD: Keine gültige Datenliste geliefert.');
    return body;
  }
  function saveMeta(m){const arr=store.get('equityMeta',[]).filter(x=>x.id!==m.id);arr.push(m);store.set('equityMeta',arr.slice(-300));}
  let fetched=new Set(), catalogPending=new Map();
  async function catalog(exchange){
    if(fetched.has(exchange))return;
    if(catalogPending.has(exchange))return catalogPending.get(exchange);
    const task=req('exchange-symbol-list/'+exchange).then(rows=>{
      if(!rows.length||rows.length>30000)throw Error('EODHD: Symbolkatalog leer oder ungültig.');
      const seen=new Set();
      for(const row of rows){
        const code=String(row.Code||'').toUpperCase(),isin=String(row.Isin||row.ISIN||'').toUpperCase(), name=String(row.Name||'').slice(0,180);
        if(!CODE.test(code)||!name||String(row.Exchange||'').toUpperCase()!==exchange)continue;
        if(exchange==='INDX'){
          // Require exact index ISIN so the price and performance variants
          // can never accidentally stand in for one another.
          const m=[...instruments.values()].find(x=>x.exchange==='INDX'&&x.isin===isin);
          if(m&&!seen.has(m.id)){instruments.set(m.id,{...m,code});seen.add(m.id);}
          continue;
        }
        if(row.Currency!=='EUR'||!ISIN.test(isin)||!/(stock|etf)/i.test(row.Type||''))continue;
        const id='XETRA'+isin;if(seen.has(id))continue;seen.add(id);
        const old=instruments.get(id), type=/etf/i.test(row.Type)?'ETF':'Aktie';
        instruments.set(id,{id,isin,code,name:old?.name||name,group:old?.group||(type==='ETF'?'ETFs':'Aktien'),exchange,currency:'EUR',type});
      }
      fetched.add(exchange);
    }).finally(()=>catalogPending.delete(exchange));
    catalogPending.set(exchange,task);return task;
  }
  const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  function search(tab,q=''){
    const needle=norm(q);return [...instruments.values()].filter(m=>(tab==='Aktien'?m.type==='Aktie':tab==='ETFs'?m.type==='ETF':m.group===tab)&&(!needle||[m.name,m.code,m.isin,m.isin.startsWith('DE000')?m.isin.slice(5,11):''].some(s=>norm(s).includes(needle))))
      .sort((a,b)=>a.name.localeCompare(b.name,'de')).slice(0,needle?150:tab==='Aktien'||tab==='ETFs'?120:200);
  }
  // An absent or disallowed symbol is an explicit error, never a synthetic candle.
  function validate(rows){
    if(rows.length>5000)throw Error('EODHD: Zu viele Tageskerzen.');
    const m=new Map(),max=Date.parse(today());
    for(const row of rows){
      const str=row?.date,t=typeof str==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(str)?Date.parse(str):NaN;
      const v=[row?.open,row?.high,row?.low,row?.close,row?.volume];
      if(!Number.isFinite(t)||date(t)!==str||t>max||[0,6].includes(new Date(t).getUTCDay())||v.slice(0,4).some(x=>typeof x!=='number'||!Number.isFinite(x)||x<=0)||v[1]<Math.max(v[0],v[2],v[3])||v[2]>Math.min(v[0],v[1],v[3])||v[4]!=null&&(typeof v[4]!=='number'||!Number.isFinite(v[4])||v[4]<0))throw Error('EODHD: Ungültige Tageskerzen; keine Daten übernommen.');
      if(m.has(t))throw Error('EODHD: Doppelte Handelstage; keine Daten übernommen.');
      m.set(t,{t0:t,open:v[0],high:v[1],low:v[2],close:v[3],volume:v[4]??0,missingVolume:v[4]==null});
    }
    return [...m.values()].sort((a,b)=>a.t0-b.t0);
  }
  const allowed=tf=>['1d','1w','1M'].includes(tf);
  const safeTf=tf=>allowed(tf)?tf:'1d';
  function aggregate(rows,tf){
    if(!allowed(tf))throw Error('Für Aktien stehen kostenlose Tages-, Wochen- und Monatskerzen zur Verfügung.');
    let out=[];
    for(const r of rows){
      const d=new Date(r.t0),t=tf==='1M'?Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1):tf==='1w'?r.t0-((d.getUTCDay()+6)%7)*day:r.t0;
      const p=out.at(-1);
      if(p&&p.t0===t){p.high=Math.max(p.high,r.high);p.low=Math.min(p.low,r.low);p.close=r.close;p.volume+=r.volume;}
      else out.push(mkBar(t,r.open,r.high,r.low,r.close,r.volume,tf));
    }
    return out;
  }
  function quote(id,rows){
    const last=rows.at(-1),prev=rows.at(-2);
    if(!last)return;
    const q={c:last.close,o:last.open,h:last.high,l:last.low,v:last.missingVolume?null:last.volume,q:null,base:prev&&!prev.partial?prev.close:null,date:date(last.t0)+(last.last? ' · '+new Date(last.last).toLocaleTimeString('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'})+' MEZ/MESZ':'')+(last.partial?' · unvollständig':''),partial:!!last.partial};
    quotes.set(id,q);PX[id]=q;listDirty=true;detailsDirty=true;
  }
  async function daily(id,force=false){
    if(!enabled())throw Error('EODHD: Bitte zuerst einen persönlichen kostenlosen API-Key einrichten.');
    const c=cache.get(id);if(c&&c.day===today()&&!force)return c.rows;
    if(pending.has(id))return pending.get(id);
    const task=(async()=>{
      let m=get(id);if(!m)throw Error('Symbol nicht bekannt. Xetra-Katalog in der Symbolsuche laden.');
      if(!m.code){await catalog(m.exchange);m=get(id);}
      if(!m.code)throw Error('EODHD: Dieses Instrument konnte nicht eindeutig zugeordnet werden.');
      const rows=validate(await req('eod/'+encodeURIComponent(m.code+'.'+m.exchange),{period:'d',from:date(Date.now()-365*day),to:today(),order:'a'}));
      if(!rows.length)throw Error('EODHD: Keine Kursdaten für dieses Symbol im kostenlosen Tarif.');
      cache.set(id,{day:today(),rows});saveMeta(m);quote(id,rows);return rows;
    })().finally(()=>pending.delete(id));
    pending.set(id,task);return task;
  }
  async function xetraRows(id,force=false){
    if(!CWX.opted())throw Error('Xetra in der Symbolsuche aktivieren.');
    let error;try{await CWX.sync(force);}catch(e){error=e;}
    const rows=await CWX.history(get(id).isin);
    if(!rows.length)throw error||Error('Noch keine Xetra-Daten für dieses Symbol. Offizielle Datei in der Symbolsuche importieren.');
    quote(id,rows);if(error&&force)toast('Xetra · lokales Archiv',error.message);
    return rows;
  }
  async function archiveQuotes(){
    if(!CWX.opted()||enabled())return;
    for(const id of new Set(S.watch.concat(S.sym).filter(useXetra))){
      const rows=await CWX.history(get(id).isin);if(rows.length)quote(id,rows);
    }
    renderList();head();
  }
  async function bars(id,tf,endTime){if(endTime!=null)return [];return aggregate(await (useXetra(id)?xetraRows(id):daily(id)),tf);}
  const change=(id,price)=>{const b=quotes.get(id)?.base;return Number.isFinite(price)&&Number.isFinite(b)&&b>0?{delta:price-b,pct:(price/b-1)*100}:{delta:null,pct:null};};
  const dateFor=id=>quotes.get(id)?.date||'';
  async function refresh(id){await (useXetra(id)?xetraRows(id,true):daily(id,true));if(S.sym===id)await load();else renderList();}
  return {tabs,get,label,display,displayName,unit,source,enabled,canPick,useXetra,archiveQuotes,setKey,clearKey,budget,catalog,search,validate,aggregate,allowed,safeTf,bars,change,dateFor,refresh};
})();
