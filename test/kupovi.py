import subprocess,os
from playwright.sync_api import sync_playwright
B={k:v for k,v in os.environ.items() if k!='POSTGRES_URL'}; B.update({'NODE_USE_ENV_PROXY':'1','NODE_NO_WARNINGS':'1','PORT':'8796'})
s=subprocess.Popen(['node','test/server.mjs'],env=B,stdout=subprocess.PIPE,text=True); s.stdout.readline()
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,service_workers='block'); c.route('**/*.wik*media.org/**',lambda r:r.abort()); c.route('**/en.wikipedia.org/**',lambda r:r.abort()); g=c.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e)))
    sh=lambda n:(g.wait_for_timeout(250),g.screenshot(path=f'/tmp/shots/{n}.png'))
    g.goto('http://localhost:8796/'); g.wait_for_selector('[data-form=kit]'); sh('k1'); g.click('[data-act=team][data-k=away]'); sh('k2'); g.click('[data-act=team][data-k=third]'); sh('k3'); g.click('[data-act=team][data-k=home]'); g.click('[data-form=kit] button.btn'); g.wait_for_selector('#sheet:not([hidden])',timeout=30000); g.click('#sheet [data-act=close]'); sh('k4')
    g.click('#nav [data-go=utakmica]'); g.click('[data-act=sub][data-k=kupovi]'); g.evaluate("document.querySelector('#view').scrollTop=230"); sh('k5'); g.evaluate("document.querySelector('#view').scrollTop=900"); sh('k6'); g.evaluate("document.querySelector('.brw').scrollLeft=0"); sh('k7'); g.evaluate("document.querySelector('#view').scrollTop=230;document.querySelector('.brw').scrollLeft=9999"); sh('k8')
    g.evaluate("document.querySelector('#view').scrollTop=230"); g.click('[data-act=cup][data-k=superkup]'); g.evaluate("document.querySelector('#view').scrollTop=230"); sh('k9')
    g.click('.path >> nth=0') if g.locator('button.path').count() else None
    g.click('[data-act=cup][data-k=kup]'); g.click('button.path'); g.wait_for_selector('text=0:3',timeout=15000); g.click('[data-act=sub][data-k=sastav]'); sh('ka'); g.click('#nav [data-go=duel]'); g.evaluate("document.querySelector('#view').scrollTop=300"); sh('kb')
    g.evaluate("document.querySelector('#nav [data-go=utakmica]').click()"); print('prelivanje',g.evaluate("document.documentElement.scrollWidth>innerWidth"),'greške',er, 'kits:',g.evaluate("JSON.parse(localStorage.kits||'null')?.season")); b.close()
s.kill()
