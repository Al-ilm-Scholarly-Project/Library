"""Generate conservative page-location filters from the two original PDFs, never transcript text.
Usage: python scripts/build-page-index.py naw.pdf maulvi.pdf
Requires PyMuPDF. Generated filters are approximate, not a verified transcription.
"""
import base64, json, sys, unicodedata, hashlib
from collections import defaultdict
from pathlib import Path
import fitz
BITS=32768
def norm(s):
    return ''.join(c for c in unicodedata.normalize('NFKD',s).translate(str.maketrans('يىك','ییک')) if '\u0600'<=c<='\u06ff' and unicodedata.category(c).startswith('L') and c!='ـ')
def h1(s):
    h=2166136261
    for c in s: h=((h^ord(c))*16777619)&0xffffffff
    return h
def slots(s):
    h=h1(s); step=(((h^(h>>16))*0x85ebca6b)&0xffffffff)|1
    return [(h+i*step)&(BITS-1) for i in range(3)]
def grams(s):
    for n in [3,4]:
        for i in range(len(s)-n+1):yield s[i:i+n]
def lines(page):
    rows=defaultdict(list)
    for s in page.get_texttrace():
        if 'Nastaleeq' not in s['font'] and not any(unicodedata.bidirectional(chr(c[0]))=='AL' for c in s['chars']):continue
        groups=[]
        for c in s['chars']:
            if c[1]==-1 and groups: groups[-1][2]+=chr(c[0])
            else: groups.append([c[2][0],c[2][1],chr(c[0]),c[1]])
        for x,y,t,g in groups:
            if g==3: continue # known wrongly mapped blank glyph in Jameel Noori Nastaleeq
            t=norm(t)
            if t: rows[round(y,1)].append((x,t))
    for items in rows.values():yield ''.join(s for _,s in sorted(items,key=lambda i:-i[0]))
def build(path,slug,n):
    doc=fitz.open(path);assert len(doc)==n
    pages=[]; counts=[]
    for page in doc:
        keys={g for line in lines(page) for g in grams(line)}
        mask=bytearray(BITS//8)
        for key in keys:
            for j in slots(key):mask[j//8]|=1<<(j%8)
        pages.append(base64.b64encode(mask).decode());counts.append(len(keys))
    dst=Path(__file__).resolve().parents[1]/'books'/'search'/f'{slug}.json'
    dst.parent.mkdir(parents=True,exist_ok=True)
    dst.write_text(json.dumps({'schema':1,'algorithm':'urdu-page-grams-v1','bits':BITS,'slug':slug,'pages':pages},separators=(',',':'))+'\n')
    print(slug,n,'nonempty',sum(c>0 for c in counts),'largest distinct grams',max(counts),'sha256',hashlib.sha256(dst.read_bytes()).hexdigest())
if __name__=='__main__':
    build(sys.argv[1],'nawjawan',216);build(sys.argv[2],'maulvi-bezariyat',126)
