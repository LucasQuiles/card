#!/usr/bin/env python3
"""Copy the pricing demo's finished render into src/pricing-demo.html.

pricing-demo.entry.js builds the table, tiles and report from its data. The
HTML keeps a static copy of that finished render so the page paints at full
height (no layout jump when the script runs) and reads with JavaScript off.
The script replaces the copy with its own nodes, so the data in the JS stays
the source of truth; rerun this after changing it.

Usage (against a running `vite preview` or `vite` server):
  python3 scripts/snapshot-pricing.py [URL] [--check]
--check exits 1 if the HTML copy differs from the live render.
"""
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
HTML = ROOT / "src" / "pricing-demo.html"
args = [a for a in sys.argv[1:] if not a.startswith("--")]
URL = args[0] if args else "http://localhost:4173/card/pricing-demo.html"
CHECK = "--check" in sys.argv
SLOTS = {"data-tiles": "ul", "data-rows": "tbody", "data-report": "pre"}

with sync_playwright() as p:
    browser = p.chromium.launch()
    # Reduced motion: the player never rewinds, so this is the end state.
    page = browser.new_page(reduced_motion="reduce")
    page.goto(URL, wait_until="networkidle")
    live = {a: page.eval_on_selector(f"[{a}]", "e => e.innerHTML") for a in SLOTS}
    browser.close()

src = HTML.read_text()
out = src
for attr, tag in SLOTS.items():
    pat = re.compile(rf"(<{tag}\b[^>]*\b{attr}\b[^>]*>)(.*?)(</{tag}>)", re.S)
    if not pat.search(out):
        sys.exit(f"no <{tag} {attr}> in {HTML}")
    out = pat.sub(lambda m: m.group(1) + live[attr] + m.group(3), out, count=1)

if CHECK:
    sys.exit(0 if out == src else "pricing-demo.html snapshot is stale; rerun scripts/snapshot-pricing.py")
HTML.write_text(out)
print("updated" if out != src else "already current", HTML)
