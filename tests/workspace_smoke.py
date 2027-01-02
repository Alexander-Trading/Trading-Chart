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
from datetime import datetime, timezone, timedelta

ROOT=Path(__file__).resolve().parents[1]
SYMS=['BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT','BNBUSDT','ADAUSDT']
BASE=[63000,2500,125,0.50,400,0.4]
TF={'1m':60000,'3m':180000,'5m':300000,'15m':900000,'30m':1800000,'1h':3600000,'2h':7200000,'4h':14400000,'6h':21600000,'8h':28800000,'12h':43200000,'1d':86400000,'3d':259200000,'1w':604800000,'1M':2592000000}
NOW=1797638400000
def fixture(url):
    u=urlparse(url); q=parse_qs(u.query); sym=q.get('symbol',['BTCUSDT'])[0]
    if u.hostname in ('community-api.coinmetrics.io','api.coinmetrics.io'):
        start=datetime(2010,7,18,tzinfo=timezone.utc)
        days=(datetime.fromtimestamp(NOW/1000,timezone.utc)-start).days
        return {'data':[{'asset':'btc','time':(start+timedelta(days=i)).isoformat(),'PriceUSD':str(math.exp(-1.5+0.002*i+1.9*math.sin(i/220)+0.06*math.sin(i/6)))} for i in range(days)]}
    if 'klines' in u.path:
        dt=TF[q.get('interval',['1h'])[0]]; end=int(q.get('endTime',[NOW])[0]); end=end//dt*dt
        n=1000; b=BASE[SYMS.index(sym)] if sym in SYMS else 100
        if q.get('limit')==['1'] and q.get('interval')==['1d']:
            # Previous UTC close intentionally differs from rolling 24h open.
            c=b/(1.016 if sym=='BTCUSDT' else .985 if sym=='ETHUSDT' else 1.01)
            return [[end,str(c*.99),str(c*1.01),str(c*.98),str(c),'100',end+dt-1,0,10,0,0,0]]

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
        page.on('pageerror',lambda e: (errors.append(str(e)),print('PAGE ERROR:',e, getattr(e,'stack',''),flush=True)))
        page.route('https://**/*',lambda route: route.fulfill(json=fixture(route.request.url),headers={'Access-Control-Allow-Origin':'*'}))
        if hasattr(page,'route_web_socket'):
            page.route_web_socket('wss://**/*',lambda ws: None)
        page.add_init_script('''if(!localStorage.getItem('cw.draw')) localStorage.setItem('cw.draw', JSON.stringify({BTCUSDT:[{id:1,k:"hline",pts:[{t:0,p:63000}],c:"#2962ff",w:2}]}));''')
        page.goto(url); page.wait_for_function('typeof B!=="undefined" && B.length===1000 && !!chart')
        assert page.evaluate('S.draw.BTCUSDT.length')==1
        # Calendar labels are available beyond the last bar on ordinary charts;
        # whitespace must not enter the real OHLC/indicator series.
        assert page.evaluate("""()=>{const ts=chart.timeScale(),n=B.length,t=futureAxisData[20].time;return futureAxisData.length>=512&&futureAxisData.every(x=>Object.keys(x).length===1)&&ts.timeToIndex(t,false)===n+20&&cs.data().length===n&&idx.size===n&&cs.data().at(-1).time===B.at(-1).time}""")
        page.evaluate("chart.timeScale().setVisibleLogicalRange({from:B.length+5,to:B.length+55})")
        page.wait_for_function("chart.timeScale().getVisibleRange()?.to>B.at(-1).time")
        assert page.evaluate("chart.timeScale().coordinateToTime(chart.timeScale().timeToCoordinate(futureAxisData[20].time))===futureAxisData[20].time")
        page.evaluate("showRecent()")

        assert page.locator('.cw-swipe-grip:visible').count()==0
        assert page.locator('#menu .sheet h2').evaluate('e=>getComputedStyle(e).touchAction')=='auto'
        page.locator('#top [data-cmd=workspace]').click()
        page.locator('[data-cw-layout="6"]').click()
        assert page.locator('.cw-mini').count()==5
        page.locator('[data-cw-layout="4"]').click()
        page.locator('#cwDialogClose').click()
        ready='Array.from(document.querySelectorAll(".cw-pane-frame")).every(f=>{try{return f.contentWindow.eval("typeof B!==\'undefined\' && B.length>0 && !!chart")}catch{return false}})'
        page.wait_for_function(ready)
        assert page.locator('.cw-mini').count()==3
        frame=page.frame_locator('.cw-pane-frame').first
        frame.locator('#cwMobileSymbol:visible, #symBtn:visible').first.click()
        frame.locator('#cwSymbolQuery').fill('ETH')
        frame.locator('[data-cw-pick="ETHUSDT"]').click()
        page.wait_for_function('document.querySelector(".cw-pane-frame").contentWindow.eval("S.sym") === "ETHUSDT"')
        page.wait_for_function(ready)
        frame.locator('#cwTemplateBtn').click()
        page.wait_for_function('!!document.querySelector(".cw-pane-expanded")')
        frame.locator('[data-cmd=ind]:visible').first.click()
        frame.locator('#iq').fill('EMA')
        assert frame.locator('#addList').inner_text()
        frame.locator('[data-add=EMA]').click()
        assert page.evaluate('document.querySelector(".cw-pane-frame").contentWindow.eval("S.inds.some(x=>x.t===\'EMA\')")')
        if frame.locator('#add [data-close=add]').is_visible():frame.locator('#add [data-close=add]').click()
        page.evaluate("""document.querySelector('.cw-pane-frame').contentWindow.eval("S.inds=[mkInd('EMA')];saveInds();S.draw.ETHUSDT=[{id:2,k:'hline',pts:[{t:0,p:2000}],c:'#2962ff',w:2}];saveDraw()")""")
        assert page.evaluate('!S.draw.ETHUSDT')
        frame.locator('#cwTemplateBtn').click()
        page.wait_for_function('!document.querySelector(".cw-pane-expanded")')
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
        page.wait_for_function(ready)
        if os.environ.get('CW_SCREENSHOTS'):page.screenshot(path=str(ROOT/'desktop.png'))
        page.reload();page.wait_for_function('!!chart && B.length && document.querySelectorAll(".cw-mini").length===3')
        assert page.locator('#cwWatchSelect option:checked').text_content()=='Altcoins'
        assert page.evaluate('S.cfg.fontSize')==14
        assert page.evaluate('S.draw.BTCUSDT.length')==1
        # Drawing export, validation, merge, reload and independent-device import.
        page.evaluate("""S.draw.ETHUSDT=[{id:2,k:'trend',pts:[{t:0,p:2000},{t:1000,p:2500}],c:'#ff9800',w:3,group:'Kern',text:'Trend',lock:true}];saveDraw()""")
        page.locator('#top [data-cmd=workspace]').click()
        page.locator('[data-cw-action=drawingBackup]').click()
        with page.expect_download() as downloaded:
            page.locator('[data-cw-action=exportDrawings]').click()
        backup=downloaded.value.path()
        data=json.loads(backup.read_text())
        assert data['format']=='chartwerk-drawings' and len(data['drawings'])==2
        assert data['drawings']['ETHUSDT'][0]['group']=='Kern'
        def upload(p,data):
            p.locator('#cwDrawingFile').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
        bad=json.loads(json.dumps(data));bad['drawings']['BTCUSDT'][0]['id']='"><img src=x>'
        upload(page,bad)
        page.wait_for_function('document.querySelector("#cwDrawingPreview").textContent.includes("Import nicht möglich")')
        assert page.evaluate('S.draw.BTCUSDT[0].id')==1
        data['drawings']['BTCUSDT'][0]['pts'][0]['p']=60000
        page.evaluate("""S.draw.BTCUSDT.push({id:3,k:'hline',pts:[{t:0,p:65000}],c:'#2962ff'});saveDraw()""")
        upload(page,data);page.locator('[data-cw-action=mergeDrawings]').wait_for()
        page.once('dialog',lambda dialog:dialog.accept())
        page.locator('[data-cw-action=mergeDrawings]').click()
        assert page.evaluate('S.draw.BTCUSDT.length===2 && S.draw.BTCUSDT[0].pts[0].p===60000')
        assert page.evaluate('JSON.parse(localStorage.getItem("cw.draw")).BTCUSDT.length')==2
        page.locator('#cwDialogClose').click()
        device=browser.new_page(viewport={'width':1280,'height':900})
        device.on('pageerror',lambda e: (errors.append(str(e)),print('DEVICE ERROR:',e,getattr(e,'stack',''),flush=True)))
        device.route('https://**/*',lambda route:route.fulfill(json=fixture(route.request.url),headers={'Access-Control-Allow-Origin':'*'}))
        if hasattr(device,'route_web_socket'): device.route_web_socket('wss://**/*',lambda ws:None)
        device.goto(url);device.wait_for_function('!!chart && B.length')
        assert device.evaluate('Object.values(S.draw).flat().length')==0
        device.locator('#top [data-cmd=workspace]').click()
        device.locator('[data-cw-action=drawingBackup]').click()
        upload(device,data);device.locator('[data-cw-action=mergeDrawings]').wait_for()
        device.once('dialog',lambda dialog:dialog.accept())
        device.locator('[data-cw-action=mergeDrawings]').click()
        assert device.evaluate('S.draw.ETHUSDT[0].lock && S.draw.BTCUSDT[0].pts[0].p===60000')
        device.reload();device.wait_for_function('!!chart && B.length && S.draw.ETHUSDT?.length===1')
        device.close()
        # Real catalog UI, two outputs plus oscillator pane and correctly normalized bounds.
        page.locator('#top [data-cmd=ind]').click()
        page.locator('#iq').fill('Logarithmischer Zyklus')
        page.locator('[data-add=LOGBAND]').click()
        page.locator('[data-add=LOGOSC]').click()
        page.locator('[data-close=add]').click()
        assert page.evaluate('S.inds.find(x=>x.t==="LOGBAND").s.length===2 && S.inds.find(x=>x.t==="LOGOSC").s.length===1')
        assert page.evaluate("""(() => {const a=S.inds.find(x=>x.t==='LOGBAND').R,b=S.inds.find(x=>x.t==='LOGOSC').R,i=B.length-1; return a.u[i]>a.d[i] && b.l[i]>=0 && b.l[i]<=100 && Math.abs(b.l[i]-Math.max(0,Math.min(100,20+60*Math.log(B[i].close/a.d[i])/Math.log(a.u[i]/a.d[i]))))<1e-8;})()""")
        assert page.evaluate("""(() => {const p={n:104,k:2},a=CAT.LOGOSC.calc(B,p).l,b=CAT.LOGOSC.calc(B.slice(0,-1),p).l;return a.slice(0,103).every(x=>x===null)&&b.every((v,i)=>v===a[i]);})()""")
        # P2V uses a separate, full daily USD history; no future information or altcoin data.
        page.locator('#top [data-cmd=ind]').click()
        page.locator('#iq').fill('P2V')
        page.locator('[data-add=P2V]').click()
        page.locator('[data-close=add]').click()
        page.wait_for_function("P2V.rows?.length>5000 && S.inds.find(x=>x.t==='P2V').R.l.some(v=>v!=null)")
        assert page.evaluate('''() => {const x=S.inds.find(x=>x.t==='P2V'), a=x.R.l.filter(v=>v!=null);return x.s.length===1 && a.length>100 && a.every(v=>v>=0&&v<=100) && CAT.P2V.lv(x.p).join('/')==='95/50/5';}''')
        assert page.evaluate('''() => {const x=S.inds.find(x=>x.t==='P2V'), a=p2vCompute(P2V.rows,x.p), b=p2vCompute(P2V.rows.slice(0,-100),x.p);return b.every((v,i)=>v.value===a[i].value) && a.some(v=>v.value!==null&&v.value<=5)&&a.some(v=>v.value>=95);}''')
        assert page.evaluate('''() => {const x=S.inds.find(x=>x.t==='P2V'), t=P2V.rows[2000].t, old=S.tf;try{S.tf='1h';const r=p2vCalc([{t0:t-2*3600e3},{t0:t-3600e3},{t0:t}],x.p);return r.stamps[0]<t && r.stamps[1]===t && r.stamps[2]===t;}finally{S.tf=old;}}''')
        assert page.evaluate('''() => {const x=S.inds.find(x=>x.t==='P2V'), old=S.sym;try{S.sym='ETHUSDT';return p2vCalc(B,x.p).l.every(v=>v===null);}finally{S.sym=old;}}''')
        assert page.evaluate('JSON.parse(localStorage.getItem("cw.p2v.daily.v1")).rows.length>5000')
        assert page.evaluate('''() => {const old=P2V.rows, at=P2V.at;try{p2vInstall([],Date.now());return p2vCalc(B,S.inds.find(x=>x.t==='P2V').p).l.every(v=>v===null);}finally{p2vInstall(old,at);}}''')
        page.evaluate('setAll()')
        if os.environ.get('CW_SCREENSHOTS'):
            page.locator('#toast .tst button').evaluate_all('xs=>xs.forEach(x=>x.click())')
            page.screenshot(path=str(ROOT/'p2v.png'))
        # Isolated mobile daily chart: P2V has a legible dedicated pane, and a
        # blocked data source must leave the entire indicator empty.
        pv=browser.new_page(viewport={'width':390,'height':844})
        pv.on('pageerror',lambda e: errors.append(str(e)))
        pv.route('https://**/*',lambda route:route.fulfill(json=fixture(route.request.url),headers={'Access-Control-Allow-Origin':'*'}))
        if hasattr(pv,'route_web_socket'): pv.route_web_socket('wss://**/*',lambda ws:None)
        pv.add_init_script('''localStorage.setItem('cw.inds', JSON.stringify([{t:'P2V'}]));localStorage.setItem('cw.tf',JSON.stringify('1d'));localStorage.setItem('cw.scale',JSON.stringify('log'));''')
        pv.goto(url)
        pv.wait_for_function("!!chart && S.inds.find(x=>x.t==='P2V')?.R.l.some(v=>v!=null)")
        pv.evaluate('chart.timeScale().setVisibleLogicalRange({from:400,to:B.length+3})')
        pv.wait_for_timeout(300)
        assert pv.locator('#paneLegends').inner_text().find('P2V Percentile')>=0
        assert pv.evaluate("""()=>{const ts=chart.timeScale(),n=B.length;return futureAxisData[0].time===B.at(-1).time+86400&&ts.timeToIndex(futureAxisData[365].time,false)===n+365&&S.inds.find(x=>x.t==='P2V').R.l.length===n}""")
        # A new actual candle replaces its calendar placeholder, but the
        # next future date is still present and indicator data stays real.
        assert pv.evaluate("""()=>{const n=B.length,time=futureRawTime(1),last=B.at(-1);tick(mkBar(time,last.open,last.high,last.low,last.close,last.volume));return B.length===n+1&&cs.data().length===n+1&&futureAxisData[0].time>B.at(-1).time&&chart.timeScale().timeToIndex(B.at(-1).time,false)===n}""")
        assert pv.evaluate("""()=>{const tf=S.tf;try{S.tf='1M';const a=new Date(futureRawTime(1)),b=new Date(futureRawTime(2)),l=B.length+.5;return ((b.getUTCMonth()-a.getUTCMonth()+12)%12===1)&&Math.abs(t2l(l2t(l))-l)<1e-8}finally{S.tf=tf}}""")

        if os.environ.get('CW_SCREENSHOTS'):pv.screenshot(path=str(ROOT/'mobile-p2v.png'))
        pv.close()
        badp=browser.new_page(viewport={'width':390,'height':844})
        badp.on('pageerror',lambda e: errors.append(str(e)))
        badp.route('https://**/*',lambda route:route.fulfill(status=503,body='Unavailable',headers={'Access-Control-Allow-Origin':'*'}) if 'coinmetrics.io' in route.request.url else route.fulfill(json=fixture(route.request.url),headers={'Access-Control-Allow-Origin':'*'}))
        if hasattr(badp,'route_web_socket'):badp.route_web_socket('wss://**/*',lambda ws:None)
        badp.add_init_script('''localStorage.setItem('cw.inds',JSON.stringify([{t:'P2V'}]));localStorage.setItem('cw.tf',JSON.stringify('1d'));''')
        badp.goto(url)
        badp.wait_for_function("!!chart && P2V.err && !P2V.pending")
        assert badp.evaluate("S.inds.find(x=>x.t==='P2V').R.l.every(v=>v===null)")
        assert 'Tagesdaten nicht erreichbar' in badp.locator('#paneLegends').inner_text()
        badp.close()
        # Remove P2V so the original mobile regression scenario remains unchanged.
        page.locator('#paneLegends .lrow').filter(has_text='P2V Percentile').locator('[data-act=del]').evaluate('b=>b.click()')
        # Mobile size and menu usability; physical iOS testing still needed.
        page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(250)
        page.locator('#toast .tst button').evaluate_all('xs=>xs.forEach(x=>x.click())')
        # Chart-first dock: all six controls fit and the original bottom bar is hidden.
        assert not page.locator('#bar').is_visible()
        assert page.locator('#tabs button').count()==6
        assert page.locator('#tabs').evaluate("""e=>Array.from(e.querySelectorAll('button')).every(b=>{const r=b.getBoundingClientRect();return r.width>=40&&r.height>=44&&r.right<=innerWidth&&r.left>=0})""")
        assert page.locator('#chartStage').evaluate('e=>e.getBoundingClientRect().height>innerHeight*.72')
        page.locator('#cwMobileSymbol').click()
        assert page.locator('#cwDialogTitle').text_content()=='Symbol suchen'
        page.locator('#cwDialogClose').click()
        page.locator('#cwMobileTf').click()
        assert page.locator('#pop .cw-fast-tf').is_visible()
        page.locator('#pop [data-tf="1w"]').last.click()
        page.wait_for_function('S.tf==="1w" && !!chart && B.length')
        assert page.locator('#cwMobileTf .tfLbl').text_content()=='1W'
        page.locator('#penBtn').click()
        assert page.locator('#dsheet').is_visible()
        if os.environ.get('CW_SCREENSHOTS'):page.screenshot(path=str(ROOT/'mobile-drawings.png'))
        page.locator('#dsheet [data-tool=trend]').click()
        assert page.locator('#tools.drawbar').is_visible() and not page.locator('#tabs').is_visible()
        assert page.locator('#tools [data-x=lock]').is_visible()
        page.locator('#tools [data-x=back]').click()
        assert page.locator('#tabs').is_visible()
        page.locator('[data-tabn=watch]').click()
        assert page.locator('#side').evaluate("e=>e.classList.contains('open')")
        assert page.locator('#cwWatchReturn').is_visible()
        page.locator('#cwDetailToggle').click()
        assert page.locator('#details').is_visible()
        page.locator('#cwDetailToggle').click()
        assert not page.locator('#details').is_visible()
        if os.environ.get('CW_SCREENSHOTS'):page.screenshot(path=str(ROOT/'mobile-watchlist.png'))
        page.locator('#cwWatchReturn').click()
        page.locator('[data-tabn=menu]').click()
        assert page.locator('.cw-hub-grid').count()==3
        if os.environ.get('CW_SCREENSHOTS'):page.screenshot(path=str(ROOT/'mobile-hub.png'))
        page.locator('#menu [data-cmd=transfer]').click()
        assert page.locator('[data-cw-action=exportDrawings]').is_visible()
        page.locator('#cwDialogClose').click()
        page.set_viewport_size({'width':320,'height':650});page.wait_for_timeout(150)
        assert page.locator('#tabs').evaluate("e=>Array.from(e.querySelectorAll('button')).every(b=>b.getBoundingClientRect().right<=innerWidth)")
        page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(150)
        page.locator('[data-tabn=menu]').click()
        page.locator('#menu [data-cmd=workspace]').click()
        page.locator('[data-cw-action=drawingBackup]').click()
        assert page.locator('[data-cw-action=exportDrawings]').is_visible()
        page.locator('#cwDialogClose').click()
        page.locator('[data-tabn=menu]').click()
        page.locator('#menu [data-cmd=workspace]').click()
        page.locator('[data-cw-layout="1"]').click()
        page.locator('#cwDialogClose').click()
        page.wait_for_function('document.querySelectorAll(".cw-mini").length===0')
        if os.environ.get('CW_SCREENSHOTS'):page.screenshot(path=str(ROOT/'mobile-dock.png'))
        page.locator('[data-tabn=menu]').click()
        page.locator('#menu [data-cmd=workspace]').click()
        page.locator('[data-cw-layout="2"]').click()
        page.locator('#cwDialogClose').click()
        page.wait_for_function('document.querySelectorAll(".cw-mini").length===1');page.wait_for_function(ready)
        assert page.locator('#chartStage').evaluate('e=>e.getBoundingClientRect().width <= innerWidth')
        # Shared mobile dock routes actions to the selected lower chart.
        lower=page.frame_locator('.cw-pane-frame').first
        page.wait_for_function('document.querySelector(".cw-pane-frame").contentDocument.documentElement.dataset.cwShared==="true"')
        assert not lower.locator('#tabs').is_visible()
        assert lower.locator('#app').evaluate('e=> Math.abs(e.getBoundingClientRect().height-innerHeight)<2')
        main_sym=page.evaluate('S.sym');main_tf=page.evaluate('S.tf');main_inds=page.evaluate('S.inds.length')
        page.locator('[data-panel-select="0"]').click()
        assert page.locator('[data-panel-select="0"]').get_attribute('aria-pressed')=='true'
        page.locator('#cwMobileSymbol').click()
        lower.locator('#cwSymbolQuery').fill('SOL')
        lower.locator('[data-cw-pick="SOLUSDT"]').click()
        page.wait_for_function('!document.querySelector(".cw-pane-expanded") && document.querySelector(".cw-pane-frame").contentWindow.eval("S.sym")==="SOLUSDT"')
        assert page.locator('#cwMobileSymbolText').text_content()=='SOL/USDT'
        assert page.evaluate('S.sym')==main_sym
        page.locator('#cwMobileTf').click()
        lower.locator('#pop [data-tf="4h"]').last.click()
        page.wait_for_function('!document.querySelector(".cw-pane-expanded") && document.querySelector(".cw-pane-frame").contentWindow.eval("S.tf")==="4h"')
        assert page.locator('#cwMobileTf .tfLbl').text_content()=='4h'
        assert page.evaluate('S.tf')==main_tf
        page.locator('#tabs [data-cmd=ind]').click()
        lower.locator('#iq').fill('RSI')
        lower.locator('[data-add="RSI"]').click()
        page.wait_for_function('!document.querySelector(".cw-pane-expanded")')
        page.locator('#tabs [data-cmd=ind]').click()
        lower.locator('.cw-active-ind').filter(has_text='RSI').last.locator('[data-action=del]').click()
        lower.locator('#add [data-close=add]').click()
        page.wait_for_function('!document.querySelector(".cw-pane-expanded")')
        assert page.evaluate('S.inds.length')==main_inds
        page.locator('#penBtn').click()
        lower.locator('#dsheet [data-tool=trend]').click()
        page.wait_for_function('!document.querySelector(".cw-pane-expanded")')
        assert page.evaluate('document.querySelector(".cw-pane-frame").contentWindow.eval("tool")==="trend" && !tool')
        page.locator('#penBtn').click()
        page.wait_for_function('!document.querySelector(".cw-pane-expanded") && !document.querySelector(".cw-pane-frame").contentWindow.eval("tool")')
        page.locator('[data-panel-select="-1"]').click()
        assert page.locator('[data-panel-select="-1"]').get_attribute('aria-pressed')=='true'
        assert page.evaluate('S.sym')==main_sym and page.evaluate('S.tf')==main_tf
        if os.environ.get('CW_SCREENSHOTS'):page.screenshot(path=str(ROOT/'mobile.png'))
        # Real touch events via Chromium's touch dispatcher, separate mobile context.
        touch=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
        touch.on('pageerror',lambda e: (errors.append(str(e)),print('TOUCH ERROR:', e, getattr(e,'stack',''),flush=True)))
        touch.route('https://**/*',lambda route:route.fulfill(json=fixture(route.request.url),headers={'Access-Control-Allow-Origin':'*'}))
        if hasattr(touch,'route_web_socket'):touch.route_web_socket('wss://**/*',lambda ws:None)
        touch.goto(url);touch.wait_for_function('!!chart && B.length')
        cdp=touch.context.new_cdp_session(touch)
        def drag(selector,dx,dy,cancel=False):
            print('TOUCH DRAG:',selector,dx,dy,cancel,flush=True)
            loc=touch.locator(selector);loc.wait_for(state='visible')
            r=loc.bounding_box();x=r['x']+r['width']/2;y=r['y']+r['height']/2
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
            for step in range(1,9):
                cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+dx*step/8,'y':y+dy*step/8}]})
                touch.wait_for_timeout(20)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchCancel' if cancel else 'touchEnd','touchPoints':[]})
            touch.wait_for_timeout(260)
        def dismiss_dialog(id):
            drag('#'+id+' .cw-swipe-grip',0,136)
            touch.locator('#'+id).wait_for(state='hidden')
        touch.locator('[data-tabn=menu]').tap()
        drag('#menu .cw-swipe-grip',0,25)
        assert touch.locator('#menu').is_visible()
        assert touch.locator('#menu .sheet').evaluate("e=>!e.classList.contains('cw-swipe-settling') && getComputedStyle(e).transform==='none'")
        drag('#menu .cw-swipe-grip',92,5)
        assert touch.locator('#menu').is_visible()
        drag('#menu .cw-swipe-grip',0,130,cancel=True)
        assert touch.locator('#menu').is_visible()
        # Scroll from content, not the top grip. No dismissal.
        body=touch.locator('#menuBody')
        assert body.evaluate('e=>e.scrollHeight>e.clientHeight')
        drag('#menuBody',0,-110)
        assert touch.locator('#menu').is_visible() and body.evaluate('e=>e.scrollTop>0')
        dismiss_dialog('menu')
        touch.locator('#cwMobileSymbol').tap();dismiss_dialog('cwDialog')
        touch.locator('#cwMobileTf').tap();dismiss_dialog('pop')
        touch.locator('#penBtn').tap();dismiss_dialog('dsheet')
        assert touch.locator('#penBtn').get_attribute('aria-pressed')=='false'
        touch.locator('#tabs [data-cmd=ind]').tap();dismiss_dialog('add')
        touch.locator('#tabs [data-tabn=watch]').tap();touch.wait_for_timeout(300)
        touch.locator('#q').tap()
        assert touch.locator('#q').evaluate('e=>document.activeElement===e')
        drag('#side > .cw-swipe-grip',0,136)
        assert not touch.locator('#side').evaluate("e=>e.classList.contains('open')")
        for f,id in [('openCfg()','cfg'),('openAlerts()','alr'),('openMarkets()','mk'),('openTree()','dtree')]:
            touch.evaluate(f);dismiss_dialog(id)
        touch.evaluate("document.getElementById('cyc').hidden=false");dismiss_dialog('cyc')
        # Cancellation in a settings dialog restores values instead of silently committing them.
        touch.evaluate("openSettings(S.inds.find(x=>x.t==='EMA'))")
        touch.locator('#sp_n').fill('33');touch.locator('#sp_n').dispatch_event('change')
        assert touch.evaluate("S.inds.find(x=>x.t==='EMA').p.n")==33
        dismiss_dialog('set')
        assert touch.evaluate("S.inds.find(x=>x.t==='EMA').p.n")==20
        touch.evaluate("S.draw[S.sym]=[{id:123,k:'hline',pts:[{t:0,p:63000}],c:'#2962ff',w:2}];openDSet(S.draw[S.sym][0]);S.draw[S.sym][0].pts[0].p=64000")
        dismiss_dialog('dset')
        assert touch.evaluate('S.draw[S.sym][0].pts[0].p')==63000
        touch.evaluate("S.draw[S.sym].push({id:124,k:'text',pts:[{t:B.at(-1).t0,p:63000}],c:'#2962ff',w:2});openText(S.draw[S.sym][1],null,true)")
        touch.wait_for_timeout(100);dismiss_dialog('txt')
        assert touch.evaluate('!S.draw[S.sym].some(x=>x.id===124)')
        # Chart-area gestures cannot open or dismiss any dialog.
        drag('#chart',0,75)
        assert touch.locator('.dlg:visible').count()==0
        touch.close()
        assert not errors,errors
        print('PASS: desktop/mobile viewport; main chart, 4/2/1 chart layout, aux timeframe/EMA/symbol, compare scale, saved workspace, watchlist/groups, data window, collapse, config persistence; drawing export/import, log channel and oscillator; P2V daily percentile and no look-ahead; compact mobile dock, drawing mode, watchlist, hub; touch swipe dismiss, rebound, cancel, scrolling and settings rollback; no page errors.')
        # Full template lifecycle in an isolated mobile browser context, seeded
        # with existing data (including a second symbol and a saved viewport).
        tp=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,accept_downloads=True)
        tp.on('pageerror',lambda e: errors.append(str(e)))
        tp.route('https://**/*',lambda route: route.fulfill(json=fixture(route.request.url),headers={'Access-Control-Allow-Origin':'*'}))
        if hasattr(tp,'route_web_socket'): tp.route_web_socket('wss://**/*',lambda ws: None)
        tp.add_init_script("""if(!localStorage.getItem('template-test-seeded')){
          localStorage.setItem('template-test-seeded','1');
          localStorage.setItem('cw.draw',JSON.stringify({BTCUSDT:[{id:98,k:'hline',pts:[{t:0,p:63000}],c:'#2962ff',w:2}],ETHUSDT:[{id:99,k:'hline',pts:[{t:0,p:2500}],c:'#ff0000',w:2}]}));
          localStorage.setItem('cw.lowerPanesCollapsed','true');
          localStorage.setItem('cw.coll','true');
          localStorage.setItem('cw.inds',JSON.stringify([{t:'EMA',p:{n:20},c:{l:'#2962ff'},w:2,hide:false,off:{}}]));
          localStorage.setItem('cw.chartTemplatesV1',JSON.stringify({active:'existing-1',list:[{id:'standard',name:'Standard'},{id:'existing-1',name:'Bestehend'}]}));
          localStorage.setItem('cw.chartTemplate.existing-1',JSON.stringify({sym:'BTCUSDT',tf:'1h',inds:[],draw:{BTCUSDT:[{id:200,k:'hline',pts:[{t:0,p:62000}],c:'#2962ff'}]}}));
          localStorage.setItem('cw.watch',JSON.stringify(['BTCUSDT','ETHUSDT']));

        }""")
        def ready(previous=None):
            if previous is not None:
                tp.wait_for_function('old=>typeof CT!=="undefined" && CT.active!==old',arg=previous)
            try: tp.wait_for_function('typeof B!=="undefined" && B.length===1000 && !!chart && viewReady')
            except Exception:
                print('HALVING READY DIAGNOSTICS',tp.evaluate("({length:B.length,tf:S.tf,viewReady,loadingMore,noMore,status:document.querySelector('#status')?.textContent,range:chart?.timeScale().getVisibleLogicalRange()})"),errors,flush=True)
                raise
        def menu(): tp.locator('#cwTemplateBtn').tap()
        tp.goto(url);ready()
        assert tp.evaluate("CT.active==='existing-1' && S.draw.BTCUSDT[0].id===200 && CT.registry().version===2")
        tp.reload();ready();assert tp.evaluate("CT.active==='existing-1'")
        # New preset is provisioned without touching the old selected template.
        preset='bitcoin-halving-p2v-v1'
        state=tp.evaluate("JSON.parse(localStorage.getItem('cw.chartTemplate.bitcoin-halving-p2v-v1'))")
        assert state['sym']=='BTCUSDT' and state['tf']=='1w' and state['scale']=='log'
        assert [x['t'] for x in state['inds']]==['P2V']
        lines=state['draw']['BTCUSDT']
        assert len(lines)==20 and len({l['id'] for l in lines})==20 and all(l['lock'] is True for l in lines)
        for i,date in enumerate(['2012-11-28','2016-07-09','2020-05-11','2024-04-20','2028-04-13']):
            start=datetime.fromisoformat(date).replace(tzinfo=timezone.utc)
            for j,delta in enumerate([0,150,500,550]):
                l=lines[i*4+j]
                assert l['k']=='vline' and l['pts'][0]['t']==int((start+timedelta(days=delta)).timestamp()*1000)
                assert l['c']==('#089981' if delta==0 else '#f23645')
                assert l['text']==('Halving' if delta==0 else f'{delta} Tage nach Halving')+(' (geschätzt)' if i==4 else '')
        # Upgrade an already repaired .7 installation, preserving custom
        # drawings and all state except the matching per-drawing lock flags.
        tp.evaluate("""()=>{const key='cw.chartTemplate.bitcoin-halving-p2v-v1',s=JSON.parse(localStorage.getItem(key));s.draw.BTCUSDT.forEach(d=>delete d.lock);s.draw.BTCUSDT.push({id:900,k:'hline',pts:[{t:0,p:12345}],lock:false});s.chartViews={'BTCUSDT|1w':{anchor:0,from:-20,to:8}};localStorage.setItem(key,JSON.stringify(s));localStorage.removeItem('cw.halvingTemplateLockedV3')}""")
        before=tp.evaluate("JSON.parse(localStorage.getItem('cw.chartTemplate.bitcoin-halving-p2v-v1'))")
        tp.reload();ready()
        after=tp.evaluate("JSON.parse(localStorage.getItem('cw.chartTemplate.bitcoin-halving-p2v-v1'))")
        for d in before['draw']['BTCUSDT'][:20]: d['lock']=True
        assert after==before
        assert tp.evaluate("!S.draw.BTCUSDT[0].lock")
        tp.evaluate("""()=>{const key='cw.chartTemplate.bitcoin-halving-p2v-v1',s=JSON.parse(localStorage.getItem(key));s.draw.BTCUSDT.pop();localStorage.setItem(key,JSON.stringify(s))}""")
        # Reproduce an existing installation with a missing line and stale zoom.
        tp.evaluate("""()=>{const key='cw.chartTemplate.bitcoin-halving-p2v-v1',s=JSON.parse(localStorage.getItem(key));s.draw.BTCUSDT.splice(2,1);s.draw.BTCUSDT[0].text='Halving (bearbeitet)';s.chartViews={'BTCUSDT|1w':{anchor:0,from:-20,to:8}};localStorage.setItem(key,JSON.stringify(s));localStorage.removeItem('cw.halvingTemplateRepairedV2')}""")
        tp.reload();ready()
        assert tp.evaluate("""()=>{const s=JSON.parse(localStorage.getItem('cw.chartTemplate.bitcoin-halving-p2v-v1'));return s.draw.BTCUSDT.length===20&&s.draw.BTCUSDT[0].text==='Halving (bearbeitet)'&&!s.chartViews['BTCUSDT|1w']}""")
        menu();assert tp.locator('.cw-template-row').get_by_text('Halving-Top',exact=True).is_visible()
        tp.locator(f'[data-ct-open="{preset}"]').tap();ready('existing-1')
        assert tp.evaluate("S.tf==='1w' && S.inds[0].t==='P2V' && S.draw.BTCUSDT.length===20 && !lowerPanesCollapsed")
        assert tp.evaluate("chart.timeScale().getVisibleLogicalRange().to>B.length+100")
        # A finite zero was previously treated as success, although every
        # fractional logical index mapped to the left edge. Verify geometry,
        # ordering, uniqueness and that each real line and label is in view.
        tp.wait_for_function("""()=>{const lines=S.draw.BTCUSDT.slice().sort((a,b)=>a.pts[0].t-b.pts[0].t),xs=lines.map(d=>X(d.pts[0].t));return xs.every((x,i)=>Number.isFinite(x)&&x>0&&x<paneSize().w&&(i===0||x-xs[i-1]>0.5))}""")
        assert tp.evaluate("""()=>S.draw.BTCUSDT.every(d=>{const g=shape(d,paneSize().w,paneSize().h);return g.segs.length===1&&g.texts.length===1&&Math.abs(g.segs[0].x1-X(d.pts[0].t))<0.01})""")
        assert tp.evaluate("chart.priceScale('right').options().autoScale")
        assert tp.evaluate("""()=>{const ts=chart.timeScale(),target=HALVING_ESTIMATE+550*864e5,near=futureAxisData.find(x=>x.time*1000>=target);return !!near&&Number.isFinite(ts.timeToCoordinate(near.time))&&ts.getVisibleRange().to*1000>=target&&cs.data().length===B.length}""")
        assert tp.evaluate("S.draw.BTCUSDT.every(d=>d.lock===true) && !S.lockDraw")
        # A selected locked line must not start a mouse or touch drag.
        assert tp.evaluate("""()=>{const y=paneSize().h*.55,d=S.draw.BTCUSDT.find(d=>{const x=X(d.pts[0].t);return hitTest(x,y,false)?.d.id===d.id&&hitTest(x,y,true)?.d.id===d.id});if(!d)return false;const r=chart.panes()[0].getHTMLElement().getBoundingClientRect(),x=X(d.pts[0].t);selectDraw(d.id);const old=JSON.stringify(d.pts);for(const type of ['mouse','touch']){const event=new PointerEvent('pointerdown',{clientX:r.left+x,clientY:r.top+y,pointerType:type,pointerId:77,button:0,bubbles:true});if(hitTest(x,y,type==='touch')?.d.id!==d.id)return false;onDown(event);if(drag!==null)return false;onMove(new PointerEvent('pointermove',{clientX:r.left+x+35,clientY:r.top+y,pointerType:type,pointerId:77,buttons:1}));onUp(new PointerEvent('pointerup',{clientX:r.left+x+35,clientY:r.top+y,pointerType:type,pointerId:77}));}selectDraw(null);return JSON.stringify(d.pts)===old}""")

        if os.environ.get('CW_SCREENSHOTS'):tp.screenshot(path=str(ROOT/'mobile-halving-top.png'))
        tp.reload();ready();assert tp.evaluate("CT.active==='bitcoin-halving-p2v-v1' && S.draw.BTCUSDT.length===20")
        # Manual unlocking remains possible and must survive a restart.
        tp.evaluate("S.draw.BTCUSDT[0].lock=false;saveDraw()")
        tp.reload();ready();assert tp.evaluate("S.draw.BTCUSDT[0].lock===false && S.draw.BTCUSDT.slice(1).every(d=>d.lock)")
        tp.evaluate("S.draw.BTCUSDT[0].lock=true;saveDraw()")
        menu();tp.locator('[data-ct-open=existing-1]').tap();ready(preset)
        assert tp.evaluate("S.draw.BTCUSDT[0].id===200")
        menu();tp.once('dialog',lambda d:d.accept());tp.locator(f'[data-ct-delete="{preset}"]').tap()
        tp.reload();ready()
        assert tp.evaluate("!CT.registry().list.some(x=>x.id==='bitcoin-halving-p2v-v1')")
        print('PASS: Halving preset provisioning, UTC offsets, P2V, future range, local persistence, no overwrite or resurrection.',flush=True)
        menu();assert tp.locator('#cwTemplateFile').count()==0
        assert tp.locator('.cw-template-row').get_by_text('Meine Vorlage',exact=True).is_visible()
        assert tp.locator('.cw-template-row').get_by_text('Standard',exact=True).count()==0
        tp.locator('[data-ct-open=standard]').tap();ready('existing-1')
        assert tp.evaluate("CT.active==='standard' && S.draw.ETHUSDT[0].id===99 && S.coll && lowerPanesCollapsed && S.inds[0].t==='EMA'")
        tp.evaluate("chart.timeScale().setVisibleLogicalRange({from:900,to:960});saveView()")
        menu();assert tp.locator('.cw-template-current strong').inner_text()=='Meine Vorlage'
        tp.once('dialog',lambda d:d.accept('Bitcoin Analyse'));tp.locator('[data-ct-rename=standard]').tap()
        assert tp.locator('.cw-template-current strong').inner_text()=='Bitcoin Analyse'
        tp.evaluate("S.draw.ETHUSDT[0].pts[0].p=2550")
        tp.locator('[data-ct-save]').tap()
        assert tp.locator('#cwTemplateSaved').inner_text()=='Gespeichert ✓'
        assert tp.evaluate("JSON.parse(localStorage.getItem('cw.draw')).ETHUSDT[0].pts[0].p===2550")
        tp.locator('[data-cw-form=newTemplate] input').fill('Leere Analyse')
        tp.locator('[data-cw-form=newTemplate] button').tap();ready('standard')
        assert tp.evaluate("CT.active!=='standard' && S.inds.length===0 && Object.values(S.draw).every(a=>a.length===0) && !lowerPanesCollapsed")
        first=tp.evaluate('CT.active')
        tp.evaluate("S.draw.BTCUSDT=[{id:101,k:'hline',pts:[{t:0,p:64000}],c:'#2962ff',w:2}];S.inds=[mkInd('RSI')];S.cfg.up='#123456'")
        menu();tp.locator('[data-ct-save]').tap()
        assert tp.locator('#cwTemplateSaved').inner_text()=='Gespeichert ✓'
        tp.reload();ready()
        assert tp.evaluate("S.draw.BTCUSDT[0].id===101 && S.inds[0].t==='RSI' && S.cfg.up==='#123456'")
        menu();tp.once('dialog',lambda d:d.accept('Kopie'));tp.locator('[data-ct-copy]').tap();ready(first)
        copy_id=tp.evaluate('CT.active')
        assert copy_id!=first and tp.evaluate("S.draw.BTCUSDT[0].id===101 && S.inds[0].t==='RSI'")
        tp.evaluate("S.draw.BTCUSDT[0].pts[0].p=65000;saveDraw()")
        menu();tp.once('dialog',lambda d:d.accept('Kopie umbenannt'));tp.locator(f'[data-ct-rename="{copy_id}"]').tap()
        assert tp.locator('.cw-template-row[data-active=true] strong').inner_text()=='Kopie umbenannt'
        with tp.expect_download() as dl: tp.locator('[data-ct-export]').tap()
        payload=Path(dl.value.path()).read_bytes()
        assert json.loads(payload)['state']['draw']['BTCUSDT'][0]['pts'][0]['p']==65000
        assert tp.locator('#cwTemplateFile').count()==0
        tp.once('dialog',lambda d:d.dismiss());tp.locator(f'[data-ct-delete="{copy_id}"]').tap()
        assert tp.evaluate('CT.active')==copy_id
        tp.once('dialog',lambda d:d.accept());tp.locator(f'[data-ct-delete="{copy_id}"]').tap();ready(copy_id)
        assert tp.evaluate("CT.active==='standard' && S.draw.BTCUSDT[0].id===98 && S.draw.ETHUSDT[0].id===99 && S.coll && lowerPanesCollapsed")
        assert tp.evaluate("S.draw.ETHUSDT[0].pts[0].p===2550")
        assert tp.evaluate("Math.abs(chart.timeScale().getVisibleLogicalRange().from-900)<2")
        menu();tp.locator(f'[data-ct-open="{first}"]').tap();ready('standard')
        assert tp.evaluate("CT.active!=='standard' && S.draw.BTCUSDT[0].pts[0].p===64000")
        assert tp.evaluate("JSON.parse(localStorage.getItem('cw.draw')).BTCUSDT[0].id===98")
        menu();tp.once('dialog',lambda d:d.accept());tp.locator('[data-ct-delete=standard]').tap()
        assert tp.locator('[data-ct-open=standard]').count()==0
        tp.reload();ready()
        assert tp.evaluate("CT.active===JSON.parse(localStorage.getItem('cw.chartTemplatesV1')).active && !CT.registry().list.some(x=>x.id==='standard') && localStorage.getItem('cw.draw')===null && S.draw.BTCUSDT[0].id===101")
        assert tp.evaluate("S.watch.includes('ETHUSDT')")
        menu();tp.once('dialog',lambda d:d.accept());tp.locator('[data-ct-delete=existing-1]').tap()
        assert tp.locator('[data-ct-delete]').count()==0
        assert not errors,errors
        tp.close()
        print('PASS: V1 template migration with last-selected profile, ordinary first template, explicit save, save as, automatic save, rename, export without import, confirm/cancel deletion, no resurrected template, zoom and multi-symbol drawing preservation.')
        browser.close()
    server.shutdown()
if __name__=='__main__': run()
