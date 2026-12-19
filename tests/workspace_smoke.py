"""Reproducible browser smoke test with deterministic Binance fixtures.
Run: python tests/workspace_smoke.py (requires playwright and Chromium).
No live requests, orders or account data."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
import math, json, os, time

ROOT=Path(__file__).resolve().parents[1]
SYMS=['BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT','BNBUSDT','ADAUSDT']
BASE=[63000,2500,125,0.50,400,0.4]
TF={'1m':60000,'3m':180000,'5m':300000,'15m':900000,'30m':1800000,'1h':3600000,'2h':7200000,'4h':14400000,'6h':21600000,'8h':28800000,'12h':43200000,'1d':86400000,'3d':259200000,'1w':604800000,'1M':2592000000}
NOW=1797638400000
def fixture(url):
    u=urlparse(url); q=parse_qs(u.query); sym=q.get('symbol',['BTCUSDT'])[0]
    if 'klines' in u.path:
        dt=TF[q.get('interval',['1h'])[0]]; end=int(q.get('endTime',[NOW])[0]); end=end//dt*dt
        n=1000; b=BASE[SYMS.index(sym)] if sym in SYMS else 100
        out=[]
        for i in range(n):
            t=end-(n-1-i)*dt; x=t/dt; p=b*(1+.06*math.sin(x/12)+.025*math.cos(x/31)); c=p*(1+.003*math.sin(x))
            out.append([t,str(p),str(max(c,p)*1.005),str(min(c,p)*.995),str(c),str(100+i%30),t+dt-1,0,10,0,0,0])
        return out
    if 'exchangeInfo' in u.path:
        return {'symbols':[{'symbol':sym,'baseAsset':sym[:-4],'quoteAsset':'USDT','filters':[{'filterType':'PRICE_FILTER','tickSize':'0.01'}]}]}
    if 'ticker' in u.path:
        # App filters by real host date.
        now=int(time.time()*1000)
        return [{'symbol':s,'lastPrice':str(b),'openPrice':str(b*.98),'highPrice':str(b*1.03),'lowPrice':str(b*.94),'volume':'10000','quoteVolume':str(b*10000),'count':100,'closeTime':now} for s,b in zip(SYMS,BASE)]
    return {}
def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)));Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':1440,'height':920}); errors=[]
        page.on('pageerror',lambda e: (errors.append(str(e)),print('PAGE ERROR:',e,flush=True)))
        page.route('https://**/*',lambda route: route.fulfill(json=fixture(route.request.url),headers={'Access-Control-Allow-Origin':'*'}))
        if hasattr(page,'route_web_socket'):
            page.route_web_socket('wss://**/*',lambda ws: None)
        page.add_init_script('''if(!localStorage.getItem('cw.draw')) localStorage.setItem('cw.draw', JSON.stringify({BTCUSDT:[{id:1,k:"hline",pts:[{t:0,p:63000}],c:"#2962ff",w:2}]}));''')
        page.goto(url); page.wait_for_function('typeof B!=="undefined" && B.length===1000 && !!chart')
        assert page.evaluate('S.draw.BTCUSDT.length')==1
        page.locator('#top [data-cmd=workspace]').click()
        page.locator('[data-cw-layout="6"]').click()
        assert page.locator('.cw-mini').count()==5
        page.locator('[data-cw-layout="4"]').click()
        page.locator('#cwDialogClose').click()
        page.wait_for_function('document.querySelectorAll(".cw-mini canvas").length>=3')
        page.wait_for_function('Array.from(document.querySelectorAll(".cw-mini-status")).every(e=>e.hidden)')
        assert page.locator('.cw-mini').count()==3
        page.locator('[data-cw-tf="0"]').select_option('5m');page.wait_for_function('Array.from(document.querySelectorAll(".cw-mini-status")).every(e=>e.hidden)')
        page.locator('[data-cw-ind="0"]').select_option('ema');page.wait_for_function('Array.from(document.querySelectorAll(".cw-mini-status")).every(e=>e.hidden)')
        page.locator('[data-cw-auxsymbol="0"]').click()
        page.locator('#cwSymbolQuery').fill('ETH')
        page.locator('[data-cw-pick="ETHUSDT"]').click()
        page.wait_for_function('document.querySelector("[data-cw-auxsymbol=\'0\']").textContent==="ETHUSDT"')
        page.locator('#top [data-cmd=workspace]').click()
        page.locator('[data-cw-form=saveLayout] input').fill('Test Analyse')
        page.locator('[data-cw-form=saveLayout] button').click()
        assert page.locator('[data-cw-load]').count()==1
        page.locator('[data-cw-layout="1"]').click()
        page.locator('[data-cw-load]').click()
        page.wait_for_function('document.querySelectorAll(".cw-mini").length===3 && !!chart')
        page.locator('#top [data-cmd=compare]').click()
        page.locator('[data-cw-action=addCompare]').click()
        page.locator('#cwSymbolQuery').fill('SOL')
        page.locator('[data-cw-pick="SOLUSDT"]').click()
        page.locator('#cwDialogClose').click()
        page.wait_for_function('document.querySelector(".cw-compare-tag")?.textContent.includes("SOLUSDT") && !document.querySelector(".cw-compare-tag")?.textContent.includes("lädt")')
        assert page.evaluate('S.scale')=='pct'
        assert 'keine Daten' not in page.locator('#cwCompareStrip').inner_text()
        page.locator('#cwCompareStrip [data-cw-removecompare=SOLUSDT]').click()
        assert page.evaluate('S.scale')=='normal'
        page.locator('#cwWatchEdit').click()
        page.locator('[data-cw-form=newWatch] input').fill('Altcoins')
        page.locator('[data-cw-form=newWatch] button').click()
        page.locator('#cwDialogClose').click()
        page.locator('#star').click()
        assert page.evaluate('S.watch.includes(S.sym)')
        page.locator('#cwWatchEdit').click()
        page.locator('[data-cw-group=BTCUSDT]').fill('Kern')
        page.locator('[data-cw-group=BTCUSDT]').press('Tab')
        page.locator('#cwDialogClose').click()
        assert page.locator('.cw-group').first.inner_text().startswith('KERN') or 'Kern' in page.locator('.cw-group').first.inner_text()
        page.locator('[data-cw-side=data]').click()
        assert page.locator('#cwDataWindow').is_visible()
        assert 'Eröffnung' in page.locator('#cwDataWindow').inner_text()
        page.locator('[data-cw-side=watch]').click()
        page.locator('[data-cw-side=watch]').click()
        assert page.locator('#app').evaluate("e=>e.classList.contains('cw-side-closed')")
        page.locator('[data-cw-side=watch]').click()
        page.locator('#top [data-cmd=cfg]').click()
        page.locator('[data-cfg=fontSize][data-v="14"]').click()
        assert page.evaluate('S.cfg.fontSize')==14
        page.locator('#cfg .ok[data-close=cfg]').click()
        page.wait_for_function('Array.from(document.querySelectorAll(".cw-mini-status")).every(e=>e.hidden)')
        if os.environ.get('CW_SCREENSHOTS'):page.screenshot(path=str(ROOT/'desktop.png'))
        page.reload();page.wait_for_function('!!chart && B.length && document.querySelectorAll(".cw-mini").length===3')
        assert page.locator('#cwWatchSelect option:checked').text_content()=='Altcoins'
        assert page.evaluate('S.cfg.fontSize')==14
        assert page.evaluate('S.draw.BTCUSDT.length')==1
        # Mobile size and menu usability; physical iOS testing still needed.
        page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(250)
        page.locator('[data-tabn=menu]').click()
        page.locator('#menu [data-cmd=workspace]').click()
        page.locator('[data-cw-layout="2"]').click()
        page.locator('#cwDialogClose').click()
        page.wait_for_function('document.querySelectorAll(".cw-mini").length===1 && document.querySelector(".cw-mini-status").hidden')
        assert page.locator('#chartStage').evaluate('e=>e.getBoundingClientRect().width <= innerWidth')
        if os.environ.get('CW_SCREENSHOTS'):page.screenshot(path=str(ROOT/'mobile.png'))
        assert not errors,errors
        print('PASS: desktop/mobile viewport; main chart, 4/2/1 chart layout, aux timeframe/EMA/symbol, compare scale, saved workspace, watchlist/groups, data window, collapse, config persistence; no page errors.')
        browser.close()
    server.shutdown()
if __name__=='__main__': run()
