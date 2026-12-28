/* Keyless Xetra reference and delayed trade archive. Legacy venue IDs are kept
   only for existing layouts/watchlists/drawings; no paid or key-based quote requests. */
const CWE = (() => {
  const members=new Map(), instruments=new Map(), quotes=new Map();
  const ISIN=/^[A-Z]{2}[A-Z0-9]{10}$/, CODE=/^[A-Z0-9][A-Z0-9_.-]{0,23}$/i;
  const tabs=['DAX','MDAX','SDAX','Aktien','USA','International','ETFs'];
  // Provider exchange codes, never MICs in the EOD ticker suffix.
  const exchanges={US:'USA',LSE:'London',TO:'Toronto',V:'TSX Venture',NEO:'Canada NEO',PA:'Paris',AS:'Amsterdam',BR:'Brüssel',SW:'Schweiz',MC:'Madrid',LS:'Lissabon',VI:'Wien',CO:'Kopenhagen',ST:'Stockholm',OL:'Oslo',HE:'Helsinki',IR:'Irland',MI:'Mailand',PR:'Prag',WAR:'Warschau',BUD:'Budapest',F:'Frankfurt',STU:'Stuttgart',MU:'München',HA:'Hannover',DU:'Düsseldorf',HM:'Hamburg',AU:'Australien',HK:'Hongkong',TSE:'Japan',SHG:'Shanghai',SHE:'Shenzhen',KO:'Korea',KQ:'KOSDAQ',TW:'Taiwan',TWO:'Taiwan OTC',SG:'Singapur',NSE:'Indien NSE',BSE:'Indien BSE',JSE:'Johannesburg',SA:'Brasilien',MX:'Mexiko',BA:'Buenos Aires',AT:'Athen',BK:'Thailand',JK:'Jakarta',KLSE:'Malaysia',PSE:'Philippinen',VN:'Vietnam',IS:'Istanbul',TA:'Tel Aviv',RO:'Bukarest',ZSE:'Zagreb',SN:'Chile',CM:'Colombo',KAR:'Karachi',EGX:'Ägypten',LIM:'Lima'};
  const international=ex=>Object.hasOwn(exchanges,ex);
  const xetraCatalogUrl='https://www.cashmarket.deutsche-boerse.com/resource/blob/1528/b52ea43a2edac92e8283d40645d1c076/data/t7-xetr-allTradableInstruments.csv';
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
    ['US67066G1040','NVD','NVIDIA Corp.','918422'],
    ['US0231351067','AMZ','Amazon.com Inc.','906866'],
    ['US88160R1014','TL0','Tesla Inc.','A1CX3T'],
    ['US02079K3059','ABEA','Alphabet Inc. Class A','A14Y6F'],
    ['US30303M1027','FB2A','Meta Platforms','A1JWVX']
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
  const useXetra=id=>get(id)?.exchange==='XETRA';
  const canPick=id=>useXetra(id)&&CWX.opted();
  const source=id=>useXetra(id)?'Xetra · verzögert'+(quotes.get(id)?.partial?' · Teilkurse':''):'Kein kostenloser Direktkurs · '+venue(id);
  // Retire the obsolete key and quota counter without altering persisted symbols.
  try{sessionStorage.removeItem('cw.equity.key');localStorage.removeItem('cw.equityBudget');}catch{}
  function saveMeta(m){if(!m?.code)return;const arr=store.get('equityMeta',[]).filter(x=>x.id!==m.id);arr.push(m);const keep=new Set(S.watch.concat(S.sym,m.id));store.set('equityMeta',arr.filter((x,i)=>keep.has(x.id)||i>=arr.length-300));}
  const remember=id=>saveMeta(get(id));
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
  const aliases={GB0002875804:['BTI','BATS'],US0378331005:['AAPL'],US5949181045:['MSFT'],US67066G1040:['NVDA'],US0231351067:['AMZN'],US88160R1014:['TSLA'],US02079K3059:['GOOGL'],US30303M1027:['META']};
  const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  function search(tab,q=''){
    const needle=norm(q);
    const list=[...instruments.values()].filter(m=>m.exchange==='XETRA'&&(tab==='Aktien'?m.type==='Aktie':tab==='ETFs'?m.type==='ETF':tab==='USA'?m.isin.startsWith('US')&&m.type==='Aktie':tab==='International'?!m.isin.startsWith('DE')&&m.type==='Aktie':m.group===tab)&&(!needle||[m.name,m.code,m.isin,m.wkn,m.isin.startsWith('DE000')?m.isin.slice(5,11):'',m.code+'.'+m.exchange,...(aliases[m.isin]||[])].some(s=>norm(s).includes(needle))));
    return list.sort((a,b)=>(needle&&norm(b.code)===needle)-(needle&&norm(a.code)===needle)||a.name.localeCompare(b.name,'de')).slice(0,needle?150:['Aktien','ETFs','USA','International'].includes(tab)?120:200);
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
  async function xetraRows(id,force=false){
    if(!useXetra(id))throw Error('Diese Börsennotierung hat keinen kostenlosen Direktfeed. Bitte die Xetra-Notierung in EUR wählen. Gespeicherte Zeichnungen bleiben erhalten.');
    if(!CWX.opted())throw Error('Xetra in der Symbolsuche aktivieren.');
    let error;try{await CWX.sync(force);}catch(e){error=e;}
    const rows=await CWX.history(get(id).isin);
    if(!rows.length)throw error||Error('Noch keine Xetra-Daten für dieses Symbol. Offizielle Datei in der Symbolsuche importieren.');
    saveMeta(get(id));quote(id,rows);if(error&&force)toast('Xetra · lokales Archiv',error.message);
    return rows;
  }
  async function archiveQuotes(){
    if(!CWX.opted())return;
    const ids=[...instruments.values()].filter(m=>m.exchange==='XETRA').map(m=>m.isin);
    const histories=await CWX.histories(ids);
    for(const [isin,rows] of histories)if(rows.length)quote('XETRA'+isin,rows);
    renderList();head();
  }
  async function bars(id,tf,endTime){if(endTime!=null)return [];return aggregate(await xetraRows(id),tf);}
  const change=(id,price)=>{const b=quotes.get(id)?.base;return Number.isFinite(price)&&Number.isFinite(b)&&b>0?{delta:price-b,pct:(price/b-1)*100}:{delta:null,pct:null};};
  const dateFor=id=>quotes.get(id)?.date||'';
  async function refresh(id){await xetraRows(id,true);await archiveQuotes();if(S.sym===id)await load();else renderList();}
  let catalogAttempt=false, catalogTask;
  async function syncCatalogueAndQuotes(force=false){
    if(!CWX.opted())throw Error('Bitte Xetra-Bedingungen zuerst bestätigen.');
    if(catalogTask)return catalogTask;
    catalogTask=(async()=>{
      let count=0,n=0,errors=[];
      const saved=store.get('xetraReference',[]);
      if(force||!catalogAttempt&&(!Array.isArray(saved)||!saved.length)){
        catalogAttempt=true;
        try{count=await loadXetraCatalog();}catch(e){errors.push(e.message);}
      }
      try{n=await CWX.sync(force);}catch(e){errors.push(e.message);}
      await archiveQuotes();
      return {count,n,errors};
    })().finally(()=>catalogTask=null);
    return catalogTask;
  }
  return {tabs,get,label,display,displayName,unit,venue,xetraCatalogUrl,importXetraCatalog,loadXetraCatalog,remember,source,canPick,useXetra,archiveQuotes,syncCatalogueAndQuotes,search,aggregate,allowed,safeTf,bars,change,dateFor,refresh};
})();
