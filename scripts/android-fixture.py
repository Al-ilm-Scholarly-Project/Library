"""Private test server: actual book pages, and synthetic, unpublished media/catalogue updates."""
import copy, hashlib, http.server, json, os, re, subprocess, tempfile
from pathlib import Path
from urllib.parse import urlsplit, unquote
ROOT=Path(__file__).resolve().parents[1]
TMP=Path(tempfile.mkdtemp(prefix="alilm-fixture-"))
CAT=json.loads((ROOT/"catalog.json").read_text())
STATE=Path(os.environ.get("FIXTURE_STATE","/tmp/alilm-fixture-state"))
STATE.write_text("initial")
def generate(name,args):
    subprocess.run(["ffmpeg","-nostdin","-hide_banner","-loglevel","error","-y",*args,str(TMP/name)],check=True,timeout=60)
generate("tone.mp3",["-f","lavfi","-i","sine=frequency=440:duration=90","-c:a","libmp3lame","-b:a","32k"])
generate("video.mp4",["-f","lavfi","-i","testsrc2=size=320x180:rate=12:duration=30","-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart"])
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
