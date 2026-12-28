/* Private bring-your-own EODHD key. No stock prices or credentials are served
   by Chartwerk. Daily data only; never confuse stock IDs with Binance pairs. */
const CWE = (() => {
  const members=new Map(), instruments=new Map(), quotes=new Map(), cache=new Map(), pending=new Map();
  const ISIN=/^[A-Z]{2}[A-Z0-9]{10}$/, CODE=/^[A-Z0-9][A-Z0-9_.-]{0,23}$/i;
  const tabs=['DAX','MDAX','SDAX','Aktien','USA','International','ETFs','Indizes'];
  // Provider exchange codes, never MICs in the EOD ticker suffix.
  const exchanges={US:'USA',LSE:'London',TO:'Toronto',V:'TSX Venture',NEO:'Canada NEO',PA:'Paris',AS:'Amsterdam',BR:'Brüssel',SW:'Schweiz',MC:'Madrid',LS:'Lissabon',VI:'Wien',CO:'Kopenhagen',ST:'Stockholm',OL:'Oslo',HE:'Helsinki',IR:'Irland',MI:'Mailand',PR:'Prag',WAR:'Warschau',BUD:'Budapest',F:'Frankfurt',STU:'Stuttgart',MU:'München',HA:'Hannover',DU:'Düsseldorf',HM:'Hamburg',AU:'Australien',HK:'Hongkong',TSE:'Japan',SHG:'Shanghai',SHE:'Shenzhen',KO:'Korea',KQ:'KOSDAQ',TW:'Taiwan',TWO:'Taiwan OTC',SG:'Singapur',NSE:'Indien NSE',BSE:'Indien BSE',JSE:'Johannesburg',SA:'Brasilien',MX:'Mexiko',BA:'Buenos Aires',AT:'Athen',BK:'Thailand',JK:'Jakarta',KLSE:'Malaysia',PSE:'Philippinen',VN:'Vietnam',IS:'Istanbul',TA:'Tel Aviv',RO:'Bukarest',ZSE:'Zagreb',SN:'Chile',CM:'Colombo',KAR:'Karachi',EGX:'Ägypten',LIM:'Lima'};
  const international=ex=>Object.hasOwn(exchanges,ex);
  const xetraCatalogUrl='https://www.cashmarket.deutsche-boerse.com/resource/blob/1528/b52ea43a2edac92e8283d40645d1c076/data/t7-xetr-allTradableInstruments.csv';
  const usVenues=new Set(['US','NYSE','NASDAQ','NYSE ARCA','NYSE MKT','NYSE AMERICAN','AMEX','BATS','CBOE','PINK','OTC','OTCQX','OTCQB','OTCM','NMFQS','NASDAQ CAPITAL MARKET','NASDAQ GLOBAL MARKET','NASDAQ GLOBAL SELECT']);
  const currencyOK=c=>typeof c==='string'&&/^[A-Z]{3}$/.test(c);
  const globalId=(exchange,code)=>'EQ'+exchange+'_'+code;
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
  // Verified Xetra listings; EOD and Xetra listings have separate drawing IDs.
  for(const [isin,code,name,wkn] of [
    ['GB0002875804','BMT','British American Tobacco','916018'],
    ['US0378331005','APC','Apple Inc.','865985'],
    ['US5949181045','MSF','Microsoft Corp.','870747'],
    ['US67066G1040','NVD','NVIDIA Corp.','918422']
  ])instruments.set('XETRA'+isin,{id:'XETRA'+isin,isin,code,name,wkn,group:'International',exchange:'XETRA',currency:'EUR',type:'Aktie'});
  for(const [code,name,venue] of [
    ['AAPL','Apple','NASDAQ'],['MSFT','Microsoft','NASDAQ'],['NVDA','NVIDIA','NASDAQ'],['AMZN','Amazon','NASDAQ'],
    ['GOOGL','Alphabet Class A','NASDAQ'],['GOOG','Alphabet Class C','NASDAQ'],['META','Meta Platforms','NASDAQ'],['TSLA','Tesla','NASDAQ'],
    ['AVGO','Broadcom','NASDAQ'],['AMD','Advanced Micro Devices','NASDAQ'],['NFLX','Netflix','NASDAQ'],['PLTR','Palantir','NASDAQ'],
    ['COIN','Coinbase','NASDAQ'],['MSTR','Strategy','NASDAQ'],['JPM','JPMorgan Chase','NYSE'],['V','Visa','NYSE'],
    ['MA','Mastercard','NYSE'],['WMT','Walmart','NASDAQ'],['KO','Coca-Cola','NYSE'],['PEP','PepsiCo','NASDAQ'],
    ['XOM','Exxon Mobil','NYSE'],['CVX','Chevron','NYSE'],['JNJ','Johnson & Johnson','NYSE'],['PG','Procter & Gamble','NYSE'],
    ['MO','Altria','NYSE'],['PM','Philip Morris International','NYSE'],['BTI','British American Tobacco ADR','NYSE']
  ])instruments.set(globalId('US',code),{id:globalId('US',code),code,name,venue,isin:code==='BTI'?'US1104481072':'',group:'USA',exchange:'US',currency:'USD',type:'Aktie'});
  instruments.set(globalId('LSE','BATS'),{id:globalId('LSE','BATS'),code:'BATS',name:'British American Tobacco',isin:'GB0002875804',group:'International',exchange:'LSE',currency:'GBX',type:'Aktie',venue:'LSE'});
  for(const [code,name,venue] of [['SPY','SPDR S&P 500 ETF Trust','NYSE ARCA'],['QQQ','Invesco QQQ Trust','NASDAQ'],['VOO','Vanguard S&P 500 ETF','NYSE ARCA'],['VTI','Vanguard Total Stock Market ETF','NYSE ARCA']])instruments.set(globalId('US',code),{id:globalId('US',code),code,name,venue,isin:'',group:'USA',exchange:'US',currency:'USD',type:'ETF'});
  // Keep the user's imported Xetra reference metadata locally (not vendor prices).
  for(const a of (CWX.opted()?store.get('xetraReference',[]):[])||[]){
    if(!Array.isArray(a)||a.length!==5)continue;
    const [isin,code,name,wkn,type]=a;
    if(!ISIN.test(isin)||!CODE.test(code)||typeof name!=='string'||!['Aktie','ETF'].includes(type))continue;
    const id='XETRA'+isin,old=instruments.get(id);
    instruments.set(id,{...old,id,isin,code,name:old?.name||name.slice(0,180),wkn:/^[A-Z0-9]{6}$/.test(wkn)?wkn:'',group:old?.group||(type==='ETF'?'ETFs':isin.startsWith('DE')?'Aktien':'International'),exchange:'XETRA',currency:'EUR',type});
  }
  // Persist only instrument metadata selected on this device, not vendor prices.
  for(const m of store.get('equityMeta',[])||[])if(m&&typeof m.id==='string'&&isEquity(m.id)&&CODE.test(m.code)&&typeof m.name==='string'){
    const original=instruments.get(m.id);
    if(original&&original.exchange!==m.exchange)continue;
    if(international(m.exchange)&&m.id===globalId(m.exchange,m.code)&&currencyOK(m.currency)&&['Aktie','ETF'].includes(m.type)){
      instruments.set(m.id,{...m,isin:ISIN.test(m.isin)?m.isin:'',group:m.exchange==='US'?'USA':'International'});continue;
    }
    if(!['XETRA','INDX'].includes(m.exchange)||m.exchange==='XETRA'&&m.id!=='XETRA'+m.isin||m.exchange==='INDX'&&!original)continue;
    instruments.set(m.id,{...m,...(original?{group:original.group,isin:original.isin}:{}),currency:m.exchange==='INDX'?'Pkt.':'EUR'});
  }
  const get=id=>instruments.get(id);
  const label=id=>get(id)?.code||get(id)?.name||id;
  const display=id=>get(id)?.exchange==='INDX'?get(id).name:label(id)+' · '+unit(id);
  const displayName=id=>get(id)?.name||id;
  const unit=id=>get(id)?.currency||'EUR';
  const venue=id=>get(id)?.venue||get(id)?.exchange||'';
  const useXetra=id=>get(id)?.exchange==='XETRA'&&!enabled();
  const canPick=id=>!!get(id)&&(enabled()||useXetra(id)&&CWX.opted());
  const source=id=>useXetra(id)?'Xetra · verzögert'+(quotes.get(id)?.partial?' · Teilkurse':''):get(id)?.exchange==='INDX'?'EODHD · Index · Tagesschluss':'EODHD · '+venue(id)+' · Tagesschluss';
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
  function saveMeta(m){if(!m?.code)return;const arr=store.get('equityMeta',[]).filter(x=>x.id!==m.id);arr.push(m);const keep=new Set(S.watch.concat(S.sym,m.id));store.set('equityMeta',arr.filter((x,i)=>keep.has(x.id)||i>=arr.length-300));}
  const remember=id=>saveMeta(get(id));
  function ingestRows(rows,exchange=''){
    const seen=new Set();let count=0;
    for(const row of rows){
      const code=String(row.Code||'').toUpperCase(),isin=String(row.Isin||row.ISIN||'').toUpperCase(),name=String(row.Name||'').trim().slice(0,180);
      const reported=String(row.Exchange||'').toUpperCase(), ex=exchange||reported;
      if(!CODE.test(code)||!name||!(reported===ex||ex==='US'&&usVenues.has(reported)))continue;
      if(ex==='INDX'){
        const m=[...instruments.values()].find(x=>x.exchange==='INDX'&&x.isin===isin);
        if(m&&!seen.has(m.id)){instruments.set(m.id,{...m,code});seen.add(m.id);count++;}
        continue;
      }
      const type=/^ETF$/i.test(row.Type||'')?'ETF':/stock|depositary receipt|\bADR\b/i.test(row.Type||'')?'Aktie':null;
      if(!type||!currencyOK(row.Currency))continue;
      if(ex==='XETRA'){
        if(row.Currency!=='EUR'||!ISIN.test(isin))continue;
        const id='XETRA'+isin;if(seen.has(id))continue;seen.add(id);
        const old=instruments.get(id);
        instruments.set(id,{...old,id,isin,code,name:old?.name||name,group:old?.group||(type==='ETF'?'ETFs':'Aktien'),exchange:ex,currency:'EUR',type});count++;
      }else if(international(ex)){
        const id=globalId(ex,code);if(seen.has(id))continue;seen.add(id);
        const old=instruments.get(id),m={id,isin:ISIN.test(isin)?isin:'',code,name,group:ex==='US'?'USA':'International',exchange:ex,currency:row.Currency,type,venue:reported==='US'?old?.venue||'US':reported};
        instruments.set(id,m);count++;
        // Search response may contain a dated previous close. No fabricated change.
        if(!quotes.has(id)&&typeof row.previousClose==='number'&&row.previousClose>0&&Number.isFinite(row.previousClose)&&/^\d{4}-\d{2}-\d{2}$/.test(row.previousCloseDate||'')&&Number.isFinite(Date.parse(row.previousCloseDate))&&date(Date.parse(row.previousCloseDate))===row.previousCloseDate&&row.previousCloseDate<=today()){
          const q={c:row.previousClose,base:null,date:row.previousCloseDate};quotes.set(id,q);PX[id]=q;listDirty=true;detailsDirty=true;
        }
      }
    }
    return count;
  }
  let fetched=new Set(), catalogPending=new Map();
  async function catalog(exchange){
    if(!['XETRA','INDX'].includes(exchange)&&!international(exchange))throw Error('Börse nicht unterstützt.');
    if(fetched.has(exchange))return;
    if(catalogPending.has(exchange))return catalogPending.get(exchange);
    const task=req('exchange-symbol-list/'+exchange).then(rows=>{
      if(!rows.length||rows.length>100000)throw Error('EODHD: Symbolkatalog leer oder ungültig.');
      const n=ingestRows(rows,exchange);if(!n)throw Error('EODHD: Keine passenden Aktien oder ETFs im Katalog.');
      fetched.add(exchange);return n;
    }).finally(()=>catalogPending.delete(exchange));
    catalogPending.set(exchange,task);return task;
  }
  async function remoteSearch(query,exchange=''){
    query=query.trim();
    if(query.length<2||query.length>100)throw Error('Bitte 2–100 Zeichen für die Börsensuche eingeben.');
    if(exchange&&!international(exchange))throw Error('Börse nicht unterstützt.');
    const rows=await req('search/'+encodeURIComponent(query),{limit:'100',...(exchange?{exchange}:{})});
    if(rows.length>500)throw Error('EODHD: Ungültige Suchantwort.');
    return ingestRows(rows,exchange);
  }
  // Parse the official semicolon-separated reference catalogue, not quotes.
  function csvFields(line){
    const out=[];let field='',quoted=false;
    for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}else if(c===';'&&!quoted){out.push(field.trim());field='';}else field+=c;}
    if(quoted)throw Error('Xetra: Ungültige CSV-Zeile.');out.push(field.trim());return out;
  }
  function importXetraCatalog(text){
    if(typeof text!=='string'||text.length>25000000)throw Error('Xetra: Stammdatendatei zu groß.');
    const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);
    if(!/^Market\s*[:;]\s*XETR\b/i.test(lines[0]))throw Error('Xetra: Nur Original-Stammdaten für XETR importieren.');
    const header=csvFields(lines[2]||'').map(s=>s.toLowerCase()),ix=n=>header.indexOf(n.toLowerCase());
    const idx=['Product Status','Instrument Status','Instrument','ISIN','WKN','Mnemonic','MIC Code','Instrument Type','Currency'].map(ix);if(idx[0]<0)idx[0]=ix('Market Segment Status');
    if(idx.some(i=>i<0))throw Error('Xetra: Unbekanntes Stammdatenformat.');
    const rows=new Map();
    for(const line of lines.slice(3)){
      if(!line.trim())continue;const r=csvFields(line),[ps,st,name,isin,wkn,code,mic,type,currency]=idx.map(i=>r[i]||'');
      if(ps!=='Active'||st!=='Active'||mic!=='XETR'||currency!=='EUR'||!['CS','ETF'].includes(type)||!ISIN.test(isin)||!CODE.test(code)||!name)continue;
      const id='XETRA'+isin,old=instruments.get(id);
      if(!rows.has(id))rows.set(id,{...old,id,isin,code,name:old?.name||name.slice(0,180),wkn:/^[A-Z0-9]{6}$/.test(wkn)?wkn:'',group:old?.group||(type==='ETF'?'ETFs':isin.startsWith('DE')?'Aktien':'International'),exchange:'XETRA',currency:'EUR',type:type==='ETF'?'ETF':'Aktie'});
    }
    if(!rows.size)throw Error('Xetra: Keine aktiven EUR-Aktien oder ETFs in der Datei.');
    for(const [id,m] of rows)instruments.set(id,m);
    if(CWX.opted()&&rows.size<=10000)store.set('xetraReference',[...rows.values()].map(m=>[m.isin,m.code,m.name,m.wkn,m.type]));
    return rows.size;
  }
  async function loadXetraCatalog(){
    let r;try{r=await fetch(xetraCatalogUrl,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});}catch{throw Error('Xetra: Browser-Abruf nicht möglich. Original-CSV herunterladen und importieren.');}
    if(!r.ok)throw Error('Xetra: CSV herunterladen und importieren (HTTP '+r.status+').');
    return importXetraCatalog(await r.text());
  }
  const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  function search(tab,q=''){
    const needle=norm(q);
    const list=[...instruments.values()].filter(m=>(tab==='Aktien'?m.type==='Aktie':tab==='ETFs'?m.type==='ETF':tab==='USA'?m.exchange==='US'||m.exchange==='XETRA'&&m.isin.startsWith('US')&&m.type==='Aktie':tab==='International'?international(m.exchange)&&m.exchange!=='US'||m.exchange==='XETRA'&&!m.isin.startsWith('DE')&&m.type==='Aktie':m.group===tab)&&(!needle||[m.name,m.code,m.isin,m.wkn,m.isin.startsWith('DE000')?m.isin.slice(5,11):'',m.code+'.'+m.exchange].some(s=>norm(s).includes(needle))));
    return list.sort((a,b)=>(needle&&norm(b.code)===needle)-(needle&&norm(a.code)===needle)||a.name.localeCompare(b.name,'de')).slice(0,needle?150:['Aktien','ETFs','USA','International'].includes(tab)?120:200);
  }
  // An absent or disallowed symbol is an explicit error, never a synthetic candle.
  function validate(rows,exchange){
    if(rows.length>5000)throw Error('EODHD: Zu viele Tageskerzen.');
    const m=new Map(),max=Date.parse(today());
    for(const row of rows){
      const str=row?.date,t=typeof str==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(str)?Date.parse(str):NaN;
      const v=[row?.open,row?.high,row?.low,row?.close,row?.volume];
      if(!Number.isFinite(t)||date(t)!==str||t>max||(!international(exchange)||exchange==='US')&&[0,6].includes(new Date(t).getUTCDay())||v.slice(0,4).some(x=>typeof x!=='number'||!Number.isFinite(x)||x<=0)||v[1]<Math.max(v[0],v[2],v[3])||v[2]>Math.min(v[0],v[1],v[3])||v[4]!=null&&(typeof v[4]!=='number'||!Number.isFinite(v[4])||v[4]<0))throw Error('EODHD: Ungültige Tageskerzen; keine Daten übernommen.');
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
      let m=get(id);if(!m)throw Error('Symbol nicht bekannt. Börsenkatalog in der Symbolsuche laden.');
      if(!m.code){await catalog(m.exchange);m=get(id);}
      if(!m.code)throw Error('EODHD: Dieses Instrument konnte nicht eindeutig zugeordnet werden.');
      const rows=validate(await req('eod/'+encodeURIComponent(m.code+'.'+m.exchange),{period:'d',from:date(Date.now()-365*day),to:today(),order:'a'}),m.exchange);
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
    saveMeta(get(id));quote(id,rows);if(error&&force)toast('Xetra · lokales Archiv',error.message);
    return rows;
  }
  async function archiveQuotes(){
    if(!CWX.opted()||enabled())return;
    const ids=[...instruments.values()].filter(m=>m.exchange==='XETRA').map(m=>m.isin);
    const histories=await CWX.histories(ids);
    for(const [isin,rows] of histories)if(rows.length)quote('XETRA'+isin,rows);
    renderList();head();
  }
  async function bars(id,tf,endTime){if(endTime!=null)return [];return aggregate(await (useXetra(id)?xetraRows(id):daily(id)),tf);}
  const change=(id,price)=>{const b=quotes.get(id)?.base;return Number.isFinite(price)&&Number.isFinite(b)&&b>0?{delta:price-b,pct:(price/b-1)*100}:{delta:null,pct:null};};
  const dateFor=id=>quotes.get(id)?.date||'';
  async function refreshWatch(){
    if(!enabled())throw Error('EODHD-Key zuerst einrichten.');
    const ids=[...new Set(S.watch)].filter(id=>isEquity(id)&&get(id)&&!useXetra(id)).sort((a,b)=>Number(!!PX[a])-Number(!!PX[b]));
    const cap=Math.min(8,20-budget());let loaded=0,failed=0,lastError='';
    for(const id of ids.slice(0,cap)){
      if(budget()>=20)break;
      try{await daily(id,true);loaded++;}catch(e){failed++;lastError=e.message;}
    }
    renderList();head();
    return {loaded,failed,lastError};
  }
  async function refresh(id){await (useXetra(id)?xetraRows(id,true):daily(id,true));if(S.sym===id)await load();else renderList();}
  return {tabs,get,label,display,displayName,unit,venue,exchanges,xetraCatalogUrl,importXetraCatalog,loadXetraCatalog,remoteSearch,remember,source,enabled,canPick,useXetra,archiveQuotes,setKey,clearKey,budget,catalog,search,validate,aggregate,allowed,safeTf,bars,change,dateFor,refresh,refreshWatch};
})();
