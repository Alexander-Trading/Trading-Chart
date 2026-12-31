/* Mobile sheet dismissal. Start only at the handle or a non-interactive header,
   never in a scrolling body, on a chart, or on an interactive control. */
(() => {
  const mobile = matchMedia('(max-width: 899px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controls = 'button,input,textarea,select,a,label,summary,[role="button"],[contenteditable]';
  let active = null, settle = null;
  const makeGrip = () => {
    const grip = document.createElement('div');
    grip.className = 'cw-swipe-grip';
    grip.setAttribute('aria-hidden', 'true');
    return grip;
  };
  function addGrip(surface) {
    if (!surface.querySelector(':scope > .cw-swipe-grip')) surface.prepend(makeGrip());
  }
  const surfaces = [...document.querySelectorAll('.dlg > .sheet'), $('side'), $('pop')];
  for (const surface of surfaces) {
    surface.classList.add('cw-swipe-surface');
    addGrip(surface);
  }
  // The timeframe/type popup replaces its own HTML when opened or starred.
  new MutationObserver(() => addGrip($('pop'))).observe($('pop'), {childList:true});
  const visible = s => s.id === 'side' ? s.classList.contains('open') :
    s.id === 'pop' ? !s.hidden : !s.parentElement.hidden;
  function dismiss(s) {
    if (s.id === 'side') return closeSide();
    if (s.id === 'pop') return closePop();
    const dlg = s.parentElement;
    // Use the existing cancel/close paths, preserving rollback, focus and
    // drawing cleanup, rather than treating every dialog as a hidden flag.
    if (dlg.id === 'cwDialog') return CW.closeDialog();
    if (dlg.id === 'dsheet') return closeSheet();
    if (dlg.id === 'set') return closeSettings(false);
    if (dlg.id === 'dset') return closeSettings2(false);
    if (dlg.id === 'txt') return dlg.querySelector('[data-close="txt"]').click();
    dlg.hidden = true;
  }
  function clean(s) {
    s.classList.remove('cw-swipe-dragging','cw-swipe-settling');
    s.style.removeProperty('--cw-swipe-y');
    s.classList.remove('cw-draw-growing');
    s.style.removeProperty('--cw-draw-growth');
  }
  function stop() {
    if (active) {
      const a = active; active = null;
      if (a.handle.hasPointerCapture?.(a.id)) a.handle.releasePointerCapture(a.id);
      clean(a.s);
    }
    if (settle) {
      clearTimeout(settle.timer); clean(settle.s); settle = null;
    }
  }
  function finish(close, expand=false) {
    const a=active; if (!a) return;
    active=null;
    if (a.handle.hasPointerCapture?.(a.id)) a.handle.releasePointerCapture(a.id);
    if (a.axis === 'up') { clean(a.s); if(expand) expandDrawSheet(true); return; }
    if (a.axis !== 'down') { clean(a.s); return; }
    a.s.classList.remove('cw-swipe-dragging');
    a.s.classList.add('cw-swipe-settling');
    a.s.style.setProperty('--cw-swipe-y', (close ? window.innerHeight+80 : 0)+'px');
    settle={s:a.s,timer:setTimeout(() => {
      settle=null;
      if (close && mobile.matches && visible(a.s)) dismiss(a.s);
      clean(a.s);
    }, reduced.matches ? 0 : 210)};
  }
  document.addEventListener('pointerdown', e => {
    if (active && e.pointerId!==active.id) { stop(); return; }
    if (!mobile.matches || !e.isPrimary || e.button!==0 || settle || e.target.closest(controls)) return;
    const handle=e.target.closest('.cw-swipe-grip,.sheet > h2,#side > .sideHead');
    const s=handle?.closest('.cw-swipe-surface');
    if (!s || !visible(s)) return;
    active={s,handle,id:e.pointerId,x:e.clientX,y:e.clientY,dy:0,at:performance.now(),axis:null};
    // Keep the entire gesture on its original header, including the release.
    try { handle.setPointerCapture(e.pointerId); } catch {}
  }, true);
  document.addEventListener('pointermove', e => {
    const a=active; if (!a || e.pointerId!==a.id) return;
    if (!mobile.matches || !visible(a.s)) { stop(); return; }
    const dx=e.clientX-a.x, dy=e.clientY-a.y;
    if (a.axis===null && Math.max(Math.abs(dx),Math.abs(dy))>=10) {
      const drawable=a.s.parentElement.id==='dsheet' && document.documentElement.dataset.studio==='pro' && !a.s.classList.contains('cw-draw-expanded');
      a.axis=dy>0 && dy>Math.abs(dx)*1.25 ? 'down' : drawable && -dy>Math.abs(dx)*1.25 ? 'up' : 'other';
      if(a.axis==='up') a.s.classList.add('cw-draw-growing');
      if (a.axis==='down') a.s.classList.add('cw-swipe-dragging');
    }
    if(a.axis==='up'){
      a.dy=Math.max(0,-dy);
      a.s.style.setProperty('--cw-draw-growth',a.dy+'px');
      if(e.cancelable)e.preventDefault();
      return;
    }
    if (a.axis!=='down') return;
    a.dy=Math.max(0,dy);
    a.s.style.setProperty('--cw-swipe-y',a.dy+'px');
    if (e.cancelable) e.preventDefault();
  }, {capture:true,passive:false});
  document.addEventListener('pointerup', e => {
    const a=active; if (!a || e.pointerId!==a.id) return;
    const dy=Math.max(0,e.clientY-a.y);
    const speed=dy/Math.max(1,performance.now()-a.at);
    finish(a.axis==='down' && (dy>=90 || (dy>=48 && speed>=0.55)),a.axis==='up' && (a.y-e.clientY>=65));
  },true);
  document.addEventListener('pointercancel', e => { if (active?.id===e.pointerId) finish(false); },true);
  document.addEventListener('lostpointercapture', e => { if (active?.id===e.pointerId) finish(false); },true);
  mobile.addEventListener('change',stop);
  window.addEventListener('blur',stop);
  const visibilityObserver=new MutationObserver(() => {
    if ((active && !visible(active.s)) || (settle && !visible(settle.s))) stop();
  });
  for (const s of surfaces) visibilityObserver.observe(s.id==='side'||s.id==='pop'?s:s.parentElement,{attributes:true,attributeFilter:['hidden','class']});
})();
