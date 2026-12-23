"""Migration test: retire only the seven newly added indicators, preserve P2V and layouts."""
from workspace_smoke import fixture, ROOT
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import os,json

RETIRED=['MAYER','MAYERP','BPT','BPTP','MVRV','MVRVP','BOTTOM']
def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    p2v={'t':'P2V','p':{'m':1.4,'n':365,'hl':730},'c':{'l':'#00bcd4'},'w':3}
    keep=[p2v,{'t':'RSI'},{'t':'EMA','p':{'n':42}},{'t':'LOGOSC'}]
    full=keep+[{'t':k} for k in RETIRED]
    state={'sym':'BTCUSDT','tf':'1d','ctype':'candles','scale':'log','inds':full,'workspace':{'count':1}}
    seed={'inds':full,'ifav':['P2V','RSI']+RETIRED,'workspaces':[{'id':'prior','name':'Altes Layout','state':state}],
          'draw':{'BTCUSDT':[{'id':1,'k':'hline','pts':[{'t':0,'p':63000}],'c':'#2962ff'}]},'bottom.mvrv.v1':{'rows':[]}}
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
        for mobile in [False,True]:
            page=browser.new_page(viewport={'width':390 if mobile else 1440,'height':844 if mobile else 920},has_touch=mobile,is_mobile=mobile)
            errors=[]; requests=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.route('https://**/*',lambda r:(requests.append(r.request.url),r.fulfill(json=fixture(r.request.url),headers={'Access-Control-Allow-Origin':'*'})))
            page.route_web_socket('wss://**/*',lambda ws:None)
            page.add_init_script('(()=>{if(localStorage.getItem("cw.testMigration"))return;const seed='+json.dumps(seed)+';for(const [k,v] of Object.entries(seed))localStorage.setItem("cw."+k,JSON.stringify(v));localStorage.setItem("cw.tf",JSON.stringify("1d"));localStorage.setItem("cw.testMigration","1")})()')
            page.goto(url)
            page.wait_for_function('!!chart && B.length && P2V.rows?.length>5000 && S.inds[0].R.l.some(v=>v!=null)')
            assert page.evaluate('S.inds.map(x=>x.t)')==['P2V','RSI','EMA','LOGOSC']
            assert page.evaluate('S.inds[0].p.m===1.4 && S.inds[0].c.l==="#00bcd4" && S.inds[0].w===3 && S.inds[2].p.n===42')
            assert page.evaluate('S.ifav')==['P2V','RSI']
            assert page.evaluate('JSON.parse(localStorage.getItem("cw.workspaces"))[0].state.inds.map(x=>x.t)')==['P2V','RSI','EMA','LOGOSC']
            assert page.evaluate('S.draw.BTCUSDT[0].pts[0].p')==63000
            assert page.evaluate('localStorage.getItem("cw.bottom.mvrv.v1")===null')
            assert not page.evaluate('(keys)=>keys.some(k=>CAT[k])',RETIRED)
            assert page.evaluate("['P2V','RSI','EMA','MACD','LOGOSC','LOGBAND','CYL','CYS'].every(k=>!!CAT[k])")
            page.evaluate('openAdd()')
            for k in RETIRED: assert page.locator('[data-add='+k+']').count()==0
            assert page.locator('[data-add=P2V]').count()==1
            page.locator('[data-close=add]').click()
            page.evaluate('CW.openWorkspace()')
            page.locator('[data-cw-load="prior"]').click()
            page.wait_for_function('!!chart && B.length && S.inds[0].R.l.some(v=>v!=null)')
            assert page.evaluate('S.inds.map(x=>x.t)')==['P2V','RSI','EMA','LOGOSC']
            assert page.evaluate('S.inds[0].p.m===1.4 && S.draw.BTCUSDT[0].pts[0].p===63000')
            assert not any('CapMVRVCur' in r for r in requests)
            assert not errors,errors
            page.close()
        browser.close()
    server.shutdown()
    print('PASS: seven retired indicators removed; P2V, previous indicators, settings, drawings, favourites and saved layouts preserved.')
if __name__=='__main__':run()
