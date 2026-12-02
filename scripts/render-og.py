#!/usr/bin/env python3
"""Render a 1200x630 share image from an HTML source: render-og.py SRC.html OUT.png"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

src, out = (Path(a).resolve() for a in sys.argv[1:3])
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1200, "height": 630})
    pg.goto(src.as_uri(), wait_until="networkidle")
    pg.evaluate("document.fonts.ready")
    pg.screenshot(path=str(out))
    b.close()
print("wrote", out)
