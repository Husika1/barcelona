# Prevod cijelog članka i kartice postave/kraja u chatu (koristi bazu poslije test/run.sh)
import subprocess, os
from playwright.sync_api import sync_playwright
DB='postgres://postgres@127.0.0.1:5544/barca'
sql=lambda q: subprocess.run(['psql','-qtA',DB,'-c',q],capture_output=True,text=True).stdout.strip()
ENV={**os.environ,'POSTGRES_URL':DB,'NODE_USE_ENV_PROXY':'1','NODE_NO_WARNINGS':'1','PORT':'8794','HOOK':'./replay.mjs','AT':'2026-12-19T22:30:00Z'}
s=subprocess.Popen(['node','test/server.mjs'],env=ENV,stdout=subprocess.PIPE,stderr=open('/tmp/shots/err.log','a'),text=True); s.stdout.readline()
key=sql("select token from barca.players where id=1"); er=[]
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,service_workers='block'); c.route('**/en.wikipedia.org/**',lambda r:r.abort()); g=c.new_page(); g.on('pageerror',lambda e:er.append(str(e)))
    sh=lambda n:(g.wait_for_timeout(300),g.screenshot(path=f'/tmp/shots/{n}.png'))
    g.goto(f'http://localhost:8794/#kljuc={key}'); g.wait_for_selector('#nav'); g.click('#nav [data-go=chat]'); g.wait_for_timeout(500)
    g.evaluate("document.querySelector('.box .cmp')?.closest('.box').scrollIntoView({block:'start'})"); g.evaluate("document.querySelector('#view').scrollTop-=70"); sh('c1-postava')
    g.evaluate("[...document.querySelectorAll('.box')].find(x=>x.textContent.includes('Kraj:')).scrollIntoView({block:'center'})"); sh('c2-kraj')
    g.click('#nav [data-go=vijesti]'); g.wait_for_timeout(400)
    ids=g.evaluate("[...document.querySelectorAll('[data-act=news]')].map(x=>x.dataset.id)")
    for i in ids:
        g.click(f'[data-act=news][data-id="{i}"]'); g.wait_for_selector('#sheet:not([hidden])')
        if g.locator('#sheet [data-act=paper]').count(): break
        g.click('#sheet [data-act=close]')
    sh('c3-vijest'); g.click('#sheet [data-act=paper]'); sh('c4-ucitava')
    g.wait_for_function("document.querySelector('#paper .pp p:not(.pp-src):not(.pp-note)') && !document.querySelector('#paper .pp-sk')",timeout=40000); g.wait_for_timeout(1500); sh('c5-prevod')
    print('pasusa:',g.locator('#paper .pp > p:not(.pp-src):not(.pp-note)').count(),'| čeka prevod:',g.locator('#paper .pp-wait').count(),'| greška:',g.locator('#paper .pp-err').count() and g.inner_text('#paper .pp-err'))
    g.click('[data-act=pporig]'); sh('c6-original'); print('original:',g.inner_text('#paper .pp-tag'))
    g.click('[data-act=ppclose]'); g.wait_for_timeout(400); print('zatvoreno:',g.locator('#paper').count()==0,'| prelivanje',g.evaluate("document.documentElement.scrollWidth>innerWidth"),'| greške',er); b.close()
s.kill()
