"""Mock Dropbox OAuth/PKCE and revision CAS across independent devices.
No Dropbox account, real credentials or real network requests are used."""
from workspace_smoke import fixture, ROOT
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from urllib.parse import urlparse, parse_qs, urlencode
from playwright.sync_api import sync_playwright
import base64, hashlib, json, os

def drawing(i,p):
    return {'id':i,'k':'hline','pts':[{'t':0,'p':p}],'c':'#2962ff'}

def file_of(rows):
    return {'format':'chartwerk-drawings','version':1,'drawings':{'BTCUSDT':rows}}

def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    cloud={'file':None,'rev':0,'uploads':0,'race':False,'unauthorized':False,'offline':False}
    codes={};errors=[]
    headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type,dropbox-api-arg','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Expose-Headers':'Dropbox-API-Result'}
    def reply(route,d,status=200,extra=None):
        route.fulfill(status=status,json=d,headers={**headers,**(extra or {})})
    def route_it(route):
        req=route.request;u=urlparse(req.url)
        if req.method=='OPTIONS':
            return route.fulfill(status=204,headers=headers)
        if u.hostname=='www.dropbox.com' and u.path=='/oauth2/authorize':
            q=parse_qs(u.query)
            assert q['client_id']==['test-app-key-123'] and q['code_challenge_method']==['S256']
            assert q['token_access_type']==['online'] and q['redirect_uri']==[url]
            assert set(q['scope'][0].split())=={'account_info.read','files.content.read','files.content.write'}
            code='code-'+str(len(codes)+1);codes[code]=q['code_challenge'][0]
            callback=url+'?'+urlencode({'code':code,'state':q['state'][0]})
            # WebKit's interception API cannot synthesize a 302. A mock
            # authorization document navigates to the same callback instead.
            return route.fulfill(status=200,content_type='text/html',body='<script>location.replace('+json.dumps(callback)+')</script>')
        if u.hostname=='api.dropboxapi.com' and u.path=='/oauth2/token':
            q=parse_qs(req.post_data or '')
            assert 'client_secret' not in q and q['redirect_uri']==[url]
            challenge=base64.urlsafe_b64encode(hashlib.sha256(q['code_verifier'][0].encode()).digest()).decode().rstrip('=')
            assert codes.pop(q['code'][0])==challenge
            return reply(route,{'access_token':'fixture-token','account_id':'dbid:fixture','expires_in':14400,'token_type':'bearer'})
        if u.hostname=='api.dropboxapi.com' and u.path=='/2/users/get_current_account':
            assert req.headers.get('authorization')=='Bearer fixture-token'
            return reply(route,{'account_id':'dbid:fixture','name':{'display_name':'Testkonto'}})
        if u.hostname=='api.dropboxapi.com' and u.path=='/2/auth/token/revoke':
            return reply(route,None)
        if u.hostname=='content.dropboxapi.com':
            assert req.headers.get('authorization')=='Bearer fixture-token'
            if cloud['unauthorized']:return reply(route,{'error':{'.tag':'expired_access_token'}},401)
            if cloud['offline']:return reply(route,{'error':'offline'},503)
            arg=json.loads(req.headers['dropbox-api-arg'])
            assert arg['path']=='/Chartwerk-Zeichnungen.json'
            if u.path=='/2/files/download':
                if cloud['file'] is None:return reply(route,{'error':{'.tag':'path','path':{'.tag':'not_found'}}},409)
                body=json.dumps(cloud['file'])
                return route.fulfill(status=200,body=body,headers={**headers,'Content-Type':'application/octet-stream','Dropbox-API-Result':json.dumps({'rev':str(cloud['rev']),'size':len(body.encode())})})
            if u.path=='/2/files/upload':
                assert arg['strict_conflict'] is True and arg['autorename'] is False
                if cloud['race']:
                    cloud['race']=False
                    cloud['file']['drawings']['BTCUSDT'].append(drawing(98,980))
                    cloud['rev']+=1
                expected='add' if cloud['file'] is None else {'.tag':'update','update':str(cloud['rev'])}
                if arg['mode']!=expected:
                    return reply(route,{'error':{'.tag':'path','path':{'.tag':'conflict'}}},409)
                cloud['file']=json.loads(req.post_data);cloud['rev']+=1;cloud['uploads']+=1
                return reply(route,{'rev':str(cloud['rev'])})
        return reply(route,fixture(req.url))

    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
        webkit=pw.webkit.launch() if os.environ.get('CW_WEBKIT')=='1' else None
        def setup(engine,mobile,rows):
            page=engine.new_page(viewport={'width':390 if mobile else 1440,'height':844 if mobile else 900},has_touch=mobile,is_mobile=mobile,accept_downloads=True)
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.on('dialog',lambda d:d.accept())
            page.route('https://**/*',route_it)
            page.route_web_socket('wss://**/*',lambda ws:None)
            page.add_init_script("if(!localStorage.getItem('cw.draw'))localStorage.setItem('cw.draw',JSON.stringify("+json.dumps({'BTCUSDT':rows})+"));")
            page.goto(url);page.wait_for_function('!!chart && B.length')
            page.evaluate('CW.openDrawingBackup()')
            page.locator('#cwDropboxKey').fill('test-app-key-123')
            page.locator('[data-db=connect]').click()
            page.wait_for_function("document.querySelector('[data-db=enable]') && !document.querySelector('[data-db=enable]').disabled")
            assert 'code=' not in page.url
            assert page.evaluate("!Object.values(localStorage).some(v=>v.includes('fixture-token'))")
            assert page.evaluate("!JSON.parse(sessionStorage.getItem('cw.dropbox.session')).refresh_token")
            return page
        def synced(page):
            page.wait_for_function("document.querySelector('#cwDropboxStatus')?.textContent.startsWith('Synchronisiert') && !document.querySelector('[data-db=sync]')?.disabled",timeout=20000)
        def sync(page):
            page.bring_to_front()
            page.evaluate('CWD.syncNow()')
            synced(page)
        def rows(page):return page.evaluate("S.draw.BTCUSDT || []")
        def set_rows(page,r):
            page.evaluate("r=>{S.draw.BTCUSDT=r;localStorage.setItem('cw.draw',JSON.stringify(S.draw));redraw()}",r)
        a=setup(browser,False,[drawing(1,100)])
        assert cloud['uploads']==0
        a.locator('[data-db=enable]').click();synced(a)
        assert cloud['file']['drawings']['BTCUSDT']==[drawing(1,100)]
        b=setup(webkit or browser,True,[drawing(2,200)])
        assert cloud['uploads']==1
        b.locator('[data-db=enable]').click();synced(b)
        assert {d['id'] for d in rows(b)}=={1,2}
        sync(a);assert {d['id'] for d in rows(a)}=={1,2}

        # Independent edits converge; same-ID concurrent edits keep both.
        set_rows(a,[drawing(1,111),drawing(2,200)])
        set_rows(b,[drawing(1,100),drawing(2,222)])
        sync(a);sync(b);sync(a)
        assert {d['pts'][0]['p'] for d in rows(a)}=={111,222}
        set_rows(a,[drawing(1,120),drawing(2,222)])
        set_rows(b,[drawing(1,130),drawing(2,222)])
        sync(a);sync(b);sync(a)
        assert {d['pts'][0]['p'] for d in rows(a)}=={120,130,222}
        assert len(rows(a))==3
        assert rows(a)==rows(b)
        # Ordinary deletion propagates. Concurrent edit versus deletion preserves the edit.
        keep=[x for x in rows(a) if x['id']!=2];set_rows(a,keep)
        edit=[drawing(2,225) if x['id']==2 else x for x in rows(b)];set_rows(b,edit)
        sync(a);sync(b);sync(a)
        assert 225 in {d['pts'][0]['p'] for d in rows(a)}
        set_rows(a,[x for x in rows(a) if x['id']!=2]);sync(a);sync(b)
        assert 2 not in {d['id'] for d in rows(b)}
        # CAS race injects a new remote drawing immediately before upload.
        set_rows(a,rows(a)+[drawing(3,300)]);cloud['race']=True;sync(a);sync(b)
        assert {3,98}.issubset({d['id'] for d in rows(a)})
        assert rows(a)==rows(b)
        # Actual edit hook schedules sync without pressing the button.
        a.bring_to_front();a.evaluate("S.draw.BTCUSDT.push({id:4,k:'hline',pts:[{t:0,p:400}],c:'#2962ff'});saveDraw()")
        a.wait_for_function("document.querySelector('#cwDropboxStatus')?.textContent.includes('Zeichnungen')")
        a.wait_for_timeout(2400)
        assert 4 in {d['id'] for d in cloud['file']['drawings']['BTCUSDT']}
        sync(b)
        # Backup exists and can be exported through the existing JSON import format.
        with a.expect_download() as dl:a.locator('[data-db=backupLocal]').click()
        saved=json.loads(open(dl.value.path()).read())
        assert saved['format']=='chartwerk-drawings' and saved['version']==1
        assert saved['drawings']
        # Reopening preserves connection for this browser session and recovery points.
        a.reload();a.wait_for_function('!!chart && B.length');a.evaluate('CW.openDrawingBackup()')
        a.wait_for_function("document.querySelector('[data-db=backupLocal]') && document.querySelector('[data-db=sync]')")
        assert a.evaluate("JSON.parse(localStorage.getItem('cw.draw')).BTCUSDT.length")>=3
        sync(a)
        # Malformed cloud data and network/offline failure cannot destroy drawings or write.
        good=cloud['file'];cloud['file']={'unrelated':'file'};before=rows(a);uploads=cloud['uploads']
        a.evaluate('CWD.syncNow()')
        assert rows(a)==before and cloud['uploads']==uploads
        assert 'unbekanntes Format' in a.locator('#cwDropboxStatus').inner_text()
        cloud['file']=good;cloud['offline']=True
        a.evaluate('CWD.syncNow()');assert rows(a)==before and cloud['uploads']==uploads
        cloud['offline']=False
        # A deleted cloud file never silently recreates or erases local data.
        cloud['file']=None;a.evaluate('CWD.syncNow()')
        assert rows(a)==before and cloud['uploads']==uploads
        assert a.locator('[data-db=recreate]').is_visible()
        a.locator('[data-db=recreate]').click();synced(a)
        assert cloud['file']['drawings']['BTCUSDT']==rows(a)
        # Expired credential leaves local drawings intact and requires sign-in.
        cloud['unauthorized']=True;a.evaluate('CWD.syncNow()')
        assert a.locator('[data-db=connect]').is_visible()
        assert rows(a)==before
        assert not errors,errors
        if webkit:webkit.close()
        browser.close()
    server.shutdown()
    print('PASS: PKCE, opt-in, independent devices, merge/edit-delete/CAS conflicts, auto sync, offline and backup, expiration.')
if __name__=='__main__':run()
