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
            assert page.evaluate("document.querySelector('meta[name=theme-color]').content")=='#11161e'
            assert page.evaluate("chart.options().layout.background.color===tc('--bg')")
            if mobile:
                assert page.locator('#chartStage').evaluate('e=>e.getBoundingClientRect().width===innerWidth')
                assert page.locator('#chartStage').evaluate('e=>e.getBoundingClientRect().height>innerHeight*.72')
                assert page.locator('#tabs').evaluate("""e=>Array.from(e.querySelectorAll('button')).every(b=>{
                    const r=b.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.right<=innerWidth&&r.left>=0
                })""")
                assert page.locator('#top [data-cmd=cfg]').evaluate('e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.right<=innerWidth}')
            if os.environ.get('CW_SCREENSHOTS'):
                page.screenshot(path=str(ROOT/f"{'mobile' if mobile else 'desktop'}-design-{width}.png"))
            page.locator('#top [data-cmd=cfg]').click()
            assert page.locator('[data-cfgc=canvasColor]').input_value()=='#11161e'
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
            page.close()
        assert not errors,errors
        browser.close()
    server.shutdown()
    print('PASS: responsive design at 320/390/1440px, mobile tap targets, chart theme, canvas override/reset and persisted light mode.')
if __name__=='__main__':run()
