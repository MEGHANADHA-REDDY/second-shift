"""Build source downloads or three origin-bound static bundles without publishing."""
from pathlib import Path
from io import BytesIO
from zipfile import ZIP_DEFLATED, ZipFile
from urllib.parse import urlsplit
import sys
import re

ROOT = Path(__file__).resolve().parent
SITES = ("second", "willow", "eastside")
DEFAULTS = ("https://second-shift-rescue.congenialacorn32.chatgpt.site",
            "https://willow-pantry-demo.congenialacorn32.chatgpt.site",
            "https://eastside.invalid")

def archive(entries):
    out = BytesIO()
    with ZipFile(out, "w", ZIP_DEFLATED) as bundle:
        for name, data in sorted(entries.items()):
            bundle.writestr(name, data)
    with ZipFile(out) as check:
        assert check.testzip() is None
    return out.getvalue()

def files(site):
    folder = ROOT/site/"dist"
    return {p.relative_to(folder).as_posix(): p.read_bytes()
            for p in folder.rglob("*") if p.is_file() and p.suffix in
            {".js",".mjs",".json",".css",".html",".txt",".md"}}

def build(origins=None):
    sites = {site: files(site) for site in SITES}
    for site in SITES:
        assert sites[site]["relay.js"] == sites["second"]["relay.js"]
    sources = {site+"/dist/"+name: data for site, entries in sites.items()
               for name, data in entries.items()}
    for name in ("start.py","Start-Windows.bat","Build-Deployment.bat","browser_test.py","release.py",
                 "START-HERE.md","AUDIT.md","second/LICENSE.txt","second/README.md",
                 "second/test.mjs","second/browser.mjs","second/session.mjs","README.md","LICENSE","docs/two-receivers.png"):
        sources[name] = (ROOT/name).read_bytes()
    source = archive(sources)
    if origins is None:
        dest = ROOT/"second/dist"
        (dest/"source.zip").write_bytes(source)
        (dest/"receiver.zip").write_bytes(archive(sites["willow"]))
        print("Updated source and SDK archives")
        return
    if len(origins)!=3 or len(set(origins))!=3:
        raise ValueError("Supply three distinct HTTPS origins, planner first, then Willow and Eastside")
    for url in origins:
        u=urlsplit(url)
        if (not re.fullmatch(r"https://[a-z0-9.-]+(?::[0-9]+)?",url)
            or not u.hostname or u.hostname.endswith(".invalid") or u.port == 0):
            raise ValueError("Use lowercase HTTPS origins without paths or trailing slashes")
    out=ROOT/"release"
    out.mkdir(exist_ok=True)
    for site, entries in sites.items():
        for key,data in entries.items():
            for old,new in zip(DEFAULTS,origins):
                data=data.replace(old.encode(),new.encode())
            entries[key]=data
        # Netlify / Cloudflare Pages format. Other hosts need equivalent headers.
        frames = "'none'" if site=="second" else origins[0]
        headers = ("/*\n  Access-Control-Allow-Origin: *\n  X-Content-Type-Options: nosniff\n"
                   "  Referrer-Policy: no-referrer\n  Cache-Control: no-cache\n"
                   f"  Content-Security-Policy: frame-ancestors {frames}")
        if site=="second":
            headers += f"; frame-src {origins[1]} {origins[2]}"
        entries["_headers"]=(headers+"\n").encode()
    sites["second"]["source.zip"]=source
    sites["second"]["receiver.zip"]=archive(sites["willow"])
    for site, entries in sites.items():
        (out/(site+".zip")).write_bytes(archive(entries))
    print("Built three static archives in release. Nothing uploaded.")

if __name__=="__main__":
    if sys.argv[1:] == ["--interactive"]:
        print("Build local deployment ZIPs. No files will be uploaded.")
        urls = []
        for name,default in zip(("Planner","Willow","Eastside"),DEFAULTS):
            fallback = "" if default.endswith(".invalid") else default
            suffix = f" [{fallback}]" if fallback else " (required)"
            urls.append(input(name + " HTTPS origin" + suffix + " > ").strip().rstrip("/") or fallback)
        build(urls)
    else:
        build(sys.argv[1:] or None)
