"""Read-only UI acceptance against the public library. No CMS writes or live test publications."""
import os, re, subprocess, time, xml.etree.ElementTree as ET
from pathlib import Path

PKG = "org.alilm.library.nativeqa"
EVIDENCE = Path("device-evidence")
EVIDENCE.mkdir(exist_ok=True)

def adb(*args, check=True):
    return subprocess.run(["adb",*args], capture_output=True, text=True, check=check, timeout=40).stdout

def ui():
    adb("shell","uiautomator","dump","/sdcard/alilm-smoke.xml")
    return ET.fromstring(adb("shell","cat","/sdcard/alilm-smoke.xml"))

def wait_text(value, seconds=90):
    end=time.monotonic()+seconds
    while time.monotonic()<end:
        document=ui()
        for node in document.iter("node"):
            if value in node.get("text",""):
                return node
        time.sleep(2)
    raise AssertionError("Missing native UI text: "+value)

def visible(value):
    for node in ui().iter("node"):
        if value in node.get("text",""):
            return node
    return None

def tap(node):
    coords=[int(x) for x in re.findall(r"\d+",node.attrib["bounds"])]
    adb("shell","input","tap",str((coords[0]+coords[2])//2),str((coords[1]+coords[3])//2))

def scroll_find(value, tries=10):
    for _ in range(tries):
        node=visible(value)
        if node is not None: return node
        adb("shell","input","swipe","540","1500","540","450","350")
        time.sleep(1)
    raise AssertionError("Could not locate "+value)

def shot(label):
    with (EVIDENCE/(label+".png")).open("wb") as f:
        subprocess.run(["adb","exec-out","screencap","-p"],stdout=f,check=True,timeout=20)
    (EVIDENCE/(label+".xml")).write_text(ET.tostring(ui(),encoding="unicode"))

def home():
    adb("shell","am","force-stop",PKG)
    adb("shell","am","start","-n",PKG+"/org.alilm.library.Main")
    wait_text("A Repository of Knowledge and Scholarship")

def open_book(title):
    home()
    tap(wait_text("Books"))
    tap(scroll_find(title))
    tap(scroll_find("Read online"))

try:
    for name,pages in [("نوجوان",216),("مولوی بیزاریت",126)]:
        open_book(name)
        wait_text("1 / "+str(pages),120)
        shot("reader-"+str(pages))
        tap(wait_text("Next"));wait_text("2 / "+str(pages),120)
        shot("page-two-"+str(pages))
        tap(wait_text("Contents"));wait_text("فہرست مضامین")
        adb("shell","input","keyevent","4")
        adb("shell","input","keyevent","4")
    if os.getenv("TEST_API")=="35":
        # Test the complete private offline workflow on Android 15.
        home();tap(wait_text("Books"));tap(scroll_find("مولوی بیزاریت"))
        tap(scroll_find("Save for offline use"));tap(wait_text("Download"))
        wait_text("Book available offline.",600);shot("book-saved")
        adb("shell","cmd","connectivity","airplane-mode","enable")
        try:
            tap(scroll_find("Read online"));wait_text("Offline copy",120)
            shot("offline-reader")
            adb("shell","input","keyevent","4")
            tap(scroll_find("Remove offline book"));tap(wait_text("Remove"))
            wait_text("Save for offline use")
        finally:
            adb("shell","cmd","connectivity","airplane-mode","disable")
    print("Native catalogue, both readers, page navigation and contents passed.")
except Exception:
    try: shot("failure")
    except Exception: pass
    raise
