"""Browser tests for all seven BTC cycle indicators, using deterministic API responses."""
from workspace_smoke import fixture, ROOT, NOW
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
from datetime import datetime, timezone, timedelta
import os, math

TYPES=['MAYER','MAYERP','BPT','BPTP','MVRV','MVRVP','BOTTOM']
def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    errors=[]; counts={'price':0,'chain':0}
    def route_data(r,fail=False):
        u=urlparse(r.request.url); q=parse_qs(u.query)
        if 'coinmetrics.io' in (u.hostname or ''):
            if q.get('metrics')==['CapMVRVCur']:
                counts['chain']+=1
                if fail:return r.fulfill(status=503,body='Unavailable',headers={'Access-Control-Allow-Origin':'*'})
                start=datetime(2010,7,18,tzinfo=timezone.utc)
                days=(datetime.fromtimestamp(NOW/1000,timezone.utc)-start).days
                split=3000; second='page' in q
                rows=[{'asset':'btc','time':(start+timedelta(days=i)).isoformat(),'CapMVRVCur':str(1.55+.9*math.sin(i/220)+.1*math.sin(i/7))} for i in range(split if second else 0,days if second else split)]
                j={'data':rows}
                if not second:j['next_page_url']=r.request.url+'&page=2'
                return r.fulfill(json=j,headers={'Access-Control-Allow-Origin':'*'})
            counts['price']+=1
        return r.fulfill(json=fixture(r.request.url),headers={'Access-Control-Allow-Origin':'*'})
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
        def prepare(page,fail=False,init=None):
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.route('https://**/*',lambda r:route_data(r,fail))
            page.route_web_socket('wss://**/*',lambda ws:None)
            page.add_init_script("localStorage.setItem('cw.tf',JSON.stringify('1d'));localStorage.setItem('cw.scale',JSON.stringify('log'));")
            if init:page.add_init_script(init)
            page.goto(url);page.wait_for_function('!!chart && B.length')
        page=browser.new_page(viewport={'width':1440,'height':920})
        prepare(page,init="if(!localStorage.getItem('cw.inds'))localStorage.setItem('cw.inds','[]');")
        page.locator('#top [data-cmd=ind]').click()
        for kind,name in zip(TYPES,['Mayer Multiple','Mayer Multiple Percentile','Bitcoin Price Temperature','Bitcoin Price Temperature Percentile','MVRV Ratio','MVRV Ratio Percentile','Bitcoin Bottom Score']):
            page.locator('#iq').fill(name);page.locator('[data-add='+kind+']').click()
        page.locator('[data-close=add]').click()
        page.wait_for_function("BOT.mvrv?.length>5000 && P2V.rows?.length>5000 && S.inds.length===7 && S.inds.every(x=>x.R.l.some(v=>v!=null))")
        assert counts=={'price':1,'chain':2},counts
        assert page.evaluate('S.inds.every(x=>x.s.length===1 && x.s[0][1].priceScale().options().mode===0)')
        assert page.evaluate("S.inds.filter(x=>['MAYERP','BPTP','MVRVP','BOTTOM'].includes(x.t)).every(x=>x.R.l.every(v=>v==null||v>=0&&v<=100))")
        assert page.evaluate("CAT.BOTTOM.lv().join('/')==='80/50/20' && CAT.MVRV.lv().includes(1)")
        assert page.evaluate("""() => {const t=P2V.rows[2500].t,old=S.tf;try{S.tf='1h';const r=botCalc([{t0:t-2*3600e3},{t0:t-3600e3},{t0:t}],{},'BOTTOM');return r.stamps[0]<t && r.stamps[1]===t && r.stamps[2]===t;}finally{S.tf=old;}}""")
        assert page.evaluate("""() => {const t=P2V.rows[2500].t,old=S.sym;try{S.sym='ETHUSDT';return BOT_TYPES.every(k=>botCalc([{t0:t}],{},k).l[0]===null);}finally{S.sym=old;}}""")
        assert page.evaluate("""() => {const old=BOT.mvrv;try{BOT.mvrv=[];return botCalc(B,{},'BOTTOM').l.every(v=>v===null)&&botCalc(B,{},'MAYER').l.some(v=>v!=null);}finally{BOT.mvrv=old;}}""")
        page.evaluate('setAll()')
        assert page.evaluate("JSON.parse(localStorage.getItem('cw.inds')).length===7 && JSON.parse(localStorage.getItem('cw.bottom.mvrv.v1')).rows.length>5000")
        page.reload();page.wait_for_function("S.inds.length===7 && S.inds.every(x=>x.R?.l.some(v=>v!=null))")
        assert counts=={'price':1,'chain':2},counts
        assert 'Bottom Score' in page.locator('#paneLegends').inner_text()
        if os.environ.get('CW_SCREENSHOTS'):page.screenshot(path=str(ROOT/'bottom-desktop.png'))
        mobile=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
        prepare(mobile,init="localStorage.setItem('cw.inds',JSON.stringify([{t:'BOTTOM'}]));")
        mobile.wait_for_function("S.inds[0].R.l.some(v=>v!=null)")
        assert 'Bottom Score' in mobile.locator('#paneLegends').inner_text()
        assert mobile.evaluate('chart.panes().length===2')
        if os.environ.get('CW_SCREENSHOTS'):mobile.screenshot(path=str(ROOT/'mobile-bottom.png'))
        # MVRV outage must not suppress the price-only models or generate a partial score.
        bad=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
        prepare(bad,True,"localStorage.setItem('cw.inds',JSON.stringify([{t:'MAYER'},{t:'MVRV'},{t:'BOTTOM'}]));")
        bad.wait_for_function("BOT.err && S.inds[0].R.l.some(v=>v!=null)")
        assert bad.evaluate("S.inds.slice(1).every(x=>x.R.l.every(v=>v===null))")
        assert 'Tagesdaten nicht erreichbar' in bad.locator('#paneLegends').inner_text()
        assert not errors,errors
        browser.close()
    server.shutdown()
    print('PASS: all seven indicator catalog entries, daily sampling, linear panes, cache, mobile score and MVRV failure.')
if __name__=='__main__':run()
