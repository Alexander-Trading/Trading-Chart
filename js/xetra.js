/* Deutsche Börse delayed post-trade: private, opt-in, device-local archive.
   Daily consolidated files supersede sampled minute files, never mix sources. */
const CWX = (() => {
  const HOST='https://mfs.deutsche-boerse.com', API=HOST+'/api/', terms=HOST+'/DETR-posttrade';
  const CONSENT='cw.xetra.consent.v1', DB='chartwerk-xetra-v1';
  const dateRE=/\d{4}-\d{2}-\d{2}/, fileRE=/^DETR-posttrade-[A-Za-z0-9_-]+\.json(?:\.gz)?$/;
  const minuteRE=/T\d{2}_\d{2}/, limit=120*1024*1024;
  const opted=()=>localStorage.getItem(CONSENT)==='yes';
  function enable(){localStorage.setItem(CONSENT,'yes');}
  const berlin=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'});
  const day=t=>berlin.format(new Date(t));
  let dbp, busy, lastAttempt=0;
  function db(){
    if(!dbp)dbp=new Promise((resolve,reject)=>{
      const r=indexedDB.open(DB,1);
      r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'name'});
      r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Xetra: Lokaler Speicher nicht verfügbar.'));
    }).catch(e=>{dbp=null;throw e;});
    return dbp;
  }
  async function all(){
    const d=await db();return new Promise((resolve,reject)=>{
      const req=d.transaction('files').objectStore('files').getAll();
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(Error('Xetra-Archiv kann nicht gelesen werden.'));
    });
  }
  async function put(record){
    const d=await db();return new Promise((resolve,reject)=>{
      const tx=d.transaction('files','readwrite');tx.objectStore('files').put(record);
      tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(Error('Xetra: Speichern fehlgeschlagen (Speicherplatz prüfen).'));
    });
  }
  function fileInfo(name){
    if(!fileRE.test(name))throw Error('Keine offizielle DETR-posttrade-Datei.');
    const date=name.match(dateRE)?.[0];
    if(!date||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('Xetra: Ungültiges Dateidatum.');
    const daily=/daily/i.test(name)||/^DETR-posttrade-\d{4}-\d{2}-\d{2}\.json(?:\.gz)?$/.test(name);
    if(!daily&&!minuteRE.test(name))throw Error('Xetra: Unbekannter Dateityp.');
    return {date,daily};
  }
  function add(a,b){
    if(!a)return {...b};
    return {first:Math.min(a.first,b.first),last:Math.max(a.last,b.last),
      open:b.first<a.first?b.open:a.open,close:b.last>=a.last?b.close:a.close,
      high:Math.max(a.high,b.high),low:Math.min(a.low,b.low),volume:a.volume+b.volume};
  }
  function parse(name,text){
    const info=fileInfo(name), bars=Object.create(null), ids=new Set();
    let count=0, shape=0;
    for(const line of text.split(/\r?\n/)){
      if(!line.trim())continue;
      let r;try{r=JSON.parse(line)}catch{throw Error('Xetra: Ungültiges NDJSON; Datei nicht gespeichert.');}
      if(!r||typeof r!=='object'||!('instrumentIdentificationCode' in r)||!('tradingDateAndTime' in r))continue;
      shape++;
      if(r.venueOfExecution!=='XETR'||r.priceCurrency!=='EUR')continue;
      const isin=r.instrumentIdentificationCode,t=Date.parse(r.tradingDateAndTime);
      const n=v=>typeof v==='number'||typeof v==='string'&&/^\d+(?:\.\d+)?$/.test(v)?Number(v):NaN;
      const p=n(r.price),q=n(r.quantity);
      if(!/^[A-Z]{2}[A-Z0-9]{10}$/.test(isin)||!Number.isFinite(t)||t>Date.now()-14*60e3||day(t)!==info.date||!Number.isFinite(p)||p<=0||!Number.isFinite(q)||q<=0)continue;
      // Do not knowingly include cancellation/amendment records in raw candles.
      if(/\b(CANC|AMND|CANCEL|CANCELLATION|AMENDMENT)\b/i.test(JSON.stringify(r.flags??r.mmtFlags??r.mmt??'')))continue;
      const id=r.transactionIdentificationCode;
      if(typeof id==='string'&&id){const key=isin+':'+id;if(ids.has(key))continue;ids.add(key);}
      bars[isin]=add(bars[isin],{first:t,last:t,open:p,high:p,low:p,close:p,volume:q});count++;
    }
    if(text.trim()&&!shape)throw Error('Xetra: Unbekanntes Handelsdatenformat.');
    return {name:name.replace(/\.gz$/,'')+'.gz',...info,bars,count};
  }
  async function decode(blob){
    if(blob.size>limit)throw Error('Xetra: Datei zu groß.');
    const head=new Uint8Array(await blob.slice(0,2).arrayBuffer());
    let stream=blob.stream();
    if(head[0]===31&&head[1]===139){
      if(typeof DecompressionStream==='undefined')throw Error('Bitte GZ-Datei vorher entpacken und JSON importieren.');
      stream=stream.pipeThrough(new DecompressionStream('gzip'));
    }
    const reader=stream.getReader();let size=0,parts=[];
    try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw Error('Xetra: Entpackte Datei zu groß.');}parts.push(value);}}
    finally{reader.releaseLock();}
    return new TextDecoder('utf-8',{fatal:true}).decode(await new Blob(parts).arrayBuffer());
  }
  async function ingest(name,blob){
    if(!opted())throw Error('Bitte zuerst die Xetra-Nutzungsbedingungen lesen und aktivieren.');
    const r=parse(name,await decode(blob));await put(r);return r.count;
  }
  function combine(files,isin){
    const groups=new Map();
    for(const f of files){if(!groups.has(f.date))groups.set(f.date,[]);groups.get(f.date).push(f);}
    const out=[];
    for(const [date,group] of [...groups].sort(([a],[b])=>a.localeCompare(b))){
      const daily=group.filter(f=>f.daily).sort((a,b)=>a.name.localeCompare(b.name)).at(-1);
      const selected=daily?[daily]:group.sort((a,b)=>a.name.localeCompare(b.name));
      let b;for(const f of selected)if(f.bars[isin])b=add(b,f.bars[isin]);
      if(b)out.push({...b,t0:Date.parse(date),partial:!daily||date>=day(Date.now())});
    }
    return out;
  }
  async function history(isin){return combine(await all(),isin);}
  async function histories(isins){
    const files=await all(), available=new Set();
    for(const f of files)for(const isin of Object.keys(f.bars))available.add(isin);
    return new Map(isins.filter(isin=>available.has(isin)).map(isin=>[isin,combine(files,isin).slice(-2)]));
  }
  async function fetchFile(name){
    const r=await fetch(API+'download/'+encodeURIComponent(name),{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(60000)});
    if(!r.ok)throw Error('Xetra: Download HTTP '+r.status);
    return ingest(name,await r.blob());
  }
  async function sync(force=false){
    if(!opted())throw Error('Xetra zuerst aktivieren.');
    if(busy)return busy;
    if(!force&&Date.now()-lastAttempt<15*60e3)return 0;
    lastAttempt=Date.now();
    busy=(async()=>{
      const r=await fetch(API+'DETR-posttrade',{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
      if(!r.ok)throw Error('Xetra: Dateiliste HTTP '+r.status);
      const list=await r.json();
      if(!Array.isArray(list.CurrentFiles))throw Error('Xetra: Unbekannte Dateiliste.');
      const names=list.CurrentFiles.filter(n=>typeof n==='string'&&fileRE.test(n)&&dateRE.test(n)&&n.endsWith('.gz'));
      const saved=new Set((await all()).map(f=>f.name));
      const daily=names.filter(n=>{try{return fileInfo(n).daily&&!saved.has(n)}catch{return false}}).sort().slice(-3);
      // A few newest minutes; no mass scraping. Missing intervals are visibly partial.
      const minutes=names.filter(n=>minuteRE.test(n)&&!saved.has(n)).sort().slice(-3);
      let count=0;
      for(const n of [...daily,...minutes]){await fetchFile(n);count++;}
      return count;
    })().catch(e=>{throw Error('Xetra-Abruf nicht möglich: '+e.message+' · Offizielle Datei herunterladen und importieren.');}).finally(()=>{busy=null;});
    return busy;
  }
  async function importFiles(files){let count=0;for(const f of files)count+=await ingest(f.name,f);return count;}
  return {terms,opted,enable,history,histories,sync,importFiles,parse,combine};
})();
