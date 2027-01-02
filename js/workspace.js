/* Chartwerk Arbeitsplätze: lokale Layouts, Watchlists, Vergleich und zusätzliche Charts.
   Der vorhandene Hauptchart bleibt die vollständige Analyse- und Zeichenfläche. */
const CW = (() => {
  const layouts = [1, 2, 4, 6], palette = ['#e7b45b', '#64b5f6', '#d98ce8'];
  const defaultAux = ['15m', '4h', '1d', '1w', '5m'].map(tf => ({ sym: S.sym, tf, ind: 'none' }));
  const validSym = s => typeof s === 'string' && (/^[A-Z0-9]{2,30}$/.test(s)||isEquity(s));
  const validTf = tf => TFS.some(t => t[0] === tf);
  const auxInds = [['none', 'Ohne Ind.'], ['ema', 'EMA 20'], ['sma', 'SMA 50'], ['rsi', 'RSI 14'], ['vol', 'Volumen']];
  const sanitizeCfg = v => ({
    count: CW_EMBED?1:layouts.includes(v?.count) ? v.count : 1,
    syncCross: v?.syncCross !== false, syncSymbol: !!v?.syncSymbol,
    focus: Number.isInteger(v?.focus)&&v.focus>=-1&&v.focus<(v?.count||1)-1?v.focus:-1,
    aux: defaultAux.map((a, i) => { const b = v?.aux?.[i]; return { sym: validSym(b?.sym) ? b.sym : a.sym, tf: validTf(b?.tf) ? b.tf : a.tf, ind: auxInds.some(x => x[0] === b?.ind) ? b.ind : 'none' }; }),
    comparisons: [...new Set((Array.isArray(v?.comparisons) ? v.comparisons : []).filter(validSym))].slice(0, 3),
    priorScale: ['normal', 'log', 'pct'].includes(v?.priorScale) ? v.priorScale : 'normal'
  });
  let config = sanitizeCfg(store.get('workspaceCfg', {}));
  let saved = store.get('workspaces', []);
  if (!Array.isArray(saved)) saved = [];
  let active = store.get('workspaceActive', null), auto = !!store.get('workspaceAuto', false);
  let liveAux = [], mainChart = null, compareRows = [], syncBusy = false, previousMainSymbol = S.sym, lastDataIdx = null, restoreRange = null;
  let compact = !!store.get('sideClosed', false), panel = 'watch', width = Math.min(500, Math.max(265, +store.get('sideWidth', 310) || 310));
  let watches = store.get('watchlistsV1', null);
  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  if (!watches || !Array.isArray(watches.lists) || !watches.lists.length) {
    const first = { id: id(), name: 'Meine Watchlist', symbols: S.watch.slice(), groups: {}, sort: 'manual', desc: false };
    watches = { lists: [first], active: first.id };
  }
  for (const w of watches.lists) {
    if (!Array.isArray(w.symbols)) w.symbols = [];
    w.symbols = [...new Set(w.symbols.filter(validSym))];
    if (!w.groups || typeof w.groups !== 'object') w.groups = {};
    if (!['manual','symbol','price','change'].includes(w.sort)) w.sort = 'manual';
  }
  const watch = () => watches.lists.find(w => w.id === watches.active) || watches.lists[0];
  S.watch = watch().symbols;
  const saveWatch = () => { watch().symbols = S.watch; store.set('watchlistsV1', watches); store.set('watch', S.watch); };
  const save = () => { store.set('workspaceCfg', config); store.set('workspaceActive', active); store.set('workspaceAuto', auto); store.set('workspaces', saved); updateLayoutLabel(); };
  const selected = (v, t) => v === t ? ' selected' : '';
  const opts = (entries, v) => entries.map(([k, l]) => '<option value="' + esc(k) + '"' + selected(v, k) + '>' + esc(l) + '</option>').join('');
  const button = (label, action, extra = '') => '<button class="cw-action ' + extra + '" data-cw-action="' + esc(action) + '">' + esc(label) + '</button>';
  const content = () => $('cwDialogBody');
  let dialogType = '', dialogToken = 0, returnFocus = null;
  function dialog(type, title, html) {
    if ($('cwDialog').hidden) returnFocus = document.activeElement;
    dialogType = type; ++dialogToken; $('cwDialog').dataset.kind=type;
    $('cwDialogTitle').textContent = title; content().innerHTML = html; $('cwDialog').hidden = false;
  }
  function closeDialog() {
    $('cwDialog').hidden = true; delete $('cwDialog').dataset.kind; dialogType = ''; ++dialogToken;
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  }
  function updateLayoutLabel() {
    const el = $('cwLayoutLabel'); if (!el) return;
    const w = saved.find(x => x.id === active);
    el.textContent = config.count + ' Chart' + (config.count > 1 ? 's' : '');
    el.parentElement.title = w ? 'Arbeitsplatz: ' + w.name : 'Arbeitsplatz und Chartlayouts';
  }

  /* ---------- Watchlists ---------- */
  function renderWatchControls() {
    const el = $('cwWatchSelect');
    if (!el) return;
    el.innerHTML = opts(watches.lists.map(w => [w.id, w.name]), watch().id);
    document.querySelectorAll('[data-cw-sort]').forEach(b => {
      const k = b.dataset.cwSort, labels = {symbol:'Symbol',price:'Letzter',change:'Änd. %',manual:'↕'};
      b.textContent = labels[k] + (watch().sort === k && k !== 'manual' ? (watch().desc ? ' ↓' : ' ↑') : '');
      b.setAttribute('aria-pressed', watch().sort === k);
    });
  }
  function watchHtml(renderRow) {
    const w = watch(), groups = new Map();
    for (const sym of S.watch) { const g = String(w.groups[sym] || '').trim(); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(sym); }
    const metric = (sym, k) => k === 'price' ? PX[sym]?.c : marketChange(sym).pct;
    const sort = arr => arr.slice().sort((a, b) => {
      if (w.sort === 'manual') return 0;
      if (w.sort === 'symbol') return a.localeCompare(b) * (w.desc ? -1 : 1);
      const x = metric(a,w.sort), y = metric(b,w.sort);
      if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
      return (x-y) * (w.desc ? -1 : 1);
    });
    if (!S.watch.length) return '<div class="empty">Noch leer – tippe auf den Stern.</div>';
    return [...groups].map(([g, arr]) => '<div class="cw-group"><span>' + esc(g || w.name) + '</span><span>' + arr.length + '</span></div>' + sort(arr).map(renderRow).join('')).join('');
  }
  function selectWatch(wid) {
    const w = watches.lists.find(x => x.id === wid); if (!w) return;
    watches.active = w.id; S.watch = w.symbols; saveWatch(); renderWatchControls(); renderList(); head(); loadWatchPx(); connect();
  }
  function watchChanged() {
    const w = watch();
    Object.keys(w.groups).filter(s => !S.watch.includes(s)).forEach(s => delete w.groups[s]);
    saveWatch();
  }
  function openWatchEditor() {
    const w = watch();
    dialog('watch', 'Watchlists verwalten',
      '<div class="cw-option"><strong>Aktuelle Liste</strong><select class="cw-select" id="cwEditWatch">' + opts(watches.lists.map(x => [x.id,x.name]), w.id) + '</select></div>' +
      '<form class="cw-form" data-cw-form="renameWatch"><input aria-label="Name der Watchlist" value="' + esc(w.name) + '" maxlength="40" required><button class="cw-action" type="submit">Umbenennen</button></form>' +
      '<form class="cw-form" data-cw-form="newWatch"><input aria-label="Neue Watchlist" placeholder="Neue Liste, z. B. Altcoins" maxlength="40" required><button class="cw-action primary" type="submit">Erstellen</button></form>' +
      '<div class="cw-subhead">Gruppen und eigene Reihenfolge</div><p class="cw-note">Gleiche Gruppennamen fassen Symbole zusammen. Pfeile ändern die Reihenfolge; leer = ohne Gruppe.</p>' +
      (w.symbols.length ? w.symbols.map((s,i) => '<div class="cw-watch-member"><strong>' + esc(s) + '</strong><input data-cw-group="' + esc(s) + '" aria-label="Gruppe für ' + esc(s) + '" value="' + esc(w.groups[s] || '') + '" placeholder="Gruppe" maxlength="35"><button data-cw-move="' + i + ':up" aria-label="Nach oben" '+(i===0?'disabled':'')+'>↑</button><button data-cw-move="' + i + ':down" aria-label="Nach unten" '+(i===w.symbols.length-1?'disabled':'')+'>↓</button></div>').join('') : '<p class="cw-note">Füge Symbole in der Watchlist über den Stern hinzu.</p>') +
      (watches.lists.length > 1 ? '<div class="cw-subhead">' + button('Liste löschen','deleteWatch','danger') + '</div>' : ''));
  }

  /* ---------- Seitenleiste / Datenfenster ---------- */
  function sideState(p = panel, close = false) {
    panel = p;
    if (window.innerWidth >= 900) {
      compact = close; $('app').classList.toggle('cw-side-closed', compact);
      store.set('sideClosed', compact);
    } else if (!close) $('side').classList.add('open');
    else $('side').classList.remove('open');
    $('side').dataset.panel = p;
    $('cwSideTitle').textContent = p === 'data' ? 'Datenfenster' : 'Watchlist';
    $('cwDataWindow').hidden = p !== 'data';
    document.querySelectorAll('[data-cw-side]').forEach(b => b.setAttribute('aria-pressed', !compact && b.dataset.cwSide === p));
    if (p === 'data') renderData(lastDataIdx);
    else { renderWatchControls(); renderList(); }
    requestAnimationFrame(() => { placeLegends(); if (chart && B.length) autoState(); });
  }
  function side(p) { sideState(p, window.innerWidth >= 900 && !compact && panel === p); }
  function showWatch() { sideState('watch', false); }
  function renderData(i) {
    lastDataIdx = i;
    if (panel !== 'data' || compact && window.innerWidth >= 900 || $('cwDataWindow').hidden) return;
    const b = B[i ?? B.length - 1]; if (!b) { $('cwDataWindow').innerHTML = '<div class="empty">Lade Kursdaten …</div>'; return; }
    const qi = i ?? B.length - 1, pair = (k,v) => '<dt>' + esc(k) + '</dt><dd>' + v + '</dd>';
    $('cwDataWindow').innerHTML = '<div class="cw-data-title">' + esc(S.sym) + ' · ' + esc(TF(S.tf)[1]) + '</div><div class="cw-note">' + esc(new Date(b.t0).toLocaleString('de-DE', S.cfg.utc ? {timeZone:'UTC'} : {})) + '</div><dl>' +
      pair('Eröffnung',fmt(b.open))+pair('Hoch',fmt(b.high))+pair('Tief',fmt(b.low))+pair('Schluss',fmt(b.close))+pair('Volumen',fmtN(b.volume))+'</dl><div class="cw-subhead">Indikatoren</div><dl>' +
      S.inds.filter(x => !x.hide).map(x => pair(label(x), vals(x, qi) || '–')).join('')+'</dl><p class="cw-note">Bewege das Fadenkreuz über eine Kerze, um historische Werte zu sehen.</p>';
  }

  /* ---------- Layouts (lokal, Zeichnungen bleiben symbolbezogen) ---------- */
  function flushPanes(){for(const a of liveAux)try{a.frame.contentWindow.saveView?.();}catch{}}
  function capture() {
    return { sym:S.sym, tf:S.tf, ctype:S.ctype, scale:S.scale, favs:S.favs.slice(), coll:S.coll, lowerPanesCollapsed,
      cfg:clone(S.cfg), inds:S.inds.map(({t,p,c,w,hide,off}) => ({t,p:clone(p),c:clone(c),w,hide,off:clone(off)})),
      workspace:clone(config), range:chart && B.length ? chart.timeScale().getVisibleRange() : null };
  }
  function snapshotInto(w) { w.state = capture(); w.updated = Date.now(); }
  function saveNamed(name) {
    name = name.trim().slice(0, 50); if (!name) return;
    const w = { id:id(), name, updated:Date.now(), state:capture() };
    saved.unshift(w); active = w.id; save(); openWorkspace(); toast('Arbeitsplatz gespeichert', ' ' + name);
  }
  function saveCurrent() {
    const w = saved.find(x => x.id === active); if (!w) return;
    snapshotInto(w); save(); openWorkspace(); toast('Arbeitsplatz gespeichert', ' ' + w.name);
  }
  function restore(w) {
    if (!w?.state) return;
    const prev = saved.find(x => x.id === active);
    if (auto && prev && prev !== w) snapshotInto(prev);
    saveView();
    const v = w.state; active = w.id; config = sanitizeCfg(v.workspace || {});
    S.sym = validSym(v.sym) ? v.sym : S.sym; S.tf = validTf(v.tf) ? v.tf : S.tf;
    S.ctype = CTYPES.some(x => x[0] === v.ctype) ? v.ctype : 'candles';
    S.scale = ['normal','log','pct'].includes(v.scale) ? v.scale : 'normal';
    S.favs = Array.isArray(v.favs) ? v.favs.filter(validTf) : S.favs;
    lowerPanesCollapsed = !!v.lowerPanesCollapsed; lowerPaneSizes = null; store.set('lowerPanesCollapsed',lowerPanesCollapsed);
    S.coll = !!v.coll; S.cfg = Object.assign({}, S.cfg, v.cfg || {});
    if (Array.isArray(v.inds)) S.inds = v.inds.filter(x => CAT[x.t]).map(x => { const a=mkInd(x.t,x); a.w=[1,2,3,4].includes(x.w)?x.w:2; a.hide=!!x.hide; return a; });
    for (const k of ['sym','tf','ctype','scale','favs','coll']) store.set(k,S[k]);
    saveCfg(); saveInds(); save(); restoreRange = v.range; previousMainSymbol = S.sym;
    disposeMainChart();
    applyTheme(); renderBar(); resetDrawState(); renderAux(true); closeDialog(); load(); renderList(); head(); connect();
    toast('Arbeitsplatz geöffnet', ' ' + w.name);
  }
  function openWorkspace() {
    if(CW_EMBED){parent.postMessage({type:'cw-pane-open',kind:'workspace'},location.origin);return;}
    const w = saved.find(x => x.id === active);
    const layoutsHtml = layouts.map(n => {
      const cols = n===1?1:n===6?3:2, rows = n<=2?1:2;
      return '<button class="cw-layout-option" data-cw-layout="' + n + '" aria-pressed="' + (config.count===n) + '"><span class="cw-layout-preview" style="grid-template-columns:repeat('+cols+',1fr);grid-template-rows:repeat('+rows+',1fr)">'+ '<span></span>'.repeat(n) + '</span><strong>' + n + ' Chart' + (n===1?'':'s') + '</strong></button>';
    }).join('');
    dialog('workspace','Arbeitsplatz', '<div class="cw-layout-options">' + layoutsHtml + '</div>' +
      '<label class="cw-option">Fadenkreuz zeitlich synchronisieren <input id="cwSyncCross" type="checkbox" '+(config.syncCross?'checked':'')+'></label>' +
      '<label class="cw-option">Dasselbe Symbol in allen Charts <input id="cwSyncSymbol" type="checkbox" '+(config.syncSymbol?'checked':'')+'></label>' +
      '<p class="cw-note">Jeder Chart besitzt eigene Zeichenwerkzeuge, Indikatoren, Symbole, Intervalle und Zoom. Über das Vergrößern-Symbol öffnest du den Zusatzchart in voller Größe.</p>' +
      '<div class="cw-work-row"><div class="cw-grow"><strong>Zeichnungen sichern &amp; übertragen</strong><small>iPhone und Mac · Datei-Backup</small></div>' + button('Öffnen','drawingBackup') + '</div>' +
      '<div class="cw-subhead">Gespeicherte Arbeitsplätze</div><label class="cw-option">Änderungen am aktiven Layout automatisch speichern <input id="cwAuto" type="checkbox" '+(auto?'checked':'')+'></label>' +
      '<form class="cw-form" data-cw-form="saveLayout"><input aria-label="Name des Arbeitsplatzes" placeholder="z. B. Bitcoin Analyse" maxlength="50" required><button type="submit" class="cw-action primary">Neu speichern</button></form>'+
      (w ? '<div class="cw-work-row"><div class="cw-grow"><strong>' + esc(w.name) + '</strong><small>Aktiver Arbeitsplatz</small></div>' + button('Aktualisieren','saveCurrent') + '</div>' : '') +
      (saved.length ? saved.map(x => '<div class="cw-work-row"><div class="cw-grow"><strong>' + esc(x.name) + '</strong><small>' + esc(x.state?.sym || '') + ' · ' + esc(x.state?.tf || '') + ' · ' + (x.state?.workspace?.count || 1) + ' Chart(s)' + (x.id===active?' · Aktiv':'') + '</small></div><button class="cw-action" data-cw-load="' + esc(x.id) + '">Öffnen</button><button class="cw-action danger" data-cw-delete="' + esc(x.id) + '" aria-label="Arbeitsplatz löschen">×</button></div>').join('') : '<p class="cw-note">Noch keine Arbeitsplätze gespeichert.</p>') +
      '<p class="cw-note">Layouts werden nur auf diesem Gerät gespeichert. Zeichnungen und Watchlists bleiben unabhängig vom Layout erhalten.</p>');
  }

  /* ---------- Zeichnungen zwischen Geräten übertragen ---------- */
  const backupFormat = 'chartwerk-drawings', backupLimit = 5 * 1024 * 1024;
  const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const color = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  const finite = v => typeof v === 'number' && Number.isFinite(v);
  function cleanDrawings(source) {
    if (!object(source)) throw Error('Zeichnungsliste fehlt.');
    const result = {};
    let count = 0, points = 0;
    for (const [sym, drawings] of Object.entries(source)) {
      if (!validSym(sym) || !Array.isArray(drawings)) throw Error('Ungültiges Symbol oder Zeichnungsliste.');
      const ids = new Set();
      result[sym] = drawings.map(d => {
        const tool = object(d) && Object.hasOwn(TOOL, d.k) ? TOOL[d.k] : null;
        const minimum = tool && ['long','short'].includes(d.k) ? 2 : tool && tool.np > 0 ? tool.np : 2;
        if (!tool || d.k === 'cursor' || tool.temp || !finite(d.id) || ids.has(d.id) ||
            !Array.isArray(d.pts) || d.pts.length < minimum || d.pts.length > 20000 ||
            !d.pts.every(q => object(q) && finite(q.t) && Math.abs(q.t) <= 8.64e15 && finite(q.p)) ||
            (++count > 20000) || ((points += d.pts.length) > 200000)) throw Error('Ungültige oder zu viele Zeichnungen.');
        ids.add(d.id);
        const o = { id:d.id, k:d.k, pts:d.pts.map(({t,p})=>({t,p})), c:color(d.c)?d.c:'#2962ff' };
        for (const key of ['fc','tc']) if (color(d[key])) o[key] = d[key];
        for (const key of ['w','ls','la','fa','fs','dev','acc','risk','tp','sl']) if (finite(d[key])) o[key] = d[key];
        for (const key of ['axis','bd','bold','el','er','fill','fpr','ftl','hid','it','lock','mid','rev','stats','tbg','_fcSet']) if (typeof d[key] === 'boolean') o[key] = d[key];
        for (const [key, choices] of [['flab',['l','r','off']],['tal',['l','c','r']],['tpos',['top','mid','bot']]]) if (choices.includes(d[key])) o[key] = d[key];
        if (typeof d.text === 'string') o.text = d.text.slice(0,20000);
        if (typeof d.group === 'string') o.group = d.group.slice(0,60);
        if (object(d.vis)) o.vis = Object.fromEntries(['min','h','d','w','M'].filter(k=>typeof d.vis[k]==='boolean').map(k=>[k,d.vis[k]]));
        if (d.lv != null) {
          if (!Array.isArray(d.lv) || d.lv.length > 100 || !d.lv.every(a=>Array.isArray(a)&&finite(a[0])&&color(a[1])&&[0,1,true,false].includes(a[2]))) throw Error('Ungültige Fibonacci-Stufen.');
          o.lv=d.lv.map(([f,c,on])=>[f,c,on?1:0]);
        }
        if (['long','short'].includes(o.k) && (!finite(o.tp)||!finite(o.sl))) throw Error('Ziel oder Stopp fehlt.');
        return o;
      });
    }
    return result;
  }
  /* ---------- Vollständige Chart-Vorlagen ---------- */
  const templateFormat='chartwerk-chart-template', templateLimit=4*1024*1024;
  function templateSnapshot(strict=true){
    flushPanes();saveView();
    return {...CT.snapshot(strict),sym:S.sym,tf:S.tf,ctype:S.ctype,scale:S.scale,
      favs:clone(S.favs),coll:S.coll,lowerPanesCollapsed,cfg:clone(S.cfg),
      inds:capture().inds,draw:clone(S.draw),magnet:S.magnet,lockDraw:S.lockDraw,
      hideDraw:S.hideDraw,workspaceCfg:clone(config),workspaces:clone(saved),
      workspaceActive:active,workspaceAuto:auto,sideClosed:compact,sideWidth:width};
  }
  function blankTemplate(){
    return {sym:S.sym,tf:S.tf,ctype:S.ctype,scale:S.scale,cfg:clone(S.cfg),favs:clone(S.favs),
      inds:[],draw:{},coll:false,lowerPanesCollapsed:false,chartViews:{},workspaceCfg:{count:1},
      workspaces:[],workspaceActive:null,workspaceAuto:false,magnet:0,lockDraw:false,hideDraw:false};
  }
  function openTemplates(){
    if(CW_EMBED){parent.postMessage({type:'cw-pane-open',kind:'templates'},location.origin);return;}
    const r=CT.registry(), current=r.list.find(x=>x.id===CT.active);
    dialog('templates','Chart-Vorlagen',
      '<div class="cw-template-current"><small>Aktive Vorlage</small><strong>'+esc(current?.name||'Meine Vorlage')+'</strong><div class="cw-template-save-actions"><button class="cw-action primary" data-ct-save>Speichern</button><button class="cw-action" data-ct-copy>Speichern unter …</button></div><div class="cw-note" id="cwTemplateSaved" role="status">Automatische Sicherung aktiv</div></div>'+
      '<form class="cw-form cw-template-new" data-cw-form="newTemplate"><input aria-label="Name der neuen Vorlage" placeholder="Name der neuen Vorlage" maxlength="60" required><button type="submit" class="cw-action">Neue leere Vorlage</button></form>'+
      '<div class="cw-subhead">Meine Vorlagen</div>'+
      r.list.map(x=>'<div class="cw-template-row" data-active="'+(x.id===CT.active)+'"><div class="cw-grow"><strong>'+esc(x.name)+'</strong><small>'+(x.id===CT.active?'Aktiv':'Gespeichert')+'</small></div><div class="cw-template-actions">'+
        (x.id!==CT.active?'<button class="cw-action primary" data-ct-open="'+esc(x.id)+'">Öffnen</button>':'<button class="cw-action" data-ct-export>Exportieren</button>')+
        '<button class="cw-action" data-ct-rename="'+esc(x.id)+'">Umbenennen</button>'+
        (r.list.length>1?'<button class="cw-action danger" data-ct-delete="'+esc(x.id)+'">Löschen</button>':'')+'</div></div>').join('')+
      '<p class="cw-note">Die zuletzt gewählte Vorlage öffnet sich beim nächsten Start. Vorlagen bleiben auf diesem Gerät; Watchlists und Alarme sind gemeinsam.</p>');
  }
  function saveTemplate(){
    CT.saveAll(templateSnapshot(false));
    const status=$('cwTemplateSaved');if(status)status.textContent='Gespeichert ✓';
    toast('Vorlage gespeichert',' '+(CT.registry().list.find(x=>x.id===CT.active)?.name||''));
  }
  function templateAction(fn){try{fn();}catch(e){toast('Vorlage nicht gespeichert',e.message||'Speicher oder Datei prüfen.');}}
  function changeTemplate(fn){flushPanes();saveView();CT.ensure();fn();location.reload();}
  function exportTemplate(){
    const name=CT.registry().list.find(x=>x.id===CT.active)?.name||'Meine Vorlage';
    const data=JSON.stringify({format:templateFormat,version:1,name,state:templateSnapshot()});
    const file=new Blob([data],{type:'application/json'});
    if(file.size>templateLimit)throw Error('Vorlage ist größer als 4 MB.');
    const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;
    a.download='Chartwerk-Vorlage-'+name.replace(/[^a-zA-Z0-9äöüÄÖÜß_-]/g,'-')+'.json';
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  const drawCount = v => Object.values(v).reduce((n,a)=>n+a.length,0);
  function drawingFile() {
    const data = cleanDrawings(S.draw);
    const json = JSON.stringify({format:backupFormat,version:1,exportedAt:new Date().toISOString(),drawings:data});
    const stamp = new Date().toISOString().replace(/[:.]/g,'-');
    return new File([json], 'Chartwerk-Zeichnungen-' + stamp + '.json', {type:'application/json'});
  }
  function exportDrawings(share=false) {
    let file;
    try { file = drawingFile(); if (file.size > backupLimit) throw Error('Datei ist größer als 5 MB.'); }
    catch (e) { toast('Export fehlgeschlagen',e.message); return; }
    if (share && navigator.canShare?.({files:[file]})) {
      navigator.share({files:[file],title:'Chartwerk-Zeichnungen'}).catch(e=>{if(e.name!=='AbortError')toast('Teilen fehlgeschlagen','Nutze Datei speichern.');}); return;
    }
    const url = URL.createObjectURL(file), a = document.createElement('a');
    a.href=url; a.download=file.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    toast('Zeichnungsdatei erstellt',' Speichere sie z. B. in iCloud Drive.');
  }
  let pendingDrawings = null;
  function openDrawingBackup() {
    pendingDrawings = null;
    dialog('drawingBackup','Zeichnungen übertragen',
      '<p class="cw-note">Alle Zeichnungen werden auf diesem Gerät automatisch gespeichert. Für den Mac oder ein anderes Gerät: erst als JSON-Datei speichern bzw. teilen, dann dort importieren. Keine automatische Cloud-Synchronisierung.</p>'+
      '<div class="cw-work-row"><div class="cw-grow"><strong>'+drawCount(S.draw)+' Zeichnungen</strong><small>Alle Symbole, Farben, Texte und Gruppen</small></div></div>'+
      '<div class="cw-form">'+button('Datei speichern','exportDrawings','primary')+(navigator.share&&navigator.canShare?button('Teilen / iCloud','shareDrawings'):'')+'</div>'+
      '<div class="cw-subhead">Vom anderen Gerät übernehmen</div>'+
      '<label class="cw-option" for="cwDrawingFile">JSON-Datei auswählen</label><input id="cwDrawingFile" class="cw-input" type="file" accept=".json,application/json">'+
      '<div id="cwDrawingPreview" aria-live="polite"></div><p class="cw-note">Die Datei enthält deine Zeichnungen, aber keine Layouts, Alarme oder Watchlists. Speichere regelmäßig eine Sicherung.</p>');
  }
  async function readDrawingFile(file) {
    const token = dialogToken;
    pendingDrawings = null;
    const preview = $('cwDrawingPreview');
    preview.textContent = file ? 'Datei wird geprüft …' : '';
    if (!file) return;
    try {
      if (file.size > backupLimit) throw Error('Datei ist größer als 5 MB.');
      const v = JSON.parse(await file.text());
      if (dialogToken !== token || dialogType !== 'drawingBackup') return;
      if (!object(v)||v.format!==backupFormat||v.version!==1) throw Error('Keine unterstützte Chartwerk-Zeichnungsdatei.');
      pendingDrawings = cleanDrawings(v.drawings);
      const n = drawCount(pendingDrawings);
      preview.innerHTML = '<div class="cw-work-row"><strong>'+n+' Zeichnungen in '+Object.keys(pendingDrawings).length+' Symbolen</strong></div>'+
        '<p class="cw-note">Zusammenführen: neue Zeichnungen hinzufügen und gleiche IDs mit dem Stand der Datei aktualisieren. Andere lokale Zeichnungen bleiben.</p>'+
        '<div class="cw-form">'+button('Zusammenführen','mergeDrawings','primary')+button('Alle ersetzen','replaceDrawings','danger')+'</div>'+
        '<p class="cw-note">„Alle ersetzen“ übernimmt exakt den Dateistand und entfernt nicht enthaltene Zeichnungen. Erst sichern!</p>';
    } catch (e) { if (dialogToken===token) preview.textContent='Import nicht möglich: '+e.message; }
  }
  function importDrawings(replace=false) {
    if (!pendingDrawings) return;
    const incoming = pendingDrawings;
    if (replace && !confirm('Alle lokalen Zeichnungen durch diese Datei ersetzen? Nicht enthaltene Zeichnungen werden gelöscht.')) return;
    if (!replace && !confirm('Zeichnungen zusammenführen? Gleichnamige IDs werden mit dem Stand der Datei aktualisiert; andere lokale Zeichnungen bleiben erhalten.')) return;
    let next;
    try {
      next=replace?clone(incoming):cleanDrawings(S.draw);
      if (!replace) for (const [sym,arr] of Object.entries(incoming)) {
        const rows = new Map((next[sym]||[]).map(d=>[d.id,d]));
        for (const d of arr) rows.set(d.id,d);
        next[sym]=[...rows.values()];
      }
      next=cleanDrawings(next);
      // Erst erfolgreich persistieren, dann den sichtbaren Zustand ändern.
      if(!store.set('draw',next))throw Error('Zeichnungen konnten nicht gespeichert werden.');
    } catch(e) {toast('Import nicht gespeichert',e.message);return;}
    S.draw=next;
    for (const sym of Object.keys(HIST)) delete HIST[sym];
    resetDrawState(); redraw(); if (!$('dtree').hidden) openTree();
    openDrawingBackup(); toast('Zeichnungen importiert',' '+drawCount(next)+' Zeichnungen auf diesem Gerät.');
  }

  /* ---------- Vollständige zusätzliche Chart-Instanzen ---------- */
  function auxSymbol(c){return config.syncSymbol?S.sym:c.sym;}
  const send=(a,msg)=>a.frame.contentWindow?.postMessage(msg,location.origin);
  let receiving=false,transient=false,tempMode=false,lastDock='',mainExpanded=false;
  const mobileShared=()=>!CW_EMBED&&innerWidth<900&&config.count>1;
  const activeAux=()=>mobileShared()?liveAux.find(a=>a.i===config.focus):null;
  const panelButtons=(i)=>'<div class="cw-panel-controls"><button type="button" class="cw-panel-select" data-panel-select="'+i+'" aria-pressed="false">Chart '+(i+2)+'</button><button type="button" class="cw-panel-max" data-panel-max="'+i+'" aria-label="Chart '+(i+2)+' vergrößern"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5"/></svg></button></div>';
  function paintDock(){
    const a=activeAux();if(!a)return;
    try{
      const d=a.frame.contentDocument;if(!d)return;
      for(const id of ['cwMobileSymbolText','cwDockLogo','symLogo','symPx','symChg']){
        const src=d.getElementById(id),dest=$(id);if(!src||!dest)continue;
        dest.textContent=src.textContent;if(id==='symChg')dest.className=src.className;
        if(id==='cwDockLogo'||id==='symLogo')dest.style.background=src.style.background;
      }
      const source=d.querySelector('#cwMobileTf .tfLbl');if(source)$('cwMobileTf').querySelector('.tfLbl').textContent=source.textContent;
      const star=d.getElementById('star');if(star)$('star').setAttribute('aria-pressed',star.getAttribute('aria-pressed'));
      const sym=d.getElementById('symName');if(sym)$('symName').textContent=sym.textContent;
      const pen=d.getElementById('penBtn');if(pen)$('penBtn').setAttribute('aria-pressed',pen.getAttribute('aria-pressed'));
    }catch{}
  }
  function dockUpdate(){
    if(!CW_EMBED){paintDock();return;}
    const signature=[S.sym,S.tf,$('symPx').textContent,$('symChg').textContent,$('star').getAttribute('aria-pressed'),$('penBtn').getAttribute('aria-pressed')].join('|');
    if(signature===lastDock)return;lastDock=signature;parent.postMessage({type:'cw-pane-dock'},location.origin);
  }
  function panelMode(a){send(a,{type:'cw-pane-mode',shared:mobileShared()&&!a.node.classList.contains('cw-pane-expanded'),selected:config.focus===a.i});}
  function refreshFocus(){
    const shared=mobileShared();$('chartStage').classList.toggle('cw-shared-charts',shared);
    if(!shared){mainExpanded=false;$('chartStage').classList.remove('cw-main-expanded');}
    $('chartWrap').classList.toggle('cw-panel-active',shared&&config.focus===-1);
    for(const a of liveAux){a.node.classList.toggle('cw-panel-active',shared&&a.i===config.focus);panelMode(a);}
    for(const b of document.querySelectorAll('[data-panel-select]'))b.setAttribute('aria-pressed',String(+b.dataset.panelSelect===config.focus));
    if(shared&&activeAux())paintDock();else{renderBar();head();}
  }
  function selectPanel(i){
    if(!mobileShared()||i!==-1&&!liveAux.some(a=>a.i===i))return;
    if(config.focus!==i){config.focus=i;if(i!==-1&&mainExpanded){mainExpanded=false;$('chartStage').classList.remove('cw-main-expanded');}save();refreshFocus();}
    else paintDock();
  }
  function openPanelCommand(a,command){
    selectPanel(a.i);
    if(command!=='star')expand(a,true,true);
    send(a,{type:'cw-pane-command',command});
  }
  const commands=new Set(['symbol','tf','pen','ind','watch','menu','cfg','star']);
  function panelAction(command){
    if(command==='symbol')openSearch('main');
    else if(command==='watch')openSide();
    else if(command==='menu')openMenu();
    else cmd(command,command==='tf'?$('cwMobileTf'):$('cwTemplateBtn'));
  }
  function transientCheck(){
    if(!transient)return;
    if([...document.querySelectorAll('.dlg,#cwDialog,#pop')].some(x=>!x.hidden)||$('side').classList.contains('open'))return;
    transient=false;parent.postMessage({type:'cw-pane-return'},location.origin);
  }

  function newAux(i,c){
    const states=store.get('paneStates',{})||{};
    if(!states[i]){
      const sym=auxSymbol(c),legacy={ema:['EMA',20],sma:['SMA',50],rsi:['RSI',14],vol:['VOL',null]}[c.ind];
      states[i]={sym,tf:isEquity(sym)?CWE.safeTf(c.tf):c.tf,inds:legacy&&CAT[legacy[0]]?[mkInd(legacy[0],{p:{n:legacy[1]}})]:[],draw:{},cfg:clone(S.cfg),ctype:S.ctype,scale:S.scale==='pct'?'normal':S.scale,favs:clone(S.favs),coll:S.coll,chartViews:{},workspaceCfg:{count:1},sideClosed:true};
      if(!store.set('paneStates',states)){toast('Speicherfehler',' Chart konnte nicht angelegt werden.');return;}
    }
    const node=document.createElement('section');node.className='cw-mini';node.setAttribute('aria-label','Zusatzchart '+(i+2));
    const frame=document.createElement('iframe');frame.className='cw-pane-frame';frame.title='Chart '+(i+2);
    const url=new URL('index.html',location.href);url.searchParams.set('cwPane',i);url.searchParams.set('cwTemplate',CT.active);
    const a={i,node,frame};liveAux.push(a);frame.src=url.href;node.appendChild(frame);node.insertAdjacentHTML('beforeend',panelButtons(i));$('cwAuxGrid').appendChild(node);return a;
  }
  function renderAux(restore=false){
    $('chartStage').dataset.layout=config.count;if(CW_EMBED)return;
    for(const a of [...liveAux])if(a.i>=config.count-1){try{a.frame.contentWindow.saveView?.();}catch{}a.node.remove();liveAux=liveAux.filter(x=>x!==a);}
    for(let i=0;i<config.count-1;i++){
      const c=config.aux[i];if(restore&&!liveAux.some(x=>x.i===i)){const states=store.get('paneStates',{});if(states[i]){states[i].sym=auxSymbol(c);states[i].tf=c.tf;store.set('paneStates',states);}}const a=liveAux.find(x=>x.i===i)||newAux(i,c);
      if(a&&(config.syncSymbol||restore))send(a,{type:'cw-pane-set',sym:auxSymbol(c),tf:restore?c.tf:undefined});
    }
    if(config.focus>=config.count-1)config.focus=-1;
    save();refreshFocus();requestAnimationFrame(placeLegends);
  }
  function auxChange(i,patch){Object.assign(config.aux[i],patch);const a=liveAux.find(x=>x.i===i);if(a)send(a,{type:'cw-pane-set',...patch});save();}
  function mergeBars(old,incoming,tf){const m=new Map(old.map(b=>[b.t0,b]));incoming.forEach(b=>m.set(b.t0,b));return fixTimes([...m.values()].sort((a,b)=>a.t0-b.t0),tf);}
  function findBar(bars,t0){
    let lo=0,hi=bars.length-1;if(!bars.length||t0<bars[0].t0)return null;
    while(lo<hi){const m=Math.ceil((lo+hi)/2);if(bars[m].t0<=t0)lo=m;else hi=m-1;}return bars[lo];
  }
  function applyCross(t0){
    if(!chart)return;syncBusy=true;try{const b=t0==null?null:findBar(B,t0);if(b&&t0-b.t0<TF(S.tf)[4]*1.5)chart.setCrosshairPosition(b.close,b.time,cs);else chart.clearCrosshairPosition();}finally{syncBusy=false;}
  }
  function syncFrom(a,p){
    if(syncBusy||!chart)return;const b=p&&p.time!==undefined&&p.point?B[idx.get(p.time)]:null,t0=b?.t0??null;
    if(CW_EMBED){parent.postMessage({type:'cw-pane-cross',t0},location.origin);return;}
    if(config.syncCross)for(const x of liveAux)send(x,{type:'cw-pane-cross',t0});
  }
  function paneChanged(){if(CW_EMBED)parent.postMessage({type:'cw-pane-state',sym:S.sym,tf:S.tf,user:!receiving},location.origin);}
  function paneExpand(){if(CW_EMBED)parent.postMessage({type:'cw-pane-expand'},location.origin);}
  function expand(a,on,temp=false){a.node.classList.toggle('cw-pane-expanded',on);a.node.classList.toggle('cw-pane-transient',on&&temp);send(a,{type:'cw-pane-expanded',on,temp:on&&temp});panelMode(a);}
  window.addEventListener('message',e=>{
    if(e.origin!==location.origin||!e.data||typeof e.data.type!=='string')return;const m=e.data;
    if(CW_EMBED){
      if(e.source!==parent)return;
      if(m.type==='cw-pane-set'){receiving=true;try{if(validSym(m.sym)&&m.sym!==S.sym)pick(m.sym);if(validTf(m.tf)&&m.tf!==S.tf)setTf(m.tf);}finally{receiving=false;}}
      if(m.type==='cw-pane-cross'&&(m.t0===null||Number.isFinite(m.t0)))applyCross(m.t0);
      if(m.type==='cw-pane-expanded'){tempMode=!!m.temp;transient=false;const b=$('cwTemplateBtn');b.title=b.ariaLabel=m.on?'Chart verkleinern':'Chart vergrößern';}
      if(m.type==='cw-pane-mode')document.documentElement.dataset.cwShared=m.shared?'true':'false';
      if(m.type==='cw-pane-command'&&commands.has(m.command))requestAnimationFrame(()=>{panelAction(m.command);transient=tempMode;requestAnimationFrame(transientCheck);});

      return;
    }
    const a=liveAux.find(x=>x.frame.contentWindow===e.source);if(!a)return;
    if(m.type==='cw-pane-ready'||m.type==='cw-pane-state'){
      if(!validSym(m.sym)||!validTf(m.tf))return;
      if(m.user&&config.syncSymbol&&m.sym!==S.sym)config.syncSymbol=false;
      if(config.syncSymbol&&m.sym!==S.sym){send(a,{type:'cw-pane-set',sym:S.sym});return;}
      Object.assign(config.aux[a.i],{sym:m.sym,tf:m.tf});save();panelMode(a);paintDock();
    }else if(m.type==='cw-pane-cross'&&config.syncCross&&(m.t0===null||Number.isFinite(m.t0))){applyCross(m.t0);for(const x of liveAux)if(x!==a)send(x,m);}
    else if(m.type==='cw-pane-select')selectPanel(a.i);
    else if(m.type==='cw-pane-dock')paintDock();
    else if(m.type==='cw-pane-return'){if(a.node.classList.contains('cw-pane-transient'))expand(a,false);paintDock();}
    else if(m.type==='cw-pane-expand'){selectPanel(a.i);expand(a,!a.node.classList.contains('cw-pane-expanded'));}

    else if(m.type==='cw-pane-open'){expand(a,false);if(m.kind==='workspace')openWorkspace();else if(m.kind==='templates')openTemplates();}
  });

  /* ---------- Symbolvergleich (native Prozent-Skala) ---------- */
  function hasCompare(){return !isEquity(S.sym)&&config.comparisons.some(s=>s!==S.sym);}
  function forceScale(){
    if(hasCompare()&&S.scale!=='pct'){config.priorScale=S.scale;S.scale='pct';store.set('scale','pct');}
    if(chart)chart.priceScale('right').applyOptions({mode:scaleMode(),autoScale:true});renderBar();
  }
  function compareStrip(){
    const el=$('cwCompareStrip');
    el.innerHTML=compareRows.map(r=>'<span class="cw-compare-tag" style="color:'+r.color+'">'+esc(r.sym)+(r.error?' · keine Daten':r.loading?' · lädt':'')+'<button data-cw-removecompare="'+esc(r.sym)+'" aria-label="'+esc(r.sym)+' entfernen">×</button></span>').join('');
    el.hidden=!compareRows.length;
  }
  async function fillCompare(r, refresh=false){
    if(r.loading)return;r.loading=true;compareStrip();
    try{
      const latest=await klines(r.sym,r.tf);
      if(!compareRows.includes(r)||mainChart!==chart)return;
      if(!latest.length){r.error=true;return;}
      r.bars=mergeBars(r.bars,latest,r.tf);r.error=false;
      const earliest=B[0]?.t0;let page=0;
      // Vergleichshistorie passend zur bereits geladenen Hauptchart-Historie nachladen.
      while(earliest && r.bars[0].t0>earliest && page++<20 && !r.noMore){
        const older=await klines(r.sym,r.tf,r.bars[0].t0-1);
        if(!compareRows.includes(r)||mainChart!==chart)return;
        const fresh=older.filter(b=>b.t0<r.bars[0].t0); if(fresh.length<1000)r.noMore=true;
        if(!fresh.length)break;r.bars=mergeBars(r.bars,fresh,r.tf);
      }
      if(compareRows.includes(r)&&mainChart===chart)applyCompareData(r);
    }catch{r.error=true;}finally{r.loading=false;if(compareRows.includes(r))compareStrip();}
  }
  function applyCompareData(r){
    const from=B[0]?.t0,to=B[B.length-1]?.t0;
    if(from==null||to==null)return;
    const available=new Map(B.map(b=>[b.t0,b.time]));
    r.series.setData(r.bars.filter(b=>b.t0>=from&&b.t0<=to&&available.has(b.t0)).map(b=>({time:available.get(b.t0),value:b.close})));
  }
  function rebuildCompare() {
    if(!chart)return;
    if(mainChart===chart) for(const r of compareRows) { try{chart.removeSeries(r.series);}catch{} }
    mainChart=chart;compareRows=[];
    const symbols=isEquity(S.sym)?[]:config.comparisons.filter(s=>s!==S.sym&&!isEquity(s));
    if(symbols.length)forceScale(); else if(config.comparisons.length && S.scale==='pct'){S.scale=config.priorScale;store.set('scale',S.scale);chart.priceScale('right').applyOptions({mode:scaleMode(),autoScale:true});renderBar();}
    symbols.forEach((sym,i)=>{
      const r={sym,tf:S.tf,bars:[],color:palette[config.comparisons.indexOf(sym)%palette.length],loading:false,noMore:false};
      r.series=chart.addSeries(LC.LineSeries,{color:r.color,lineWidth:2,priceLineVisible:false,lastValueVisible:true,crosshairMarkerVisible:false,priceScaleId:'right',title:sym,priceFormat:priceFmt(2)});
      compareRows.push(r);fillCompare(r);
    });compareStrip();
  }
  function removeCompare(sym){
    config.comparisons=config.comparisons.filter(s=>s!==sym);
    if(!hasCompare()){S.scale=config.priorScale;store.set('scale',S.scale);if(chart)chart.priceScale('right').applyOptions({mode:scaleMode(),autoScale:true});}
    save();renderBar();rebuildCompare();connect();if(dialogType==='compare')openCompare();
  }
  function openCompare(){
    if(isEquity(S.sym)){toast('Kursvergleich',' Aktienvergleiche sind im kostenlosen Tagesdatenmodus noch nicht verfügbar.');return;}
    dialog('compare','Kurse vergleichen','<p class="cw-note">Vergleiche bis zu drei Binance-Spot-Paare auf dem Hauptchart. Jeder Kurs wird in Prozent relativ zu seinem ersten sichtbaren Wert dargestellt.</p>'+
      config.comparisons.map((s,i)=>'<div class="cw-work-row"><span style="color:'+palette[i]+'">●</span><strong class="cw-grow">'+esc(s)+(s===S.sym?' · Hauptsymbol':'')+'</strong><button class="cw-action danger" data-cw-removecompare="'+esc(s)+'">Entfernen</button></div>').join('')+
      (config.comparisons.length<3?'<button class="cw-action primary" data-cw-action="addCompare">+ Vergleichssymbol</button>':'<p class="cw-note">Maximal drei Vergleichssymbole aktiv.</p>'));
  }
  function openSearch(kind,index,initialTab){
    const title=kind==='compare'?'Vergleichssymbol wählen':kind==='aux'?'Zusatzchart-Symbol wählen':'Symbol suchen';
    const mobile=matchMedia('(max-width:899px)').matches;
    const marketTabs=['Alle','Krypto',...CWE.tabs], allowStocks=kind==='main';
    let tab=allowStocks?(initialTab||(isEquity(S.sym)?CWE.get(S.sym)?.group:(mobile?'Alle':'Krypto'))||'Krypto'):'Krypto';
    dialog('search',title,'<div class="cw-market-search"><div class="cw-search-field"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><input class="cw-input" type="search" id="cwSymbolQuery" aria-label="Symbol suchen" placeholder="Name, Symbol, ISIN oder WKN" autocomplete="off" autocapitalize="characters"></div>'+
      (allowStocks?'<div id="cwMarketTabs" class="cw-market-tabs" role="group" aria-label="Anlageklasse">'+marketTabs.map(k=>'<button class="chip" data-market-tab="'+esc(k)+'">'+esc(k)+'</button>').join('')+'</div><div id="cwEquityControls"></div>':'')+
      (allowStocks?'<div class="cw-market-listbar"><span id="cwMarketChangeBasis"></span><button id="cwMarketEdit" aria-label="Watchlist bearbeiten" aria-pressed="false">Merken</button></div>':'')+'<div id="cwSymbolResults" role="list"></div></div>');
    const token=dialogToken, query=$('cwSymbolQuery'), results=$('cwSymbolResults');
    const active=()=>dialogToken===token;
    const cryptoTab=()=>tab==='Krypto'||tab==='Alle';
    if(!marketTabs.includes(tab))tab='Aktien';
    let edit=false, autoStarted=false;
    function updateEdit(){
      results.classList.toggle('cw-show-stars',edit||!cryptoTab());
      const b=$('cwMarketEdit');if(b){b.setAttribute('aria-pressed',String(edit));b.textContent=edit?'Fertig':'Merken';b.hidden=!cryptoTab();}
      const basis=$('cwMarketChangeBasis');if(basis)basis.textContent=cryptoTab()?(changeMode==='day'?'Heute · UTC':'Letzte 24 Std.'):'Letzter verfügbarer Kurs';
    }
    $('cwMarketEdit')?.addEventListener('click',()=>{edit=!edit;updateEdit();});
    function control(message=''){
      if(!allowStocks||!active())return;
      document.querySelectorAll('[data-market-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.marketTab===tab)));
      const el=$('cwEquityControls');el.hidden=cryptoTab();
      if(el.hidden)return;
      el.innerHTML='<div class="cw-equity-source"><div><strong>Xetra · EUR</strong><small>Direkt · mindestens 15 Min verzögert · kein API-Key</small></div></div>'+
        (CWX.opted()?'<div class="cw-form"><button class="cw-action primary" data-equity-action="xsync">Katalog &amp; Kurse aktualisieren</button></div><details class="cw-data-fallback"><summary>Originaldateien importieren (falls Browser-Abruf blockiert)</summary><div class="cw-form"><label class="cw-action">Handelsdaten<input id="cwXetraFile" type="file" accept=".gz,.json" multiple aria-label="Xetra-Dateien importieren" style="max-width:100%"></label><label class="cw-action">Stammdaten-CSV<input id="cwXetraCatalog" type="file" accept=".csv,text/csv" aria-label="Xetra-Stammdaten importieren" style="max-width:100%"></label></div><p class="cw-note"><a href="'+CWE.xetraCatalogUrl+'" target="_blank" rel="noopener noreferrer">Offizielle Stammdaten herunterladen</a> · <a href="'+CWX.terms+'" target="_blank" rel="noopener noreferrer">Offizielle Handelsdateien</a></p></details>':
        '<p class="cw-note">Nur privat, nicht kommerziell. <a href="'+CWX.terms+'" target="_blank" rel="noopener noreferrer">Nutzungsbedingungen</a>. Die Kurse werden direkt auf diesem Gerät geladen.</p><button class="cw-action primary" data-equity-action="xenable">Bedingungen gelesen · Kurse laden</button>')+
        '<p class="cw-note">US- und internationale Aktien über Xetra in Euro. Keine Originalbörsen- oder Indexstände. Historie wächst lokal.</p><p id="cwEquityMessage" class="cw-note" role="status">'+esc(message)+'</p>';
    }
    async function directLoad(force=false){
      if(!active()||!allowStocks||!CWX.opted()||cryptoTab()&&!force)return;
      if(!force&&autoStarted)return;
      autoStarted=true;
      control('Xetra-Stammdaten und Kurse werden geladen …');
      const button=$('cwEquityControls')?.querySelector('[data-equity-action=xsync]');if(button)button.disabled=true;
      try{
        const r=await CWE.syncCatalogueAndQuotes(force);
        if(active()){control((r.count?r.count+' Wertpapiere · ':'')+r.n+' Dateien übernommen.'+(r.errors.length?' '+r.errors.join(' · '):''));render();}
        if(CWE.useXetra(S.sym)&&r.n)load();
      }catch(e){if(active())control(e.message);}
    }
    const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
    function priceParts(id){
      const p=PX[id]?.c, {delta,pct}=marketChange(id,p), d=isEquity(id)?2:META[id]?.d??guessDec(p||1);
      return {price:Number.isFinite(p)?fmt(p,d):'–',change:pct==null?'–':(delta>0?'+':'')+fmt(delta,d)+' · '+pf.format(pct)+' %',color:pct==null?'':pct>=0?'up':'down'};
    }
    function marketRow(id,base,label,name,venue){
      const {price,change,color}=priceParts(id);
      return '<div class="cw-market-result'+(id===S.sym?' cw-market-current':'')+'"><button class="cw-search-row" data-cw-pick="'+esc(id)+'">'+coinDot(base)+'<span class="cw-market-title"><strong>'+esc(label)+'</strong><small>'+esc(name)+'<span class="cw-market-venue-inline"> · '+esc(venue)+'</span></small></span><span class="cw-market-quote"><strong data-cw-market-price>'+esc(price)+'</strong><small data-cw-market-change class="'+color+'">'+esc(change)+'</small><small class="cw-market-venue">'+esc(venue)+'</small></span></button>'+
        (allowStocks?'<button class="cw-market-star" data-equity-star="'+esc(id)+'" aria-label="Watchlist '+esc(label)+'" aria-pressed="'+S.watch.includes(id)+'">'+ICON.star+'</button>':'')+'</div>';
    }
    const equityRow=m=>marketRow(m.id,m.code||m.name,m.code||m.name,m.name,m.exchange==='INDX'?'Index · Pkt.':CWE.venue(m.id)+' · '+m.currency);
    const cryptoRow=x=>marketRow(x.s,x.b,x.b+' / '+x.q,COIN_NAME[x.b]||x.b,'Binance · '+x.q);
    const requested=new Set();
    function updateQuotes(){
      if(!active())return;
      for(const row of results.querySelectorAll('[data-cw-pick]')){
        const {price,change,color}=priceParts(row.dataset.cwPick);
        const p=row.querySelector('[data-cw-market-price]'), c=row.querySelector('[data-cw-market-change]');
        if(p&&p.textContent!==price)p.textContent=price;
        if(c){if(c.textContent!==change)c.textContent=change;c.className=color;}
      }
    }
    function requestQuotes(){
      // Small, bounded batch for visible top results; never fetch one request per full catalog.
      const ids=[...results.querySelectorAll('[data-cw-pick]')].slice(0,12).map(e=>e.dataset.cwPick).filter(id=>!isEquity(id)&&!requested.has(id));
      if(requested.size>=36)return;
      const batch=ids.slice(0,36-requested.size);batch.forEach(id=>requested.add(id));requestDayRefs(batch);
    }
    function render(){
      if(!active())return;
      updateEdit();
      if(!cryptoTab()){
        const rows=CWE.search(tab,query.value);
        results.innerHTML=(['DAX','MDAX','SDAX'].includes(tab)?'<p class="cw-note">Indexmitglieder · Stand 21.12.2026 · '+rows.length+' Treffer</p>':'')+
          (rows.length?rows.map(equityRow).join(''):'<p class="cw-note">Keine Treffer im lokalen Xetra-Katalog. Katalog & Kurse aktualisieren oder nach Name, Kürzel, ISIN oder WKN suchen.</p>');
        return;
      }
      const q=norm(query.value), ids=[...new Set(S.watch.concat(S.sym))];
      const list=ALL||ids.filter(s=>!isEquity(s)).map(s=>{const [b,q]=split(s);return{s,b,q,v:0};});
      const rank=x=>ids.includes(x.s)?ids.indexOf(x.s):9999, preferred=x=>['USDT','USDC','USD','EUR'].includes(x.q)?1:0;
      const filtered=list.filter(x=>!isEquity(x.s)&&(!q||norm(x.s).includes(q)||norm(COIN_NAME[x.b]).includes(q))&&(kind!=='compare'||x.s!==S.sym&&!config.comparisons.includes(x.s))).sort((a,b)=>(b.b===q)-(a.b===q)||(b.b.startsWith(q))-(a.b.startsWith(q))||rank(a)-rank(b)||preferred(b)-preferred(a)||b.v-a.v).slice(0,60);
      let h='';
      if(tab==='Alle'){
        if(!q){
          const saved=ids.map(id=>isEquity(id)?(CWE.useXetra(id)?CWE.get(id):null):list.find(x=>x.s===id)).filter(Boolean);
          if(saved.length)h='<p class="cw-market-section">Meine Watchlist</p>'+saved.map(m=>m.id?equityRow(m):cryptoRow(m)).join('');
          const more=filtered.filter(x=>!ids.includes(x.s));
          if(more.length)h+='<p class="cw-market-section">Weitere Kryptomärkte</p>'+more.map(cryptoRow).join('');
        }else{
          const equities=['Aktien','ETFs'].flatMap(k=>CWE.search(k,query.value)).slice(0,20);
          if(equities.length)h='<p class="cw-market-section">Aktien &amp; ETFs · Xetra</p>'+equities.map(equityRow).join('');
          if(filtered.length)h+='<p class="cw-market-section">Kryptomärkte</p>'+filtered.map(cryptoRow).join('');
        }
      }else h=filtered.map(cryptoRow).join('');
      results.innerHTML=h||'<p class="cw-note">'+(ALL?'Keine Treffer':'Symbolliste wird geladen …')+'</p>';
      requestQuotes();
    }
    // Update prices without replacing focused rows or interrupting scrolling.
    const quoteTimer=setInterval(()=>{if(!active()){clearInterval(quoteTimer);return;}updateQuotes();},500);
    query.addEventListener('input',render);query.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();results.querySelector('[data-cw-pick]')?.click();}});
    $('cwMarketTabs')?.addEventListener('click',e=>{const b=e.target.closest('[data-market-tab]');if(!b)return;tab=b.dataset.marketTab;control();render();if(cryptoTab())loadAll().then(render).catch(()=>{});else directLoad();});
    $('cwEquityControls')?.addEventListener('click',async e=>{
      const b=e.target.closest('[data-equity-action]');if(!b)return;
      try{
        const a=b.dataset.equityAction;
        if(a==='xenable'){CWX.enable();await directLoad(true);}
        else if(a==='xsync')await directLoad(true);
      }catch(err){if(active())control(err.message);}
    });
    $('cwEquityControls')?.addEventListener('change',async e=>{
      if(e.target.id==='cwXetraCatalog'){
        try{if(!CWX.opted())throw Error('Bitte Xetra-Bedingungen zuerst lesen und aktivieren.');const f=e.target.files[0];if(!f)return;if(f.size>25000000)throw Error('Xetra: Stammdatendatei zu groß.');const n=CWE.importXetraCatalog(await f.text());await CWE.archiveQuotes();if(active()){control(n+' aktive Xetra-Wertpapiere geladen.');render();}}catch(e){if(active())control(e.message);}return;
      }
      if(e.target.id!=='cwXetraFile')return;
      try{const files=[...e.target.files];if(!files.length)return;
        $('cwEquityMessage').textContent='Importiere Xetra-Dateien …';
        const n=await CWX.importFiles(files);await CWE.archiveQuotes();if(active()){control(n+' Handelsdatensätze importiert.');render();}
        if(CWE.useXetra(S.sym))load();
      }catch(err){if(active())control(err.message);}
    });
    results.addEventListener('click',e=>{
      const star=e.target.closest('[data-equity-star]');if(star){toggleWatch(star.dataset.equityStar);render();return;}
      const b=e.target.closest('[data-cw-pick]');if(!b)return;const s=b.dataset.cwPick;
      if(isEquity(s)&&!CWE.canPick(s)){if(cryptoTab()){tab=CWE.get(s)?.group||'Aktien';if(!marketTabs.includes(tab))tab='Aktien';render();}control('Bitte die Xetra-Bedingungen bestätigen.');return;}
      if(kind==='compare'){if(!hasCompare())config.priorScale=S.scale;config.comparisons.push(s);forceScale();save();rebuildCompare();connect();openCompare();}
      else if(kind==='aux'){if(config.syncSymbol){config.syncSymbol=false;}auxChange(index,{sym:s});closeDialog();}
      else {closeDialog();if(s===S.sym&&isEquity(s))load();else pick(s);}
    });
    control();render();if(cryptoTab())loadAll().then(render).catch(()=>{if(active()&&!ALL)results.insertAdjacentHTML('beforeend','<p class="cw-note">Weitere Symbole momentan nicht erreichbar.</p>');});else directLoad();if(!mobile)query.focus();
  }

  /* ---------- Hooks in den Hauptchart und die Datenverbindung ---------- */
  function mainBuilt(){
    if(previousMainSymbol!==S.sym){previousMainSymbol=S.sym;if(config.syncSymbol)renderAux();}
    rebuildCompare();if(CW_EMBED)parent.postMessage({type:'cw-pane-ready',sym:S.sym,tf:S.tf},location.origin);else syncFrom(null,null);
    if(restoreRange && B.length){try{const from=Math.max(restoreRange.from,B[0].time),to=Math.min(restoreRange.to,B[B.length-1].time);if(Number.isFinite(from)&&Number.isFinite(to)&&to>from)chart.timeScale().setVisibleRange({from,to});}catch{}restoreRange=null;}
  }
  function mainData(){if(mainChart===chart)for(const r of compareRows)if(!r.loading){if(!r.bars.length||!r.noMore && B[0]?.t0<r.bars[0]?.t0)fillCompare(r);else applyCompareData(r);}}
  function streams(){
    return [...new Set([...config.comparisons.filter(s=>s!==S.sym&&!isEquity(s)).map(s=>s.toLowerCase()+'@kline_'+S.tf)])];
  }
  function updateBar(bars,k,tf){
    if(!bars.length)return null;
    const last=bars[bars.length-1],b=mkBar(k.t,k.o,k.h,k.l,k.c,k.v,tf);
    if(b.t0<last.t0)return null;if(b.t0===last.t0){b.time=last.time;bars[bars.length-1]=b;}else{if(b.time<=last.time)b.time=last.time+1;bars.push(b);}return b;
  }
  function stream(k){
    for(const r of compareRows)if(r.sym===k.s&&r.tf===k.i&&!r.loading){const b=updateBar(r.bars,k,r.tf);if(b&&B[B.length-1]?.t0===b.t0)r.series.update({time:B[B.length-1].time,value:b.close});}
  }
  function refresh(){for(const r of compareRows)fillCompare(r,true);}

  /* ---------- Bedienung ---------- */
  function init(){
    if(!CW_EMBED)saveWatch();renderWatchControls();updateLayoutLabel();$('app').style.setProperty('--cw-side-width',width+'px');
    if(compact)$('app').classList.add('cw-side-closed');
    $('side').dataset.panel='watch';document.querySelector('[data-cw-side=watch]').setAttribute('aria-pressed',!compact);
    $('cwWatchSelect').onchange=e=>selectWatch(e.target.value);$('cwWatchEdit').onclick=openWatchEditor;
    $('cwDialogClose').onclick=closeDialog;$('cwDialog').addEventListener('click',e=>{if(e.target===$('cwDialog'))closeDialog();});
    document.querySelector('.lhead').addEventListener('click',e=>{const b=e.target.closest('[data-cw-sort]');if(!b)return;const w=watch(),k=b.dataset.cwSort;w.desc=w.sort===k?!w.desc:k==='price'||k==='change';w.sort=k;saveWatch();renderWatchControls();renderList();});
    $('cwRail').addEventListener('click',e=>{const b=e.target.closest('[data-cw-side]');if(b)side(b.dataset.cwSide);});
    const rs=$('cwResize');let drag=null;
    const resize=w=>{width=Math.max(265,Math.min(500,window.innerWidth-400,w));$('app').style.setProperty('--cw-side-width',width+'px');};
    rs.addEventListener('pointerdown',e=>{drag={x:e.clientX,w:width};rs.setPointerCapture(e.pointerId);e.preventDefault();});
    rs.addEventListener('pointermove',e=>{if(drag)resize(drag.w+drag.x-e.clientX);});
    const end=()=>{if(drag){drag=null;store.set('sideWidth',width);}};rs.addEventListener('pointerup',end);rs.addEventListener('pointercancel',end);
    rs.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();resize(width+(e.key==='ArrowLeft'?20:-20));store.set('sideWidth',width);}});
    $('cwCompareStrip').addEventListener('click',e=>{const b=e.target.closest('[data-cw-removecompare]');if(b)removeCompare(b.dataset.cwRemovecompare);});
    content().addEventListener('submit',e=>{
      const f=e.target.closest('[data-cw-form]');if(!f)return;e.preventDefault();const n=f.querySelector('input').value.trim();if(!n)return;
      if(f.dataset.cwForm==='newTemplate')templateAction(()=>changeTemplate(()=>CT.create(n,blankTemplate())));
      else if(f.dataset.cwForm==='saveLayout')saveNamed(n);
      else if(f.dataset.cwForm==='renameWatch'){watch().name=n.slice(0,40);saveWatch();renderWatchControls();renderList();openWatchEditor();}
      else if(f.dataset.cwForm==='newWatch'){const w={id:id(),name:n.slice(0,40),symbols:[],groups:{},sort:'manual',desc:false};watches.lists.push(w);selectWatch(w.id);openWatchEditor();}
    });
    content().addEventListener('change',e=>{
      const t=e.target;
      if(t.id==='cwDrawingFile'){readDrawingFile(t.files?.[0]);}
      else if(t.id==='cwSyncCross'){config.syncCross=t.checked;save();if(!t.checked)for(const a of liveAux)send(a,{type:'cw-pane-cross',t0:null});}
      else if(t.id==='cwSyncSymbol'){config.syncSymbol=t.checked;save();renderAux();connect();}
      else if(t.id==='cwAuto'){auto=t.checked;save();}
      else if(t.id==='cwEditWatch'){selectWatch(t.value);openWatchEditor();}
      else if(t.matches('[data-cw-group]')){watch().groups[t.dataset.cwGroup]=t.value.trim().slice(0,35);saveWatch();renderList();}
    });
    content().addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-ct-open'))templateAction(()=>changeTemplate(()=>CT.select(b.dataset.ctOpen)));
      else if(b.hasAttribute('data-ct-save'))templateAction(saveTemplate);
      else if(b.hasAttribute('data-ct-copy'))templateAction(()=>{const n=prompt('Vorlage speichern unter', (CT.registry().list.find(x=>x.id===CT.active)?.name||'Vorlage')+' – Kopie');if(n?.trim())changeTemplate(()=>CT.create(n,templateSnapshot()));});
      else if(b.hasAttribute('data-ct-export'))templateAction(exportTemplate);
      else if(b.hasAttribute('data-ct-rename'))templateAction(()=>{const v=CT.registry().list.find(x=>x.id===b.dataset.ctRename);const n=prompt('Vorlagenname',v?.name||'');if(n?.trim()){CT.rename(v.id,n);openTemplates();}});
      else if(b.hasAttribute('data-ct-delete'))templateAction(()=>{const v=CT.registry().list.find(x=>x.id===b.dataset.ctDelete);if(v&&confirm('Vorlage „'+v.name+'“ mit allen enthaltenen Zeichnungen löschen?')){if(v.id===CT.active)changeTemplate(()=>CT.remove(v.id));else{CT.remove(v.id);openTemplates();}}});
      else if(b.dataset.cwLayout){config.count=+b.dataset.cwLayout;save();renderAux();connect();openWorkspace();}
      else if(b.dataset.cwLoad){restore(saved.find(x=>x.id===b.dataset.cwLoad));}
      else if(b.dataset.cwDelete){const w=saved.find(x=>x.id===b.dataset.cwDelete);if(w&&confirm('Arbeitsplatz "'+w.name+'" löschen?')){saved=saved.filter(x=>x!==w);if(active===w.id)active=null;save();openWorkspace();}}
      else if(b.dataset.cwRemovecompare)removeCompare(b.dataset.cwRemovecompare);
      else if(b.dataset.cwMove){const [i,d]=b.dataset.cwMove.split(':'),a=+i,j=a+(d==='up'?-1:1);if(j>=0&&j<S.watch.length){[S.watch[a],S.watch[j]]=[S.watch[j],S.watch[a]];watch().sort='manual';saveWatch();renderWatchControls();renderList();openWatchEditor();}}
      else if(b.dataset.cwAction==='drawingBackup')openDrawingBackup();
      else if(b.dataset.cwAction==='exportDrawings')exportDrawings();
      else if(b.dataset.cwAction==='shareDrawings')exportDrawings(true);
      else if(b.dataset.cwAction==='mergeDrawings')importDrawings();
      else if(b.dataset.cwAction==='replaceDrawings')importDrawings(true);
      else if(b.dataset.cwAction==='saveCurrent')saveCurrent();
      else if(b.dataset.cwAction==='addCompare')openSearch('compare');
      else if(b.dataset.cwAction==='deleteWatch'&&watches.lists.length>1&&confirm('Watchlist "'+watch().name+'" löschen?')){watches.lists=watches.lists.filter(x=>x.id!==watch().id);selectWatch(watches.lists[0].id);openWatchEditor();}
    });
    if(CW_EMBED){
      $('chartWrap').addEventListener('pointerdown',()=>{if(document.documentElement.dataset.cwShared==='true')parent.postMessage({type:'cw-pane-select'},location.origin);},{capture:true,passive:true});
      const observer=new MutationObserver(()=>{dockUpdate();transientCheck();});
      for(const x of document.querySelectorAll('.dlg,#cwDialog,#pop,#side,#penBtn'))observer.observe(x,{attributes:true,attributeFilter:['hidden','class','aria-pressed']});
    }else{
      $('chartWrap').insertAdjacentHTML('beforeend',panelButtons(-1));
      $('chartWrap').addEventListener('pointerdown',e=>{if(!e.target.closest('.cw-panel-controls'))selectPanel(-1);},{capture:true,passive:true});
      document.addEventListener('click',e=>{
        const pickBtn=e.target.closest('[data-panel-select]'),max=e.target.closest('[data-panel-max]');
        if(pickBtn){selectPanel(+pickBtn.dataset.panelSelect);return;}
        if(max){const i=+max.dataset.panelMax;selectPanel(i);if(i===-1){mainExpanded=!mainExpanded;$('chartStage').classList.toggle('cw-main-expanded',mainExpanded);max.setAttribute('aria-label',mainExpanded?'Chart 1 verkleinern':'Chart 1 vergrößern');}else{const a=liveAux.find(x=>x.i===i);if(a)expand(a,!a.node.classList.contains('cw-pane-expanded'));}return;}
        const a=activeAux();if(!a)return;
        const b=e.target.closest('#tabs button,#top button');if(!b)return;
        const command=b.id==='cwMobileSymbol'||b.id==='symBtn'?'symbol':b.dataset.tabn||b.dataset.cmd;
        if(!commands.has(command))return;
        e.preventDefault();e.stopImmediatePropagation();openPanelCommand(a,command);
      },true);
      window.addEventListener('resize',refreshFocus);
    }
    if(CW_EMBED){const b=$('cwTemplateBtn');b.dataset.cmd='pane-expand';b.title=b.ariaLabel='Chart vergrößern';b.querySelector('svg').innerHTML='<path d="M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5"/>';b.querySelector('span').textContent='Vergrößern';}
    window.addEventListener('storage',e=>{if(e.key==='cw.watchlistsV1'){const fresh=store.get('watchlistsV1',null);if(fresh?.lists?.length){watches=fresh;S.watch=watch().symbols;renderWatchControls();head();renderList();}}});
    renderAux();
    setInterval(()=>{if(!auto||!active||!chart||!B.length||!$('set').hidden)return;const w=saved.find(x=>x.id===active);if(w){const state=capture();if(JSON.stringify(w.state)!==JSON.stringify(state)){w.state=state;w.updated=Date.now();save();}}},2500);
    window.addEventListener('pagehide',()=>{if(auto&&active&&chart&&B.length){const w=saved.find(x=>x.id===active);if(w){snapshotInto(w);save();}}});
  }
  return {init,dockUpdate,paneChanged,paneExpand,openTemplates,openWorkspace,openDrawingBackup,openCompare,openSearch,openWatchEditor,closeDialog,watchChanged,watchHtml,renderWatchControls,side,showWatch,renderData,mainBuilt,mainData,streams,stream,refresh,syncFrom,hasCompare,forceScale,sideVisible:()=>window.innerWidth>=900?!compact:$('side').classList.contains('open')};
})();
