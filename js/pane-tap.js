/* Double tap the plot (price or indicator pane) to collapse/restore all
   separate lower panes. Observe touch only; never consume chart gestures. */
(() => {
  const root = $('chart'), button = $('paneToggle');
  let candidate = null, last = null, queued = null;
  const fingersDown = new Set();
  const reset = () => {candidate=null;last=null;};
  const clear = () => {reset();fingersDown.clear();if(queued!=null)cancelAnimationFrame(queued);queued=null;};
  function plot(e) {
    if (!chart || !B.length || !root.contains(e.target) || !e.target.closest?.('canvas')) return null;
    // Pane elements represent the plot only, not the price/time axes.
    return chart.panes().findIndex(p => {
      const r=p.getHTMLElement()?.getBoundingClientRect();
      return r && e.clientX>r.left+4 && e.clientX<r.right-4 && e.clientY>r.top+4 && e.clientY<r.bottom-4;
    });
  }
  function blocked(e,pane) {
    if (tool || drag || brushing || measure || document.querySelector('.dlg:not([hidden])')) return true;
    if (pane===0) {
      const pos=panePos(e);
      if (pos && hitTest(pos.x,pos.y,true)) return true;
    }
    return false;
  }
  document.addEventListener('pointerdown', e => {
    if(e.pointerType!=='touch'){reset();return;}
    fingersDown.add(e.pointerId);
    if(fingersDown.size!==1 || !e.isPrimary || e.button!==0){reset();return;}
    const pane=plot(e);
    if(pane==null||pane<0||blocked(e,pane)){reset();return;}
    candidate={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),pane,chart};
  },true);
  document.addEventListener('pointermove',e=>{
    if(candidate?.id===e.pointerId&&Math.hypot(e.clientX-candidate.x,e.clientY-candidate.y)>12)reset();
  },true);
  // Run after the chart's own pointer-up handlers. Defer rebuilding until the
  // event sequence has completed so the underlying library can finish a tap.
  window.addEventListener('pointerup',e=>{
    if(e.pointerType!=='touch')return;
    fingersDown.delete(e.pointerId);
    const c=candidate;
    if(!c||c.id!==e.pointerId){reset();return;}
    candidate=null;
    const now=performance.now(),pane=plot(e);
    if(fingersDown.size||chart!==c.chart||pane!==c.pane||now-c.at>250||Math.hypot(e.clientX-c.x,e.clientY-c.y)>12||blocked(e,pane)){reset();return;}
    if(last&&last.chart===chart&&last.pane===pane&&now-last.at<=350&&Math.hypot(c.x-last.x,c.y-last.y)<=32){
      last=null;
      const before=chart;
      queued=requestAnimationFrame(()=>{
        queued=null;
        if(chart===before&&!tool&&!drag&&!brushing&&!fingersDown.size)toggleLowerPanes();
      });
    }else last={x:c.x,y:c.y,at:now,pane,chart};
  });
  document.addEventListener('pointercancel',e=>{fingersDown.delete(e.pointerId);reset();},true);
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
  button.addEventListener('click',()=>{clear();toggleLowerPanes();});
})();
