#!/usr/bin/env python3
"""Build the public portfolio demo of Meridian Interface · Agent Dashboard.

Reads agent-dashboard.html (the claude.ai artifact source) and writes public/:
  index.html             standalone page: doctype, charset, viewport, link previews, CSP, demo config
  favicon.png            32 px Meridian mark
  apple-touch-icon.png   180 px Meridian mark on the light surface
  og-image.png           1200 x 630 link-preview image (rendered with headless Chrome)
  vercel.json            security headers for Vercel hosting (ignored by other hosts)
  fonts/                 Geist and Geist Mono, served with the page instead of from Google

Run from the project folder:  python3 tools/build_public.py
Re-run after any change to the source. Edit the three URLs below first.
"""
import base64, hashlib, json, os, re, shutil, subprocess, sys, tempfile, urllib.parse

# ---------- edit these before publishing ----------
SITE_URL = "https://meridianinterface.com/demos/agent-dashboard/"   # where public/ will be served (used for link previews)
CONTACT_URL = "https://meridianinterface.com"       # "Work with Meridian Interface" button
VIDEO_URL = ""                                      # optional screen recording of the full version (https)
FRAME_ANCESTORS = ["'self'"]                        # sites allowed to embed the demo (vercel.json only; the website sets its own headers)
# ---------------------------------------------------

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "agent-dashboard.html")
OUT = os.path.join(ROOT, "public")
MARK = os.path.join(ROOT, "assets", "brand", "meridian-mark.png")   # the transparent Meridian Interface mark
FONTS = os.path.join(ROOT, "assets", "fonts")                       # fonts.css, the woff2 files and OFL.txt
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

TITLE = "Meridian Agent Dashboard · Interactive demo"
DESC = ("An agent CRM by Meridian Interface: pipeline, contacts and AI agents in a quiet-glass dashboard. "
        "Interactive demo with sample data.")


def https(u):
    return bool(re.fullmatch(r"https://[^\s\"'<>]+", u or ""))


def main():
    for name, u in (("SITE_URL", SITE_URL), ("CONTACT_URL", CONTACT_URL)):
        if not https(u):
            sys.exit(f"{name} must be an https URL")
    if VIDEO_URL and not https(VIDEO_URL):
        sys.exit("VIDEO_URL must be empty or an https URL")
    site = SITE_URL if SITE_URL.endswith("/") else SITE_URL + "/"

    src = open(SRC, encoding="utf-8").read()
    # the artifact's own title and viewer-only meta are replaced by a real <head>
    body = re.sub(r"^\s*<title>.*?</title>\s*", "", src, count=1, flags=re.S)
    body = re.sub(r'<meta name="claude:viewport-fit-sides"[^>]*>\s*', "", body, count=1)
    # the artifact loads its fonts from Google; the public page serves its own copies, so the first
    # paint doesn't wait on another site and the page makes no third-party requests at all
    for f in re.findall(r'<link rel="(?:preconnect|stylesheet)"[^>]*>', body):
        body = body.replace(f, "", 1)
    font_css = open(os.path.join(FONTS, "fonts.css"), encoding="utf-8").read()

    config = "window.MERIDIAN_DEMO=" + json.dumps({"contact": CONTACT_URL, "video": VIDEO_URL, "site": site}) + ";"
    scripts = [config] + re.findall(r"<script>(.*?)</script>", body, re.S)
    hashes = " ".join("'sha256-" + base64.b64encode(hashlib.sha256(s.encode("utf-8")).digest()).decode() + "'" for s in scripts)
    csp = ("default-src 'self'; "
           f"script-src {hashes}; "
           "style-src 'self' 'unsafe-inline'; "
           "font-src 'self'; "
           "img-src 'self' data: blob:; "
           "connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")

    esc = lambda t: t.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;")
    head = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="{csp}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>{esc(TITLE)}</title>
