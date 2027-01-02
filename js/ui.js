/* Chartwerk – Bedienung: Leisten, Watchlist, Dialoge, Alarme, Tastenkürzel, Start */
let ALL = null, allLoading = null, listDirty = true, detailsDirty = true;

/* ---------- Hinweise ---------- */
function toast(title, text, accent) {
  const t = document.createElement('div'); t.className = 'tst'; if (accent) t.style.borderLeftColor = accent;
  t.innerHTML = `<span><b>${esc(title)}</b>${text ? esc(text) : ''}</span><button aria-label="Schließen">×</button>`;
  t.querySelector('button').onclick = () => t.remove();
  $('toast').appendChild(t); setTimeout(() => t.remove(), accent ? 12000 : 4500);
}

/* ---------- Leisten ---------- */
function renderBar() {
  const ct = CTYPES.find(t => t[0] === S.ctype);
  document.querySelectorAll('.tfLbl').forEach(e => e.textContent = TF(S.tf)[1]);
  document.querySelectorAll('.typeBtn').forEach(e => { e.innerHTML = ct[2]; e.title = 'Chartart: ' + ct[1]; });
  const favH = TFS.filter(t => isEquity(S.sym)?CWE.allowed(t[0]):S.favs.includes(t[0])).map(t => `<button class="tb" data-tf="${t[0]}" aria-pressed="${t[0] === S.tf}" title="${t[2]}">${t[1]}</button>`).join('');
  document.querySelectorAll('.favs:not(#ranges)').forEach(e => e.innerHTML = favH);
  $('ranges').innerHTML = RANGES.map(([l, n, tf]) => `<button class="tb" data-range="${l}" title="Zeitraum: ${n} (${TF(tf)[1]}-Kerzen)">${l}</button>`).join('');
  document.querySelectorAll('[data-cmd=pct]').forEach(b => b.classList.toggle('on', S.scale === 'pct'));
  document.querySelectorAll('[data-cmd=log]').forEach(b => b.classList.toggle('on', S.scale === 'log'));
  if(typeof CW!=='undefined')CW.dockUpdate();
}
function setTf(tf, range) {
  if(isEquity(S.sym)&&!CWE.allowed(tf)){toast('Tagesdaten',' Für Aktien stehen 1T, 1W und 1M zur Verfügung.');return;}
  if (tf === S.tf && range == null) return;
  saveView();
  S.tf = tf; store.set('tf', S.tf); pendingRange = range == null ? null : range; renderBar();
  disposeMainChart();
  load(); CW.paneChanged();
}
function goRange(k) {
  const r = RANGES.find(x => x[0] === k); if (!r) return;
  if(isEquity(S.sym)){const tf=CWE.safeTf(r[2]);if(tf===S.tf&&chart&&B.length)applyRange(r[3]);else setTf(tf,r[3]);return;}
  if (r[2] === S.tf && chart && B.length) applyRange(r[3]); else setTf(r[2], r[3]);
  toast('Zeitraum: ' + r[1], ` ${TF(r[2])[1]}-Kerzen`);
}
function rangeMenu() {
  return '<div class="ph">Zeitraum – wählt die passende Kerzengröße</div>' + RANGES.map(([l, n, tf]) =>
    `<button class="pi" data-range="${l}"><span>${n}</span><small style="color:var(--faint)">${TF(tf)[1]}-Kerzen</small></button>`).join('');
}
function openPop(btn, html, key) {
  const p = $('pop'); if (!p.hidden && p.dataset.for === key) { closePop(); return; }
  p.innerHTML = html; p.hidden = false; p.dataset.for = key;
  const r = btn.getBoundingClientRect(), pw = p.offsetWidth, ph = p.offsetHeight;
  p.style.left = Math.max(8, Math.min(window.innerWidth - pw - 8, r.left)) + 'px';
  if (r.top > window.innerHeight / 2) { p.style.top = 'auto'; p.style.bottom = (window.innerHeight - r.top + 6) + 'px'; }
  else { p.style.bottom = 'auto'; p.style.top = Math.min(window.innerHeight - ph - 8, r.bottom + 4) + 'px'; }
}
function closePop() { $('pop').hidden = true; }
function tfMenu() {
  let h = '<div class="cw-fast-tf"><span>Favoriten</span>' + TFS.filter(t=>isEquity(S.sym)?CWE.allowed(t[0]):S.favs.includes(t[0])).map(t=>`<button data-tf="${t[0]}" aria-pressed="${t[0]===S.tf}">${t[1]}</button>`).join('') + '</div>', g = '';
  for (const t of TFS) {
    if(isEquity(S.sym)&&!CWE.allowed(t[0]))continue;
    if (t[3] !== g) { g = t[3]; h += `<div class="ph">${g}</div>`; }
    h += `<div class="pi" role="button" tabindex="0" data-tf="${t[0]}" aria-current="${t[0] === S.tf}"><span>${t[2]}</span><button class="fav${S.favs.includes(t[0]) ? ' on' : ''}" data-fav="${t[0]}" aria-label="Als Favorit in die Leiste" title="Favorit">${ICON.star}</button></div>`;
  }
  return h;
}
$('pop').addEventListener('click', e => {
  e.stopPropagation();
  const rg = e.target.closest('[data-range]'); if (rg) { closePop(); goRange(rg.dataset.range); return; }
  const f = e.target.closest('[data-fav]');
  if (f) { const k = f.dataset.fav, i = S.favs.indexOf(k); if (i >= 0) S.favs.splice(i, 1); else S.favs.push(k); store.set('favs', S.favs); renderBar(); $('pop').innerHTML = tfMenu(); return; }
  const t = e.target.closest('[data-tf]'); if (t) { closePop(); setTf(t.dataset.tf); return; }
  const c = e.target.closest('[data-ctype]'); if (c) { closePop(); S.ctype = c.dataset.ctype; store.set('ctype', S.ctype); renderBar(); if (B.length) build(); }
});
$('pop').addEventListener('keydown', e => { if (e.key === 'Enter') { const t = e.target.closest('[data-tf]'); if (t) { closePop(); setTf(t.dataset.tf); } } });
document.addEventListener('click', e => { if (!$('pop').hidden && !e.target.closest('#pop') && !e.target.closest('[data-cmd=tf],[data-cmd=type],[data-cmd=range]')) closePop(); });
document.addEventListener('click', e => {
  const tfb = e.target.closest('.favs [data-tf]'); if (tfb) { setTf(tfb.dataset.tf); return; }
  const rb = e.target.closest('[data-range]');
  if (rb) { goRange(rb.dataset.range); return; }
  const b = e.target.closest('[data-cmd]'); if (!b || b.disabled) return;
  if (b.closest('#menu')) { $('menu').hidden = true; if (['pen','tf','type','range'].includes(b.dataset.cmd)) { cmd(b.dataset.cmd, $('cwMobileTf')); return; } }
  cmd(b.dataset.cmd, b);
});
function cmd(c, btn) {
  switch (c) {
    case 'pane-expand': CW.paneExpand(); break;
    case 'workspace': CW.openWorkspace(); break;
    case 'templates': CW.openTemplates(); break;
    case 'transfer': CW.openDrawingBackup(); break;
    case 'compare': CW.openCompare(); break;
    case 'equities': CW.openSearch('main',null,'DAX'); break;
    case 'equityrefresh': if(isEquity(S.sym))CWE.refresh(S.sym).catch(e=>toast('Aktienkurse',e.message));else CW.openSearch('main',null,'DAX'); break;
    case 'data': CW.side('data'); break;
    case 'tf': openPop(btn, tfMenu(), 'tf'); break;
    case 'range': openPop(btn, rangeMenu(), 'range'); break;
    case 'type': openPop(btn, CTYPES.map(([k, l, ic]) => `<button class="pi" data-ctype="${k}" aria-current="${k === S.ctype}">${ic}<span>${l}</span></button>`).join(''), 'type'); break;
    case 'ind': openAdd(); break;
    case 'markets': openMarkets(); break;
    case 'cycle': openCycle(); break;
    case 'theme': S.cfg.theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; saveCfg(); applyTheme(); if (B.length) build(); break;
    case 'alert': openAlerts(); break;
    case 'undo': undo(); break;
    case 'redo': redo(); break;
    case 'star': toggleWatch(S.sym); break;
    case 'cfg': openCfg(); break;
    case 'shot': screenshot(); break;
    case 'full': if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); break;
    case 'list': openSide(); break;
    case 'pen': if (tool) setTool(null); else if ($('dsheet').hidden) openSheet(); else closeSheet(); break;
    case 'dtree': openTree(); break;
    case 'pct': case 'log': if (CW.hasCompare()) { toast('Vergleich aktiv', ' Entferne die Vergleichssymbole, um die Skalierung zu ändern.'); break; } S.scale = S.scale === c ? 'normal' : c; store.set('scale', S.scale); renderBar(); if (chart) chart.priceScale('right').applyOptions({ mode: scaleMode() }); break;
    case 'auto': if (chart) { chart.priceScale('right').applyOptions({ autoScale: true }); autoState(); } break;
  }
}

