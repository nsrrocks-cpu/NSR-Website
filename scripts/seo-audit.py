#!/usr/bin/env python3
"""Site-wide SEO audit for Natwar Creative World (static HTML).

Checks per page: title, meta description, canonical, robots, Open Graph,
Twitter card, H1 count, heading order, JSON-LD validity/types, image alts,
html lang. Run from repo root:  python3 scripts/seo-audit.py
Exit code 1 if any ERROR-level issue is found.
"""
import json
import pathlib
import re
import sys
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKIP_DIRS = {".git", "node_modules", ".agents", ".opencode", ".codex", ".cursor", ".vscode", ".devin", ".impeccable", ".mcp", "partials"}


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title = ""
        self._in_title = False
        self.metas = {}        # name/property -> content
        self.canonical = ""
        self.headings = []     # (level, text)
        self._heading = None
        self.jsonld = []
        self._in_jsonld = False
        self._jsonld_buf = ""
        self.imgs_total = 0
        self.imgs_missing_alt = 0
        self.lang = ""

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang", "")
        elif tag == "title":
            self._in_title = True
        elif tag == "meta":
            key = (a.get("name") or a.get("property") or "").lower()
            if key:
                self.metas[key] = a.get("content", "")
        elif tag == "link" and a.get("rel") == "canonical":
            self.canonical = a.get("href", "")
        elif tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            self._heading = [int(tag[1]), ""]
        elif tag == "script" and a.get("type") == "application/ld+json":
            self._in_jsonld = True
            self._jsonld_buf = ""
        elif tag == "img":
            self.imgs_total += 1
            if "alt" not in a:
                self.imgs_missing_alt += 1

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False
        elif tag in ("h1", "h2", "h3", "h4", "h5", "h6") and self._heading:
            self.headings.append((self._heading[0], self._heading[1].strip()[:60]))
            self._heading = None
        elif tag == "script" and self._in_jsonld:
            self.jsonld.append(self._jsonld_buf)
            self._in_jsonld = False

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        if self._heading:
            self._heading[1] += data
        if self._in_jsonld:
            self._jsonld_buf += data


def jsonld_types(block):
    """Return list of @type values (handles @graph). Raises on invalid JSON."""
    doc = json.loads(block)
    types = []

    def collect(node):
        if isinstance(node, dict):
            t = node.get("@type")
            if t:
                types.append(t if isinstance(t, str) else ",".join(t))
            for v in node.values():
                collect(v)
        elif isinstance(node, list):
            for v in node:
                collect(v)

    collect(doc)
    return types


def audit_file(path: pathlib.Path):
    rel = path.relative_to(ROOT).as_posix()
    parser = PageParser()
    parser.feed(path.read_text(encoding="utf-8", errors="ignore"))
    issues = []  # (level, message) level: ERR | WARN

    title = parser.title.strip()
    if not title:
        issues.append(("ERR", "missing <title>"))
    elif len(title) > 70:
        issues.append(("WARN", f"title long ({len(title)} chars): {title[:80]}"))
    elif len(title) < 25:
        issues.append(("WARN", f"title short ({len(title)} chars)"))

    desc = parser.metas.get("description", "")
    if not desc:
        issues.append(("ERR", "missing meta description"))
    elif len(desc) > 165:
        issues.append(("WARN", f"meta description long ({len(desc)} chars)"))
    elif len(desc) < 100:
        issues.append(("WARN", f"meta description short ({len(desc)} chars)"))

    if not parser.canonical:
        issues.append(("ERR", "missing canonical"))
    elif "natwarrathore.in" not in parser.canonical:
        issues.append(("WARN", f"canonical host mismatch: {parser.canonical}"))
    if "og:title" not in parser.metas:
        issues.append(("WARN", "missing og:title"))
    if "og:description" not in parser.metas:
        issues.append(("WARN", "missing og:description"))
    if "og:image" not in parser.metas:
        issues.append(("WARN", "missing og:image"))
    if "twitter:card" not in parser.metas:
        issues.append(("WARN", "missing twitter:card"))
    if not parser.lang:
        issues.append(("WARN", "missing html lang"))

    h1s = [h for h in parser.headings if h[0] == 1]
    if len(h1s) == 0:
        issues.append(("ERR", "no H1"))
    elif len(h1s) > 1:
        issues.append(("WARN", f"{len(h1s)} H1s (keep exactly 1)"))
    prev = 0
    for level, text in parser.headings:
        if prev and level > prev + 1:
            issues.append(("WARN", f"heading skip h{prev} -> h{level}: {text!r}"))
            break
        prev = level

    types_all = []
    for block in parser.jsonld:
        try:
            types_all += jsonld_types(block)
        except Exception as exc:
            issues.append(("ERR", f"invalid JSON-LD: {exc}"))
    if parser.jsonld and not types_all:
        issues.append(("WARN", "JSON-LD has no @type"))

    if parser.imgs_missing_alt:
        issues.append(("WARN", f"{parser.imgs_missing_alt}/{parser.imgs_total} images missing alt"))

    robots_meta = parser.metas.get("robots", "")
    noindex_page = "noindex" in robots_meta or rel.startswith(("home/", "studio/", "admin/", "blog/drafts/"))
    if noindex_page:
        issues = [("WARN", m) if lv == "ERR" else (lv, m) for lv, m in issues]

    return {
        "file": rel,
        "title_len": len(title),
        "desc_len": len(desc),
        "h1": len(h1s),
        "jsonld_types": sorted(set(types_all)),
        "issues": issues,
    }


def main():
    pages = sorted(
        p for p in ROOT.rglob("*.html")
        if not any(part in SKIP_DIRS for part in p.parts)
    )
    errors = 0
    print(f"SEO AUDIT — {len(pages)} pages\n" + "=" * 72)
    for p in pages:
        r = audit_file(p)
        errs = [m for lv, m in r["issues"] if lv == "ERR"]
        warns = [m for lv, m in r["issues"] if lv == "WARN"]
        errors += len(errs)
        state = "FAIL" if errs else ("warn" if warns else "OK  ")
        print(f"[{state}] {r['file']}")
        print(f"       title {r['title_len']}ch | desc {r['desc_len']}ch | H1 x{r['h1']} | schema: {', '.join(r['jsonld_types']) or 'none'}")
        for lv, m in r["issues"]:
            print(f"       [{lv}] {m}")
    print("=" * 72)
    print(f"Errors: {errors} | Pages: {len(pages)}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
