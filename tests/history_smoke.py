"""Browser regression for BTC historic OHLCV (deterministic API fixtures)."""
from workspace_smoke import fixture, ROOT, NOW, TF
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
from datetime import datetime, timezone
import os, math

DAY=86400000
START=int(datetime(2011,8,18,tzinfo=timezone.utc).timestamp()*1000)
BIN_START=int(datetime(2017,8,17,tzinfo=timezone.utc).timestamp()*1000)
def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    errors=[]; requests=[]; fail=[False]
    def data(route):
        u=urlparse(route.request.url); q=parse_qs(u.query)
        if u.hostname=='www.bitstamp.net':
            requests.append(route.request.url)
            if fail[0]: return route.fulfill(status=503,body='unavailable',headers={'Access-Control-Allow-Origin':'*'})
            end=int(q['end'][0])*1000
            last=end//DAY*DAY
            rows=[]
            for t in range(max(START,last-(int(q['limit'][0])-1)*DAY),last+1,DAY):
                p=5+((t-START)//DAY)*0.1
                rows.append(dict(timestamp=str(t//1000),open=str(p),high=str(p+2),low=str(p-1),close=str(p+1),volume='3'))
            # duplicates and invalid record must not change the result
            payload={'data':{'ohlc':rows+rows[:1]+[dict(timestamp=str(last//1000),open='-1',high='1',low='1',close='1',volume='1')]}}
        elif 'klines' in u.path and q.get('symbol')==['BTCUSDT'] and q.get('interval')==['1M']:
            cutoff=int(datetime(2017,8,1,tzinfo=timezone.utc).timestamp()*1000)
            last=int(q.get('endTime',[NOW])[0]); payload=[]
            for i in range(120):
                y,m=2017+(7+i)//12,(7+i)%12+1
                t=int(datetime(y,m,1,tzinfo=timezone.utc).timestamp()*1000)
                if cutoff<=t<=last: payload.append([t,'5000','6000','4000','5500','50'])
        elif 'klines' in u.path and q.get('symbol')==['BTCUSDT'] and q.get('interval')==['1d']:
            payload=[r for r in fixture(route.request.url) if r[0]>=BIN_START]
        else: payload=fixture(route.request.url)
        return route.fulfill(json=payload,headers={'Access-Control-Allow-Origin':'*'})
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.route('https://**/*',data)
        page.route_web_socket('wss://**/*',lambda ws:None)
        page.add_init_script("localStorage.setItem('cw.tf', JSON.stringify('1M'));")
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function('!!chart && B[0]?.historySource && noMore')
        assert page.evaluate('new Date(B[0].t0).getUTCFullYear()')==2011
        assert page.evaluate('B.every((b,i)=>i===0||b.t0>B[i-1].t0)')
        assert page.evaluate("B.find(b=>!b.historySource).open")==5000
        assert page.evaluate("B[0].volume")==14*3
        assert 'USD-Historie' in page.locator('#chartSource').text_content()
        page.evaluate('legend(0)')
        assert 'Bitstamp BTC/USD' in page.locator('#chartSource').text_content()
        page.evaluate("goRange('Alle')")
        page.wait_for_function('chart.timeScale().getVisibleLogicalRange().from<1')
        assert len(requests)==3
        # Daily backfill through paging; oldest Binance candle stays intact.
        page.evaluate("setTf('1d')")
        page.wait_for_function('!!chart && B.length===1000 && S.tf==="1d"')
        for _ in range(5):
            if page.evaluate('noMore'): break
            page.evaluate('loadMore()')
            page.wait_for_function('!loadingMore')
        assert page.evaluate('B[0].t0')==START
        assert page.evaluate('B.find(b=>!b.historySource).t0')==BIN_START
        assert page.evaluate('B.every((b,i)=>!i||B[i-1].t0<b.t0)')
        # Eligibility and failure: no changes to intraday or other pairs.
        before=len(requests)
        assert page.evaluate("!histEligible('ETHUSDT','1d') && !histEligible('BTCUSDT','1h')")
        page.evaluate("setTf('1h')")
        page.wait_for_function('!!chart && B.length===1000 && S.tf==="1h"')
        assert len(requests)==before
        assert page.evaluate('!B.some(b=>b.historySource)')
        fail[0]=True
        page.evaluate("histCache.clear(); setTf('1M')")
        page.wait_for_function('!!chart && B.length && historyError')
        assert page.evaluate('!noMore && !B.some(b=>b.historySource)')
        assert 'nicht erreichbar' in page.locator('#chartSource').text_content()
        # Retry after failed network, without changing symbol.
        fail[0]=False
        page.evaluate('loadMore()')
        page.wait_for_function('!loadingMore && B[0]?.historySource')
        assert page.evaluate('noMore && !historyError')
        assert not errors,errors
        browser.close()
    server.shutdown()
    print('Historical OHLCV browser checks passed')
if __name__=='__main__': run()
