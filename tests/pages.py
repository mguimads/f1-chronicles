"""Opens every page of the site in a real browser and reports what is broken.

    python3 tests/pages.py                 every page, at 1280 and 390 px
    python3 tests/pages.py --only LFA      only pages whose path contains "LFA"
    python3 tests/pages.py --root DIR      test a built copy of the site instead of the repository
    python3 tests/pages.py --all           no sampling (see "crawl" below)
    python3 tests/pages.py --dark          ask the site for its dark colours
    python3 tests/pages.py --axe FILE      also run accessibility checks; FILE is axe.min.js (npm pack axe-core)

Fails (exit code 1) on: script errors, console errors, missing local files, pages that scroll
sideways or cut content off, and links to local pages that do not exist. Known, accepted problems are listed in
tests/pages.json with a reason; anything else is a regression.
tests/pages.json: "site" is the folder to test (build it first). With "crawl" the page list comes from
following links from the home page, testing at most that many pages of each kind; "spa" serves index.html
for unknown addresses, as the real host does; "states" are views reached by clicking; "error_text" is what
the site shows when a page fails to load.
Requests to other hosts are blocked, so the result does not depend on the network. They are
listed at the end. This does not test gameplay, charts' content or real devices.
Needs: pip install playwright, and Google Chrome (set CHROME=/path if it is elsewhere).
"""
import argparse, asyncio, collections, functools, http.server, json, os, re, subprocess, sys, threading
from urllib.parse import unquote, urlsplit
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
CFG = json.load(open(os.path.join(HERE, "pages.json"), encoding="utf-8"))
WIDTHS = [(1280, 800), (390, 844)]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        if CFG.get("spa") and "." not in self.path.split("?")[0].rsplit("/", 1)[-1] and not os.path.exists(self.translate_path(self.path)): self.path = "/index.html"
        return super().send_head()
    def log_message(self, *a): pass
    def handle(self):
        try: super().handle()
        except (ConnectionError, BrokenPipeError): pass


def pages(root):
    if root == REPO:
        out = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard", "*.html"],
                             cwd=root, capture_output=True, text=True, check=True).stdout
        found = [p for p in out.split("\0") if p and os.path.exists(os.path.join(root, p))]
    else:
        found = [os.path.relpath(os.path.join(d, f), root) for d, _, fs in os.walk(root) for f in fs if f.endswith(".html")]
    return sorted(p for p in found if not any(re.search(x, p) for x in CFG.get("skip", [])))


def address(page_path, href):
    """The address a link leads to, relative to the site root; None if it leaves the site or stays on the page."""
    u = urlsplit(href)
    if u.scheme or u.netloc: return None
    here = page_path.split("#")[0].split("?")[0]
    if u.fragment.startswith("/"): return (here if not u.path else u.path.lstrip("/")) + "#" + u.fragment
    if not u.path: return None
    if u.path.startswith("/"): return unquote(u.path).lstrip("/")
    return os.path.normpath(os.path.join(here if here.endswith("/") else os.path.dirname(here), unquote(u.path))) + ("/" if u.path.endswith("/") else "")


def kind(addr):
    """Pages of one kind differ only in the last parts of the address: president/3 and president/16 are one kind."""
    path, _, frag = addr.partition("#")
    parts = [x for x in (frag or path).split("?")[0].split("/") if x]
    return ("#" if frag else "") + (parts[0] if parts else "") + "/*" * (len(parts) - 1)


