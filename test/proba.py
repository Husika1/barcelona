import subprocess,os,time
from playwright.sync_api import sync_playwright
B={k:v for k,v in os.environ.items() if k!='POSTGRES_URL'}; B.update({'NODE_USE_ENV_PROXY':'1','NODE_NO_WARNINGS':'1','PORT':'8794'}); DB='postgres://postgres@127.0.0.1:5544/barca'
def server(**k): s=subprocess.Popen(['node','test/server.mjs'],env={**B,**k},stdout=subprocess.PIPE,text=True); s.stdout.readline(); return s
s=server(); U='http://localhost:8794/'
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,service_workers='block'); c.route('**/en.wikipedia.org/**',lambda r:r.abort()); g=c.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.on('console',lambda m:er.append(m.text) if m.type=='error' else None)
    sh=lambda n:(g.wait_for_timeout(250),g.screenshot(path=f'/tmp/shots/{n}.png'))
    t=time.time(); g.goto(U); g.wait_for_selector('[data-form=kit]'); g.click('[data-form=kit] button.btn'); g.wait_for_selector('#sheet:not([hidden])',timeout=40000); print('ulazak bez baze, s:',round(time.time()-t,1)); sh('p1'); g.click('#sheet [data-act=close]'); sh('p2')
    g.click('#nav [data-go=vijesti]'); print('dok čeka:',g.inner_text('#view')[-32:].strip()); g.wait_for_selector('.news,.lead',timeout=30000); g.wait_for_timeout(3000); sh('p3'); print('vijesti:',g.locator('.news,.lead').count(),'neprevedeno:',g.inner_text('#view').count('prevod stiže'))
    for t_ in ['utakmica','chat','postavke']: g.click(f'#nav [data-go={t_}]'); g.wait_for_timeout(200)
    g.fill('#kb','9') if g.locator('#kb').count() else None; sh('p4')
    g.click('#nav [data-go=duel]'); g.click('[data-act=sim]'); g.wait_for_timeout(700); print('probna:',g.inner_text('.pitch >> nth=0')[:20].replace('\n',' '))
    ids=['J. García|Joan García','Koundé|Jules Koundé','Cubarsí|Pau Cubarsí','E|Eric García','Martín|Gerard Martín','Pedri|Pedri','Rodri|Rodri','Fermín|Fermín López','Adeyemi|Karim Adeyemi','Raphinha|Raphinha','Gordon|Anthony Gordon']
    for i,n in enumerate(ids): g.click(f'.slot >> nth={i}'); g.click(f'#sheet .pl:has-text("{n.split("|")[1]}") >> nth=0')
    for _ in range(2): g.click('[data-act=st][data-k=h][data-v="1"]')
    g.click('[data-act=st][data-k=a][data-v="-1"]'); g.click('[data-act=first]'); g.click('#sheet .pl:has-text("Raphinha")'); g.evaluate("document.querySelector('#view').scrollTop=0"); sh('p5'); g.click('[data-act=savepred]'); g.wait_for_selector('[data-act=simplay]'); g.evaluate("document.querySelector('#view').scrollTop=0"); g.click('[data-act=simplay]')
    g.wait_for_timeout(9000); g.click('#nav [data-go=pocetna]'); sh('p6'); g.click('#nav [data-go=utakmica]'); g.wait_for_timeout(19500); sh('p7'); g.click('#nav [data-go=chat]'); g.wait_for_selector('text=Kraj: Barcelona',timeout=45000); sh('p8'); g.click('#nav [data-go=duel]'); g.wait_for_timeout(400); print('rezultat duela:',g.inner_text('.sc2 .d')); g.click('[data-act=hist]'); g.evaluate("document.querySelector('#view').scrollTop=9999"); sh('p9')
    g.click('#nav [data-go=chat]'); g.fill('#composer textarea','Visca!'); g.click('#composer .go'); g.wait_for_timeout(300); print('prije:',repr(g.inner_text('#msgs')[-60:]),g.evaluate('JSON.parse(localStorage.proba).msgs.length')); g.reload(); g.wait_for_selector('#nav button'); g.wait_for_timeout(800); g.click('#nav [data-go=chat]'); print(repr(g.inner_text('#msgs')[-60:]),g.evaluate('JSON.parse(localStorage.proba).msgs.length')); print('poruka ostaje poslije ponovnog otvaranja:','Visca!' in g.inner_text('#msgs'))
    s.kill(); subprocess.run(['psql','-q',DB,'-c','drop schema if exists barca cascade'],capture_output=True); s=server(POSTGRES_URL=DB); g.goto(U); g.wait_for_selector('[data-form=kit]'); print('baza povezana, dres prenesen:',g.input_value('#kn'),g.input_value('#kb')); g.click('[data-form=kit] button.btn'); g.wait_for_selector('#sheet:has-text("Pošalji poziv")',timeout=40000); print('prava aplikacija, poziv dostupan: da'); print('greške',er); b.close()
s.kill()
