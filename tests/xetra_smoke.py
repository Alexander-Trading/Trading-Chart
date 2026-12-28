"""Keyless Xetra archive: mocked transport, gzip file and real browser persistence."""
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
    days=[];d=datetime.now(timezone.utc).date()-timedelta(days=2)
    while len(days)<2:
        if d.weekday()<5:days.append(d.isoformat())
        d-=timedelta(days=1)
    days.reverse()
    isin='DE0007164600';sym='XETRA'+isin
    def trade(date,h,price,qty=10,**kw):
        return dict(instrumentIdentificationCode=isin,price=price,quantity=qty,priceCurrency='EUR',tradingDateAndTime=date+f'T{h}:00:00Z',venueOfExecution='XETR',**kw)
    first,second=[f'DETR-posttrade-daily-{d}.json.gz' for d in days]
    minute=f'DETR-posttrade-{days[1]}T10_00.json.gz'
    def pack(rows):return gzip.compress(('\n'.join(map(json.dumps,rows))).encode())
    data={first:pack([trade(days[0],'10',100),trade(days[0],'15',105),dict(trade(days[0],'15',50),instrumentIdentificationCode='GB0002875804')]),
          second:pack([trade(days[1],'15',110),trade(days[1],'09',104),trade(days[1],'11',112),dict(trade(days[1],'12',1),venueOfExecution='XFRA'),dict(trade(days[1],'12',1),priceCurrency='USD'),dict(trade(days[1],'15',51),instrumentIdentificationCode='GB0002875804')]),
          minute:pack([trade(days[1],'10',999)])}
    with sync_playwright() as pw:
        engines=[pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])]
        if os.environ.get('CW_WEBKIT')=='1':engines.append(pw.webkit.launch())
        for i,browser in enumerate(engines):
            calls=[];errors=[];blocked=[False]
            page=browser.new_page(viewport={'width':390 if i else 1440,'height':844 if i else 900},has_touch=bool(i),is_mobile=bool(i))
            page.on('pageerror',lambda e:errors.append(str(e)))
            def route(r):
                u=urlparse(r.request.url)
                if u.hostname=='mfs.deutsche-boerse.com':
                    calls.append(u.path)
                    if blocked[0]:return r.abort()
                    if u.path=='/api/DETR-posttrade':return r.fulfill(json={'CurrentFiles':[first,second,minute]},headers={'Access-Control-Allow-Origin':'*'})
                    return r.fulfill(body=data[u.path.split('/')[-1]],headers={'Access-Control-Allow-Origin':'*','Content-Type':'application/gzip'})
                if u.hostname=='www.cashmarket.deutsche-boerse.com':
                    return r.fulfill(body='Market: XETR\nDate Last Update: fixture\nProduct Status;Instrument Status;Instrument;ISIN;WKN;Mnemonic;MIC Code;Instrument Type;Currency\nActive;Active;British American Tobacco;GB0002875804;916018;BMT;XETR;CS;EUR',headers={'Access-Control-Allow-Origin':'*','Content-Type':'text/csv'})
                assert u.hostname!='eodhd.com'
                return r.fulfill(json=fixture(r.request.url),headers={'Access-Control-Allow-Origin':'*'})
            page.route('https://**/*',route);page.route_web_socket('wss://**/*',lambda ws:None)
            page.goto(url);page.wait_for_function('!!chart && B.length===1000')
            page.evaluate("CW.openSearch('main',null,'DAX')")
            page.locator('#cwSymbolQuery').fill('SAP')
            page.locator('[data-cw-pick='+sym+']').click();assert not calls
            page.locator('[data-equity-action=xenable]').click()
            page.wait_for_function("document.querySelector('#cwEquityMessage').textContent.includes('Dateien übernommen')")
            page.locator('[data-cw-pick='+sym+']').click()
            page.wait_for_function(f"S.sym==='{sym}' && B.length===2 && !!chart")
            assert page.evaluate('B.map(x=>[x.open,x.high,x.low,x.close,x.volume])')==[[100,105,100,105,20],[104,112,104,110,30]]
            assert page.evaluate('marketChange(S.sym).delta')==5
            assert 'Xetra' in page.locator('#chartSource').inner_text()
            # Keyless foreign Xetra listing is priced from the same local official archive.
            page.evaluate("CW.openSearch('main',null,'International')")
            page.locator('#cwSymbolQuery').fill('British American Tobacco')
            assert page.locator('[data-cw-pick=XETRAGB0002875804] [data-cw-market-price]').inner_text()=='51,00'
            page.locator('[data-cw-pick=XETRAGB0002875804]').click()
            page.wait_for_function("S.sym==='XETRAGB0002875804' && B.length===2 && !!chart")
            assert page.evaluate("CWE.unit(S.sym)==='EUR' && B[1].close===51 && marketChange(S.sym).delta===1")
            page.evaluate("CW.openSearch('main',null,'DAX')")
            page.locator('[data-cw-pick='+sym+']').click()
            page.wait_for_function(f"S.sym==='{sym}' && B.length===2 && !!chart")
            # Same file replaces rather than adds, minutes do not double count daily.
            page.evaluate("CW.openSearch('main',null,'DAX')")
            page.locator('[data-equity-action=xsync]').wait_for(state='visible')
            page.wait_for_function("!document.querySelector('[data-equity-action=xsync]').disabled")
            page.locator('.cw-data-fallback summary').click()
            page.locator('#cwXetraFile').set_input_files({'name':second,'mimeType':'application/gzip','buffer':data[second]})
            page.wait_for_function("document.querySelector('#cwEquityMessage').textContent.includes('importiert')")
            page.wait_for_function('B.length===2 && !!chart')
            assert page.evaluate('B[1].volume')==30
            blocked[0]=True
            page.reload();page.wait_for_function('B.length===2 && !!chart')
            assert page.evaluate('B[1].close')==110
            page.evaluate("CW.openSearch('main',null,'DAX')")
            page.locator('[data-equity-action=xsync]').click()
            page.wait_for_function("document.querySelector('#cwEquityMessage').textContent.includes('nicht möglich')")
            assert page.evaluate('B[1].close')==110
            assert not errors,errors
            browser.close()
    server.shutdown()
    print('PASS: consent, keyless download, GZ, OHLC, filtering, deduplication, offline reload, CORS fallback.')
if __name__=='__main__':run()
