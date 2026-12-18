"""Native UI acceptance isolated from production. Actual pages, synthetic media and mutable catalogue."""
import os, re, subprocess, time, xml.etree.ElementTree as ET
from pathlib import Path
PKG="org.alilm.library.fixtureqa"
EVIDENCE=Path("device-evidence");EVIDENCE.mkdir(exist_ok=True)
STATE=Path("/tmp/alilm-fixture-state")

def adb(*args,check=True,timeout=20):
    r=subprocess.run(["adb",*args],capture_output=True,text=True,check=check,timeout=timeout)
    return r.stdout

def ui():
    try:
        adb("shell","rm","-f","/sdcard/alilm-smoke.xml",timeout=8)
        adb("shell","uiautomator","dump","/sdcard/alilm-smoke.xml",timeout=12)
        return ET.fromstring(adb("shell","cat","/sdcard/alilm-smoke.xml",timeout=8))
    except (ET.ParseError,subprocess.SubprocessError):
        return ET.Element("unavailable")

def find(value, exact=False, document=None):
    doc=ui() if document is None else document
    for attr in ("text","content-desc"):
        for n in doc.iter("node"):
            text=n.get(attr,"")
            if (text.casefold()==value.casefold() if exact else value.casefold() in text.casefold()):return n
    return None

def wait_text(value,seconds=45,exact=False):
    end=time.monotonic()+seconds
    while time.monotonic()<end:
        n=find(value,exact)
        if n is not None:return n
        time.sleep(1)
    raise AssertionError("Missing native UI text: "+value)

def tap(n):
    x=[int(a) for a in re.findall(r"\d+",n.attrib["bounds"])]
    assert x[2]>x[0] and x[3]>x[1],n.attrib
    adb("shell","input","tap",str((x[0]+x[2])//2),str((x[1]+x[3])//2))
    time.sleep(.4)

def scroll_find(value,tries=8,exact=False):
    for _ in range(tries):
        n=find(value,exact)
        if n is not None:return n
        adb("shell","input","swipe","540","1500","540","450","350")
        time.sleep(.4)
    raise AssertionError("Could not locate "+value)

def shot(label):
    with (EVIDENCE/(label+".png")).open("wb") as f:
        subprocess.run(["adb","exec-out","screencap","-p"],stdout=f,check=True,timeout=10)
    (EVIDENCE/(label+".xml")).write_text(ET.tostring(ui(),encoding="unicode"))

def start():
    adb("shell","am","start","-n",PKG+"/org.alilm.library.Main")
    wait_text("A Repository of Knowledge and Scholarship")
    wait_text("Catalogue up to date",60)

def home():
    adb("shell","am","force-stop",PKG)
    start()

def nav(name):
    tap(wait_text("Open navigation",exact=True))
    tap(wait_text(name,exact=True))

def open_book(name):
    home();nav("Books");tap(scroll_find(name));tap(scroll_find("Read online",exact=True))

def media_state():
    return adb("shell","dumpsys","media_session")
def wait_playing():
    end=time.monotonic()+30
    while time.monotonic()<end:
        s=media_state()
        (EVIDENCE/"media-session-last.txt").write_text(s)
        if PKG in s and re.search(r"state=(?:PLAYING\(3\)|3\b)",s) and "QA audio fixture" in s:return s
        time.sleep(1)
    raise AssertionError("Synthetic audio did not enter playing state")

try:
    print("Start native catalogue",flush=True)
    for name,pages in [("نوجوان",216),("مولوی بیزاریت",126)]:
        print("Reader",name,pages,flush=True);open_book(name)
        wait_text("1 / "+str(pages),45,True);shot("reader-"+str(pages))
        tap(wait_text("Next",exact=True));wait_text("2 / "+str(pages),45,True)
        shot("page-two-"+str(pages))
        tap(wait_text("Contents",exact=True))
        deadline=time.monotonic()+30
        while time.monotonic()<deadline:
            if any(n.get("text")=="فہرست مضامین" for n in ui().iter("node")):break
            time.sleep(1)
        else:raise AssertionError("Contents dialog was not visible")
        shot("contents-"+str(pages))
        adb("shell","input","keyevent","4")
        tap(wait_text("Search book text (approximate)",exact=True))
        wait_text("متن میں تلاش / Search text",exact=True)
        tap(wait_text("Search",exact=True));wait_text("Enter at least three Urdu letters per word")
        shot("search-dialog-"+str(pages))
        tap(wait_text("Cancel",exact=True))
        # The next test restarts the app, so no delayed Back events can close a later reader.
    if os.getenv("TEST_API")=="35":
        print("Full offline book",flush=True)
        home();nav("Books");tap(scroll_find("مولوی بیزاریت"))
        tap(scroll_find("Save for offline use",exact=True));tap(wait_text("Download",exact=True))
        wait_text("Remove offline book",120,True);shot("book-saved")
        STATE.write_text("offline")
        try:
            tap(scroll_find("Read online",exact=True));wait_text("Offline copy",30);shot("offline-reader")
            adb("shell","input","keyevent","4")
            tap(scroll_find("Remove offline book",exact=True));tap(wait_text("Remove",exact=True))
            scroll_find("Save for offline use",exact=True)
        finally:STATE.write_text("initial")
        print("Live refresh against private fixture",flush=True)
        home();STATE.write_text("updated")
        tap(wait_text("Refresh catalogue",exact=True));nav("Articles")
        tap(wait_text("QA catalogue update",45));wait_text("Synthetic CMS article. Never published.",30);shot("cms-sync")
        print("PDF fixture",flush=True)
        home();nav("Articles");tap(scroll_find("QA PDF fixture"));tap(scroll_find("Read online",exact=True));wait_text("1 / 1",45,True);shot("pdf")
        print("Background audio fixture",flush=True)
        home();nav("Audio");tap(scroll_find("QA audio fixture"));tap(scroll_find("Play",exact=True));(EVIDENCE/"media-session-foreground.txt").write_text(wait_playing())
        adb("shell","input","keyevent","3");time.sleep(3);state=wait_playing()
        (EVIDENCE/"media-session.txt").write_text(state)
        adb("shell","am","force-stop",PKG)
        print("Video fixture",flush=True)
        home();nav("Videos");tap(scroll_find("QA video fixture"));tap(scroll_find("Play",exact=True));wait_text("Video ready",45,True);shot("video")
        tap(wait_text("1×",exact=True));wait_text("1.25×",20,True)
    print("Native reader acceptance passed for API",os.getenv("TEST_API"),flush=True)
except Exception:
    try:shot("failure")
    except Exception:pass
    raise
finally:STATE.write_text("initial")
