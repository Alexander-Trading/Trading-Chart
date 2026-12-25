"""EMA Ribbon and classic RSI + slow price stochastic: numerical and browser regressions."""
from workspace_smoke import fixture, ROOT
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import os

CHECK = """() => {
    const defaults = C => Object.fromEntries(C.p.map(q=>[q[0],q[2]]));
    const a=CAT.RAINBOW, b=CAT.RSISTOCH, periods=[20,25,30,35,40,45,50,200];
    const bars=Array.from({length:300},(_,i)=>{const c=100+i*.2+Math.sin(i/4)*9;return {open:c-1,high:c+2,low:c-2,close:c}});
    const ar=a.calc(bars,defaults(a)), br=b.calc(bars,defaults(b));
    const check=(v,w)=>{if(v.length!==w.length||v.some((x,i)=>x===null?w[i]!==null:w[i]===null||Math.abs(x-w[i])>1e-8))throw Error('calculation mismatch')};
    periods.forEach((n,i)=>{
        const v=ar['e'+(i+1)];
        const ref=bars.map(()=>null);
        ref[n-1]=bars.slice(0,n).reduce((s,x)=>s+x.close,0)/n;
        for(let j=n;j<bars.length;j++)ref[j]=ref[j-1]+2/(n+1)*(bars[j].close-ref[j-1]);
        check(v,ref);
    });
    check(br.r,CAT.RSI.calc(bars,defaults(CAT.RSI)).l);
    const st=CAT.STOCH.calc(bars,{n:14,sm:3,d:3});check(br.k,st.k);check(br.d,st.d);
    if(br.r.findIndex(v=>v!==null)!==14||br.k.findIndex(v=>v!==null)!==15||br.d.findIndex(v=>v!==null)!==17)throw Error('warmup');
    for(const v of Object.values(br))if(v.some(x=>x!==null&&(!Number.isFinite(x)||x<0||x>100)))throw Error('range');
    for(const [C,full] of [[a,ar],[b,br]]) {
        const part=C.calc(bars.slice(0,240),defaults(C));
        for(const k of Object.keys(part))check(part[k],full[k].slice(0,240));
    }
    const raw=bars.map((bar,i)=>{if(i<13)return null;const w=bars.slice(i-13,i+1);const h=Math.max(...w.map(x=>x.high)),l=Math.min(...w.map(x=>x.low));return 100*(bar.close-l)/(h-l)});
    const sm=v=>v.map((x,i)=>i<2||v.slice(i-2,i+1).some(y=>y===null)?null:v.slice(i-2,i+1).reduce((s,y)=>s+y,0)/3);
    check(br.k,sm(raw));check(br.d,sm(sm(raw)));
    return true;
}"""

