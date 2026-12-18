"""Read-only acceptance of the owner's separately installed production candidate on their USB device.
Never clears app data, changes device security settings, uploads results, or installs any other package.
"""
import re,subprocess,time,xml.etree.ElementTree as ET
PKG="org.alilm.library"
def adb(*args,timeout=35):
    return subprocess.run(["adb",*args],capture_output=True,text=True,check=True,timeout=timeout).stdout
def ui():
    try:
        adb("shell","rm","-f","/sdcard/alilm-owner-smoke.xml")
        adb("shell","uiautomator","dump","/sdcard/alilm-owner-smoke.xml")
        return ET.fromstring(adb("shell","cat","/sdcard/alilm-owner-smoke.xml"))
    except (ET.ParseError,subprocess.SubprocessError):return ET.Element("unavailable")
def find(label,exact=False):
    for attr in ("text","content-desc"):
        for n in ui().iter("node"):
            v=n.get(attr,"")
            if (v.casefold()==label.casefold() if exact else label.casefold() in v.casefold()):return n
    return None
def wait(label,seconds=55,exact=False):
    expiry=time.monotonic()+seconds
    while time.monotonic()<expiry:
        n=find(label,exact)
        if n is not None:return n
        time.sleep(1)
    raise AssertionError("Missing UI: "+label)
def tap(n):
    x=[int(a) for a in re.findall(r"\d+",n.attrib["bounds"])]
    if len(x)!=4 or x[0]>=x[2] or x[1]>=x[3]:raise AssertionError("Control off screen")
    adb("shell","input","tap",str((x[0]+x[2])//2),str((x[1]+x[3])//2));time.sleep(.4)
size=adb("shell","wm","size")
w,h=map(int,re.findall(r"(\d+)x(\d+)",size)[-1])
def scroll_find(label,tries=16):
    for _ in range(tries):
        n=find(label)
        if n is not None:return n
        adb("shell","input","swipe",str(w//2),str(h*3//4),str(w//2),str(h//4),"350");time.sleep(.35)
    raise AssertionError("Unable to locate "+label)
def home():
    adb("shell","am","force-stop",PKG);adb("shell","am","start","-n",PKG+"/org.alilm.library.Main")
    wait("A Repository of Knowledge and Scholarship");wait("Catalogue up to date",90)
def books():
    home();tap(wait("Open navigation",exact=True));tap(wait("Books",exact=True))
def page_number(pages):
    for n in ui().iter("node"):
        m=re.search(r"(\d+) / "+str(pages)+r"\b",n.get("text",""))
        if m and "…" not in n.get("text",""):return int(m.group(1))
    return None
def wait_page(pages,number=None):
    expiry=time.monotonic()+60
    while time.monotonic()<expiry:
        n=page_number(pages)
        if n is not None and (number is None or n==number):return n
        time.sleep(1)
    raise AssertionError("Page did not load")
try:
    for title,pages,chapter,expected in [("نوجوان",216,"تبدیلی کے دروازے پر رکے ہوئے نوجوان",202),("مولوی بیزاریت",126,"مولوی اور کلیسائی نظام",48)]:
        books();tap(scroll_find(title));tap(scroll_find("Read online"))
        page=wait_page(pages)
        if page<pages:tap(wait("Next",exact=True));wait_page(pages,page+1)
        else:tap(wait("Previous",exact=True));wait_page(pages,page-1)
        tap(wait("Contents",exact=True));wait("فہرست مضامین",exact=True)
        tap(scroll_find(chapter));wait_page(pages,expected)
        tap(wait("Search book text (approximate)",exact=True));wait("متن میں تلاش / Search text",exact=True)
        tap(wait("Cancel",exact=True))
        print(f"PASS physical device: {pages}-page book, live catalogue, page navigation, corrected contents and search dialog",flush=True)
    books();tap(scroll_find("مولوی بیزاریت"))
    existing=find("Remove offline book",exact=True) is not None
    if not existing:
        tap(scroll_find("Save for offline use"));tap(wait("Download",exact=True))
        wait("Remove offline book",300,True)
    tap(scroll_find("Read online"));wait("Offline copy",90)
    page=wait_page(126)
    if page<126:tap(wait("Next",exact=True));wait_page(126,page+1)
    else:tap(wait("Previous",exact=True));wait_page(126,page-1)
    if not existing:
        adb("shell","input","keyevent","4")
        tap(scroll_find("Remove offline book"));tap(wait("Remove",exact=True))
        wait("Save for offline use",60,True)
    print("PASS physical device: complete private book save, local-copy reading and navigation (pre-existing copy preserved)")
    print("PHYSICAL ANDROID READER AND LIVE CATALOGUE CHECKS PASSED")
finally:
    try:adb("shell","rm","-f","/sdcard/alilm-owner-smoke.xml")
    except Exception:pass
