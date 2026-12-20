import subprocess,os,json,shutil,re
from playwright.sync_api import sync_playwright
E={**os.environ,'POSTGRES_URL':'postgres://postgres@127.0.0.1:5544/barca','NODE_USE_ENV_PROXY':'1','NODE_NO_WARNINGS':'1','PORT':'8793','PUB':'/tmp/pub/'}
shutil.rmtree('/tmp/pub',ignore_errors=True); shutil.copytree('public','/tmp/pub')
def rel(v):
    for f,r in [('index.html',r"APP_VERSION = '[^']*'"),('sw.js',r"^const V = '[^']*'")]:
        p='/tmp/pub/'+f; s=open(p).read(); s=re.sub(r,("APP_VERSION = '%s'" if f=='index.html' else "const V = '%s'")%v,s,flags=re.M); open(p,'w').write(s)
    json.dump({"version":v,"name":"t","notes":[f"Novost u {v}"]},open('/tmp/pub/version.json','w'))
sql=lambda q:subprocess.run(['psql','-qtA',E['POSTGRES_URL'],'-c',q],capture_output=True,text=True).stdout.strip()
sql('drop schema if exists barca cascade'); s=subprocess.Popen(['node','test/server.mjs'],env=E,stdout=subprocess.PIPE,text=True); s.stdout.readline(); U='http://localhost:8793/'
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2); c.route('**/en.wikipedia.org/**',lambda r:r.abort()); g=c.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e)))
    ver=lambda:g.evaluate('APP_VERSION')
    g.goto(U); g.click('[data-form=kit] button.btn'); g.wait_for_selector('#sheet:not([hidden])',timeout=40000); g.click('#sheet [data-act=close]'); g.wait_for_timeout(1500); g.reload(); g.wait_for_selector('#nav button'); g.wait_for_timeout(1000); v0=ver()
    rel('2.0.0'); g.reload(); g.wait_for_selector('#sheet:has-text("Ažurirano na 2.0.0")',timeout=15000); print('automatski:',v0,'->',ver()); g.click('#sheet [data-act=close]')
    g.click('[data-go=postavke]'); g.wait_for_timeout(300); g.click('[data-act=auto]'); rel('2.1.0'); g.reload(); g.wait_for_selector('#nav button'); g.wait_for_timeout(1800); print('isključeno, ostaje:',ver(),'| tačka na tabu:',g.locator('#nav .dot').count())
    g.click('[data-go=pocetna]'); g.click('[data-go=postavke]'); g.wait_for_selector('[data-act=doupdate]'); g.screenshot(path='/tmp/shots/upd.png'); g.click('[data-act=doupdate]'); g.wait_for_selector('#sheet:has-text("Ažurirano na 2.1.0")',timeout=15000); print('ručno ->',ver()); g.click('#sheet [data-act=close]')
    c.set_offline(True); g.reload(); g.wait_for_selector('#nav button',timeout=8000); print('poslije ažuriranja radi i bez interneta:',ver()); c.set_offline(False); print('greške',er); b.close()
s.kill()