async def check(browser, base, root, page, size, outside, above, found, axe, dark=False):
    page_path, clicks = (page, []) if isinstance(page, str) else (page["path"], page["click"])
    label = (page_path or "(home)") + "".join(" > " + c for c in clicks)
    problems = []
    ctx = await browser.new_context(viewport={"width": size[0], "height": size[1]}, reduced_motion="reduce", color_scheme="dark" if dark else "light", service_workers="block")
    page = await ctx.new_page()

    async def route(r):
        u = r.request.url
        if u.startswith((base, "data:", "blob:")): return await r.continue_()
        outside[urlsplit(u).netloc].add(label)
        await r.abort()
    await page.route("**/*", route)
    page.on("pageerror", lambda e: problems.append("script error: " + str(e).split("\n")[0][:200]))
    page.on("response", lambda r: problems.append("missing file: " + unquote(r.url[len(base):])) if r.status >= 400 and r.url.startswith(base) and not r.url.endswith("/favicon.ico") else None)
    # "Failed to load resource" repeats what the two lines above report, or is a blocked outside request
    page.on("console", lambda m: problems.append("console error: " + m.text[:200]) if m.type == "error" and "Failed to load resource" not in m.text else None)
    try:
        await page.goto(base + page_path, wait_until="load", timeout=60000)
        if CFG.get("wait"): await page.wait_for_selector(CFG["wait"], timeout=20000)
        for c in clicks: await page.locator(c).first.click(timeout=8000); await page.wait_for_timeout(250)
        # walk down the page so that lazy images and scroll-triggered charts load
        await page.evaluate("""async () => { const h = Math.min(document.documentElement.scrollHeight, 30000);
            for (let y = 0; y < h; y += 700) { scrollTo(0, y); await new Promise(r => setTimeout(r, 15)); } scrollTo(0, 0); }""")
        await page.wait_for_timeout(CFG.get("settle_ms", 300))
        r = await page.evaluate("""() => { scrollTo({left: 9999, top: 0, behavior: 'instant'}); const x = Math.round(scrollX); let who = '';
            const cut = [document.documentElement, document.body].some(e => /hidden|clip/.test(getComputedStyle(e).overflowX));
            if (x > 1) { scrollTo({left: 0, top: 0, behavior: 'instant'}); let best = innerWidth + 1;
              for (const e of document.body.querySelectorAll('*')) { const b = e.getBoundingClientRect(); if (b.width && b.right > best) { best = b.right;
                who = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\\s+/).join('.') : ''); } } }
            return {x, who, cut, text: document.body.innerText.trim().length, media: document.querySelectorAll('canvas,img,svg,iframe').length,
              links: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'))}; }""")
        # a page that hides its overflow cannot be scrolled by hand; there, only report content that is clearly cut off
        if r["cut"] and r["x"] > 20: problems.append(f"content cut off on the right by {r['x']} px ({r['who'][:80]})")
        elif not r["cut"] and r["x"] > 1: problems.append(f"scrolls sideways by {r['x']} px ({r['who'][:80]})")
        if not r["text"] and not r["media"]: problems.append("page is empty")
        if CFG.get("error_text") and await page.get_by_text(re.compile(CFG["error_text"])).count(): problems.append("the site's own error message is showing")
        if axe:
            await page.evaluate(axe)
            for v in await page.evaluate("""async () => (await axe.run(document, {resultTypes: ['violations'], runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']})).violations
                .filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => [v.id, v.impact, v.nodes.length, v.nodes[0].target.join(' '), (v.nodes[0].any[0] || v.nodes[0].all[0] || {message: ''}).message])"""):
                problems.append(f"accessibility, {v[1]}: {v[0]} x{v[2]} ({v[3][:70]}) {v[4][:140]}")
        if size == WIDTHS[0]:
            if CFG.get("crawl"): found.update(a for a in (address(page_path, l) for l in r["links"]) if a is not None and not a.startswith(".."))
            for link in sorted(set(r["links"])):
                u = urlsplit(link)
                if u.scheme or u.netloc or not u.path or CFG.get("spa"): continue
                rel = os.path.normpath(address(page_path, u.path) or ".")
                if rel.startswith(".."): above.add(rel); continue   # leaves the site folder: cannot be checked here
                full = os.path.join(root, rel)
                if os.path.isdir(full): full = os.path.join(full, "index.html")
                if not os.path.exists(full): problems.append("dead link: " + rel)
    except Exception as e:
        problems.append("could not test: " + str(e).split("\n")[0][:200])
    await ctx.close()
    return [(label, size[0], p) for p in dict.fromkeys(problems)]


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default=""); ap.add_argument("--root", default=os.path.join(REPO, CFG.get("site", "."))); ap.add_argument("--all", action="store_true"); ap.add_argument("--axe"); ap.add_argument("--dark", action="store_true"); ap.add_argument("--jobs", type=int, default=4)
    a = ap.parse_args()
    root = os.path.abspath(a.root)
    axe = open(a.axe, encoding="utf-8").read() if a.axe else None
    crawl = CFG.get("crawl")
    match = lambda p: a.only.lower() in str(p).lower()
    todo = CFG.get("start", [""]) if crawl else [p for p in pages(root) if match(p)]
    todo = todo + [s for s in CFG.get("states", []) if match(s)]
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=root))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_port}/"
    outside, above, results, gate = collections.defaultdict(set), set(), [], asyncio.Semaphore(a.jobs)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"),
            args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])

        async def one(p, s):
            async with gate: results.extend(await check(browser, base, root, p, s, outside, above, found, axe, a.dark))
        found, done, count = set(), [], collections.Counter()
        while todo:
            await asyncio.gather(*(one(p, s) for p in todo for s in WIDTHS)); done += todo; todo = []
            for p in sorted(found - {d for d in done if isinstance(d, str)}):
                if not match(p) or any(re.search(x, p) for x in CFG.get("skip", [])): continue
                if a.all or count[kind(p)] < crawl: count[kind(p)] += 1; todo.append(p)
        await browser.close()
    known = [k for k in CFG["known"]]
    bad, accepted, used = [], 0, set()
    if crawl: print("pages tested by kind: " + ", ".join(f"{k or '(home)'} {n}" for k, n in sorted(count.items())))
    for path, w, msg in sorted(results):
        hit = next((i for i, k in enumerate(known) if re.search(k["page"], path) and re.search(k["problem"], msg)), None)
        if hit is None: bad.append((path, w, msg))
        else: accepted += 1; used.add(hit)
    for path, w, msg in bad: print(f"FAIL {path} @{w}: {msg}")
    if not a.only and not a.axe and root == os.path.abspath(ap.get_default("root")):
        for i, k in enumerate(known):
            if i not in used: print(f"note: known problem no longer happens, remove it from pages.json: {k['page']} / {k['problem']}")
    for h, ps in sorted(outside.items()): print(f"outside host: {h} ({len(ps)} pages)")
    if above: print("links that leave the site folder, not checked: " + ", ".join(sorted(above)))
    print(f"{len(done)} pages x {len(WIDTHS)} widths: {len(bad)} problems, {accepted} known and accepted")
    sys.exit(1 if bad else 0)

asyncio.run(main())
