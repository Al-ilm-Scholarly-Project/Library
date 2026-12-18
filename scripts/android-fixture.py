"""Private test server: actual book pages, and synthetic, unpublished media/catalogue updates."""
import base64, copy, hashlib, http.server, json, os, re, tempfile, zlib
from pathlib import Path
from urllib.parse import urlsplit, unquote
ROOT=Path(__file__).resolve().parents[1]
TMP=Path(tempfile.mkdtemp(prefix="alilm-fixture-"))
CAT=json.loads((ROOT/"catalog.json").read_text())
STATE=Path(os.environ.get("FIXTURE_STATE","/tmp/alilm-fixture-state"))
STATE.write_text("initial")
# Deterministic private media generated from a 440 Hz tone and a solid-colour test card.
# Embedded compressed fixtures avoid installing optional codecs on hosted runners.
(TMP/'tone.mp3').write_bytes(zlib.decompress(base64.b64decode(
    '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'
    'ECBAgADR/+h/gAABAgQIECBAgAABAgQIECBAgADR/1gCIECAAAECBAgQIECAAAECBAgQIED0P5YACBAgQIAAAQIECBAgQIAAAQIE'
    'CBD9jyUAAgQIECBAgAABAgQIECBAgAABAkT/YwmAAAECBAgQIECAAAECBAgQIECA6H/0P6YNCBAgQIAAAQIECBAgQIAAAQIEiP5H'
    '/wMECBAgQIAAAQIECBAgQIAAAQIEiP7HEgABAgQIECBAgAABAgQIECBAgAABov+xBECAAAECBAgQIECAAAECBAgQIECA6H8sARAg'
    'QIAAAQIECBAgQIAAAQIECBAg+h9LAAQIECBAgAABAgQIECBAgAABAkT/o/+xBECAAAECBAgQIECAAAECBAgQIED0P/ofIECAAAEC'
    'BAgQIECAAAECBAgQIED0P/ofIECAAAECBAgQIECAAAECBAgQIED0P5YACBAgQIAAAQIECBAgQIAAAQIECBD9jyUAAgQIECBAgAAB'
    'AgQIECBAgAABAkT/YwmAAAECBAgQIECAAAECBAgQIECAANH/WAIgQIAAAQIECBAgQIAAAQIECBAg+h/9j2kDAgQIECBAgAABAgQI'
    'ECBAgAABov/R/wABAgQIECBAgAABAgQIECBAgAABov+xBECAAAECBAgQIECAAAECBAgQIECA6H8sARAgQIAAAQIECBAgQIAAAQIE'
    'CBAg+h9LAAQIECBAgAABAgQIECBAgAABAgSI/scSAAECBAgQIECAAAECBAgQIECAANH/6H9MGxAgQIAAAQIECBAgQIAAAQIECBD9'
    'j/4HCBAgQIAAAQIECBAgQIAAAQIECBD9jyUAAgQIECBAgAABAgQIECBAgAABAkT/YwmAAAECBAgQIECAAAECBAgQIECAANH/WAIg'
    'QIAAAQIECBAgQIAAAQIECBAgQPQ/lgAIECBAgAABAgQIECBAgAABAgQIEP2PJQACBAgQIECAAAECBAgQIECAAAGi/9H/mDYgQIAA'
    'AQIECBAgQIAAAQIECBAg+h/9DxAgQIAAAQIECBAgQIAAAQIECBAg+h9LAAQIECBAgAABAgQIECBAgAABAgSI/scSAAECBAgQIECA'
    'AAECBAgQIECAAAGi/7EEQIAAAQIECBAgQIAAAQIECBAgQIDofywBECBAgAABAgQIECBAgAABAgQIEP2P/se0AQECBAgQIECAAAEC'
    'BAgQIECAANH/6H+AAAECBAgQIECAAAECBAgQIECAANH/WAIgQIAAAQIECBAgQIAAAQIECBAgQPQ/lgAIECBAgAABAgQIECBAgAAB'
    'AgQIEP2PJQACBAgQIECAAAECBAgQIECAAAECRP9jCYAAAQIECBAgQIAAAQIECBAgQIAA0f9YAiBAgAABAgQIECBAgAABAgQIECD6'
    'H/2PaQMCBAgQIECAAAECBAgQIECAAAGi/9H/AAECBAgQIECAAAECBAgQIECAAAGi/7EEQIAAAQIECBAgQIAAAQIECBAgQIDofywB'
    'ECBAgAABAgQIECBAgAABAgQIECD6H0sABAgQIECAAAECBAgQIECAAAECBIj+xxIAAQIECBAgQIAAAQIECBAgQIAA0f/of0wbECBA'
    'gAABAgQIECBAgAABAgQIEP2P/gcIECBAgAABAgQIECBAgAABAgQIEP2PJQACBAgQIECAAAECBAgQIECAAAECRP9jCYAAAQIECBAg'
    'QIAAAQIECBAgQIAA0f9YAiBAgAABAgQIECBAgAABAgQIECBA9D+WAAgQIECAAAECBAgQIECAAAECBAgQ/Y8lAAIECBAgQIAAAQIE'
    'CBAgQIAAAaL/0f8AAQIECBAgQIAAAQIECBAgQIAAAaL/0f8AAQIECBAgQIAAAQIECBAgQIAAAaL/sQRAgAABAgQIECBAgAABAgQI'
    'ECBAgOh/LAEQIECAAAECBAgQIECAAAECBAgQIPofSwAECBAgQIAAAQIECBAgQIAAAQIEiP7HEgABAgQIECBAgAABAgQIECBAgADR'
    '/+h/TBsQIECAAAECBAgQIECAAAECBAgQ/Y/+BwgQIECAAAECBAgQIECAAAECBAgQ/Y8lAAIECBCg/y+gf+r6b0H/1PVvm/lOIg=='
)))
(TMP/'video.mp4').write_bytes(zlib.decompress(base64.b64decode(
    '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'
)))
# Generate a minimal, valid one-page PDF. Only internal fixture text; no scholar content.
stream=b"BT /F1 18 Tf 40 120 Td (Private QA fixture) Tj ET"
objs=[b"<< /Type /Catalog /Pages 2 0 R >>",b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 250 180] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",b"<< /Length "+str(len(stream)).encode()+b" >>\nstream\n"+stream+b"\nendstream"]
pdf=bytearray(b"%PDF-1.4\n"); offsets=[0]
for i,obj in enumerate(objs,1):
    offsets.append(len(pdf));pdf+=f"{i} 0 obj\n".encode()+obj+b"\nendobj\n"
