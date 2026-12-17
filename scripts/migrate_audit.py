"""Read-only regression checks for the independent Al Ilm library."""
from pathlib import Path
from urllib.parse import urlsplit
import base64, json
root=Path(__file__).resolve().parents[1]
catalog=json.loads((root/"catalog.json").read_text(encoding="utf-8"))
assert catalog["schema"]==1
items={p["slug"]:p for p in catalog["items"]}
expected={"nawjawan":216,"maulvi-bezariyat":126}
for slug,count in expected.items():
    p=items[slug]
    assert p["author"]=="محسن خان" and p["language"]=="ur" and p["pages"]==count
    for field in ("cover","reader","web","url"):
        path=urlsplit(p[field]).path.lstrip("/")
        assert (root/path).is_file(), (slug,field)
    assert all(1<=int(n)<=count for n,_ in p["toc"])
    for n in range(1,count+1):
        data=json.loads((root/f"books/{slug}/{n}.json").read_text())
        image=base64.b64decode(data["image"],validate=True)
        assert image[:4]==b"RIFF" and image[8:12]==b"WEBP",(slug,n)
        assert all(1<=int(link[0])<=count for link in data["links"]),(slug,n)
    cover=(root/urlsplit(p["cover"]).path.lstrip("/")).read_bytes()
    assert cover[:4]==b"RIFF" and cover[8:12]==b"WEBP",slug
    reader=(root/f"books/{slug}.html").read_text()
    assert 'dir="rtl"' in reader and 'lang="ur"' in reader
    assert "min-height:44px" in reader and "ilm.reader.theme" in reader
assert "https://al-ilm-scholarly-project.github.io/Library/" in (root/"index.html").read_text()
print(f"Validated {sum(expected.values())} page files, cover formats, catalogue, RTL reader and accessibility hooks.")
