import subprocess,os,json
from playwright.sync_api import sync_playwright
E={**os.environ,'POSTGRES_URL':'postgres://postgres@127.0.0.1:5544/barca','NODE_USE_ENV_PROXY':'1','NODE_NO_WARNINGS':'1','PORT':'8792'}
sql=lambda q:subprocess.run(['psql','-qtA',E['POSTGRES_URL'],'-c',q],capture_output=True,text=True).stdout.strip()
sql('drop schema if exists barca cascade'); s=subprocess.Popen(['node','test/server.mjs'],env=E,stdout=subprocess.PIPE,text=True); s.stdout.readline(); U='http://localhost:8792/'
UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1'
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]
    def ctx(**k):
        c=b.new_context(viewport={'width':390,'height':780},device_scale_factor=2,service_workers='block',**k); c.route('**/en.wikipedia.org/**',lambda r:r.abort()); g=c.new_page(); g.on('pageerror',lambda e:er.append(str(e))); return g
    h=ctx(); h.goto(U); h.click('[data-form=kit] button.btn'); h.wait_for_selector('#sheet:not([hidden])',timeout=40000); inv=json.loads(sql("select val from barca.kv where key='invite'"))
    n=ctx(user_agent=UA); n.goto(U+'#poziv='+inv); n.wait_for_selector('[data-form=kit]'); n.click('[data-form=kit] button.btn'); n.wait_for_selector('#sheet:has-text("još jedan korak")',timeout=20000); n.wait_for_timeout(400); n.screenshot(path='/tmp/shots/iphone.png')
    href=n.evaluate("document.querySelector('link[rel=manifest]').href"); m=json.loads(subprocess.run(['curl','-s',href],capture_output=True,text=True).stdout); print('manifest:',m['name'],m['start_url'][:12]+'…',m['display'])
    i=ctx(user_agent=UA); i.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})"); i.goto(U.rstrip('/')+m['start_url']); i.wait_for_selector('.hero'); i.click('[data-go=duel]'); print('instalirana aplikacija zna igrača:','Nurija' in i.inner_html('.sc2'),i.url, 'dugme za instalaciju:', i.locator('[data-act=ios]').count()); i.reload(); i.wait_for_selector('#nav button'); print('i poslije ponovnog otvaranja: da')
    i.click('[data-go=chat]'); i.fill('#composer textarea','vidi https://www.instagram.com/fcbnova/'); i.click('#composer .go'); i.wait_for_selector('.bub a'); print('link u poruci:',i.get_attribute('.bub a','href')); print('greške',er); b.close()
s.kill()