<meta name="description" content="{esc(DESC)}">
<link rel="canonical" href="{esc(site)}">
<link rel="icon" type="image/png" sizes="32x32" href="favicon.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="theme-color" content="#f4f5f7" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0d0e10" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Meridian Interface">
<meta property="og:title" content="{esc(TITLE)}">
<meta property="og:description" content="{esc(DESC)}">
<meta property="og:url" content="{esc(site)}">
<meta property="og:image" content="{esc(site)}og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The Meridian Agent Dashboard overview: KPIs, revenue chart and agent activity">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(TITLE)}">
<meta name="twitter:description" content="{esc(DESC)}">
<meta name="twitter:image" content="{esc(site)}og-image.png">
<link rel="preload" href="fonts/geist-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/geist-mono-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>{font_css}</style>
<script>{config}</script>
</head>
<body>
<noscript><p style="font:15px/1.5 system-ui,sans-serif;margin:48px auto;max-width:36em;padding:0 16px">This interactive demo of the Meridian Interface Agent Dashboard needs JavaScript. Turn it on and reload the page.</p></noscript>
"""
    os.makedirs(OUT, exist_ok=True)
    shutil.rmtree(os.path.join(OUT, "fonts"), ignore_errors=True)
    shutil.copytree(FONTS, os.path.join(OUT, "fonts"), ignore=shutil.ignore_patterns("fonts.css"))
    page = head + body.strip() + "\n</body>\n</html>\n"
    open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(page)

    headers = [
        {"key": "Content-Security-Policy", "value": csp + "; frame-ancestors " + " ".join(FRAME_ANCESTORS)},
        {"key": "X-Frame-Options", "value": "SAMEORIGIN"},
        {"key": "Cross-Origin-Opener-Policy", "value": "same-origin"},
        {"key": "X-Content-Type-Options", "value": "nosniff"},
        {"key": "Referrer-Policy", "value": "strict-origin-when-cross-origin"},
        {"key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=(), payment=()"},
        {"key": "Strict-Transport-Security", "value": "max-age=31536000; includeSubDomains"},
    ]
    json.dump({"headers": [{"source": "/(.*)", "headers": headers}]}, open(os.path.join(OUT, "vercel.json"), "w"), indent=2)

    # icons from the real Meridian mark (the source file is only read)
    subprocess.run(["sips", "-Z", "32", "-s", "format", "png", MARK, "--out", os.path.join(OUT, "favicon.png")], check=True, capture_output=True)
    mark_b64 = base64.b64encode(open(MARK, "rb").read()).decode()
    if os.path.exists(CHROME):
        with tempfile.TemporaryDirectory() as tmp:
            shutil.copytree(os.path.join(OUT, "fonts"), os.path.join(tmp, "fonts"))
            icon = os.path.join(tmp, "icon.html")
            open(icon, "w").write(f'<!doctype html><html><body style="margin:0;width:180px;height:180px;background:#f4f5f7;display:grid;place-items:center"><img src="data:image/png;base64,{mark_b64}" style="width:118px"></body></html>')
            shot(icon, os.path.join(OUT, "apple-touch-icon.png"), 180, 180, tmp)
            # link preview: the real dashboard overview, with the first-visit note suppressed
            og = os.path.join(tmp, "og.html")
            open(og, "w", encoding="utf-8").write(page.replace("<script>" + config + "</script>", "<script>try{localStorage.setItem('prism.seenAbout','1')}catch(e){}" + config + "</script>", 1).replace(f"script-src {hashes};", "script-src 'unsafe-inline';", 1))
            shot(og + "#overview", os.path.join(OUT, "og-image.png"), 1200, 630, tmp, wait=4000)
    else:
        print("Chrome not found: apple-touch-icon.png and og-image.png were not generated")
        shutil.copy(os.path.join(OUT, "favicon.png"), os.path.join(OUT, "apple-touch-icon.png"))

    built = open(os.path.join(OUT, "index.html"), encoding="utf-8").read()
    found = re.findall(r"<script>(.*?)</script>", built, re.S)
    want = {"'sha256-" + base64.b64encode(hashlib.sha256(x.encode("utf-8")).digest()).decode() + "'" for x in found}
    if want != set(hashes.split()):
        sys.exit("CSP hashes do not match the inline scripts: build stopped")
    stray = [f for f in os.listdir(OUT) if f not in {"index.html", "favicon.png", "apple-touch-icon.png", "og-image.png", "vercel.json", "fonts"}]
    if stray:
        sys.exit("Unexpected files in public/: " + ", ".join(stray))
    print("Built", OUT)
    for f in sorted(os.listdir(OUT)):
        print(f"  {f:22} {os.path.getsize(os.path.join(OUT, f)):>8} bytes")


def shot(path, out, w, h, tmp, wait=1500):
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                    f"--user-data-dir={os.path.join(tmp, 'profile')}", f"--window-size={w},{h}", f"--virtual-time-budget={wait}",
                    f"--screenshot={out}", "file://" + urllib.parse.quote(path, safe="/#")], check=True, capture_output=True, timeout=120)


if __name__ == "__main__":
    main()