/* ---------- Watchlist und Details ---------- */
const pxFrom = t => ({ c: +t.lastPrice, o: +t.openPrice, h: +t.highPrice, l: +t.lowPrice, v: +t.volume, q: +t.quoteVolume });
async function loadAll() {
  if (ALL) return ALL;
  if (!allLoading) allLoading = api('/api/v3/ticker/24hr?type=MINI').then(d => {
    const now = Date.now();
    ALL = d.filter(t => t.count > 0 && now - t.closeTime < 3 * 864e5).map(t => {
      const [b, q] = split(t.symbol); PX[t.symbol] = PX[t.symbol] || pxFrom(t);
      return { s: t.symbol, b, q, v: +t.quoteVolume };
    }).filter(t => t.q);
    listDirty = true; renderList(); return ALL;
  }).catch(e => { allLoading = null; throw e; });
  return allLoading;
}
async function loadWatchPx() {
  const miss = [...new Set(S.watch.concat(S.sym))].filter(s => !isEquity(s)&&!PX[s]);
  if (!miss.length) return;
  try {
    const d = await api(`/api/v3/ticker/24hr?type=MINI&symbols=${encodeURIComponent(JSON.stringify(miss))}`);
    d.forEach(t => { PX[t.symbol] = pxFrom(t); });
    listDirty = true; renderList(); head();
  } catch (e) {}
}
function row(s) {
  const [b, q] = split(s), t = PX[s], {pct:ch,delta} = marketChange(s);
  const d = isEquity(s)?2:META[s] && META[s].d != null ? META[s].d : t ? guessDec(t.c) : 2;
  return `<div class="it${s === S.sym ? ' cur' : ''}${S.watch.includes(s) ? ' cw-saved' : ''}" role="button" tabindex="0" data-s="${esc(s)}">
    <div class="n">${coinDot(b)}<span>${esc(b)}<small class="cw-watch-quote">${esc(q)}</small><small class="cw-watch-name">${esc(isEquity(s)?CWE.displayName(s):COIN_NAME[b] || b)} · ${esc(isEquity(s)?CWE.dateFor(s)||CWE.source(s):q)}</small></span></div>
    <div class="v num">${t ? fmt(t.c, d) : '–'}</div><div class="c num ${ch == null ? '' : ch >= 0 ? 'up' : 'down'}">${ch == null ? '–' : '<span class="cw-watch-delta">' + (delta > 0 ? '+' : '') + fmt(delta,d) + '</span><span>' + pf.format(ch) + ' %</span>'}</div>
    <button class="s${S.watch.includes(s) ? ' on' : ''}" data-star="${esc(s)}" aria-label="Watchlist">${ICON.star}</button></div>`;
}
function sideVisible() { return CW.sideVisible(); }
function renderList() {
  listDirty = false;
  const q = $('q').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''), f = S.filter==='Indizes'?'Alle':S.filter;
  $('quotes').innerHTML = [...FILTERS,'Aktien','USA','International','ETFs'].map(x => `<button class="chip" data-f="${x}" aria-pressed="${x === f}">${x}</button>`).join('');
  $('side').classList.toggle('cw-watch-searching', !!q);
  const okQ = t => f === 'Alle' || t.q === f;
  let h = '';
  if(['Aktien','USA','International','ETFs'].includes(f)){
    const stocks=CWE.search(f,q);
    h='<div class="sec">Aktien · verfügbare Kurse</div>'+stocks.map(m=>row(m.id)).join('')+'<button class="cw-action" data-cmd="equities">Weitere Wertpapiere suchen / Kursquelle</button>';
  } else if (q) {
    const stockResults=['Aktien','ETFs'].flatMap(k=>CWE.search(k,q)).slice(0,20);
    const stockHtml=stockResults.length?'<div class="sec">Aktien & ETFs · EOD</div>'+stockResults.map(m=>row(m.id)).join(''):'';
    if (!ALL) { h = '<div class="empty">Lade Symbolliste …</div>'; loadAll().catch(() => { $('list').innerHTML = '<div class="empty">Symbolliste gerade nicht abrufbar.</div>'; }); }
    else {
      const res = ALL.filter(t => okQ(t) && (t.b.startsWith(q) || t.s.startsWith(q)))
        .concat(ALL.filter(t => okQ(t) && !t.b.startsWith(q) && !t.s.startsWith(q) && t.b.includes(q)))
        .sort((a, b) => (b.b === q) - (a.b === q) || (b.b.startsWith(q)) - (a.b.startsWith(q)) || b.v - a.v).slice(0, 80);
      h = stockHtml+(res.length ? res.map(t => row(t.s)).join('') : stockHtml?'':'<div class="empty">Kein Treffer.</div>');
    }
  } else {
    h = CW.watchHtml(row);
    if (ALL) {
      const top = ALL.filter(t => okQ(t) && !S.watch.includes(t.s)).sort((a, b) => b.v - a.v).slice(0, 40);
      h += `<div class="sec">Höchster Umsatz (24 h)${f === 'Alle' ? '' : ' · ' + esc(f)}</div>` + top.map(t => row(t.s)).join('');
    } else if (sideVisible()) loadAll().catch(() => {});
  }
  $('list').innerHTML = h;
  if (sideVisible()) requestDayRefs([...$('list').querySelectorAll('[data-s]')].map(e=>e.dataset.s));
}
function renderDetails() {
  detailsDirty = false;
  const s = S.sym, [b, q] = split(s), t = PX[s], last = isEquity(s)?t?.c??null:B.length ? B[B.length - 1].close : t ? t.c : null;
  const {delta:ch, pct:chp} = marketChange(s, last);
  const pos = t && t.h > t.l && last != null ? Math.max(0, Math.min(100, (last - t.l) / (t.h - t.l) * 100)) : 50;
  $('details').innerHTML = `<div class="dn">${coinDot(b)}${esc(b)} / ${esc(q)}</div><div class="dsub">${isEquity(s)?esc(CWE.source(s))+' · '+esc(CWE.dateFor(s)||'–'):'Binance · Spot · Krypto'}</div>
    <div class="dpx num">${fmt(last)} <small style="font-size:13px;color:var(--dim);font-weight:400">${esc(q)}</small></div>
    <div class="dchg num ${ch == null ? '' : ch >= 0 ? 'up' : 'down'}">${ch == null ? '–' : `${ch > 0 ? '+' : ''}${fmt(ch)} (${pf.format(chp)} %)`} · ${isEquity(s)?'letzter Handelstag':changeMode==='day'?'heute (UTC)':'24 h'}</div>
    <div class="rng">${isEquity(s)?'Spanne letzter Handelstag':'Spanne 24 Std.'}</div><div class="bar2"><i style="left:calc(${pos}% - 1px)"></i></div>
    <div class="rl num"><span>${t ? fmt(t.l) : '–'}</span><span>${t ? fmt(t.h) : '–'}</span></div>
    <dl><dt>${isEquity(s)?'Handelsvolumen':'Volumen 24 Std.'}</dt><dd class="num">${t && t.v ? cf.format(t.v) + ' ' + esc(b) : '–'}</dd><dt>${isEquity(s)?'Umsatz':'Umsatz 24 Std.'}</dt><dd class="num">${t && t.q ? cf.format(t.q) + ' ' + esc(q) : '–'}</dd></dl>`;
}
setInterval(() => {
  if (utcDay() !== lastRefDay) { lastRefDay=utcDay(); dayRetry.clear(); listDirty=true; head(); }
  if (!sideVisible()) return;
  if (listDirty) renderList();
  if (changeMode==='day') requestDayRefs([...$('list').querySelectorAll('[data-s]')].map(e=>e.dataset.s));
  if (detailsDirty) renderDetails();
}, 1200);
function pick(s) {
  if(isEquity(s)&&!CWE.canPick(s)){CW.openSearch('main',null,CWE.get(s)?.group||'Aktien');return;}
  closeSide();
  if (s === S.sym) return;
  saveView();
  if(isEquity(s)||isEquity(S.sym))disposeMainChart();
  S.sym = s; if(isEquity(s)){CWE.remember(s);S.tf=CWE.safeTf(S.tf);}store.set('tf',S.tf);store.set('sym', s);renderBar();
  load(); listDirty = true; detailsDirty = true; renderList(); loadWatchPx(); CW.paneChanged();
}
function toggleWatch(s) {
  const i = S.watch.indexOf(s);
  if (i >= 0) S.watch.splice(i, 1); else S.watch.push(s);
  if(isEquity(s)&&S.watch.includes(s))CWE.remember(s);store.set('watch', S.watch); CW.watchChanged(); head(); renderList(); loadWatchPx(); connect();
}
function openSide(prefill) { CW.showWatch(); $('side').classList.add('open'); if (prefill != null) $('q').value = prefill; renderList(); head(); if (prefill != null) $('q').focus(); }
function closeSide() { $('side').classList.remove('open'); $('q').value = ''; $('q').blur(); renderList(); }
$('symBtn').addEventListener('click', () => CW.openSearch('main'));
$('cwMobileSymbol').addEventListener('click', () => CW.openSearch('main'));
$('cwWatchReturn').addEventListener('click', closeSide);
$('cwDetailToggle').addEventListener('click', () => { const show = $('side').classList.toggle('cw-show-details'); $('cwDetailToggle').setAttribute('aria-expanded',show); });
$('closeSide').addEventListener('click', closeSide);
function renderWatchDensity() {
  const detailed = store.get('watchDetailed',false)===true;
  $('side').classList.toggle('cw-watch-detailed',detailed);
  $('cwWatchDensity').setAttribute('aria-pressed',String(detailed));
  $('cwWatchDensity').textContent=detailed?'Detail':'Kompakt';
}
$('cwWatchDensity').addEventListener('click',()=>{store.set('watchDetailed',!store.get('watchDetailed',false));renderWatchDensity();});
renderWatchDensity();
$('cwWatchOptions').addEventListener('click', () => { const show=$('side').classList.toggle('cw-watch-options'); $('cwWatchOptions').setAttribute('aria-expanded',show); });
$('cwChangeMode').value = changeMode;
$('cwChangeMode').addEventListener('change', () => {
  changeMode=$('cwChangeMode').value==='24h'?'24h':'day';store.set('changeMode',changeMode);
  head();renderList();renderDetails();
});
$('q').addEventListener('input', renderList);
$('q').addEventListener('keydown', e => {
  if (e.key === 'Enter') { const f = $('list').querySelector('[data-s]'); if (f) pick(f.dataset.s); }
  if (e.key === 'Escape') closeSide();
});
$('quotes').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) { S.filter = b.dataset.f; store.set('filter', S.filter); renderList(); } });
$('list').addEventListener('click', e => {
  const st = e.target.closest('[data-star]'); if (st) { e.stopPropagation(); toggleWatch(st.dataset.star); return; }
  const it = e.target.closest('[data-s]'); if (it) pick(it.dataset.s);
});
$('list').addEventListener('keydown', e => { if (e.key === 'Enter') { const it = e.target.closest('[data-s]'); if (it) pick(it.dataset.s); } });
$('legend').addEventListener('click', onLegendClick);
$('paneLegends').addEventListener('click', onLegendClick);

