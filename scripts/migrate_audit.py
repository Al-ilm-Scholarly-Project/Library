"""Migrate/audit the existing Al Ilm web library without changing publication content."""
from pathlib import Path
import base64, json, re, hashlib
ROOT=Path(__file__).resolve().parents[1]
OLD="https://themonotheistmw.github.io/al-ilm/"
NEW="https://al-ilm-scholarly-project.github.io/Library/"
def read(p): return (ROOT/p).read_text(encoding="utf-8")
def write(p,s): (ROOT/p).write_text(s,encoding="utf-8")
def replace(p,old,new):
    s=read(p)
    if old not in s: raise AssertionError(f"Expected source not found: {p}: {old[:70]}")
    write(p,s.replace(old,new,1))
catalog=json.loads(read("catalog.json"))
assert catalog["schema"]==1
expected={"nawjawan":216,"maulvi-bezariyat":126}
items={p["slug"]:p for p in catalog["items"]}
assert expected.keys() <= items.keys()
hashes={}
for slug,count in expected.items():
    p=items[slug]
    assert p["author"]=="محسن خان" and p["language"]=="ur" and p["pages"]==count
    for field in ("cover","reader","web","url"):
        assert (ROOT/p[field].lstrip("/")).is_file(), (slug,field)
    assert all(1<=int(n)<=count for n,_ in p["toc"])
    for n in range(1,count+1):
        page=ROOT/f"books/{slug}/{n}.json"
        raw=page.read_bytes()
        data=json.loads(raw)
        image=base64.b64decode(data["image"],validate=True)
        assert image[:4]==b"RIFF" and image[8:12]==b"WEBP",(slug,n)
        assert all(1<=int(link[0])<=count for link in data["links"]),(slug,n)
        hashes[str(page.relative_to(ROOT))]=hashlib.sha256(raw).hexdigest()
    for field in ("cover","reader"):
        path=ROOT/p[field].lstrip("/")
        hashes[str(path.relative_to(ROOT))]=hashlib.sha256(path.read_bytes()).hexdigest()
# Fix independent site identity. Existing APK is only a legacy preview.
replace("index.html",OLD,NEW)
replace("index.html",OLD,NEW)
replace("index.html","https://github.com/themonotheistmw/al-ilm","https://github.com/Al-ilm-Scholarly-Project/Library")
replace("index.html",'<a class="btn btn-outline" href="Al-Ilm.apk" download>Android preview</a>','<a class="btn btn-outline" href="android.html">Android app status</a>')
replace("index.html",'<a href="Al-Ilm.apk" download>Android preview · APK</a>','<a href="android.html">Android app status</a>')
# Preserve localization indices and avoid a misleading download label.
js=read("library.js")
js=js.replace("document.querySelector('.btn-outline').textContent=t[32];","document.querySelector('.btn-outline').textContent=language==='ur'?'اینڈرائیڈ ایپ کی صورتحال':language==='ar'?'حالة تطبيق أندرويد':'Android app status';")
js=js.replace("t[32]+' · APK'","(language==='ur'?'اینڈرائیڈ ایپ کی صورتحال':language==='ar'?'حالة تطبيق أندرويد':'Android app status')")
write("library.js",js)
write("android.html",'''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Android app | Al Ilm</title><link rel="stylesheet" href="style.css"><main class="container"><h1>Android app</h1><p>The existing Android preview is retained for testing. The independent library migration does not constitute a new verified Android release. Use the web library for the current publications.</p><p><a href="./#books">Open library</a></p></main></html>''')
# Reader accessibility: larger touch targets, visible focus, reduced motion,
# and local preference for reader theme. No page or book text changes.
for slug in expected:
    path=f"books/{slug}.html"
    s=read(path)
    s=s.replace("</style>",'''\nheader a,header button,footer button,#retry{min-height:44px;display:inline-flex;align-items:center;justify-content:center}button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid #ba995b;outline-offset:3px}header form{display:flex;align-items:center;gap:4px;margin:0}header input{min-height:44px}#paper img{max-width:100%}#screen.large #paper{max-width:none}#paper.front a{min-height:44px}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important}}\n</style>''',1)
    write(path,s)
write("style.css",read("style.css")+'''\n/* Al Ilm independent audit: RTL bookshelf, accessible interaction. */\n#results .card[lang=ur] a>img{object-fit:contain;max-width:100%;transform-origin:right center;box-shadow:-6px 8px 18px #14264f30;border-radius:2px 5px 5px 2px}\n#results .card a:focus-visible,button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #ba985a;outline-offset:3px}\n#results .card .controls a{min-height:44px;display:inline-flex;align-items:center;justify-content:center}\n@media(prefers-reduced-motion:reduce){#results .card a:hover>img{transform:none}}\n''')
# Network-first cached shell; bump cache on release, include status page.
replace("worker.js","alilm-shell-v2.7","alilm-shell-v2.8")
replace("worker.js","'privacy/'","'privacy/','android.html'")
# Validate preservation of all page blobs, whole-book JSON and cover assets.
for p,digest in hashes.items():
    assert hashlib.sha256((ROOT/p).read_bytes()).hexdigest()==digest,p
write("robots.txt","User-agent: *\nAllow: /\nSitemap: "+NEW+"sitemap.xml\n")
write("sitemap.xml",'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join("<url><loc>"+NEW+p+"</loc></url>" for p in ("","books/nawjawan.html","books/maulvi-bezariyat.html","android.html","privacy/"))+"</urlset>\n")
write("MIGRATION-VERIFICATION.json",json.dumps({"source":"603a35d9096b5ec47271ddc0cc311f2e954131c0","page_count":sum(expected.values()),"publication_sha256":hashes,"android_release_verified":False,"cms_deployed":False},indent=2)+"\n")
print(f"Validated {sum(expected.values())} pages; preserved {len(hashes)} publication files.")