xref=len(pdf);pdf+=b"xref\n0 6\n0000000000 65535 f \n"
for x in offsets[1:]:pdf+=f"{x:010d} 00000 n \n".encode()
pdf+=f"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
(TMP/"fixture.pdf").write_bytes(pdf)
def item(slug,title,kind,**kw):
    return dict(slug=slug,title=title,kind=kind,language="en",author="Private QA fixture",access="read",updated="2026-12-18",**kw)
UPDATED=copy.deepcopy(CAT)
UPDATED["items"] += [item("qa-article","QA catalogue update","article",body="Synthetic CMS article. Never published."),
    item("qa-audio","QA audio fixture","audio",file="/qa/tone.mp3",format=".mp3"),
    item("qa-video","QA video fixture","video",file="/qa/video.mp4",format=".mp4"),
    item("qa-pdf","QA PDF fixture","research",file="/qa/fixture.pdf",format=".pdf")]
class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        p=unquote(urlsplit(self.path).path)
        state=STATE.read_text().strip()
        if state=="offline":self.send_error(503);return
        if p=="/api/v1/catalog/":
            data=json.dumps(UPDATED if state=="updated" else CAT,ensure_ascii=False).encode()
            etag='"'+hashlib.sha256(data).hexdigest()+'"'
            if self.headers.get("If-None-Match")==etag:
                self.send_response(304);self.send_header("ETag",etag);self.end_headers();return
            self.send_response(200);self.send_header("Content-Type","application/json");self.send_header("ETag",etag);self.send_header("Content-Length",str(len(data)));self.end_headers();self.wfile.write(data);return
        if p.startswith("/books/"):f=(ROOT/p.lstrip("/")).resolve();base=ROOT/"books"
        elif p.startswith("/qa/"):f=(TMP/p[4:]).resolve();base=TMP
        else:self.send_error(404);return
        if not f.is_relative_to(base) or not f.is_file():self.send_error(404);return
        ext=f.suffix; mime={".json":"application/json",".webp":"image/webp",".mp3":"audio/mpeg",".mp4":"video/mp4",".pdf":"application/pdf"}.get(ext,"application/octet-stream")
        size=f.stat().st_size; start=0; end=size-1; status=200
        r=self.headers.get("Range")
        if r:
            m=re.fullmatch(r"bytes=(\d+)-(\d*)",r)
            if not m:self.send_error(416);return
            start=int(m[1]);end=min(end,int(m[2])) if m[2] else end;status=206
            if start>end:self.send_error(416);return
        self.send_response(status);self.send_header("Content-Type",mime);self.send_header("Accept-Ranges","bytes");self.send_header("Content-Length",str(end-start+1))
        if status==206:self.send_header("Content-Range",f"bytes {start}-{end}/{size}")
        self.end_headers()
        try:
            with f.open("rb") as inp:inp.seek(start);self.wfile.write(inp.read(end-start+1))
        except (BrokenPipeError,ConnectionResetError):pass
print("Private fixture server ready",flush=True)
http.server.ThreadingHTTPServer(("127.0.0.1",8765),Handler).serve_forever()