def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as pw:
        engines=[(pw.chromium,False),(pw.chromium,True)]
        if os.environ.get('CW_WEBKIT')=='1':engines.append((pw.webkit,True))
        for engine,mobile in engines:
            browser=engine.launch(**({'executable_path':os.environ.get('CHROMIUM'),'args':['--no-sandbox']} if engine==pw.chromium else {}))
            page=browser.new_page(viewport={'width':390 if mobile else 1440,'height':844 if mobile else 920},has_touch=mobile,is_mobile=mobile)
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.route('https://**/*',lambda r:r.fulfill(json=fixture(r.request.url),headers={'Access-Control-Allow-Origin':'*'}))
            page.route_web_socket('wss://**/*',lambda ws:None)
            page.add_init_script("""if(!localStorage.getItem('cw.testRibbon')){localStorage.setItem('cw.testRibbon','1');localStorage.setItem('cw.inds',JSON.stringify([{t:'P2V',p:{m:1.4}}]));localStorage.setItem('cw.tf',JSON.stringify('1d'));}""")
            page.goto(url);page.wait_for_function('!!chart && B.length>=200 && S.inds[0].R.l.some(v=>v!=null)')
            assert page.evaluate(CHECK)
            for k,query in [('RAINBOW','Rainbow'),('RSISTOCH','RSI + Stoch')]:
                page.locator('[data-cmd=ind]:visible').first.click()
                page.locator('#iq').fill(query)
                page.locator('[data-add='+k+'] .t').click()
                if not mobile:page.locator('[data-close=add]').click()
            page.wait_for_function('S.inds.length===3 && chart.panes().length===3 && S.inds[1].s.length===8 && S.inds[2].s.length===3')
            assert page.evaluate("""S.inds[1].pane===0 && S.inds[2].pane===2 && S.inds.slice(1).every(x=>x.s.every(([,s])=>s.options().lastValueVisible===false))""")
            assert page.evaluate('JSON.stringify(CAT.RSISTOCH.lv(S.inds[2].p))')=='[80,70,50,30,20]'
            assert page.evaluate('S.inds[2].s[0][1].priceScale().options().mode')==0
            page.evaluate('openSettings(S.inds[1])')
            page.locator('#sp_n1').fill('21');page.locator('#sp_n1').dispatch_event('change')
            page.locator('#setOk').click()
            assert page.evaluate('S.inds[1].p.n1')==21
            page.reload();page.wait_for_function('!!chart && B.length>=200 && S.inds[1].s.length===8 && S.inds[2].s.length===3')
            assert page.evaluate('S.inds.map(x=>x.t)')==['P2V','RAINBOW','RSISTOCH']
            assert page.evaluate('S.inds[1].p.n1===21 && S.inds[0].p.m===1.4')
            # The main label toggle controls all indicator legends, independently of pane visibility.
            toggle=page.locator('#legend [data-act=coll]')
            assert page.locator('#legend .lrow').count()==1
            assert page.locator('#paneLegends .lrow').count()==2
            page.evaluate("window.legendOriginal=[chart,cs,...S.inds.flatMap(x=>x.s.map(s=>s[1]))];window.legendOpts=S.inds.flatMap(x=>x.s.map(s=>s[1].options().visible));window.legendRange=JSON.stringify(chart.timeScale().getVisibleLogicalRange())")
            toggle.click()
            assert toggle.get_attribute('aria-expanded')=='false'
            assert toggle.inner_text().strip()=='3'
            assert page.locator('#legend .lrow').count()==0
            assert page.locator('#paneLegends .lrow').count()==0
            assert page.evaluate("chart.panes().length===3 && !lowerPanesCollapsed && legendOriginal.every((v,i)=>v===[chart,cs,...S.inds.flatMap(x=>x.s.map(s=>s[1]))][i])")
            assert page.evaluate("JSON.stringify(legendOpts)===JSON.stringify(S.inds.flatMap(x=>x.s.map(s=>s[1].options().visible))) && legendRange===JSON.stringify(chart.timeScale().getVisibleLogicalRange())")
            page.reload();page.wait_for_function('!!chart && B.length>=200 && S.inds[2].s.length===3')
            assert toggle.get_attribute('aria-expanded')=='false'
            assert page.locator('#paneLegends .lrow').count()==0
            if mobile:
                page.locator('#paneToggle').tap()
                page.wait_for_function('lowerPanesCollapsed && chart.panes().length===1')
                page.locator('#paneToggle').tap()
                page.wait_for_function('!lowerPanesCollapsed && chart.panes().length===3')
                assert page.locator('#paneLegends .lrow').count()==0
            toggle.click()
            assert toggle.get_attribute('aria-expanded')=='true'
            assert page.locator('#legend .lrow').count()==1
            assert page.locator('#paneLegends .lrow').count()==2
            if mobile:
                page.evaluate('window.original=[chart,cs,S.inds[1].s[0][1]]')
                pt=page.evaluate("""()=>{const r=chart.panes()[0].getHTMLElement().getBoundingClientRect();return {x:r.left+r.width*.6,y:r.top+r.height*.66}}""")
                page.touchscreen.tap(pt['x'],pt['y']);page.wait_for_timeout(65);page.touchscreen.tap(pt['x'],pt['y'])
                page.wait_for_function('lowerPanesCollapsed && chart.panes().length===1')
                assert page.evaluate('S.inds[1].s.length===8 && S.inds[2].s.length===0')
                page.locator('#paneToggle').tap()
                page.wait_for_function('!lowerPanesCollapsed && chart.panes().length===3 && S.inds[2].s.length===3')
                assert page.evaluate('original.every((v,i)=>v===[chart,cs,S.inds[1].s[0][1]][i])')
            # Lower-only layouts must still expose the legend toggle.
            page.evaluate("S.inds=S.inds.filter(x=>!CAT[x.t].overlay);saveInds();build()")
            assert toggle.is_visible()
            toggle.click()
            assert page.locator('#paneLegends .lrow').count()==0
            assert page.evaluate('chart.panes().length===3')
            toggle.click()
            assert page.locator('#paneLegends .lrow').count()==2
            if os.environ.get('CW_SCREENSHOTS')=='1':page.screenshot(path=('mobile' if mobile else 'desktop')+'-ribbon-'+engine.name+'.png')
            assert not errors,errors
            browser.close()
    server.shutdown()
    print('PASS: EMA Rainbow, RSI + slow stochastic, settings, scale, P2V preservation and mobile pane toggling.')
if __name__=='__main__':run()
