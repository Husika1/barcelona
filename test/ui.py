import subprocess, os, time, sys, json
from playwright.sync_api import sync_playwright
OUT='/tmp/shots'; os.makedirs(OUT,exist_ok=True)
ENV={**os.environ,'POSTGRES_URL':'postgres://postgres@127.0.0.1:5544/barca','NODE_USE_ENV_PROXY':'1','NODE_NO_WARNINGS':'1','PORT':'8790','HOOK':'./replay.mjs'}
def server(at):
    p=subprocess.Popen(['node','test/server.mjs'],env={**ENV,'AT':at},stdout=subprocess.PIPE,stderr=open('/tmp/shots/err.log','a'),text=True); p.stdout.readline(); return p
subprocess.run(['psql','-q',ENV['POSTGRES_URL'],'-c','drop schema if exists barca cascade'])
def sql(q): return subprocess.run(['psql','-qtA',ENV['POSTGRES_URL'],'-c',q],capture_output=True,text=True).stdout.strip()
def tick():
    sql("update barca.kv set at=now()-interval '1 hour' where key='lease'"); sec=json.loads(sql("select val from barca.kv where key='tickSecret'")); r=subprocess.run(['curl','-s','-X','POST','-H',f'x-tick: {sec}','http://localhost:8790/api/tick'],capture_output=True,text=True).stdout; print('tick',r[:160]); return r
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    def ctx(n):
        c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,timezone_id='Europe/Sarajevo',locale='bs-BA',has_touch=True,is_mobile=True,service_workers='block'); c.route('**/en.wikipedia.org/**',lambda r:r.abort()); g=c.new_page(); g.on('pageerror',lambda e:errs.append(f'{n}: {e}')); g.on('console',lambda m:errs.append(f'{n}: {m.text}') if m.type=='error' else None); return g
    shot=lambda g,n:(g.wait_for_timeout(250),g.screenshot(path=f'{OUT}/{n}.png'))
    go=lambda g,t:(g.click(f'#nav [data-go={t}]'),g.wait_for_timeout(150))
    s=server('2026-12-19T15:30:00Z'); U='http://localhost:8790/'
    h=ctx('H'); h.goto(U); h.wait_for_selector('[data-form=kit]'); shot(h,'01-dres'); h.click('[data-form=kit] button.btn'); h.wait_for_selector('#sheet:not([hidden])',timeout=40000); shot(h,'02-dobrodosao'); h.click('#sheet [data-act=close]')
    inv=json.loads(sql("select val from barca.kv where key='invite'"))
    x=ctx('X'); x.goto(U); x.wait_for_selector('.ph'); shot(x,'03-privatno')
    n=ctx('N'); n.goto(U+'#poziv='+inv); n.wait_for_selector('[data-form=kit]'); n.click('[data-act=pat][data-k=sash]'); n.click('[data-c=b][data-k="#F5BC1B"]'); shot(n,'04-dres-nurija'); n.click('[data-form=kit] button.btn'); n.wait_for_selector('#sheet:not([hidden])'); n.click('#sheet [data-act=close]')
    for _ in range(3): tick()
    h.reload(); h.wait_for_selector('.hero .num'); shot(h,'05-pocetna'); go(h,'duel'); shot(h,'06-duel-prazan')
    h.click('[data-act=last]'); h.click('.slot >> nth=4'); h.wait_for_selector('#sheet .pl'); shot(h,'07-izbor'); h.click('#sheet .pl:has-text("Balde")'); 
    for _ in range(2): h.click('[data-act=st][data-k=h][data-v="1"]')
    h.click('[data-act=st][data-k=a][data-v="-1"]'); h.click('[data-act=first]'); h.click('#sheet .pl:has-text("Raphinha")'); h.click('[data-act=quick][data-k=prima][data-v=false]'); h.click('[data-act=quick][data-k=rani][data-v=true]'); h.click('[data-act=quick][data-k=tri][data-v=true]'); h.click('[data-act=joker]')
    h.evaluate("document.querySelector('#view').scrollTop=0"); shot(h,'08-duel-pun'); h.evaluate("document.querySelector('#view').scrollTop=620"); shot(h,'09-duel-dole'); h.click('[data-act=savepred]'); h.wait_for_timeout(700)
    go(n,'duel'); n.reload(); n.wait_for_selector('.pitch'); print('skriveno kod Nurije:', 'je poslao prognozu. Vidiš' in n.inner_text('#view')); n.click('[data-act=last]'); n.click('[data-act=st][data-k=h][data-v="1"]'); n.click('[data-act=savepred]'); n.wait_for_timeout(600)
    n.click('[data-act=stake]'); n.fill('#sheet input','Ko izgubi, plaća ćevape'); n.click('#sheet .btn'); n.wait_for_timeout(500)
    s.kill()
    for at in ['2026-12-19T19:05:00Z','2026-12-19T20:05:20Z','2026-12-19T20:10:30Z']:
        s=server(at); tick(); s.kill()
    s=server('2026-12-19T20:12:00Z'); go(h,'chat'); go(n,'chat')
    for g,t in [(n,'Pet minuta i već 2:0. Rekao sam ti da će rano riješiti.'),(h,'Ja sam stavio 3:0, samo neka ovako ostane.')]:
        g.fill('#composer textarea',t); g.click('#composer .go'); g.wait_for_timeout(400)
    s.kill(); s=server('2026-12-19T20:44:30Z'); tick(); n.wait_for_timeout(300); n.fill('#composer textarea','Ma daj, ostali smo s desetoricom.'); n.click('#composer .go'); n.wait_for_timeout(300); s.kill()
    s=server('2026-12-19T21:21:30Z'); tick(); s.kill(); s=server('2026-12-19T21:33:00Z'); tick(); h.reload(); h.wait_for_selector('#msgs'); h.wait_for_timeout(600); h.fill('#composer textarea','Kakav gol! To je moja prognoza.'); h.click('#composer .go'); h.wait_for_timeout(400)
    n.wait_for_timeout(4200); n.click('.bub >> nth=-1'); n.wait_for_selector('#sheet button'); n.click('#sheet button[data-id="🔥"]'); h.wait_for_timeout(4500); shot(h,'10-chat')
    go(h,'utakmica'); shot(h,'11-tok'); h.click('[data-k=sastav]'); shot(h,'12-sastav'); h.click('[data-k=stat]'); shot(h,'13-stat'); h.click('[data-k=raspored]'); shot(h,'14-raspored'); h.click('[data-k=tabela]'); shot(h,'15-tabela'); go(h,'pocetna'); shot(h,'16-uzivo'); go(h,'duel'); shot(h,'17-zakljucano'); h.click('[data-act=his]'); shot(h,'18-njegova'); h.click('[data-act=close]')
    s.kill(); s=server('2026-12-19T22:12:00Z'); tick(); s.kill(); s=server('2026-12-20T10:30:00Z'); tick(); tick(); h.reload(); h.wait_for_selector('#nav button'); h.wait_for_timeout(1500); go(h,'pocetna'); shot(h,'19-danas'); h.evaluate("document.querySelector('#view').scrollTop=520"); shot(h,'20-danas-dole'); go(h,'vijesti'); shot(h,'21-vijesti'); h.click('.news >> nth=0'); shot(h,'22-vijest'); h.click('[data-act=close]'); h.click('[data-k=stranice]'); h.wait_for_timeout(500); shot(h,'23-stranice')
    go(h,'duel'); h.evaluate("document.querySelector('#view').scrollTop=1250"); h.click('[data-act=hist]'); h.evaluate("document.querySelector('#view').scrollTop=9999"); shot(h,'24-historija'); go(h,'pocetna'); go(h,'postavke'); h.wait_for_timeout(400); shot(h,'25-postavke'); h.click('[data-act=editkit]'); h.wait_for_selector('#sheet [data-form=kit]'); h.fill('#kb','9'); shot(h,'26-izmjena'); h.click('#sheet .btn'); h.wait_for_timeout(900); print('novi broj:','broj 9' in h.inner_text('#view')); 
    ov=h.evaluate("document.documentElement.scrollWidth>innerWidth"); print('horizontalno prelivanje',ov); s.kill(); b.close()
print('greške:',errs)
