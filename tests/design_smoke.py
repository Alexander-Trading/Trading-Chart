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
        errors=[]
        cases=[(pw.chromium,1440,900),(pw.chromium,430,932),(pw.chromium,390,844),(pw.chromium,320,650)]
        if os.environ.get('CW_WEBKIT')=='1':cases.append((pw.webkit,390,844))
        for engine,width,height in cases:
            browser=engine.launch(**({'executable_path':os.environ.get('CHROMIUM'),'args':['--no-sandbox']} if engine==pw.chromium else {}))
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
                assert page.locator('#chartStage').evaluate('e=>e.getBoundingClientRect().height>innerHeight*.85')
                assert page.locator('#chartStage').evaluate('e=>e.getBoundingClientRect().top<=1')
                assert page.locator('#top').evaluate('e=>getComputedStyle(e).position==="absolute" && getComputedStyle(e).pointerEvents==="none"')
                assert page.locator('#legend').evaluate("e=>e.getBoundingClientRect().top>=document.querySelector('#top').getBoundingClientRect().bottom")
                if width==390:
                    # Simulate both iOS standalone shells. System blur is native,
                    # so assert the fixed opaque colour edge and viewport geometry.
                    assert page.locator('meta[name=apple-mobile-web-app-status-bar-style]').count()==0
                    page.evaluate("""()=>{const r=document.documentElement;r.classList.add('sa');r.style.setProperty('--st','0px');r.style.setProperty('--appH',innerHeight+'px')}""")
                    assert page.locator('#iosEdge').evaluate("""e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.top===0 && r.width===innerWidth && r.height>=4 && s.position==='fixed' && s.backgroundColor===tc('--bg') && s.backdropFilter==='none'}""")
                    assert page.locator('#chartStage').evaluate('e=>Math.abs(e.getBoundingClientRect().top-4)<1 && e.getBoundingClientRect().height>innerHeight*.85')
                    assert page.locator('#top').evaluate('e=>Math.abs(e.getBoundingClientRect().top-4)<1')
                    assert page.locator('#tabs').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight+1')
                    # Old translucent shell uses a smaller safety gap.
                    page.evaluate("""()=>{const r=document.documentElement;r.classList.add('sa','sa-legacy');r.style.setProperty('--st','62px');r.style.setProperty('--appH',innerHeight+'px')}""")
                    assert page.locator('#chartStage').evaluate('e=>Math.abs(e.getBoundingClientRect().top-72)<1')
                    assert page.locator('#top').evaluate('e=>Math.abs(e.getBoundingClientRect().top-72)<1')
                    assert page.locator('#legend').evaluate("e=>e.getBoundingClientRect().top>=document.querySelector('#top').getBoundingClientRect().bottom")
                    assert page.locator('#chartStage').evaluate('e=>e.getBoundingClientRect().height>innerHeight*.75')
                    page.evaluate("""()=>{const r=document.documentElement;r.classList.remove('sa','sa-legacy');r.style.removeProperty('--st');r.style.removeProperty('--appH')}""")
                assert page.locator('#tabs').evaluate("""e=>Array.from(e.querySelectorAll('button')).every(b=>{
                    const r=b.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.right<=innerWidth&&r.left>=0
                })""")
                assert page.locator('#top [data-cmd=cfg]').evaluate('e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.right<=innerWidth}')
                assert page.locator('#top [data-cmd=cfg]').evaluate("e=>parseFloat(getComputedStyle(e,'::before').top)===10")
                assert page.locator('#symName').is_visible() and page.locator('#symPx').is_visible()
                assert page.locator('#symPx').evaluate("e=>getComputedStyle(e).fontSize==='13px' && getComputedStyle(e).fontWeight==='400'")
                assert page.locator('#symChg').evaluate("e=>getComputedStyle(e).fontSize==='12px' && getComputedStyle(e).fontWeight==='400'")
                assert page.locator('#top #symBtn').evaluate("e=>getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)' && getComputedStyle(e).textShadow==='none' && getComputedStyle(e).backdropFilter==='none'")
                assert page.locator('#star svg').evaluate("e=>e.getBoundingClientRect().width===14")
                assert page.locator('#tabs').evaluate("e=>e.getBoundingClientRect().height<=48")
                assert page.locator('#tabs button small:visible').count()==0
                assert page.locator('#legend .cw-legend-instrument').is_hidden() and page.locator('#chartSource').is_hidden()
                assert page.locator('#tabs .cw-dock-market').is_visible() and page.locator('#tabs .cw-dock-tools').is_visible()
                assert page.locator('#cwDockLogo').is_visible()
                assert page.locator('#cwMobileSymbol').evaluate("""e=>{const a=e.querySelector('#cwDockLogo').getBoundingClientRect(),b=e.querySelector('#cwMobileSymbolText').getBoundingClientRect();return Math.abs(a.top+a.height/2-b.top-b.height/2)<2}""")
                assert page.locator('#tabs .cw-dock-market').evaluate("e=>e.getBoundingClientRect().right<=document.querySelector('#tabs .cw-dock-tools').getBoundingClientRect().left")
                assert page.locator('#tabs .cw-dock-tools').evaluate("e=>e.scrollWidth<=e.clientWidth+1")
            else:
                assert page.locator('#symName').is_visible() and page.locator('#legend .cw-legend-instrument').is_visible()

            if os.environ.get('CW_SCREENSHOTS'):
                page.screenshot(path=str(ROOT/f"{'mobile' if mobile else 'desktop'}-design-{width}.png"))
                if mobile: page.screenshot(path=str(ROOT/f'mobile-compact-{engine.name}-{width}.png'))
            if mobile:
                # Fresh drawing and indicator libraries: searchable cards, independent favorites,
                # selection and close controls remain functional.
                page.locator('#penBtn').click()
                assert page.locator('#dsheet').is_visible()
                assert page.locator('#cwDrawExpand').get_attribute('aria-expanded')=='false'
                grip=page.locator('#dsheet .cw-swipe-grip').bounding_box()
                page.mouse.move(grip['x']+grip['width']/2,grip['y']+grip['height']/2)
                page.mouse.down()
                page.mouse.move(grip['x']+grip['width']/2,grip['y']+grip['height']/2-95,steps=12)
                page.mouse.up()
                page.wait_for_function("$('cwDrawExpand').getAttribute('aria-expanded')==='true'")
                page.locator('#cwDrawExpand').click()
                assert page.locator('#cwDrawExpand').get_attribute('aria-expanded')=='false'
                page.locator('#dq').fill('Trendlinie')
                assert page.locator('#dsheet [data-tool=trend]').count()==1
                assert page.locator('#dsheet .dt-main').first.evaluate('e=>e.getBoundingClientRect().height>=44')
                fav=page.locator('#dsheet [data-dfav=trend]')
                before=fav.get_attribute('aria-pressed');fav.click();assert fav.get_attribute('aria-pressed')!=before
                assert page.locator('#dsheet').is_visible()
                page.locator('#dsheet [data-close-sheet]').click()
                page.locator('#tabs [data-tabn=menu]').click()
                assert page.locator('#menu .cw-hub-grid button').count()>=10
                page.locator('#menu [data-close=menu]').click()
                page.evaluate('openAdd()')
                page.locator('#iq').fill('P2V')
                assert page.locator('#add [data-add=P2V]').count()==1
                assert page.locator('#add [data-add=P2V]').evaluate('e=>e.getBoundingClientRect().height>=44')
                page.locator('#add [data-close=add]').click()
                page.locator('#tabs [data-tabn=watch]').click()
                page.wait_for_function("document.querySelector('#side').classList.contains('open') && document.querySelector('#list .it') && Number.isFinite(PX.BTCUSDT?.c)")
                assert page.locator('#list .it .cw-watch-name').first.is_visible()
                assert page.evaluate('Array.from(document.querySelectorAll("#list [data-s]")).every(e=>S.watch.includes(e.dataset.s))')
                assert 'Höchster Umsatz' not in page.locator('#list').inner_text()
                assert page.locator('#cwWatchCurrentLogo').is_visible()
                btc=page.locator('#list .it[data-s=BTCUSDT]')
                page.wait_for_function("dayRefs.get('BTCUSDT')?.day===utcDay() && document.querySelector('#list [data-s=BTCUSDT] .c').textContent.includes('1,60')")
                assert page.locator('#cwWatchChange').inner_text().endswith('heute')
                assert '+1,60 %' in btc.locator('.c').inner_text()
                assert '++' not in btc.locator('.c').inner_text()
                assert page.locator('#cwWatchChange').inner_text().startswith('+1,60 %')
                assert page.evaluate("Math.abs(marketChange('BTCUSDT').pct-1.6)<1e-8")
                page.wait_for_function("dayRefs.has('ETHUSDT')")
                assert page.evaluate("marketChange('ETHUSDT').pct<0")
                assert page.locator('#cwWatchSpark').is_visible()
                assert page.locator('#cwWatchSpark').evaluate("e=>Array.from(e.getContext('2d').getImageData(0,0,e.width,e.height).data).some((v,i)=>i%4===3&&v>0)")
                assert page.locator('#cwWatchEdit').is_hidden()
                assert btc.locator('.s').is_hidden()
                page.locator('#cwWatchOptions').click()
                assert page.locator('#cwWatchEdit').is_visible() and btc.locator('.s').is_visible()
                assert page.locator('#cwWatchOptions').get_attribute('aria-expanded')=='true'
                page.locator('#cwWatchOptions').click()
                assert page.locator('#cwWatchEdit').is_hidden()
                page.locator('#cwChangeMode').select_option('24h')
                assert '+2,04 %' in btc.locator('.c').inner_text()
                assert page.locator('#cwWatchChange').inner_text().endswith('24 h')
                assert page.evaluate("store.get('changeMode')")== '24h'
                if width==390:
                    page.reload();page.wait_for_function('!!chart && B.length')
                    page.locator('#tabs [data-tabn=watch]').click()
                    assert page.locator('#cwChangeMode').input_value()=='24h'
                    page.wait_for_function("document.querySelector('#list [data-s=BTCUSDT] .c')?.textContent.includes('2,04')")
                page.locator('#cwChangeMode').select_option('day')
                page.wait_for_function("document.querySelector('#list [data-s=BTCUSDT] .c')?.textContent.includes('1,60')")
                assert '+1,60 %' in btc.locator('.c').inner_text()
                assert page.evaluate("store.get('changeMode')")== 'day'
                assert page.evaluate("marketChange('UNKNOWN',123).pct===null")
                assert page.evaluate("(()=>{const old=Date.now;try{Date.now=()=>old()+86400000;return marketChange('BTCUSDT').pct===null}finally{Date.now=old}})()")
                page.locator('#q').fill('ETH')
                assert page.locator('#quotes').is_visible()
                page.locator('#list [data-s=ETHUSDT]').wait_for(state='visible')
                page.wait_for_function('ALL!==null')
                page.locator('#q').fill('')
                assert page.evaluate('Array.from(document.querySelectorAll("#list [data-s]")).map(e=>e.dataset.s).sort().join()===S.watch.slice().sort().join()')
                assert 'Höchster Umsatz' not in page.locator('#list').inner_text()

                # Optional larger rows, then reclaim compact density.
                opened_density = not page.locator('#cwWatchDensity').is_visible()
                if opened_density:
                    page.locator('#cwWatchOptions').click()
                page.locator('#cwWatchDensity').click()
                assert page.locator('#side').evaluate("e=>e.classList.contains('cw-watch-detailed')")
                page.locator('#cwWatchDensity').click()
                if opened_density: page.locator('#cwWatchOptions').click()
                assert page.locator('#list .it').evaluate_all("xs=>xs.every(e=>{const r=e.getBoundingClientRect();return r.width<=innerWidth && r.height>=64 && e.scrollWidth<=e.clientWidth+1})")
                if os.environ.get('CW_SCREENSHOTS'):
                    page.screenshot(path=str(ROOT/f"mobile-watchlist-black-{engine.name}-{width}.png"))
                page.locator('#cwWatchReturn').click()
                page.locator('#cwMobileSymbol').click()
                assert page.locator('[data-market-tab=Alle]').get_attribute('aria-pressed')=='true'
                assert page.locator('#cwSymbolQuery').evaluate("e=>document.activeElement!==e")
                page.wait_for_function("document.querySelector('#cwSymbolResults [data-cw-pick=BTCUSDT] [data-cw-market-change]')?.textContent.includes('1,60')")
                btc=page.locator('#cwSymbolResults [data-cw-pick=BTCUSDT]')
                assert 'Bitcoin' in btc.inner_text()
                assert '63.000' in btc.locator('[data-cw-market-price]').inner_text()
                assert page.locator('#cwSymbolResults [data-cw-pick]').first.get_attribute('data-cw-pick')==page.evaluate('S.watch[0]')
                assert page.locator('#cwDialog .cw-sheet').evaluate('e=>e.getBoundingClientRect().height>innerHeight*.9')
                assert page.locator('#cwSymbolResults').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
                assert page.locator('#cwSymbolResults .dot').first.evaluate('e=>{const r=e.getBoundingClientRect();return r.width===r.height&&r.width>=39&&parseFloat(getComputedStyle(e).borderRadius)===12}')
                assert page.locator('#cwSymbolResults .cw-market-star').first.is_hidden()
                page.locator('#cwMarketEdit').click()
                assert page.locator('#cwSymbolResults .cw-market-star').first.is_visible()
                assert page.locator('#cwMarketEdit').get_attribute('aria-pressed')=='true'
                page.locator('#cwMarketEdit').click()
                assert page.locator('#cwSymbolResults .cw-market-star').first.is_hidden()

                if os.environ.get('CW_SCREENSHOTS'):
                    page.screenshot(path=str(ROOT/f"mobile-market-explorer-{engine.name}-{width}.png"))
                page.locator('#cwSymbolQuery').fill('Ethereum')
                assert page.locator('#cwSymbolResults [data-cw-pick=ETHUSDT]').is_visible()
                assert page.locator('#cwSymbolResults [data-cw-pick=BTCUSDT]').count()==0
                page.locator('#cwSymbolQuery').fill('SAP')
                assert page.locator('#cwSymbolResults [data-cw-pick=XETRADE0007164600]').is_visible()
                assert page.locator('#cwSymbolResults [data-cw-pick=XETRADE0007164600] [data-cw-market-price]').inner_text()=='–'
                page.locator('#cwSymbolResults [data-cw-pick=XETRADE0007164600]').click()
                assert page.locator('[data-market-tab=DAX]').get_attribute('aria-pressed')=='true'
                assert page.locator('#cwEquityControls').is_visible()
                page.locator('#cwDialogClose').click()
                assert page.evaluate("S.sym==='BTCUSDT' && !!chart && !chart.options().rightPriceScale.borderVisible")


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
            assert page.evaluate("document.documentElement.dataset.studio")=='pro'
            assert page.locator('[data-studio-mode]').count()==0
            # A user upgrading with the old Classic preference is migrated,
            # while their persisted drawings and all other settings survive.
            page.evaluate("store.set('studioMode','classic')")
            page.locator('#cfg .ok[data-close=cfg]').click()
            page.reload();page.wait_for_function('!!chart && B.length')
            assert page.evaluate("document.documentElement.dataset.studio==='pro' && store.get('studioMode')==='pro' && curDraws().length===3")
            page.locator('#top [data-cmd=cfg]').click()
            assert page.locator('[data-studio-mode]').count()==0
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
            if width==390:
                # Run the real startup path for a fresh iOS PWA with a 62px
                # system-owned status bar outside the layout viewport.
                page.add_init_script("""Object.defineProperty(navigator,'standalone',{value:true});Object.defineProperty(navigator,'userAgent',{value:'iPhone'});Object.defineProperty(screen,'height',{value:906});Object.defineProperty(screen,'width',{value:390});""")
                page.reload();page.wait_for_function('!!chart && B.length')
                assert page.evaluate("document.documentElement.classList.contains('sa') && parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--appH'))===innerHeight")
                assert page.locator('#top').evaluate('e=>Math.abs(e.getBoundingClientRect().top-4)<1')
                assert page.locator('#tabs').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight+1')
                assert page.locator('#iosEdge').evaluate("e=>getComputedStyle(e).backgroundColor===tc('--bg')")
                # Reproduce the user's 402×874 physical display: legacy PWA
                # reports 812px innerHeight, despite rendering into all 874px.
                legacy=browser.new_page(viewport={'width':402,'height':874},has_touch=True,is_mobile=True)
                legacy.on('pageerror',lambda e: errors.append(str(e)))
                legacy.route('https://**/*',lambda r:r.fulfill(json=fixture(r.request.url),headers={'Access-Control-Allow-Origin':'*'}))
                legacy.route_web_socket('wss://**/*',lambda ws:None)
                legacy.add_init_script("""Object.defineProperty(navigator,'standalone',{value:true});Object.defineProperty(navigator,'userAgent',{value:'iPhone'});Object.defineProperty(screen,'height',{value:874});Object.defineProperty(screen,'width',{value:402});Object.defineProperty(window,'innerHeight',{value:812,configurable:true});document.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.setProperty('--st','62px');document.documentElement.style.setProperty('--sb','34px')},{once:true});""")
                legacy.goto(url);legacy.wait_for_function('!!chart && B.length')
                assert legacy.evaluate("document.documentElement.classList.contains('sa-legacy') && parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--appH'))===874")
                assert legacy.locator('#chartStage').evaluate('e=>Math.abs(e.getBoundingClientRect().top-72)<1')
                assert legacy.locator('#top').evaluate('e=>Math.abs(e.getBoundingClientRect().top-72)<1')
                assert legacy.locator('#app').evaluate('e=>Math.abs(e.getBoundingClientRect().bottom-874)<1')
                assert legacy.locator('#tabs').evaluate('e=>Math.abs(e.getBoundingClientRect().bottom-840)<1')
                if os.environ.get('CW_SCREENSHOTS'):
                    legacy.screenshot(path=str(ROOT/f'mobile-compact-legacy-{engine.name}.png'))
                # Keyboard-sized viewport reduction must not stretch to full screen.
                legacy.evaluate("Object.defineProperty(window,'innerHeight',{value:500,configurable:true});dispatchEvent(new Event('resize'))")
                assert legacy.evaluate("!document.documentElement.classList.contains('sa-legacy') && parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--appH'))===500")
                legacy.close()
            page.close()
            browser.close()
        assert not errors,errors
    server.shutdown()
    print('PASS: responsive design at 320/390/1440px, mobile tap targets, chart theme, canvas override/reset and persisted light mode.')
if __name__=='__main__':run()
