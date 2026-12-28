"""Direct Xetra-only stock catalog and legacy-data retention, no key/provider calls."""
from workspace_smoke import fixture, ROOT
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from datetime import datetime, timedelta, timezone
import os,json,gzip

def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    day=(datetime.now(timezone.utc)-timedelta(days=3)).date().isoformat()
    isin='US1234567890' # synthetic symbol metadata, deterministic stock fixture
    csv='\n'.join(['Market: XETR','Date Last Update: '+day,'Product Status;Instrument Status;Instrument;ISIN;WKN;Mnemonic;MIC Code;Instrument Type;Currency',
                   'Active;Active;"Example; Corp";'+isin+';ABC123;EXM;XETR;CS;EUR',
                   'Active;Active;Wrong Currency;US1234567891;ABC124;BAD;XETR;CS;USD',
                   'Active;Active;Warrant;US1234567892;ABC125;WAR;XETR;WAR;EUR',
                   'Active;Pending deletion;Inactive;US1234567893;ABC126;OLD;XETR;CS;EUR'])
    name='DETR-posttrade-daily-'+day+'.json.gz'
    data=gzip.compress(json.dumps({'instrumentIdentificationCode':isin,'price':42,'quantity':7,'priceCurrency':'EUR','tradingDateAndTime':day+'T15:00:00Z','venueOfExecution':'XETR'}).encode())
    with sync_playwright() as pw:
        engines=[pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])]
        if os.environ.get('CW_WEBKIT')=='1':engines.append(pw.webkit.launch())
        for i,browser in enumerate(engines):
            calls=[]; errors=[];blocked=[False]
            page=browser.new_page(viewport={'width':390 if i else 1440,'height':844 if i else 900},has_touch=bool(i),is_mobile=bool(i))
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.add_init_script("""if(!localStorage.getItem('cw.testLegacy')){localStorage.setItem('cw.testLegacy','1');sessionStorage.setItem('cw.equity.key','fixture-legacy-key');localStorage.setItem('cw.equityBudget','{"used":20}');localStorage.setItem('cw.watch',JSON.stringify(['BTCUSDT','EQUS_BTI']));localStorage.setItem('cw.draw',JSON.stringify({'EQUS_BTI':[{id:1,k:'hline',pts:[{t:1700000000000,p:40}]}]}));}""")
            def route(r):
                u=urlparse(r.request.url)
                assert u.hostname!='eodhd.com',r.request.url
                assert 'api_token' not in r.request.url,r.request.url
                if u.hostname=='www.cashmarket.deutsche-boerse.com':
                    calls.append('catalog')
                    if blocked[0]:return r.abort()
                    return r.fulfill(body=csv,headers={'Access-Control-Allow-Origin':'*','Content-Type':'text/csv'})
                if u.hostname=='mfs.deutsche-boerse.com':
                    calls.append(u.path)
                    if blocked[0]:return r.abort()
                    if u.path=='/api/DETR-posttrade':return r.fulfill(json={'CurrentFiles':[name]},headers={'Access-Control-Allow-Origin':'*'})
                    return r.fulfill(body=data,headers={'Access-Control-Allow-Origin':'*','Content-Type':'application/gzip'})
                assert 'EQUS' not in r.request.url
                return r.fulfill(json=fixture(r.request.url),headers={'Access-Control-Allow-Origin':'*'})
            page.route('https://**/*',route);page.route_web_socket('wss://**/*',lambda ws:None)
            page.goto(url);page.wait_for_function('!!chart && B.length===1000')
            assert page.evaluate("sessionStorage.getItem('cw.equity.key')===null && localStorage.getItem('cw.equityBudget')===null")
            assert page.evaluate("S.watch.includes('EQUS_BTI') && S.draw.EQUS_BTI.length===1 && !CWE.canPick('EQUS_BTI')")
            page.evaluate("CW.openSearch('main',null,'DAX')")
            assert page.locator('#cwSymbolResults [data-cw-pick]').count()==40
            page.locator('[data-market-tab=MDAX]').click();assert page.locator('#cwSymbolResults [data-cw-pick]').count()==50
            page.locator('[data-market-tab=SDAX]').click();assert page.locator('#cwSymbolResults [data-cw-pick]').count()==70
            page.locator('[data-market-tab=USA]').click()
            page.locator('#cwSymbolQuery').fill('AAPL')
            assert page.locator('[data-cw-pick=XETRAUS0378331005]').count()==1
            assert page.locator('[data-cw-pick=EQUS_AAPL]').count()==0
            assert not calls and page.locator('#cwEquityKey').count()==0
            page.locator('[data-equity-action=xenable]').click()
            page.wait_for_function("document.querySelector('#cwEquityMessage').textContent.includes('Dateien übernommen')")
            assert calls.count('catalog')==1
            assert '/api/DETR-posttrade' in calls
            assert page.evaluate("!CWE.get('XETRAUS1234567891') && !CWE.get('XETRAUS1234567892') && !CWE.get('XETRAUS1234567893')")
            page.locator('#cwSymbolQuery').fill('EXM')
            page.wait_for_function("PX.XETRAUS1234567890?.c===42")
            page.locator('[data-cw-pick=XETRAUS1234567890]').click()
            page.wait_for_function("S.sym==='XETRAUS1234567890' && B.length===1 && !!chart")
            assert page.evaluate("CWE.unit(S.sym)==='EUR' && B[0].close===42")
            page.evaluate("CW.openSearch('main',null,'International')")
            page.locator('#cwSymbolQuery').fill('BTI')
            assert page.locator('[data-cw-pick=XETRAGB0002875804]').count()==1
            assert page.locator('[data-cw-pick=EQUS_BTI]').count()==0
            blocked[0]=True
            page.locator('#cwDialogClose').click()
            page.reload();page.wait_for_function("S.sym==='XETRAUS1234567890' && B.length===1 && !!chart")
            assert page.evaluate("CWE.get('XETRAUS1234567890').name==='Example; Corp' && S.draw.EQUS_BTI.length===1")
            assert not errors,errors
            browser.close()
    server.shutdown()
    print('PASS: no key or quota; direct Xetra catalog and quotes, USA/International EUR, metadata filters, legacy drawings, offline archive.')
if __name__=='__main__':run()
