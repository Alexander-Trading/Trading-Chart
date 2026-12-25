"""Check responsive Chartwerk Studio design, theme consistency and direct mobile settings."""
from workspace_smoke import fixture, ROOT
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import os

def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
        errors=[]
        for width,height in [(1440,900),(390,844),(320,650)]:
            mobile=width<900
            page=browser.new_page(viewport={'width':width,'height':height},has_touch=mobile,is_mobile=mobile)
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.route('https://**/*',lambda r:r.fulfill(json=fixture(r.request.url),headers={'Access-Control-Allow-Origin':'*'}))
            page.route_web_socket('wss://**/*',lambda ws:None)
            page.goto(url)
            page.wait_for_function('!!chart && B.length')
            assert page.evaluate("document.querySelector('meta[name=theme-color]').content")=='#000000'
            assert page.evaluate("chart.options().layout.background.color===tc('--bg')")
            if mobile:
                assert page.locator('#tabs').evaluate("e=>parseFloat(getComputedStyle(e).borderTopLeftRadius)>=20")
                assert page.locator('#chartStage').evaluate('e=>e.getBoundingClientRect().width===innerWidth')
                assert page.locator('#chartStage').evaluate('e=>e.getBoundingClientRect().height>innerHeight*.72')
                assert page.locator('#tabs').evaluate("""e=>Array.from(e.querySelectorAll('button')).every(b=>{
                    const r=b.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.right<=innerWidth&&r.left>=0
                })""")
                assert page.locator('#top [data-cmd=cfg]').evaluate('e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.right<=innerWidth}')
            if os.environ.get('CW_SCREENSHOTS'):
                page.screenshot(path=str(ROOT/f"{'mobile' if mobile else 'desktop'}-design-{width}.png"))
            if mobile:
                page.locator('#tabs [data-tabn=watch]').click()
                page.wait_for_function("document.querySelector('#side').classList.contains('open') && document.querySelector('#list .it') && Number.isFinite(PX.BTCUSDT?.c)")
                assert page.locator('#list .it .cw-watch-name').first.is_visible()
                assert page.locator('#cwWatchCurrentLogo').is_visible()
                assert page.locator('#cwWatchChange').inner_text().endswith('24 h')
                assert page.locator('#list .it').evaluate_all("xs=>xs.every(e=>{const r=e.getBoundingClientRect();return r.width<=innerWidth && r.height>=64 && e.scrollWidth<=e.clientWidth+1})")
                if os.environ.get('CW_SCREENSHOTS'):
                    page.screenshot(path=str(ROOT/f"mobile-watchlist-black-{width}.png"))
                page.locator('#cwWatchReturn').click()

            # Existing drawings (including old explicit axis=true) remain intact,
            # but no prices from drawings appear on the right scale by default.
            page.evaluate('''() => {
                const b=B.at(-1), p=b.close, t=b.t0;
                S.draw[S.sym]=[
                    {id:101,k:'hline',pts:[{t,p:p*.98}],c:'#2962ff',axis:true,w:2},
                    {id:102,k:'trend',pts:[{t:t-tfMs()*4,p:p*.97},{t,p:p*1.01}],c:'#2962ff',w:2},
                    {id:103,k:'rect',pts:[{t:t-tfMs()*5,p:p*.99},{t,p:p*1.02}],c:'#f23645',w:2}
                ];
                saveDraw(); redraw(); prim.updateAllViews();
            }''')
            assert page.evaluate("prim.items.length===3 && prim.items.every(x=>x.g.segs.length>0)")
            assert page.evaluate("prim.priceAxisViews().every(v=>!['#2962ff','#f23645'].includes(v.backColor()) || v.text()===lineCountdown())")
            assert page.evaluate("cs.options().lastValueVisible && cs.options().priceLineVisible")
            assert page.evaluate('''() => {
                const a={sym:S.sym,p:B.at(-1).close*.96,done:false};
                S.alerts.push(a);prim.updateAllViews();
                const ok=prim.priceAxisViews().some(v=>v.backColor()==='#ff9800' && v.text()===fmt(a.p));
                S.alerts.pop();prim.updateAllViews();return ok;
            }''')
            page.locator('#top [data-cmd=cfg]').click()
            assert not page.locator('#cf_drawingPriceLabels').is_checked()
            page.locator('#cf_drawingPriceLabels').check()
            page.wait_for_function("S.cfg.drawingPriceLabels === true && prim.priceAxisViews().some(v=>v.backColor()==='#2962ff')")
            page.locator('#cf_drawingPriceLabels').uncheck()
            page.wait_for_function("S.cfg.drawingPriceLabels === false && prim.priceAxisViews().every(v=>v.backColor()!=='#2962ff')")
            assert page.locator('[data-cfgc=canvasColor]').input_value()=='#000000'
            page.locator('[data-cfg=theme][data-v=light]').click()
            assert page.locator('[data-cfgc=canvasColor]').input_value()=='#ffffff'
            assert page.evaluate("chart.options().layout.background.color===tc('--bg')")
            assert page.evaluate("document.querySelector('meta[name=theme-color]').content")=='#ffffff'
            page.locator('[data-cfgc=canvasColor]').fill('#eaf1f5')
            page.locator('[data-cfgc=canvasColor]').dispatch_event('change')
            assert page.evaluate("S.cfg.canvasColor")== '#eaf1f5'
            page.locator('[data-cfg-reset=canvasColor]').click()
            assert page.locator('[data-cfgc=canvasColor]').input_value()=='#ffffff'
            page.locator('#cfg .ok[data-close=cfg]').click()
            if os.environ.get('CW_SCREENSHOTS'):
                page.screenshot(path=str(ROOT/f"{'mobile' if mobile else 'desktop'}-design-light-{width}.png"))
            page.reload();page.wait_for_function('!!chart && B.length')
            assert page.evaluate("document.documentElement.dataset.theme")=='light'
            assert page.evaluate("S.cfg.drawingPriceLabels===false && curDraws().length===3 && curDraws()[0].axis===true")
            assert page.evaluate("prim.updateAllViews(); prim.priceAxisViews().every(v=>v.backColor()!=='#2962ff')")
            page.close()
        assert not errors,errors
        browser.close()
    server.shutdown()
    print('PASS: responsive design at 320/390/1440px, mobile tap targets, chart theme, canvas override/reset and persisted light mode.')
if __name__=='__main__':run()
