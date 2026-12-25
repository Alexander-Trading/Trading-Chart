/* Chartwerk Dropbox: optional single-file drawing sync, OAuth PKCE, CAS writes.
   No client secret, refresh token or access token in permanent storage. */
const CWD = (() => {
  'use strict';
  const PATH='/Chartwerk-Zeichnungen.json', LIMIT=5*1024*1024, API='https://api.dropboxapi.com/2/', CONTENT='https://content.dropboxapi.com/2/';
  const PENDING='cw.dropbox.oauth', TOKEN='cw.dropbox.session', KEY='cw.dropbox.appKey', ENABLED='cw.dropbox.enabled', LAST='cw.dropbox.lastScope';
  const scopes='account_info.read files.content.read files.content.write';
  const redirect=new URL('./',location.href).href;
  const $el=id=>document.getElementById(id);
  const local=(k,d=null)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
  const session=k=>{try{return JSON.parse(sessionStorage.getItem(k))}catch{return null}};
  const putSession=(k,v)=>sessionStorage.setItem(k,JSON.stringify(v));
  const dropSession=k=>{try{sessionStorage.removeItem(k)}catch{}};
  const putLocal=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
  let auth=session(TOKEN), busy=false, timer=null, status='', error=false, lastAt=0, backupRows=[], missing=false, authBusy=false, lastConflictAt=0, lastConflictCount=0;
  const validKey=k=>typeof k==='string'&&/^[A-Za-z0-9_-]{8,80}$/.test(k);
  const activeAuth=()=>auth&&validKey(auth.key)&&typeof auth.token==='string'&&typeof auth.account==='string'&&auth.expires>Date.now()+30000;
  const scopeOf=a=>a.key+':'+a.account;
  const enabled=()=>!!activeAuth()&&local(ENABLED)===scopeOf(auth);
  const json=v=>JSON.stringify(v);
  // Canonical comparison ignores object-key ordering and empty symbol lists,
  // but preserves the drawing z-order within each symbol.
  function canonical(v) {
    if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
    if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>json(k)+':'+canonical(v[k])).join(',')+'}';
    return json(v);
  }
  const normalized=v=>Object.fromEntries(Object.entries(CW.cleanDrawings(v)).filter(([,a])=>a.length));
  const same=(a,b)=>canonical(a??null)===canonical(b??null);
  const count=v=>Object.values(v||{}).reduce((n,a)=>n+a.length,0);
  const bytes=v=>new Blob([v]).size;
  function encode(drawings) {
    const s=json({format:'chartwerk-drawings',version:1,drawings});
    if(bytes(s)>LIMIT)throw Error('Zeichnungsdatei größer als 5 MB. Synchronisierung angehalten.');
    return s;
  }
  function decode(s) {
    if(bytes(s)>LIMIT)throw Error('Dropbox-Datei größer als 5 MB.');
    let v;try{v=JSON.parse(s)}catch{throw Error('Dropbox-Datei ist kein gültiges JSON.')}
    if(!v||v.format!=='chartwerk-drawings'||v.version!==1)throw Error('Dropbox-Datei hat ein unbekanntes Format. Nichts überschrieben.');
    return normalized(v.drawings);
  }
  // Deterministic negative IDs for conflicting variants. Repeated attempts
  // reuse the same copy; existing original IDs and styling remain unchanged.
  function copyID(sym,id,d,used) {
    const sig=canonical({...d,id:0}), src=sym+':'+id+':'+sig;
    let a=2166136261,b=0x9e3779b9;
    for(let i=0;i<src.length;i++){a=Math.imul(a^src.charCodeAt(i),16777619)>>>0;b=Math.imul(b^src.charCodeAt(i),2246822519)>>>0}
    let n=-(1+a*1048576+(b&1048575));
    while(used.has(n)&&canonical({...used.get(n),id:0})!==sig)n--;
    return n;
  }
  function merge(base,localDraw,remoteDraw) {
    const result={};let conflicts=0;
    for(const sym of new Set([...Object.keys(base||{}),...Object.keys(localDraw),...Object.keys(remoteDraw)])){
      const b=base?.[sym]||[],l=localDraw[sym]||[],r=remoteDraw[sym]||[];
      if(same(l,r)){if(l.length)result[sym]=l;continue}
      if(same(l,b)){if(r.length)result[sym]=r;continue}
      if(same(r,b)){if(l.length)result[sym]=l;continue}
      const bm=new Map(b.map(d=>[d.id,d])),lm=new Map(l.map(d=>[d.id,d])),rm=new Map(r.map(d=>[d.id,d]));
      const used=new Map([...bm,...lm,...rm]),out=new Map();
      for(const id of new Set([...rm.keys(),...lm.keys(),...bm.keys()])){
        const before=bm.get(id),mine=lm.get(id),theirs=rm.get(id);
        if(same(mine,theirs)){if(mine)out.set(id,mine);continue}
        if(same(mine,before)){if(theirs)out.set(id,theirs);continue}
        if(same(theirs,before)){if(mine)out.set(id,mine);continue}
        // Both independently changed. Edit wins against delete; edit/edit
        // keeps the cloud version and a local copy with a distinct ID.
        conflicts++;
        if(theirs)out.set(id,theirs);
        if(mine&&!theirs)out.set(id,mine);
        if(mine&&theirs){
          const newId=copyID(sym,id,mine,used),d={...mine,id:newId};used.set(newId,d);out.set(newId,d);
        }
      }
      if(out.size)result[sym]=[...out.values()];
    }
    return {drawings:result,conflicts};
  }
  let dbPromise;
  function db() {
    if(!dbPromise)dbPromise=new Promise((res,rej)=>{
      const req=indexedDB.open('chartwerk-dropbox-v1',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('records');
      req.onsuccess=()=>res(req.result);req.onerror=()=>rej(Error('Lokaler Sicherungsspeicher nicht verfügbar.'));
      req.onblocked=()=>rej(Error('Lokaler Sicherungsspeicher blockiert. Andere Chartwerk-Fenster schließen.'));
    }).catch(e=>{dbPromise=null;throw e});
    return dbPromise;
  }
  async function getRecord(scope) {
    const d=await db();return new Promise((res,rej)=>{
      const tx=d.transaction('records','readonly'),req=tx.objectStore('records').get(scope);
      req.onsuccess=()=>res(req.result||{base:null,rev:null,backups:[],lastAt:0});req.onerror=()=>rej(Error('Lokaler Sicherungsstand nicht lesbar.'));
    });
  }
  async function setRecord(scope,record) {
    const d=await db();return new Promise((res,rej)=>{
      const tx=d.transaction('records','readwrite');tx.objectStore('records').put(record,scope);
      tx.oncomplete=()=>res();tx.onabort=tx.onerror=()=>rej(Error('Lokale Sicherung konnte nicht gespeichert werden. Kein Cloud-Upload.'));
    });
  }
  function safeMessage(s,isError=false) {status=s;error=isError;render();}
  function report(e) {safeMessage(e?.message||'Synchronisierung fehlgeschlagen.',true);}
  const nonce=n=>{const a=crypto.getRandomValues(new Uint8Array(n));return btoa(String.fromCharCode(...a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
  const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  async function connect(key) {
    if(busy||authBusy)return;
    if(!validKey(key))return safeMessage('Bitte den öffentlichen Dropbox-App-Key eingeben (kein App-Secret).',true);
    try {
      authBusy=true;
      const verifier=nonce(48),state=nonce(32);
      const challenge=b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
      putLocal(KEY,key);putSession(PENDING,{key,verifier,state,redirect,at:Date.now()});
      const u=new URL('https://www.dropbox.com/oauth2/authorize');
      u.search=new URLSearchParams({client_id:key,response_type:'code',redirect_uri:redirect,code_challenge:challenge,code_challenge_method:'S256',state,token_access_type:'online',scope:scopes});
      authBusy=false;render();location.assign(u.href);
    } catch {authBusy=false;safeMessage('Anmeldung konnte nicht gestartet werden. Sicheres HTTPS und Session-Speicher erforderlich.',true);}
  }
  async function finishCallback(url) {
    if(authBusy)return;
    const pending=session(PENDING);
    if(url.origin!==location.origin||url.pathname!==new URL(redirect).pathname)throw Error('Die Rückgabe-URL gehört nicht zu diesem Chartwerk.');
    if(!pending||pending.redirect!==redirect||!validKey(pending.key)||Date.now()-pending.at>15*60000||url.searchParams.get('state')!==pending.state)throw Error('Anmeldesitzung fehlt oder ist abgelaufen. Bitte erneut verbinden.');
    const code=url.searchParams.get('code');
    if(url.searchParams.has('error')){dropSession(PENDING);throw Error('Dropbox-Anmeldung abgebrochen oder nicht genehmigt.')}
    if(!code||code.length>4096)throw Error('Anmeldecode fehlt.');
    authBusy=true;dropSession(PENDING);render();
    try {
      const r=await fetch('https://api.dropboxapi.com/oauth2/token',{method:'POST',body:new URLSearchParams({code,grant_type:'authorization_code',client_id:pending.key,redirect_uri:redirect,code_verifier:pending.verifier}),cache:'no-store',referrerPolicy:'no-referrer'});
      if(!r.ok)throw Error('Dropbox-Anmeldung fehlgeschlagen. Bitte erneut verbinden.');
      const a=await r.json();
      if(typeof a.access_token!=='string'||!Number.isFinite(a.expires_in)||a.expires_in<=0)throw Error('Dropbox hat keine gültige Sitzung geliefert.');
      const who=await fetch(API+'users/get_current_account',{method:'POST',headers:{Authorization:'Bearer '+a.access_token},cache:'no-store',referrerPolicy:'no-referrer'});
      if(!who.ok)throw Error('Dropbox-Konto konnte nicht bestätigt werden. Berechtigung account_info.read prüfen.');
      const account=await who.json();
      if(typeof account.account_id!=='string'||!account.account_id)throw Error('Dropbox-Konto konnte nicht bestätigt werden.');
      if(a.account_id&&a.account_id!==account.account_id)throw Error('Dropbox-Konto stimmt nicht überein.');
      const next={key:pending.key,token:a.access_token,account:account.account_id,name:account.name?.display_name||'Dropbox-Konto',expires:Date.now()+a.expires_in*1000};
      putSession(TOKEN,next);auth=next;putLocal(LAST,scopeOf(next));missing=false;
      await loadBackups();safeMessage(enabled()?'Dropbox verbunden.':'Dropbox verbunden. Bestätige jetzt die erste Synchronisierung.');
      if(enabled())schedule(100);
    } finally {authBusy=false;render();}
  }
  async function disconnect() {
    if(busy||authBusy)return;
    const a=auth;clearTimeout(timer);auth=null;dropSession(TOKEN);dropSession(PENDING);
    try{localStorage.removeItem(ENABLED)}catch{}
    safeMessage('Getrennt. Lokale Zeichnungen und Dropbox-Datei bleiben erhalten.');
    if(a?.token)try{await fetch(API+'auth/token/revoke',{method:'POST',headers:{Authorization:'Bearer '+a.token},cache:'no-store',referrerPolicy:'no-referrer'})}catch{}
  }
  function requireAuth(a) {
    if(auth!==a||!activeAuth())throw Error('Dropbox-Anmeldung abgelaufen. Bitte erneut verbinden.');
  }
  async function cloud(endpoint,a,args,body=null) {
    requireAuth(a);
    const headers={Authorization:'Bearer '+a.token,'Dropbox-API-Arg':json(args)};
    if(body!==null)headers['Content-Type']='application/octet-stream';
    const r=await fetch(CONTENT+endpoint,{method:'POST',headers,body,cache:'no-store',referrerPolicy:'no-referrer'});
    if(r.status===401){auth=null;dropSession(TOKEN);throw Error('Dropbox-Anmeldung abgelaufen. Bitte erneut verbinden.')}
    if(r.status===409){
      let e;try{e=await r.json()}catch{}
      if(endpoint==='files/download'&&e?.error?.['.tag']==='path'&&e.error.path?.['.tag']==='not_found')return null;
      if(endpoint==='files/upload'&&e?.error?.['.tag']==='path'&&e.error.path?.['.tag']==='conflict')return {conflict:true};
      throw Error('Dropbox-Datei nicht zugänglich oder Pfadkonflikt. Nichts überschrieben.');
    }
    if(!r.ok)throw Error(r.status===429?'Dropbox ist ausgelastet. Später erneut versuchen.':'Dropbox-Anfrage fehlgeschlagen (HTTP '+r.status+'). Lokale Zeichnungen bleiben erhalten.');
    requireAuth(a);
    return r;
  }
  async function readCloud(a) {
    const r=await cloud('files/download',a,{path:PATH});
    if(!r)return {drawings:{},rev:null};
    let m;try{m=JSON.parse(r.headers.get('Dropbox-API-Result'))}catch{}
    if(!m||typeof m.rev!=='string'||!Number.isFinite(m.size)||m.size>LIMIT)throw Error('Dropbox-Datei nicht sicher lesbar (Revision/Größe).');
    return {drawings:decode(await r.text()),rev:m.rev};
  }
  async function writeCloud(a,rev,drawings) {
    const r=await cloud('files/upload',a,{path:PATH,mode:rev?{'.tag':'update',update:rev}:'add',autorename:false,mute:true,strict_conflict:true},encode(drawings));
    if(r.conflict)return null;
    const m=await r.json();if(typeof m.rev!=='string')throw Error('Dropbox-Bestätigung unvollständig. Bitte erneut synchronisieren.');
    return m.rev;
  }
  const editing=()=>!!(drag||tmp||brushing||setD||txtTarget||!$el('dset').hidden||!$el('txt').hidden);
  function localSnapshot() {
    const mine=normalized(S.draw),disk=normalized(JSON.parse(localStorage.getItem('cw.draw')||'{}'));
    if(!same(mine,disk))throw Error('Lokaler Stand wurde in einem anderen Fenster geändert oder nicht gespeichert. Erst sichern, dann Chartwerk neu öffnen.');
    return mine;
  }
  function applyLocal(before,next) {
    if(!same(localSnapshot(),before)||editing())return false;
    if(same(before,next))return true;
    localStorage.setItem('cw.draw',json(next)); // fail before touching visible state
    S.draw=clone(next);
    for(const sym of new Set([...Object.keys(before),...Object.keys(next)]))if(!same(before[sym],next[sym]))delete HIST[sym];
    selectDraw(null);undoState();redraw();if(!$el('dtree').hidden)openTree();
    return true;
  }
  async function runSync(recreate) {
    const a=auth;if(!enabled()||editing()||document.hidden)return;
    const scope=scopeOf(a);let totalConflicts=0;
    for(let attempt=0;attempt<3;attempt++){
      requireAuth(a);
      let rec=await getRecord(scope);
      const before=localSnapshot();
      const cloudState=await readCloud(a);requireAuth(a);
      if(!cloudState.rev&&rec.rev&&!recreate){missing=true;throw Error('Die Dropbox-Datei fehlt. Keine automatische Neuerstellung. Stelle sie in Dropbox wieder her oder wähle „Cloud-Datei neu anlegen“.')}
      missing=false;
      const {drawings:merged,conflicts}=merge(!cloudState.rev&&recreate?null:rec.base,before,cloudState.drawings);
      totalConflicts+=conflicts;const next=normalized(merged);encode(next);
      if(cloudState.rev&&rec.rev===cloudState.rev&&same(rec.base,next)&&same(before,next)&&same(cloudState.drawings,next)){lastAt=Date.now();safeMessage('Synchronisiert. '+count(next)+' Zeichnungen.');return;}
      // Backup both sides before changing the local store or attempting a CAS
      // write. Keep up to five complete recovery snapshots for this account.
      if(!same(before,next)||!same(cloudState.drawings,next)||!rec.rev){
        rec.backups=[{at:Date.now(),local:clone(before),remote:clone(cloudState.drawings)},...(rec.backups||[])].slice(0,5);
        await setRecord(scope,rec);
      }
      requireAuth(a);
      if(!applyLocal(before,next)){safeMessage('Bearbeitung läuft – Synchronisierung wird später erneut versucht.');schedule(3000);return}
      // Apply locally first, so any edits made during the upload are edits
      // relative to the same candidate. Record the observed cloud base before
      // attempting the write; safe retry if Dropbox rejects the revision.
      rec.base=cloudState.drawings;rec.rev=cloudState.rev;await setRecord(scope,rec);
      requireAuth(a);
      const rev=cloudState.rev&&same(next,cloudState.drawings)?cloudState.rev:await writeCloud(a,cloudState.rev,next);
      if(!rev){recreate=false;continue}
      rec.base=next;rec.rev=rev;rec.lastAt=Date.now();if(totalConflicts){rec.conflicts=totalConflicts;rec.conflictAt=rec.lastAt;}await setRecord(scope,rec);
      lastAt=rec.lastAt;backupRows=rec.backups||[];safeMessage(totalConflicts?'Synchronisiert. '+totalConflicts+' gleichzeitige Änderungen sicher zusammengeführt; bearbeitete Varianten erhalten.':'Synchronisiert. '+count(next)+' Zeichnungen.');
      if(!same(localSnapshot(),next))schedule(1500);
      return;
    }
    throw Error('Dropbox wurde mehrfach parallel geändert. Lokale Sicherung ist vorhanden; später erneut versuchen.');
  }
  async function syncNow(recreate=false) {
    if(busy||!enabled()||document.hidden)return;
    if(editing()){schedule(3000);return}
    busy=true;safeMessage('Synchronisiere …');
    try {
      if(navigator.locks?.request)await navigator.locks.request('chartwerk-dropbox-sync',{ifAvailable:true},async lock=>{if(lock)await runSync(recreate);else safeMessage('Ein anderes Chartwerk-Fenster synchronisiert.');});
      else await runSync(recreate);
    } catch(e){report(e)}
    finally{busy=false;await loadBackups().catch(()=>{});render()}
  }
  function schedule(ms=1800) {clearTimeout(timer);if(enabled()&&!document.hidden)timer=setTimeout(()=>syncNow(),ms)}
  async function loadBackups() {
    const scope=activeAuth()?scopeOf(auth):local(LAST);
    if(!scope){backupRows=[];lastAt=0;return;}
    const r=await getRecord(scope);backupRows=r.backups||[];lastAt=Math.max(lastAt,r.lastAt||0);lastConflictAt=r.conflictAt||0;lastConflictCount=r.conflicts||0;render();
  }
  function downloadBackup(which) {
    const b=backupRows[+$el('cwDropboxBackupSelect')?.value||0];if(!b)return;
    const url=URL.createObjectURL(new Blob([encode(which==='remote'?b.remote:b.local)],{type:'application/json'})),a=document.createElement('a');
    a.href=url;a.download='Chartwerk-Sicherung-'+which+'-'+new Date(b.at).toISOString().replace(/[:.]/g,'-')+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  function render() {
    const host=$el('cwDropboxSync');if(!host)return;
    const k=$el('cwDropboxKey')?.value??local(KEY,'');
    const cb=$el('cwDropboxCallback')?.value??'';
    const choice=$el('cwDropboxBackupSelect')?.value??'0';
    const on=activeAuth(),en=enabled();
    const callbackPending=session(PENDING);
    const btn=(id,label,style='')=>'<button class="cw-action '+style+'" data-db="'+id+'" '+(busy||authBusy?'disabled':'')+'>'+label+'</button>';
    host.innerHTML='<div class="cw-subhead">Dropbox-Synchronisierung</div>'+
      '<p class="cw-note">Nur Zeichnungen. Automatisch bei Änderungen und alle 30 Sekunden, solange Chartwerk geöffnet und Dropbox angemeldet ist. Dateien bleiben lokal verfügbar.</p>'+
      '<p class="cw-note" id="cwDropboxStatus" role="status" style="'+(error?'color:var(--down)':'')+'">'+esc(status||(on?'Dropbox verbunden.': 'Nicht verbunden.'))+'</p>'+
      (on?'<div class="cw-work-row"><div class="cw-grow"><strong>'+esc(auth.name)+'</strong><small>'+(en?'Automatische Synchronisierung aktiv':'Noch nicht für dieses Konto aktiviert')+'</small></div></div>'+
          '<div class="cw-form">'+(en?btn('sync','Jetzt synchronisieren','primary'):btn('enable','Synchronisierung starten','primary'))+btn('disconnect','Trennen')+'</div>'+
          (missing?'<div class="cw-form">'+btn('recreate','Cloud-Datei neu anlegen','danger')+'</div>':''):
        '<label for="cwDropboxKey" class="cw-note">Öffentlicher Dropbox-App-Key</label><input id="cwDropboxKey" class="cw-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="'+esc(k)+'" placeholder="Dropbox-App-Key">'+
        '<div class="cw-form">'+btn('connect','Mit Dropbox verbinden','primary')+'</div>'+
        '<p class="cw-note">Einmalige Einrichtung: In der <a href="https://www.dropbox.com/developers/apps" target="_blank" rel="noopener noreferrer">Dropbox-App-Konsole</a> eine App mit eigenem App-Ordner anlegen. Berechtigungen: account_info.read, files.content.read, files.content.write. Redirect-URI: <code>'+esc(redirect)+'</code>. Keinen geheimen App-Schlüssel eingeben.</p>'+
        (callbackPending?'<label for="cwDropboxCallback" class="cw-note">Falls die Anmeldung in Safari statt der Home-App endet: vollständige Rückgabe-URL hier einfügen.</label><input id="cwDropboxCallback" class="cw-input" type="password" autocomplete="off" value="'+esc(cb)+'">'+btn('callback','Anmeldung abschließen'):'')
      )+
      (lastAt?'<p class="cw-note">Zuletzt synchronisiert: '+esc(new Date(lastAt).toLocaleString('de-DE'))+'</p>':'')+
      (lastConflictAt?'<p class="cw-note">Letzter Konflikt: '+esc(new Date(lastConflictAt).toLocaleString('de-DE'))+' · '+lastConflictCount+' gleichzeitige Änderungen. Bearbeitete Varianten wurden erhalten.</p>':'')+
      (backupRows.length?'<div class="cw-subhead">Lokale Wiederherstellungspunkte</div><select id="cwDropboxBackupSelect" class="cw-select" aria-label="Sicherungsstand">'+backupRows.map((b,i)=>'<option value="'+i+'"'+(String(i)===choice?' selected':'')+'>'+esc(new Date(b.at).toLocaleString('de-DE'))+'</option>').join('')+'</select><div class="cw-form">'+btn('backupLocal','Lokalen Stand speichern')+btn('backupRemote','Cloud-Stand speichern')+'</div><p class="cw-note">Eine heruntergeladene Sicherung kannst du unten als JSON-Datei importieren.</p>':'');
  }
  async function action(e) {
    const b=e.target.closest('[data-db]');if(!b||busy||authBusy)return;
    try{
      if(b.dataset.db==='connect')await connect($el('cwDropboxKey').value.trim());
      else if(b.dataset.db==='callback')await finishCallback(new URL($el('cwDropboxCallback').value.trim()));
      else if(b.dataset.db==='disconnect')await disconnect();
      else if(b.dataset.db==='enable'&&activeAuth()){
        if(!confirm('Zeichnungen zwischen diesem Gerät und dem verbundenen Dropbox-Konto zusammenführen? Die lokalen Zeichnungen werden in Dropbox gespeichert.'))return;
        putLocal(ENABLED,scopeOf(auth));await syncNow();
      }else if(b.dataset.db==='sync')await syncNow();
      else if(b.dataset.db==='recreate'&&confirm('Fehlende Dropbox-Datei aus dem lokalen Stand neu anlegen?'))await syncNow(true);
      else if(b.dataset.db==='backupLocal')downloadBackup('local');
      else if(b.dataset.db==='backupRemote')downloadBackup('remote');
    }catch(e){report(e)}
  }
  function init() {
    document.addEventListener('click',action);
    window.addEventListener('focus',()=>schedule(200));window.addEventListener('online',()=>schedule(200));
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(200)});
    setInterval(()=>{if(activeAuth())schedule(100);else if(auth){auth=null;dropSession(TOKEN);safeMessage('Dropbox-Anmeldung abgelaufen. Lokale Zeichnungen bleiben gespeichert.');}},30000);
    const u=new URL(location.href);
    if(u.searchParams.has('code')||u.searchParams.has('error')){
      CW.openDrawingBackup();
      if(session(PENDING)){
        // Consume URL parameters before any further network activity.
        history.replaceState(null,'',redirect);
        finishCallback(u).catch(report);
      }else safeMessage('Diese Rückgabe gehört zu einem anderen Anmeldefenster. Kopiere die vollständige Adresszeile zurück in das Chartwerk-Fenster, in dem du die Anmeldung gestartet hast.',true);
    }else if(enabled())schedule(500);
    loadBackups().catch(()=>{});
  }
  return {init,render,loadBackups:()=>loadBackups().catch(report),changed:()=>schedule(),merge,syncNow};
})();
