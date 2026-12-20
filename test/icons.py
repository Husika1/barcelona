from playwright.sync_api import sync_playwright
import pathlib
R=pathlib.Path(__file__).parent.parent
B='M9 3 L2 7 L4.5 14 L8 12.6 V29 H24 V12.6 L27.5 14 L30 7 L23 3 C21 6.2 11 6.2 9 3Z'
def shirt(s): return f'<svg width="{s}" height="{s}" viewBox="0 0 32 32"><path d="{B}" fill="#fff"/><text x="16" y="23.4" text-anchor="middle" font-family="Barlow Condensed" font-weight="700" font-size="14" fill="#14204A">12</text></svg>'
def page(px,pad,r): return f'''<style>@font-face{{font-family:"Barlow Condensed";font-weight:700;src:url(file://{R}/public/fonts/barlow-condensed-latin-700-normal.woff2)}}body{{margin:0;background:transparent}}div{{width:{px}px;height:{px}px;border-radius:{r}px;display:grid;place-items:center;background:repeating-linear-gradient(90deg,#0B3FA0 0 {px/5}px,#A5113D {px/5}px {px/5*2}px)}}</style><div>{shirt(px*pad)}</div>'''
with sync_playwright() as p:
    b=p.chromium.launch(args=["--allow-file-access-from-files"])
    for n,px,pad,r in [('icon-192',192,.74,40),('icon-512',512,.74,108),('maskable-512',512,.58,0)]:
        g=b.new_page(viewport={'width':px,'height':px}); f=R/'test/_i.html'; f.write_text(page(px,pad,r)); g.goto(f'file://{f}'); g.wait_for_timeout(200); g.screenshot(path=str(R/f'public/icons/{n}.png'),omit_background=True)
    g=b.new_page(viewport={'width':96,'height':96}); g.set_content(f'<body style="margin:0;background:transparent"><svg width="96" height="96" viewBox="0 0 32 32"><path d="{B}" fill="#fff"/></svg>'); g.screenshot(path=str(R/'public/icons/badge.png'),omit_background=True)
(R/'test/_i.html').unlink()
