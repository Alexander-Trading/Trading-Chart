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
        initial=page.evaluate("JSON.stringify(store.get('inds',[]))")
        page.evaluate("chart.panes()[1].setStretchFactor(1.7)")
        before=page.evaluate("chart.timeScale().getVisibleLogicalRange()")
        dbl(0);wait(True)
        assert page.evaluate('S.inds.length===3 && S.inds[0].s.length===1 && S.inds.slice(1).every(x=>x.s.length===0)')
        assert page.locator('#paneLegends .plg').count()==0
        assert page.locator('#paneToggle').get_attribute('aria-expanded')=='false'
        assert page.evaluate("JSON.stringify(store.get('inds',[]))")==initial
        after=page.evaluate("chart.timeScale().getVisibleLogicalRange()")
        assert abs(before['from']-after['from'])<2 and abs(before['to']-after['to'])<2,(before,after)
        dbl(0);wait(False)
        assert page.evaluate("S.inds[2].p.m===1.4 && S.inds[2].w===3 && S.inds[2].R.l.some(v=>v!=null)")
        assert page.evaluate("Math.abs(chart.panes()[1].getStretchFactor()-1.7)<.01")
        dbl(2);wait(True)
        page.locator('#paneToggle').tap();wait(False)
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
    server.shutdown()
    print('PASS: double tap price/indicator panes, restore, viewport/settings preservation, mouse/pinch/pan/drawing exclusions.')
if __name__=='__main__':run()
