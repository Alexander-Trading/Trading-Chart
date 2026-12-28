"""Personal EOD adapter test, deterministic exchange/price fixtures (no credential or network)."""
from workspace_smoke import fixture, ROOT
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
from datetime import datetime, timedelta, timezone
import os

def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    days=[];d=datetime.now(timezone.utc).date()-timedelta(days=1)
    while len(days)<24:
        if d.weekday()<5:days.append(d.isoformat())
        d-=timedelta(days=1)
    days.reverse()
    prices=[{'date':d,'open':99+i,'high':105+i,'low':97+i,'close':100+i,'volume':10000+i} for i,d in enumerate(days)]
    sap='XETRADE0007164600'; aix='XETRADE000A0WMPJ6'; etf='XETRAIE00B4L5Y983'
    with sync_playwright() as pw:
        engines=[pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])]
        if os.environ.get('CW_WEBKIT')=='1':engines.append(pw.webkit.launch())
        for i,browser in enumerate(engines):
            requests=[];errors=[];bad=[False]
            page=browser.new_page(viewport={'width':390 if i else 1440,'height':844 if i else 900},has_touch=bool(i),is_mobile=bool(i))
            page.on('pageerror',lambda e: errors.append(str(e)))
            def route(r):
                u=urlparse(r.request.url)
                if u.hostname=='eodhd.com':
                    requests.append(u.path)
                    assert parse_qs(u.query)['api_token']==['fixture-private-key']
                    if 'exchange-symbol-list/XETRA' in u.path:
                        data=[{'Code':'AIXA','Name':'AIXTRON','Currency':'EUR','Exchange':'XETRA','Type':'Common Stock','Isin':'DE000A0WMPJ6'},
                              {'Code':'EUNL','Name':'World ETF','Currency':'EUR','Exchange':'XETRA','Type':'ETF','Isin':'IE00B4L5Y983'}]
                    elif 'exchange-symbol-list/INDX' in u.path:
                        data=[{'Code':'DAXPERF','Name':'DAX Performance','Currency':'EUR','Exchange':'INDX','Type':'Index','Isin':'DE0008469008'}]
                    else:
                        assert u.path in ('/api/eod/SAP.XETRA','/api/eod/AIXA.XETRA','/api/eod/EUNL.XETRA','/api/eod/DAXPERF.INDX'),u.path
                        data=[dict(prices[0],high=0)] if bad[0] else prices
                    return r.fulfill(json=data,headers={'Access-Control-Allow-Origin':'*'})
                assert not any(s in r.request.url for s in (sap,aix,etf,'INDEXDAX')),r.request.url
                return r.fulfill(json=fixture(r.request.url),headers={'Access-Control-Allow-Origin':'*'})
            page.route('https://**/*',route);page.route_web_socket('wss://**/*',lambda ws:None)
            page.goto(url);page.wait_for_function('!!chart && B.length===1000')
            page.evaluate("CW.openSearch('main',null,'DAX')")
            assert page.locator('#cwSymbolResults [data-cw-pick]').count()==40
            page.locator('[data-market-tab=MDAX]').click();assert page.locator('#cwSymbolResults [data-cw-pick]').count()==50
            page.locator('[data-market-tab=SDAX]').click();assert page.locator('#cwSymbolResults [data-cw-pick]').count()==70
            page.locator('[data-market-tab=DAX]').click()
            page.locator('#cwSymbolQuery').fill('SAP')
            assert page.locator('[data-cw-pick='+sap+']').count()==1
            page.locator('[data-cw-pick='+sap+']').click()
            assert not requests
            page.locator('#cwEquityKey').fill('fixture-private-key')
            page.locator('[data-equity-action=connect]').click()
            page.locator('[data-equity-star='+sap+']').click()
            page.locator('[data-cw-pick='+sap+']').click()
            page.wait_for_function("S.sym==='XETRADE0007164600' && B.length===24 && !!chart")
            assert page.evaluate('S.tf')=='1d'
            assert page.evaluate('B[0].close')==100
            assert page.evaluate('marketChange(S.sym).delta')==1
            assert 'Tagesschluss' in page.locator('#chartSource').inner_text()
            assert days[-1] in page.locator('#chartSource').inner_text()
            assert page.evaluate("!Object.values(localStorage).some(x=>x.includes('fixture-private-key'))")
            assert page.evaluate("S.watch.includes('XETRADE0007164600')")
            page.evaluate("setTf('1w')")
            page.wait_for_function("S.tf==='1w' && B.length>0 && B.length<24 && !!chart")
            assert requests.count('/api/eod/SAP.XETRA')==1
            page.evaluate("setTf('1h')")
            assert page.evaluate('S.tf')=='1w'
            # Raw OHLC validation, no fake candles and no unlicensed key stored permanently.
            bad[0]=True
            message=page.evaluate("CWE.refresh(S.sym).then(()=>'',e=>e.message)")
            assert 'Ungültige' in message and page.evaluate('B.length')>0
            bad[0]=False
            page.evaluate("CW.openSearch('main',null,'MDAX')")
            page.locator('#cwSymbolQuery').fill('AIXTRON')
            page.locator('[data-cw-pick='+aix+']').click()
            page.wait_for_function("S.sym==='XETRADE000A0WMPJ6' && B.length>0 && !!chart")
            assert '/api/exchange-symbol-list/XETRA' in requests and '/api/eod/AIXA.XETRA' in requests
            page.evaluate("CW.openSearch('main',null,'ETFs')")
            page.locator('#cwSymbolQuery').fill('IE00B4L5Y983')
            page.locator('[data-cw-pick='+etf+']').click()
            page.wait_for_function("S.sym==='XETRAIE00B4L5Y983' && B.length>0 && !!chart")
            page.evaluate("CW.openSearch('main',null,'Indizes')")
            page.locator('[data-cw-pick=INDEXDAX]').click()
            page.wait_for_function("S.sym==='INDEXDAX' && B.length>0 && !!chart")
            assert 'Index' in page.locator('#chartSource').inner_text()
            page.evaluate("store.set('equityBudget',{date:new Date().toISOString().slice(0,10),used:20})")
            n=len(requests);msg=page.evaluate("CWE.refresh(S.sym).then(()=>'',e=>e.message)")
            assert 'Tageslimit' in msg and len(requests)==n
            page.evaluate("CW.openSearch('main',null,'Krypto')")
            page.locator('#cwSymbolQuery').fill('BTC')
            page.locator('[data-cw-pick=BTCUSDT]').click()
            page.wait_for_function("S.sym==='BTCUSDT' && B.length>=1000 && !!chart")
            assert not errors,errors
            browser.close()
    server.shutdown()
    print('PASS: membership, private key, EOD daily/weekly, quota, metadata, ETF, index, invalid data and crypto isolation.')
if __name__=='__main__':run()