/* ---------- Dialog: Indikatoren ---------- */
let addCat = 'all';
function renderAdd() {
  const q = $('iq').value.trim().toLowerCase();
  $('icats').innerHTML = CWI.CATS.map(([k, l]) => `<button data-icat="${k}" aria-pressed="${!q && addCat === k}">${esc(l)}</button>`).join('');
  const items = Object.entries(CAT).filter(([k, C]) => q ? (C.name + ' ' + C.short + ' ' + C.desc).toLowerCase().includes(q)
    : addCat === 'all' || (addCat === 'fav' ? S.ifav.includes(k) : C.cat === addCat))
    .sort((a, b) => q || addCat === 'all' ? a[1].name.localeCompare(b[1].name, 'de') : 0);
  $('addList').innerHTML = items.length ? items.map(([k, C]) => {
    const n = S.inds.filter(x => x.t === k).length;
    return `<div class="addIt"><button class="add-main" data-add="${k}"><span class="t"><b>${esc(C.name)}</b><small>${esc(C.desc)}</small></span>${n ? `<span class="cnt">${n}× aktiv</span>` : ''}<span class="add-plus" aria-hidden="true">+</span></button><button class="fav${S.ifav.includes(k) ? ' on' : ''}" data-ifav="${k}" aria-label="${esc(C.name)} als Favorit" aria-pressed="${S.ifav.includes(k)}">${ICON.star}</button></div>`;
  }).join('') : `<div class="empty">${addCat === 'fav' && !q ? 'Noch keine Favoriten – tippe auf den Stern bei einem Indikator.' : 'Kein Indikator gefunden.'}</div>`;
  if(!q&&S.inds.length) $('addList').insertAdjacentHTML('afterbegin','<section class="cw-active-inds"><h3>Aktive Indikatoren</h3>'+S.inds.map(x=>'<div class="cw-active-ind"><span>'+esc(label(x))+'</span><button data-manage-ind="'+x.id+'" data-action="eye" aria-label="'+(x.hide?'Einblenden':'Ausblenden')+' '+esc(label(x))+'">'+(x.hide?ICON.eyeOff:ICON.eye)+'</button><button data-manage-ind="'+x.id+'" data-action="set" aria-label="Einstellungen '+esc(label(x))+'">'+ICON.gear+'</button><button data-manage-ind="'+x.id+'" data-action="del" aria-label="Entfernen '+esc(label(x))+'">'+ICON.x+'</button></div>').join('')+'</section>');
}
function openAdd() { $('iq').value = ''; renderAdd(); $('add').hidden = false; if (window.innerWidth >= 900) $('iq').focus(); }
$('iq').addEventListener('input', renderAdd);
$('icats').addEventListener('click', e => { const b = e.target.closest('[data-icat]'); if (b) { addCat = b.dataset.icat; $('iq').value = ''; renderAdd(); } });
$('addList').addEventListener('click', e => {
  const m=e.target.closest('[data-manage-ind]');if(m){
    const x=S.inds.find(i=>i.id===+m.dataset.manageInd);if(!x)return;
    if(m.dataset.action==='set'){$('add').hidden=true;openSettings(x);return;}
    if(m.dataset.action==='del')S.inds=S.inds.filter(i=>i!==x);
    else x.hide=!x.hide;
    saveInds();build();renderAdd();return;
  }
  const f = e.target.closest('[data-ifav]');
  if (f) { e.stopPropagation(); const k = f.dataset.ifav, i = S.ifav.indexOf(k); if (i >= 0) S.ifav.splice(i, 1); else S.ifav.push(k); store.set('ifav', S.ifav); renderAdd(); return; }
  const b = e.target.closest('[data-add]'); if (!b) return;
  if (!CAT[b.dataset.add].overlay) { lowerPanesCollapsed = false; store.set('lowerPanesCollapsed', false); }
  S.inds.push(mkInd(b.dataset.add)); saveInds(); build(); renderAdd();
  toast(CAT[b.dataset.add].name + ' hinzugefügt');
  if (window.innerWidth < 900) $('add').hidden = true;
});


