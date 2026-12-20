# Glasovne poruke i odgovor iz obavještenja, s dva igrača i lažnim mikrofonom
import subprocess, os, json, time
from playwright.sync_api import sync_playwright
OUT='/tmp/shots'; os.makedirs(OUT,exist_ok=True)
DB='postgres://postgres@127.0.0.1:5544/barca'
ENV={**os.environ,'POSTGRES_URL':DB,'NODE_USE_ENV_PROXY':'1','NODE_NO_WARNINGS':'1','PORT':'8791','HOOK':'./replay.mjs','AT':'2026-12-19T15:30:00Z'}
sql=lambda q: subprocess.run(['psql','-qtA',DB,'-c',q],capture_output=True,text=True).stdout.strip()
subprocess.run(['psql','-q',DB,'-c','drop schema if exists barca cascade'])
s=subprocess.Popen(['node','test/server.mjs'],env=ENV,stdout=subprocess.PIPE,stderr=open('/tmp/shots/err.log','a'),text=True); s.stdout.readline(); U='http://localhost:8791/'
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required'])
    def ctx(n,sw):
        c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,locale='bs-BA',has_touch=True,is_mobile=True,service_workers='allow' if sw else 'block',permissions=['microphone','notifications']); c.grant_permissions(['notifications','microphone'],origin='http://localhost:8791'); c.route('**/en.wikipedia.org/**',lambda r:r.abort()); g=c.new_page(); g.on('pageerror',lambda e:errs.append(f'{n}: {e}')); g.on('console',lambda m:errs.append(f'{n} c: {m.text[:200]}') if m.type in('error','warning') else None); return c,g
    shot=lambda g,n:(g.wait_for_timeout(250),g.screenshot(path=f'{OUT}/{n}.png'))
    hc,h=ctx('H',False); h.goto(U); h.wait_for_selector('[data-form=kit]'); h.click('[data-form=kit] button.btn'); h.wait_for_selector('#sheet:not([hidden])',timeout=40000); h.click('#sheet [data-act=close]')
    inv=json.loads(sql("select val from barca.kv where key='invite'"))
    nc,n=ctx('N',True); NR=[]; nc.on('request',lambda r:NR.append((round(time.time()%1000,1),r.url.split('/api/')[1][:40])) if '/api/' in r.url else None); n.goto(U+'#poziv='+inv); n.wait_for_selector('[data-form=kit]'); n.click('[data-form=kit] button.btn'); n.wait_for_selector('#sheet:not([hidden])',timeout=40000); n.click('#sheet [data-act=close]')
    for g in (h,n): g.click('#nav [data-go=chat]'); g.wait_for_selector('#composer .go')
    print('prazno polje:',h.get_attribute('#composer .go','aria-label')); h.fill('#composer textarea','abc'); print('s tekstom:',h.get_attribute('#composer .go','aria-label')); h.fill('#composer textarea',''); h.dispatch_event('#composer textarea','input')
    h.click('#composer .go'); h.wait_for_selector('#composer .rec .rt'); h.wait_for_timeout(1200); h.click('[data-r=x]'); h.wait_for_timeout(300); print('otkazano, poruka nema:',h.locator('.au').count()==0, '| polje opet tu:', h.is_visible('#composer textarea'))
    h.click('#composer .go'); h.wait_for_timeout(3300); shot(h,'v1-snimanje'); h.click('[data-r=send]'); h.wait_for_selector('#msgs .au',timeout=15000); shot(h,'v2-poslano')
    row=sql("select id, length(data), dur from barca.audio"); print('u bazi (id, bajtova, sekundi):',row)
    key=sql("select token from barca.players where id=1")
    r=subprocess.run(['curl','-s','-D','-','-o','/tmp/v.mp3','-H',f'x-key: {key}',U+'api/audio?id=1'],capture_output=True,text=True).stdout; print('preuzimanje:',[l for l in r.splitlines() if l.lower().startswith(('http','content-type','cache-control'))])
    print('mp3 provjera:',subprocess.run(['ffprobe','-v','error','-show_entries','format=duration:stream=codec_name,sample_rate,channels,bit_rate','-of','compact','/tmp/v.mp3'],capture_output=True,text=True).stdout.strip())
    print('bez ključa:',subprocess.run(['curl','-s','-o','/dev/null','-w','%{http_code}',U+'api/audio?id=1'],capture_output=True,text=True).stdout)
    try: n.wait_for_selector('#msgs .au',timeout=15000)
    except Exception as e: print('zahtjevi N:',NR[-8:]); print('ručno:', n.evaluate("fetch('/api/poll?after=0',{headers:{'x-key':JSON.parse(localStorage.getItem('key'))}}).then(r=>r.status+' '+r.headers.get('content-type')).catch(e=>'ERR '+e)"), n.evaluate('document.visibilityState'), n.evaluate('navigator.serviceWorker.controller&&1')); print('N greške',errs, n.inner_html('#msgs')[:1500]); shot(n,'vx'); raise
    n.wait_for_timeout(800); before=n.inner_text('.au .du'); n.click('.au .pl'); n.wait_for_timeout(1600); print('Nurija pušta:',before,'->',n.inner_text('.au .du'),'|',n.get_attribute('.au .pl','aria-label'), '| odsvirano crtica:',n.locator('.au .wf i.on').count()); shot(n,'v3-slusa')
    n.click('.au .pl'); n.wait_for_timeout(300); print('pauza:',n.get_attribute('.au .pl','aria-label'))
    # obavještenje
    n.wait_for_function("navigator.serviceWorker.controller!==null",timeout=20000); sw=nc.service_workers[0]
    for _ in range(40):
        if sw.evaluate("caches.has('kljuc')"): break
        time.sleep(.25)
    sw.evaluate("self.__n=[]; self.registration.showNotification=async(t,o)=>{self.__n=self.__n.filter(x=>x.o.tag!==o.tag); self.__n.push({t,o})}; self.registration.getNotifications=async f=>self.__n.filter(x=>!f||x.o.tag===f.tag).map(x=>({title:x.t,body:x.o.body,data:x.o.data,actions:x.o.actions,close(){}}))")  # headless nema prava obavještenja
    mid=int(sql("select max(id) from barca.msgs where player=1"))
    sw.evaluate(f"(async()=>{{await showChat({{title:'Husein',body:'Prva poruka',mid:{mid}}});await showChat({{title:'Husein',body:'🎤 Glasovna poruka, 0:03',mid:{mid}}});}})()")
    print('obavještenje:',sw.evaluate("self.registration.getNotifications({tag:'chat'}).then(ns=>ns.map(x=>({title:x.title,body:x.body,actions:x.actions.map(a=>a.title+(a.type?'/'+a.type:''))})))"))
    print('odgovor iz obavještenja:',sw.evaluate("onAction('reply','Evo stižem, čuo sam',{})"), sql("select player||': '||(body->>'text') from barca.msgs where player=2 order by id desc limit 1"))
    print('🔥 iz obavještenja:',sw.evaluate(f"onAction('fire',null,{{mid:{mid}}})"), sql(f"select reacts from barca.msgs where id={mid}"))
    print('bez teksta otvara chat:',sw.evaluate("onAction('reply','',{})")==False)
    sw.evaluate("caches.open('kljuc').then(c=>c.delete('/k'))"); print('bez ključa iz keša, preko kolačića:',sw.evaluate("onAction('reply','preko kolačića',{})"), sql("select body->>'text' from barca.msgs where player=2 order by id desc limit 1"))
    h.wait_for_timeout(3500); shot(h,'v4-odgovor'); print('Husein vidi odgovor i 🔥:', 'Evo stižem' in h.inner_text('#msgs'), '🔥' in h.inner_text('#msgs'))
    print('prelivanje:',h.evaluate("document.documentElement.scrollWidth>innerWidth"),'greške:',errs); b.close()
s.kill()
