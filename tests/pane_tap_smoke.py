"""Real, emulated touch double-tap gesture and chart pane preservation."""
from workspace_smoke import fixture, ROOT
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import os,json

def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
        errors=[]
        def setup(page):
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.route('https://**/*',lambda r:r.fulfill(json=fixture(r.request.url),headers={'Access-Control-Allow-Origin':'*'}))
            page.route_web_socket('wss://**/*',lambda ws:None)
            page.add_init_script("localStorage.setItem('cw.inds',JSON.stringify([{t:'EMA',p:{n:42}},{t:'RSI'},{t:'P2V',p:{m:1.4},w:3}]));localStorage.setItem('cw.tf',JSON.stringify('1d'));")
            page.goto(url);page.wait_for_function('!!chart && chart.panes().length===3 && S.inds[2].R.l.some(v=>v!=null)')
        page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
        setup(page)
        cdp=page.context.new_cdp_session(page)
        def point(i):
            return page.evaluate("""i=>{const r=chart.panes()[i].getHTMLElement().getBoundingClientRect();return {x:r.left+r.width*.6,y:r.top+r.height*.66}}""",i)
        def send(kind,points):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':points})
        def tap(p):send('touchStart',[p]);page.wait_for_timeout(35);send('touchEnd',[])
        def dbl(i):
            p=point(i);tap(p);page.wait_for_timeout(85);tap(p)
        def wait(collapsed):
            page.wait_for_function("(x)=>lowerPanesCollapsed===x && chart.panes().length===(x?1:3)",arg=collapsed)
        def no_toggle():
            page.wait_for_timeout(420)
            assert not page.evaluate('lowerPanesCollapsed')
        # Regression: preserve the chart instance, primary series and primitive,
        # and verify that the rendered candle canvas is not blank after toggles.
        page.evaluate("window.cwOriginal=[chart,cs,prim,S.inds[0].s[0][1],chart.chartElement()]")
        def painted(p):
            p.wait_for_function("""() => {
                if(!chart || !cs || !Number.isFinite(cs.priceToCoordinate(B.at(-1).close)))return false;
                const c=chart.takeScreenshot(), pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
                let n=0;
                for(let i=0;i<pixels.length;i+=4){
                    const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
                    if((r===8&&g===153&&b===129)||(r===242&&g===54&&b===69))n++;
                    if(n>50)return true;
                }
                return false;
            }""")
        def same_chart(p):
            assert p.evaluate("window.cwOriginal.every((x,i)=>x===[chart,cs,prim,S.inds[0].s[0][1],chart.chartElement()][i])")
            painted(p)
        painted(page)
        initial=page.evaluate("JSON.stringify(store.get('inds',[]))")
        page.evaluate("chart.panes()[1].setStretchFactor(1.7)")
        before=page.evaluate("chart.timeScale().getVisibleLogicalRange()")
        dbl(0);wait(True);same_chart(page)
        assert page.evaluate('S.inds.length===3 && S.inds[0].s.length===1 && S.inds.slice(1).every(x=>x.s.length===0)')
        assert page.locator('#paneLegends .plg').count()==0
        assert page.locator('#paneToggle').get_attribute('aria-expanded')=='false'
        assert page.evaluate("JSON.stringify(store.get('inds',[]))")==initial
        after=page.evaluate("chart.timeScale().getVisibleLogicalRange()")
        assert abs(before['from']-after['from'])<2 and abs(before['to']-after['to'])<2,(before,after)
        dbl(0);wait(False);same_chart(page)
        assert page.evaluate("S.inds[2].p.m===1.4 && S.inds[2].w===3 && S.inds[2].R.l.some(v=>v!=null)")
        assert page.evaluate("Math.abs(chart.panes()[1].getStretchFactor()-1.7)<.01")
        dbl(2);wait(True)
        page.locator('#paneToggle').tap();wait(False);same_chart(page)
        # Repeated touch toggles at real gesture speed, including a manual
        # logarithmic price range. Candles must remain rendered every time.
        page.evaluate("S.scale='log';chart.priceScale('right').applyOptions({mode:1})")
        painted(page)
        # Freeze the actual logarithmic scale rather than feeding it raw prices.
        page.evaluate("chart.priceScale('right').setAutoScale(false)")
        manual=page.evaluate("chart.priceScale('right').getVisibleRange()")
        for _ in range(3):
            dbl(0);wait(True);same_chart(page)
            assert not page.evaluate("chart.priceScale('right').options().autoScale")
            dbl(0);wait(False);same_chart(page)
        final=page.evaluate("chart.priceScale('right').getVisibleRange()")
        assert abs(final['from']-manual['from'])<1 and abs(final['to']-manual['to'])<1,(manual,final)
        page.evaluate("S.scale='normal';chart.priceScale('right').applyOptions({mode:0,autoScale:true})")
        page.wait_for_timeout(150)
        # One tap, slow pair, two-finger gesture, drag and axis touches do not toggle.
        p=point(0);tap(p);no_toggle()
        tap(p);page.wait_for_timeout(420);tap(p);no_toggle()
        q={'x':p['x']-65,'y':p['y']}
        send('touchStart',[p,q]);send('touchMove',[{'x':p['x']+8,'y':p['y']},{'x':q['x']-8,'y':q['y']}]);send('touchEnd',[]);tap(p);no_toggle()
        send('touchStart',[p]);send('touchMove',[{'x':p['x']-75,'y':p['y']}]);send('touchEnd',[]);tap(p);no_toggle()
        # Drawing tool has priority: two taps in active tool mode do not collapse.
        page.evaluate("setTool('trend')")
        dbl(0);no_toggle()
        page.evaluate("resetDrawState();build()")
        # Double tap directly on a drawing opens its own editor, not pane focus.
        page.evaluate("S.draw[S.sym]=[{id:123,k:'hline',pts:[{t:0,p:B.at(-1).close}],c:'#2962ff',w:2}];redraw()")
        hit=page.evaluate("""()=>{const r=chart.panes()[0].getHTMLElement().getBoundingClientRect();return{x:r.left+r.width*.65,y:r.top+cs.priceToCoordinate(B.at(-1).close)}}""")
        tap(hit);page.wait_for_timeout(85);tap(hit)
        page.wait_for_function("!$('dset').hidden")
        assert not page.evaluate('lowerPanesCollapsed')
        page.evaluate('closeSettings2(false)')
        # Restart preserves both independent collapse states and time viewport.
        page.evaluate("toggleLowerPanes();S.coll=true;store.set('coll',true);buildLegend();chart.timeScale().setVisibleLogicalRange({from:B.length-130,to:B.length-30})")
        page.wait_for_function("Math.abs(chart.timeScale().getVisibleLogicalRange().from-(B.length-130))<1 && Math.abs(chart.timeScale().getVisibleLogicalRange().to-(B.length-30))<1")
        page.evaluate("saveView()")
        page.wait_for_function("store.get('lowerPanesCollapsed') && store.get('chartViews',{})[viewKey()]")
        saved_range=page.evaluate("chart.timeScale().getVisibleLogicalRange()")
        page.reload()
        page.wait_for_function("!!chart && B.length && chart.panes().length===1 && lowerPanesCollapsed && S.coll")
        page.wait_for_function("viewReady")
        restored=page.evaluate("chart.timeScale().getVisibleLogicalRange()")
        assert abs(restored['from']-saved_range['from'])<2 and abs(restored['to']-saved_range['to'])<2,(saved_range,restored)
        painted(page)
        page.evaluate("toggleLowerPanes()");wait(False)
        painted(page)
        # Desktop mouse double-click should not collapse.
        desktop=browser.new_page(viewport={'width':1440,'height':920})
        setup(desktop)
        pt=desktop.evaluate("""()=>{const r=chart.panes()[0].getHTMLElement().getBoundingClientRect();return{x:r.left+r.width*.6,y:r.top+r.height*.66}}""")
        desktop.mouse.dblclick(pt['x'],pt['y'])
        desktop.wait_for_timeout(350)
        assert not desktop.evaluate('lowerPanesCollapsed')
        assert desktop.locator('#paneToggle').is_hidden()
        assert not errors,errors
        browser.close()
        if os.environ.get('CW_WEBKIT')=='1':
            webkit=pw.webkit.launch()
            p=webkit.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2)
            setup(p)
            p.evaluate("window.cwOriginal=[chart,cs,prim,S.inds[0].s[0][1],chart.chartElement()]")
            painted(p)
            for collapsed in (True,False,True,False):
                pt=p.evaluate("""() => {const r=chart.panes()[0].getHTMLElement().getBoundingClientRect();return {x:r.left+r.width*.6,y:r.top+r.height*.66}}""")
                p.touchscreen.tap(pt['x'],pt['y'])
                p.wait_for_timeout(65)
                p.touchscreen.tap(pt['x'],pt['y'])
                p.wait_for_function("(x)=>lowerPanesCollapsed===x && chart.panes().length===(x?1:3)",arg=collapsed)
                same_chart(p)
            p.locator('#paneToggle').tap()
            p.wait_for_function("lowerPanesCollapsed && chart.panes().length===1")
            same_chart(p)
            assert not errors,errors
            webkit.close()
    server.shutdown()
    print('PASS: double tap price/indicator panes, restore, viewport/settings preservation, mouse/pinch/pan/drawing exclusions.')
if __name__=='__main__':run()