/* ---------- Dialog: Einstellungen eines Indikators ---------- */
let setX = null, setOrig = null, setTab = 'in';
function openSettings(x) { setX = x; setOrig = clone({ p: x.p, c: x.c, w: x.w, off: x.off }); setTab = 'in'; renderSettings(); $('set').hidden = false; }
function renderSettings() {
  const x = setX, C = CAT[x.t];
  $('setTitle').textContent = C.name;
  document.querySelectorAll('#setTabs [data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === setTab));
  let h = '';
  if (setTab === 'in') {
    h = C.p.length ? C.p.map(q => Array.isArray(q[3])
      ? `<div class="irow"><label class="t" for="sp_${q[0]}">${esc(q[1])}</label><select id="sp_${q[0]}" data-p="${q[0]}">${q[3].map(([v, l]) => `<option value="${v}"${x.p[q[0]] === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`
      : `<div class="irow"><label class="t" for="sp_${q[0]}">${esc(q[1])}</label><input type="number" id="sp_${q[0]}" data-p="${q[0]}" value="${x.p[q[0]]}" min="${q[3]}" max="${q[4]}" step="${q[5]}" inputmode="decimal"></div>`).join('')
      : '<div class="empty">Dieser Indikator hat keine Eingaben.</div>';
  } else {
    const used = new Set();
    for (const o of C.out) {
      const keys = Array.isArray(o.c) ? o.c : [o.c]; keys.forEach(k => used.add(k));
      const name = (C.c.find(c => c[0] === keys[0]) || [, o.k])[1].replace(/ \+$/, '');
      h += `<div class="irow"><input type="checkbox" class="cb" id="so_${o.k}" data-off="${o.k}" ${x.off[o.k] ? '' : 'checked'}><label class="t" for="so_${o.k}">${esc(name)}</label>${keys.map(k => `<input type="color" data-c="${k}" value="${x.c[k]}" aria-label="Farbe ${esc(name)}">`).join('')}</div>`;
    }
    for (const [k, l] of C.c) if (!used.has(k)) h += `<div class="irow"><span class="t">${esc(l)}</span><input type="color" data-c="${k}" value="${x.c[k]}" aria-label="Farbe ${esc(l)}"></div>`;
    if (C.out.some(o => o.t !== 'hist')) h += `<div class="irow"><label class="t" for="sw_w">Linienstärke</label><select id="sw_w">${[1, 2, 3, 4].map(w => `<option value="${w}"${x.w === w ? ' selected' : ''}>${w} px</option>`).join('')}</select></div>`;
  }
  if (x.t === 'P2V' && setTab === 'in') h += '<div class="empty">Tagesdaten-Näherung · Coin Metrics BTC/USD. Nicht die stündliche Originalserie. Gewicht 1 ist eine Annahme. Der Rang verwendet nur frühere Werte.</div>';
  $('setBody').innerHTML = h;
}
function readSettings(e) {
  // Mobile blur/change can arrive after dismissal; never apply it to a closed editor.
  if (!setX || $('set').hidden) return;
  const x = setX, C = CAT[x.t], t = e.target;
  if (t.dataset.p) {
    const d = C.p.find(q => q[0] === t.dataset.p);
    if (Array.isArray(d[3])) x.p[d[0]] = t.value;
    else { let v = parseFloat(String(t.value).replace(',', '.')); if (!isFinite(v)) return; v = Math.min(d[4], Math.max(d[3], v)); v = d[5] >= 1 ? Math.round(v) : Math.round(v / d[5]) * d[5]; x.p[d[0]] = +v.toFixed(4); }
  } else if (t.dataset.c) x.c[t.dataset.c] = t.value;
  else if (t.dataset.off) { if (t.checked) delete x.off[t.dataset.off]; else x.off[t.dataset.off] = true; }
  else if (t.id === 'sw_w') x.w = +t.value;
  else return;
  saveInds(); build();
}
function closeSettings(ok) { if (!ok && setX) { Object.assign(setX, clone(setOrig)); saveInds(); build(); } $('set').hidden = true; setX = null; }
$('setTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { setTab = b.dataset.tab; renderSettings(); } });
$('setBody').addEventListener('change', readSettings);
$('setOk').addEventListener('click', () => closeSettings(true));
$('setCancel').addEventListener('click', () => closeSettings(false));
$('setReset').addEventListener('click', () => { const d = mkInd(setX.t); nextId--; setX.p = d.p; setX.c = d.c; setX.w = 2; setX.off = {}; saveInds(); build(); renderSettings(); });

/* ---------- Dialog: Chart-Einstellungen ---------- */
const CFG_DEF = { v2: true, drawingPriceLabels: false, theme: 'dark', up: '#089981', dn: '#f23645', grid: false, cross: 0, countdown: true, utc: false, ohlc: true };
function renderCfg() {
  const c = S.cfg, seg = (k, opts) => `<span class="seg">${opts.map(([v, l]) => `<button data-cfg="${k}" data-v="${v}" aria-pressed="${String(c[k]) === String(v)}">${l}</button>`).join('')}</span>`;
  const cb = (k, l) => `<div class="irow"><label class="t" for="cf_${k}">${l}</label><input type="checkbox" class="cb" id="cf_${k}" data-cfgb="${k}" ${c[k] ? 'checked' : ''}></div>`;
  $('cfgBody').innerHTML = `<div class="hsec">Erscheinungsbild</div>
    <div class="irow"><span class="t">Farbschema</span>${seg('theme', [['auto', 'Auto'], ['light', 'Hell'], ['dark', 'Dunkel']])}</div>
    ${cb('grid', 'Gitterlinien')}
    ${cb('gridVert', 'Vertikale Gitterlinien')}
    ${cb('gridHorz', 'Horizontale Gitterlinien')}
    <div class="irow"><span class="t">Chart-Hintergrund</span><input type="color" data-cfgc="canvasColor" value="${c.canvasColor || getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()}"><button class="cw-action" data-cfg-reset="canvasColor">Standard</button></div>
    <div class="irow"><span class="t">Achsen-Schriftgröße</span>${seg('fontSize', [[10,'10'],[12,'12'],[14,'14'],[16,'16']])}</div>
    <div class="irow"><span class="t">Abstand rechts (Kerzen)</span>${seg('rightOffset', [[0,'0'],[4,'4'],[8,'8'],[16,'16']])}</div>
    <div class="irow"><span class="t">Fadenkreuz</span>${seg('cross', [[0, 'Frei'], [1, 'Magnet']])}</div>
    <div class="hsec">Kerzen</div>
    <div class="irow"><span class="t">Steigend</span><input type="color" data-cfgc="up" value="${c.up}"></div>
    <div class="irow"><span class="t">Fallend</span><input type="color" data-cfgc="dn" value="${c.dn}"></div>
    ${cb('wick', 'Kerzendochte')}
    ${cb('borders', 'Kerzenumrandung')}
    <div class="hsec">Statuszeile und Skala</div>
    ${cb('priceLine', 'Aktuelle Preislinie')}
    ${cb('lastPrice', 'Aktueller Preis an der Skala')}
    ${cb('drawingPriceLabels', 'Zeichnungspreise an der Skala')}
    ${cb('ohlc', 'Eröffnung, Hoch, Tief, Schluss anzeigen')}
    ${cb('countdown', 'Countdown bis Kerzenschluss')}
    <div class="irow"><span class="t">Zeitzone</span>${seg('utc', [[false, 'Lokal'], [true, 'UTC']])}</div>`;
}
function applyCfg(rebuildTimes) {
  saveCfg(); applyTheme();
  if (rebuildTimes) B = fixTimes(B);
  if (B.length) build(); renderCfg();
}
function openCfg() { renderCfg(); $('cfg').hidden = false; }
$('cfgBody').addEventListener('click', e => {
  const reset = e.target.closest('[data-cfg-reset]'); if (reset) { S.cfg[reset.dataset.cfgReset] = ''; applyCfg(false); return; }
  const b = e.target.closest('[data-cfg]'); if (!b) return;
  const k = b.dataset.cfg, v = b.dataset.v; S.cfg[k] = ['cross','fontSize','rightOffset'].includes(k) ? +v : k === 'utc' ? v === 'true' : v;
  applyCfg(k === 'utc');
});
$('cfgBody').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.cfgb) { S.cfg[t.dataset.cfgb] = t.checked; applyCfg(false); }
  if (t.dataset.cfgc) { S.cfg[t.dataset.cfgc] = t.value; applyCfg(false); }
});
$('cfgReset').addEventListener('click', () => { const utc = S.cfg.utc; S.cfg = clone(CFG_DEF); applyCfg(utc !== S.cfg.utc); });

/* ---------- Kursalarme ---------- */
const COND = [['cross', 'kreuzt'], ['up', 'steigt über'], ['down', 'fällt unter']];
let audio = null;
function openAlerts() {
  const [b, q] = split(S.sym), last = B.length ? B[B.length - 1].close : PX[S.sym] ? PX[S.sym].c : '';
  const act = S.alerts.filter(a => !a.done), done = S.alerts.filter(a => a.done);
  const li = a => { const [ab, aq] = split(a.sym); return `<div class="alrow"><span class="t">${esc(ab)}/${esc(aq)} ${COND.find(c => c[0] === a.cond)[1]} ${fmt(a.p, META[a.sym] ? META[a.sym].d : P)}<small>${a.done ? 'Ausgelöst ' + new Date(a.hit).toLocaleString('de-DE') : 'Aktiv'}${a.msg ? ' · ' + esc(a.msg) : ''}</small></span><button data-adel="${a.id}">Löschen</button></div>`; };
  $('alrBody').innerHTML = `<div class="irow"><span class="t">Symbol</span><b>${esc(b)}/${esc(q)}</b></div>
    <div class="irow"><label class="t" for="alC">Bedingung</label><select id="alC">${COND.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
    <div class="irow"><label class="t" for="alP">Preis</label><input type="number" id="alP" step="any" inputmode="decimal" value="${last === '' ? '' : (+last).toFixed(P)}"></div>
    <div class="irow"><label class="t" for="alM">Nachricht (optional)</label><input type="text" id="alM" maxlength="80"></div>
    <div class="sfoot"><span class="left" style="border:0;font-size:12.5px;align-self:center">Löst aus, solange Chartwerk geöffnet ist.</span><button class="ok" id="alAdd">Erstellen</button></div>
    <div class="hsec">Aktive Alarme (${act.length})</div>${act.length ? act.map(li).join('') : '<div class="empty">Keine aktiven Alarme.</div>'}
    ${done.length ? `<div class="hsec">Ausgelöst</div>${done.slice(-10).reverse().map(li).join('')}` : ''}`;
  $('alr').hidden = false;
}
$('alrBody').addEventListener('click', e => {
  const d = e.target.closest('[data-adel]');
  if (d) { S.alerts = S.alerts.filter(a => String(a.id) !== d.dataset.adel); store.set('alerts', S.alerts); redraw(); openAlerts(); connect(); return; }
  if (e.target.id !== 'alAdd') return;
  const p = parseFloat(String($('alP').value).replace(',', '.')); if (!isFinite(p) || p <= 0) { $('alP').focus(); return; }
  const last = B.length ? B[B.length - 1].close : PX[S.sym] ? PX[S.sym].c : null;
  S.alerts.push({ id: Date.now(), sym: S.sym, cond: $('alC').value, p, msg: $('alM').value.trim(), done: false, last });
  store.set('alerts', S.alerts); redraw(); connect(); syncTabs();
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); } catch (x) {}
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  toast('Alarm erstellt', `${split(S.sym).join('/')} ${COND.find(c => c[0] === $('alC').value)[1]} ${fmt(p)}`);
  openAlerts();
});
let alertSave = 0;
function checkAlerts(sym, price) {
  let hit = false;
  for (const a of S.alerts) {
    if (a.done || a.sym !== sym || !isFinite(price)) continue;
    const prev = a.last; a.last = price;
    if (prev == null) continue;
    const upX = prev < a.p && price >= a.p, dnX = prev > a.p && price <= a.p;
    if ((a.cond === 'up' && upX) || (a.cond === 'down' && dnX) || (a.cond === 'cross' && (upX || dnX))) { a.done = true; a.hit = Date.now(); hit = true; fire(a, price); }
  }
  if (hit || Date.now() - alertSave > 30000) { alertSave = Date.now(); store.set('alerts', S.alerts); }
  if (hit) { redraw(); connect(); syncTabs(); }
}
function fire(a, price) {
  const [b, q] = split(a.sym), title = `Alarm: ${b}/${q} ${COND.find(c => c[0] === a.cond)[1]} ${fmt(a.p, META[a.sym] ? META[a.sym].d : P)}`;
  const body = `Aktuell ${fmt(price, META[a.sym] ? META[a.sym].d : P)}${a.msg ? ' · ' + a.msg : ''}`;
  toast(title, ' ' + body, '#ff9800');
  try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {}
  try {
    if (audio) { const o = audio.createOscillator(), g = audio.createGain(); o.connect(g); g.connect(audio.destination); o.frequency.value = 880; g.gain.setValueAtTime(0.15, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.6); o.start(); o.stop(audio.currentTime + 0.6); }
  } catch (e) {}
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      if (navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(r => r ? r.showNotification(title, { body, icon: 'icons/icon-192.png' }) : new Notification(title, { body })).catch(() => {});
      else new Notification(title, { body });
    }
  } catch (e) {}
}

/* ---------- Märkte (Gewinner, Verlierer, Umsatz) ---------- */
const MK = [['gain', 'Top-Gewinner'], ['lose', 'Top-Verlierer'], ['vol', 'Höchster Umsatz'], ['range', 'Größte Spanne']];
let mkTab = 'gain', mkQ = 'USDT';
function openMarkets() { renderMarkets(); $('mk').hidden = false; loadAll().then(renderMarkets).catch(() => { $('mkList').innerHTML = '<div class="empty">Marktdaten gerade nicht abrufbar.</div>'; }); }
function renderMarkets() {
  $('mkTabs').innerHTML = MK.map(([k, l]) => `<button class="chip" data-mk="${k}" aria-pressed="${k === mkTab}">${l}</button>`).join('')
    + '<span class="vsep"></span>' + ['USDT', 'USDC', 'EUR', 'BTC'].map(q => `<button class="chip" data-mkq="${q}" aria-pressed="${q === mkQ}">${q}</button>`).join('');
  if (!ALL) { $('mkList').innerHTML = '<div class="empty">Lade Marktdaten …</div>'; return; }
  const ch = s => { const t = PX[s]; return t && t.o ? (t.c / t.o - 1) * 100 : 0; }, rg = s => { const t = PX[s]; return t && t.l ? (t.h / t.l - 1) * 100 : 0; };
  // nur liquide Paare: die 250 umsatzstärksten je Gegenwährung
  let list = ALL.filter(t => t.q === mkQ && PX[t.s]).sort((a, b) => b.v - a.v).slice(0, 250);
  list = list.sort((a, b) => mkTab === 'gain' ? ch(b.s) - ch(a.s) : mkTab === 'lose' ? ch(a.s) - ch(b.s) : mkTab === 'range' ? rg(b.s) - rg(a.s) : b.v - a.v).slice(0, 60);
  $('mkList').innerHTML = list.length ? list.map((t, i) => {
    const px = PX[t.s], c = ch(t.s), d = META[t.s] && META[t.s].d != null ? META[t.s].d : guessDec(px.c);
    return `<div class="mrow" role="button" tabindex="0" data-s="${esc(t.s)}"><span class="rk">${i + 1}</span>
      <span class="n">${coinDot(t.b)}<span>${esc(t.b)}<small>${esc(t.q)}</small><span class="sub">${mkTab === 'range' ? 'Spanne ' + fmt(rg(t.s), 1) + ' %' : 'Umsatz ' + cf.format(t.v)}</span></span></span>
      <span class="v num">${fmt(px.c, d)}</span><span class="c num" style="background:${c >= 0 ? 'var(--up)' : 'var(--down)'}">${pf.format(c)} %</span></div>`;
  }).join('') : '<div class="empty">Keine Paare gefunden.</div>';
}
$('mkTabs').addEventListener('click', e => {
  const a = e.target.closest('[data-mk]'), q = e.target.closest('[data-mkq]');
  if (a) mkTab = a.dataset.mk; if (q) mkQ = q.dataset.mkq; if (a || q) renderMarkets();
});
$('mkList').addEventListener('click', e => { const r = e.target.closest('[data-s]'); if (r) { $('mk').hidden = true; pick(r.dataset.s); } });

/* ---------- Menü und Tab-Leiste (iPhone) ---------- */
function openMenu() {
  const it = (c, l, ic, sub = '') => `<button data-cmd="${c}">${ic}<span>${esc(l)}${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`;
  const I = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const section = (name, html) => `<section class="cw-hub-section"><h3>${name}</h3><div class="cw-hub-grid">${html}</div></section>`;
  $('menuBody').innerHTML = section('Arbeitsplatz',
    it('workspace','Chartlayouts',I('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M12 12h9"/>'),'Öffnen & speichern')
    + it('transfer','Zeichnungen sichern',I('<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>'),'iPhone ↔ Mac')
    + it('cfg','Chart-Einstellungen',I('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>'))
    + it('shot','Screenshot',I('<rect x="3" y="6" width="18" height="15" rx="2"/><path d="M8 6l2-3h4l2 3"/><circle cx="12" cy="13" r="3.5"/>')))
    + section('Analyse',
      it('ind','Indikatoren',I('<path d="M3 19V5M3 19h18M5 14l4-5 4 3 7-7"/>'),S.inds.length+' aktiv')
      + it('compare','Vergleichen',I('<path d="M3 19V5M3 19h18M5 15l5-6 4 3 6-7M5 17l5-2 4 1 6-3"/>'))
      + it('pen','Zeichenwerkzeuge',I('<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/>'),curDraws().length+' Zeichnungen')
      + it('dtree','Objektbaum',I('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'))
      + it('alert','Alarme',I('<circle cx="12" cy="13" r="7"/><path d="M12 9.5V13l2.5 1.5"/>'),S.alerts.filter(a=>!a.done).length+' aktiv')
      + it('cycle','Bitcoin-Zyklus',I('<path d="M4 16a8 8 0 0 1 16 0M12 16l4-5"/>'))
      + it('data','Datenfenster',I('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M11 4v16"/>'))
      + it('equities','Aktien & ETFs',I('<path d="M3 19V5M3 19h18M6 14l5-4 4 2 5-6"/>'),'Xetra · Tagesschluss')
      + it('equityrefresh','Aktienkurs aktualisieren',I('<path d="M20 11a8 8 0 1 0-3 6M20 4v7h-7"/>'),'Xetra · verzögerte Kurse')
      + it('markets','Märkte',I('<path d="M3 20h18M5 16v-5M10 16V7M15 16v-8M20 16V4"/>')))
    + section('Ansicht',
      it('type','Chartart',CTYPES.find(t=>t[0]===S.ctype)[2])
      + it('range','Zeitraum',I('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'))
      + it('log','Logarithmisch',I('<path d="M3 19h18M5 17c7-1 10-5 14-13"/>'),S.scale==='log'?'Aktiv':'Aus')
      + it('pct','Prozent-Skala',I('<path d="M5 19 19 5"/><circle cx="7" cy="7" r="2"/><circle cx="17" cy="17" r="2"/>'),S.scale==='pct'?'Aktiv':'Aus')
      + it('auto','Skala anpassen',I('<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>'))
      + it('theme',document.documentElement.dataset.theme==='light'?'Dunkles Design':'Helles Design',I('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>')))
    + `<div class="ver">Chartwerk · Version ${VERSION} · Krypto & Wertpapiere</div>`;
  $('menu').hidden = false;
}
$('tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tabn]'); if (!b) return;
  const n = b.dataset.tabn;
  ['mk', 'alr', 'menu', 'add', 'cfg'].forEach(id => $(id).hidden = true);
  if (n !== 'watch') closeSide();
  if (n === 'watch') openSide(); else if (n === 'markets') openMarkets(); else if (n === 'alerts') openAlerts(); else if (n === 'menu') openMenu();
  syncTabs();
});
function syncTabs() {
  const cur = $('side').classList.contains('open') ? 'watch' : !$('mk').hidden ? 'markets' : !$('alr').hidden ? 'alerts' : !$('menu').hidden ? 'menu' : 'chart';
  document.querySelectorAll('#tabs [data-tabn]').forEach(b => b.setAttribute('aria-current', b.dataset.tabn === cur));
  const n = S.alerts.filter(a => !a.done).length, bd = $('alBadge'); bd.hidden = !n; bd.textContent = n;
}
const tabObs = new MutationObserver(syncTabs);
['mk', 'alr', 'menu', 'side'].forEach(id => tabObs.observe($(id), { attributes: true, attributeFilter: ['hidden', 'class'] }));

/* ---------- Screenshot ---------- */
async function screenshot() {
  if (!chart) return;
  try {
    const shot = chart.takeScreenshot(), hd = 44 * (window.devicePixelRatio || 1), c = document.createElement('canvas');
    c.width = shot.width; c.height = shot.height + hd;
    const g = c.getContext('2d'), [b, q] = split(S.sym), last = B[B.length - 1];
    g.fillStyle = tc('--bg'); g.fillRect(0, 0, c.width, c.height); g.drawImage(shot, 0, hd);
    g.fillStyle = tc('--ink'); g.font = `600 ${Math.round(hd * 0.36)}px -apple-system,sans-serif`; g.textBaseline = 'middle';
    g.fillText(`${b}/${q} · ${TF(S.tf)[1]} · ${isEquity(S.sym)?CWE.source(S.sym):B[0]?.historySource ? "Binance + Bitstamp USD-Historie" : "Binance"} · ${fmt(last.close)} · ${new Date().toLocaleString('de-DE')} · Chartwerk`, hd * 0.3, hd / 2);
    const blob = await new Promise(r => c.toBlob(r, 'image/png')), name = `${b}${q}_${S.tf}_${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.png`;
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch (e) { if (e && e.name !== 'AbortError') toast('Screenshot nicht möglich', ' Bitte erneut versuchen.'); }
}

/* ---------- Dialoge schließen, Tastenkürzel, Uhr ---------- */
document.addEventListener('click', e => {
  const c = e.target.closest('[data-close]'); if (c) { $(c.dataset.close).hidden = true; if (c.dataset.close === 'txt') setTool(null); return; }
  for (const id of ['add', 'cfg', 'alr', 'mk', 'menu', 'cyc', 'dtree']) if (e.target === $(id)) $(id).hidden = true;
  if (e.target === $('set')) closeSettings(false);
});
const typing = () => /INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName || '');
document.addEventListener('keydown', e => {
  if (!$('cwDialog').hidden) { if(e.key==='Escape') CW.closeDialog(); return; }
  if (e.key === 'Escape') {
    if (!$('set').hidden) closeSettings(false);
    ['add', 'cfg', 'alr', 'txt', 'mk', 'menu', 'cyc', 'dtree', 'dsheet'].forEach(id => $(id).hidden = true); closePop(); closeFly(); setTool(null); selectDraw(null); return;
  }
  if (typing()) return;
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && selDraw != null) { e.preventDefault(); deleteDraw(); return; }
  if (e.altKey && !mod) {
    const k = e.code.replace('Key', ''), t = Object.keys(TOOL).find(x => TOOL[x].key === k);
    if (t) { e.preventDefault(); setTool(t); return; }
    if (k === 'A') { e.preventDefault(); openAlerts(); return; }
  }
  if (mod || e.altKey) return;
  if (e.key === '/') { e.preventDefault(); openAdd(); return; }
  if (/^[a-zA-Z0-9]$/.test(e.key)) { // wie bei TradingView: einfach lostippen öffnet die Symbolsuche
    e.preventDefault();
    CW.openSearch('main'); $('cwSymbolQuery').value = e.key.toUpperCase(); $('cwSymbolQuery').dispatchEvent(new Event('input'));
  }
});
function clock() {
  const d = new Date(), p2 = n => String(n).padStart(2, '0');
  if (S.cfg.utc) $('clock').textContent = `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())} UTC`;
  else { const off = -d.getTimezoneOffset() / 60; $('clock').textContent = `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())} (UTC${off >= 0 ? '+' : ''}${off})`; }
}
setInterval(clock, 1000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (!ws || ws.readyState > 1) { wsBack = 1000; connect(); }
  refreshRecent(); CW.refresh();
});
window.addEventListener('online', () => { wsBack = 1000; connect(); refreshRecent(); CW.refresh(); });
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { if (S.cfg.theme === 'auto') { applyTheme(); if (B.length) build(); } });
let wasDesk = window.innerWidth >= 900;
window.addEventListener('resize', () => { const d = window.innerWidth >= 900; if (d !== wasDesk) { wasDesk = d; renderTools(); placeLegends(); } });

/* ---------- Freies Verschieben in beide Richtungen (wie bei TradingView) ---------- */
// Der Chart lässt sich nur senkrecht verschieben, wenn die automatische Skalierung aus ist.
// Deshalb beim Anfassen ausschalten; war die Bewegung rein waagerecht, wieder einschalten.
let pan = null, touches = 0;
function autoState() { const on = chart ? chart.priceScale('right').options().autoScale : true; document.querySelectorAll('[data-cmd=auto]').forEach(b => b.classList.toggle('on', !on)); }
$('chart').addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') touches++;
  if (pan && touches > 1) pan.multi = true; // zweiter Finger: Zoomen, nicht verschieben
  if (!chart || tool || drag || brushing || pan) return;
  if (!panePos(e)) return; // nur im Kursbereich, nicht auf den Achsen oder in RSI & Co.
  const ps = chart.priceScale('right');
  pan = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, multi: false, wasAuto: ps.options().autoScale };
  if (pan.wasAuto) ps.applyOptions({ autoScale: false });
}, true);
window.addEventListener('pointermove', e => { if (pan && e.pointerId === pan.id) { pan.dx = Math.max(pan.dx, Math.abs(e.clientX - pan.x)); pan.dy = Math.max(pan.dy, Math.abs(e.clientY - pan.y)); } });
function panEnd(e) {
  if (e && e.pointerType === 'touch') touches = Math.max(0, touches - 1);
  if (!pan || (e && e.pointerId !== pan.id)) return;
  // automatische Anpassung wieder an, wenn kaum senkrecht verschoben wurde, die Bewegung vor allem waagerecht war oder mit zwei Fingern gezoomt wurde
  if (pan.wasAuto && chart && (pan.multi || pan.dy < 12 || pan.dy < pan.dx * 0.6)) chart.priceScale('right').applyOptions({ autoScale: true });
  pan = null; autoState();
}
window.addEventListener('pointerup', panEnd);
window.addEventListener('pointercancel', panEnd);
$('chart').addEventListener('dblclick', e => { if (chart && panePos(e) && !tool) { chart.priceScale('right').applyOptions({ autoScale: true }); autoState(); } });

/* ---------- Start ---------- */
$('ver').textContent = 'Chartwerk · Version ' + VERSION + ' · ' + Object.keys(CAT).length + ' Indikatoren';
applyTheme(); renderBar(); renderTools(); undoState(); clock(); CW.init(); head(); syncTabs();
load(); loadWatchPx(); renderList(); renderDetails(); if(!CW_EMBED)CWE.archiveQuotes().catch(()=>{});
if(!CW_EMBED&&CWX.opted()&&S.watch.some(CWE.useXetra))CWE.syncCatalogueAndQuotes().catch(()=>{});
async function updateXetraArchive(){
  if(CW_EMBED||document.hidden||!CWX.opted())return;
  try{const n=await CWX.sync();if(n){await CWE.archiveQuotes();if(CWE.useXetra(S.sym))load();}}catch{} // keep last stored quotes, explicit refresh reports errors
}
setInterval(updateXetraArchive,15*60e3);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateXetraArchive();});
if (!CW_EMBED && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
