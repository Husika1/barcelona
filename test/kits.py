# Čitanje dresova u pregledniku, s odgovorima Wikipedije snimljenim u /tmp/t
import subprocess,os,json,re,urllib.parse
from playwright.sync_api import sync_playwright
B={k:v for k,v in os.environ.items() if k!='POSTGRES_URL'}; B.update({'NODE_USE_ENV_PROXY':'1','NODE_NO_WARNINGS':'1','PORT':'8797'})
s=subprocess.Popen(['node','test/server.mjs'],env=B,stdout=subprocess.PIPE,text=True); s.stdout.readline(); reqs=[]
wiki=open('/tmp/t/w.json').read(); H={'access-control-allow-origin':'*','access-control-allow-headers':'*'}
def img(n):
    m=re.match(r'Kit_(body|left_arm|right_arm)_barcelona2627([hat])\.png',n); f=m and f'/tmp/t/k_{m[1]}_{m[2]}.png'
    return open(f,'rb').read() if f and open(f,'rb').read(4)==b'\x89PNG' else None
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844},service_workers='block'); g=c.new_page(); er=[]; g.on('pageerror',lambda e:er.append(str(e)))
    def wr(route):
        u=urllib.parse.unquote(route.request.url); reqs.append(u)
        if route.request.method=='OPTIONS': return route.fulfill(status=204,headers=H)
        if 'prop=imageinfo' in u:
            names=re.search(r'titles=(.*)',u)[1].split('|'); return route.fulfill(status=200,headers=H,content_type='application/json',body=json.dumps({'query':{'normalized':[{'from':n,'to':n.replace('_',' ')} for n in names],'pages':[{'title':n.replace('_',' '),**({'imageinfo':[{'url':'https://upload.wikimedia.org/x/'+n[5:]}]} if img(n[5:]) else {'missing':True})} for n in names]}}))
        if LIMIT: return route.fulfill(status=429,body='limit')
        if 'api.php' in u:
            if MODE=='new': return route.fulfill(status=200,headers=H,content_type='application/json',body=wiki.replace('_barcelona2627h','_barcelona2627t') if '2027–28' in u else '{}')
            return route.fulfill(status=200,headers=H,content_type='application/json',body=wiki)
        d=img(u.split('/')[-1].split('?')[0]); return route.fulfill(status=200,headers=H,content_type='image/png',body=d) if d else route.fulfill(status=404,headers=H)
    c.route(re.compile('wikipedia|wikimedia'),wr); MODE='now'; LIMIT=False
    g.goto('http://localhost:8797/'); g.wait_for_selector('[data-form=kit]'); g.wait_for_function("localStorage.kits",timeout=20000)
    k=json.loads(g.evaluate('localStorage.kits')); baked=json.loads(open('public/kits.js').read().split('export default')[1].strip().rstrip(';'))
    print(k['season'],list(k['kits']),'zahtjeva:',len(reqs)); print('telefon čita isto kao ugrađeno:',{t:k['kits'][t]['bands']==baked['kits'][t]['bands'] for t in ('home','away','third')})
    old=g.evaluate('localStorage.kits'); LIMIT=True; g.evaluate("localStorage.removeItem('kitsAt')"); n=len(reqs); g.reload(); g.wait_for_timeout(19000); w=g.evaluate("(JSON.parse(localStorage.kitsAt)+7*864e5-Date.now())/36e5"); print('limit 429: dresovi ostaju',g.evaluate('localStorage.kits')==old,'| pokušaja',len(reqs)-n,'| opet za',round(w,1),'h'); LIMIT=False
    MODE='new'; g.evaluate("localStorage.removeItem('kitsAt')"); c.add_init_script("const D=Date;const o=D.parse('2027-07-10T10:00:00Z')-D.now();Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+o)}static now(){return D.now()+o}}"); g.reload(); g.wait_for_function("JSON.parse(localStorage.kits).season==='2027–28'",timeout=20000); g.wait_for_timeout(300); print('10. juli 2027:',g.inner_text('label:has-text("Barcelona")'),'| zaglavlje:',g.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--stripes').slice(0,70)")); print('greške',er); b.close()
s.kill()
