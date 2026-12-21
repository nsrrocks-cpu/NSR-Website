#!/usr/bin/env python3
"""Blog automation & quality-control CLI for natwarrathore.in.

Standalone pipeline that ingests draft articles (Markdown, JSON or plain text),
runs the quality gates, then publishes straight into the live article library.

  Title refinement   SEO-friendly headline, strictly reflecting the body's subject
  Content verification  semantic checks — the body must support the headline,
                     with no thematic drift, broken promises or contradictions
  Image pipeline     Pexels → Unsplash (contextual query from the headline),
                     generated SVG cover as the offline fallback
  Tag generation     5–8 automatic category/topic tags
  Publishing         data/articles/index.json + data/articles/bodies/chunk-NNN.json
                     + media covers + sitemap regeneration + blog HTML chip sync
  Library scan       whole-library QC (uniqueness, structure, tool IDs, sitemaps)

Usage:
  python3 scripts/blog-qc.py qc drafts/my-post.md
  python3 scripts/blog-qc.py publish drafts/my-post.md [--dry-run] [--force]
  python3 scripts/blog-qc.py batch drafts/
  python3 scripts/blog-qc.py scan
  python3 scripts/blog-qc.py sync-html

Exit codes: 0 = pass, 1 = QC failure, 2 = usage/parse error.
Image API keys are read from the environment (PEXELS_API_KEY,
UNSPLASH_ACCESS_KEY) and are never stored in the repo; without them the
pipeline falls back to a generated cover.
"""
import argparse
import datetime
import importlib.util
import json
import math
import os
import re
import sys
import urllib.parse
import urllib.request

SCRIPTS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SCRIPTS)
INDEX_PATH = os.path.join(ROOT, "data/articles/index.json")
BODIES_DIR = os.path.join(ROOT, "data/articles/bodies")
COVERS_DIR = os.path.join(ROOT, "media/articles")
ART_DIR = os.path.join(ROOT, "media/article-art")
BLOG_HTML = os.path.join(ROOT, "blog/index.html")
ENGINE_JS = os.path.join(ROOT, "js/blogs-500-engine.js")
TOOLS_JS = os.path.join(ROOT, "js/tools-data-and-engine.js")
ORIGIN = "https://natwarrathore.in"
CHUNK = 20
HIDDEN_CATS = set()
MIN_WORDS = 700

# Categories are owned by generate-articles.py (single source of truth for
# labels/clusters/sitemap writing) — import it without executing main().
def _load_generator():
    spec = importlib.util.spec_from_file_location(
        "gen_articles", os.path.join(SCRIPTS, "generate-articles.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


GEN = _load_generator()

CATEGORY_SHORT = {
    "reels": "Reels", "youtube": "YouTube", "branding": "Branding",
    "ai": "AI Video", "local": "Local Marketing", "design": "Design",
    "seo": "SEO", "freelance": "Freelancing", "videoediting": "Video Editing",
    "hiring": "Hiring",
}

# Curated, hand-picked tool suggestions per category (validated at runtime
# against the live tool registry in js/tools-data-and-engine.js).
TOOL_POOL = {
    "reels": ["ai-reel-script-storyboard-maker", "youtube-instagram-safe-zone-overlay-checker",
              "ai-auto-captions-srt-vtt-formatter"],
    "youtube": ["ai-youtube-title-hook-thumbnail-text-optimizer", "youtube-tag-description-chapter-formatter",
                "video-thumbnail-frame-grabber"],
    "branding": ["svg-png-logo-maker", "color-palette-gradient-generator",
                 "image-color-picker-wcag-contrast-checker"],
    "ai": ["ai-content-repurposer", "ai-photo-enhancer", "ai-video-prompt-b-roll-shot-list-generator"],
    "local": ["whatsapp-direct-link-message-generator", "on-page-seo-html-auditor",
              "festival-offer-poster-maker"],
    "design": ["festival-offer-poster-maker", "color-palette-gradient-generator", "image-compressor"],
    "seo": ["on-page-seo-html-auditor", "meta-tag-open-graph-generator", "xml-sitemap-generator"],
    "freelance": ["ai-client-brief-scope-generator", "freelance-hourly-project-rate-calculator",
                  "nda-freelance-contract-clause-generator"],
    "videoediting": ["video-timecode-frame-counter-calculator", "video-bitrate-storage-calculator",
                     "ai-auto-captions-srt-vtt-formatter"],
    "hiring": ["ai-client-brief-scope-generator", "freelance-hourly-project-rate-calculator",
               "professional-quotation-estimate-maker"],
}

STOPWORDS = set("""
a an the and or but if then else for with without from into onto of to in on at by as
is are was were be been being am do does did doing have has had having i me my we our you
your he she it its this that these those what which who whom whose when where why how not no
nor so than too very can will just about over under again further once here there all any
both each few more most other some such only own same s t don now up down out off per via
also why's what's let's i'm you're we're it's that's there's they're
one two three four five six seven eight nine ten first second third
because instead before after during while through between until unless whether
also however therefore thus maybe really actually thing things way ways
never ever always often usually sometimes even still yet
""".split())
ACRONYMS = {"seo", "ai", "roi", "faq", "html", "css", "url", "id", "png", "svg", "jpg",
            "jpeg", "pdf", "cta", "srt", "vtt", "os", "diy", "api", "cli", "json", "xml",
            "reels", "youtube", "instagram", "whatsapp", "hinglish"}
CLICKBAIT = re.compile(
    r"\b(shocking|mind[- ]blowing|you won'?t believe|secret(s)? revealed|"
    r"100\s*%|guaranteed|do this now|click here|this one trick|never reveal)\b", re.I)


# --------------------------------------------------------------------------
# Draft intake — Markdown / JSON / plain text
# --------------------------------------------------------------------------
class DraftError(Exception):
    pass


def _frontmatter(text):
    """Parse the simple `key: value` / `key: [a, b]` YAML subset."""
    meta = {}
    if not text.startswith("---"):
        return meta, text
    end = text.find("\n---", 3)
    if end < 0:
        return meta, text
    block = text[3:end]
    body = text[end + 4:].lstrip("\n")
    for line in block.splitlines():
        if ":" not in line:
            continue
        k, v = line.split(":", 1)
        v = v.strip().strip('"').strip("'")
        if v.startswith("[") and v.endswith("]"):
            meta[k.strip()] = [x.strip().strip('"').strip("'")
                               for x in v[1:-1].split(",") if x.strip()]
        elif v:
            meta[k.strip()] = v
    return meta, body


def _md_to_draft(text):
    meta, body = _frontmatter(text)
    title = meta.get("title", "")
    lines = body.splitlines()
    if not title:
        for i, ln in enumerate(lines):
            if ln.startswith("# "):
                title = ln[2:].strip()
                lines = lines[:i] + lines[i + 1:]
                break
    sections, checklist, faq = [], [], []
    cur_head, cur_buf, cur_paras = "", [], []
    intro = []
    faq_mode = False
    pending_q = None

    def flush_para():
        nonlocal cur_buf
        if cur_buf:
            if all(l.startswith("|") for l in cur_buf):
                txt = "\n".join(cur_buf)
            else:
                txt = " ".join(cur_buf)
            txt = txt.strip()
            if txt:
                cur_paras.append(txt)
        cur_buf = []

    def flush():
        nonlocal cur_buf, cur_paras, intro
        flush_para()
        if cur_paras:
            txt = "\n\n".join(cur_paras)
            if cur_head:
                if intro:
                    txt = "\n\n".join(intro + [txt])
                    intro = []
                sections.append({"heading": cur_head, "body": txt})
            else:
                intro.extend(cur_paras)
        cur_paras = []
        cur_buf = []

    for ln in lines:
        s = ln.strip()
        if not s:
            flush_para()
            continue
        if s.startswith("## "):
            flush()
            cur_head = s[3:].strip()
            faq_mode = bool(re.search(r"\bfaq\b|frequently asked", cur_head, re.I))
            if re.search(r"\bchecklist\b|todo|before you (ship|publish)", cur_head, re.I):
                cur_head = cur_head  # keep heading; bullets below still collected
            continue
        if s.startswith("# "):
            continue
        if faq_mode:
            m = re.match(r"\*\*Q:?\*\*\s*(.+)", s) or re.match(r"Q:\s*(.+)", s)
            if m:
                pending_q = m.group(1).strip()
                continue
            m = re.match(r"\*\*A:?\*\*\s*(.+)", s) or re.match(r"A:\s*(.+)", s)
            if m and pending_q:
                faq.append({"q": pending_q, "a": m.group(1).strip()})
                pending_q = None
                continue
            if pending_q and not s.startswith(("-", "*", "1.")):
                faq.append({"q": pending_q, "a": s})
                pending_q = None
            continue
        if s.startswith(("- ", "* ")):
            item = re.sub(r"^\*\*|\*\*$", "", s[2:]).strip()
            if item:
                checklist.append(item)
            continue
        if re.match(r"^\d+\.\s", s):
            checklist.append(re.sub(r"^\d+\.\s", "", s).strip())
            continue
        cur_buf.append(s)
    flush()
    if intro and sections:
        # prose before the first heading becomes the opening section
        sections.insert(0, {"heading": "Introduction", "body": "\n\n".join(intro)})

    if not title:
        raise DraftError("no title found (need frontmatter `title:` or a `# H1` line)")
    if not sections:
        # single-block text: split on blank lines already happened; treat whole body
        paras = [p.strip() for p in re.split(r"\n\s*\n", body) if p.strip()]
        if not paras:
            raise DraftError("draft has no body content")
        sections = [{"heading": "What I cover", "body": " ".join(paras)}]
    return _finish(meta, title, sections, checklist, faq, body)


def _txt_to_draft(text):
    lines = [l for l in text.splitlines()]
    title = ""
    for i, ln in enumerate(lines):
        if ln.strip():
            title = ln.strip().lstrip("# ").strip()
            lines = lines[i + 1:]
            break
    if not title:
        raise DraftError("plain-text draft needs a first non-empty line as the title")
    # keep markdown-ish structure if present, else paragraph split
    if any(l.startswith("## ") for l in lines):
        return _md_to_draft("# %s\n%s" % (title, "\n".join(lines)))
    paras = [p.strip() for p in re.split(r"\n\s*\n", "\n".join(lines)) if p.strip()]
    if not paras:
        raise DraftError("draft has no body content")
    sections = []
    for i, p in enumerate(paras):
        head = "What I cover" if i == 0 else "Point %d" % (i + 1)
        if p.lower().startswith(("## ", "# ")):
            head, p = p.lstrip("# ").strip(), ""
        sections.append({"heading": head, "body": p})
    # promote obvious headings ("SECTION — body" pattern)
    fixed = []
    for s in sections:
        m = re.match(r"^([A-Z][^.:]{3,60}):\s+(.+)$", s["body"])
        if m and s["heading"].startswith("Point"):
            fixed.append({"heading": m.group(1), "body": m.group(2)})
        else:
            fixed.append(s)
    return _finish({}, title, fixed, [], [], "\n".join(paras))


def _json_to_draft(text):
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise DraftError("invalid JSON: %s" % e)
    if not isinstance(data, dict):
        raise DraftError("JSON draft must be an object")
    if "body" in data and not data.get("sections"):
        md = "# %s\n\n%s" % (data.get("title", ""), data["body"])
        if data.get("category"):
            md = "title: %s\ncategory: %s\n---\n%s" % (
                data["title"], data["category"], md)
            md = "---\n" + md
        inner = _md_to_draft(md)
        for k in ("category", "excerpt", "tags", "audience", "topic", "format",
                  "date", "takeaways"):
            if data.get(k):
                inner[k] = data[k]
        return inner
    title = (data.get("title") or "").strip()
    if not title:
        raise DraftError("JSON draft needs a `title`")
    sections = []
    for s in data.get("sections", []):
        if isinstance(s, dict) and s.get("body"):
            sections.append({"heading": str(s.get("heading") or "Notes").strip(),
                             "body": str(s["body"]).strip()})
    if not sections:
        raise DraftError("JSON draft needs `sections` [{heading, body}] (or a `body` string)")
    faq = []
    for f in data.get("faq", []):
        if isinstance(f, dict) and f.get("q") and f.get("a"):
            faq.append({"q": str(f["q"]).strip(), "a": str(f["a"]).strip()})
    checklist = [str(x).strip() for x in data.get("checklist", []) if str(x).strip()]
    return _finish(data, title, sections, checklist, faq,
                   " ".join(s["body"] for s in sections))


def _finish(meta, title, sections, checklist, faq, raw_body):
    draft = {
        "title": re.sub(r"\s+", " ", str(title)).strip(),
        "sections": sections,
        "checklist": [c for c in checklist if c],
        "faq": faq,
        "raw": raw_body,
    }
    for k in ("category", "excerpt", "audience", "topic", "format", "date", "city"):
        v = meta.get(k)
        if v:
            draft[k] = str(v).strip()
    if isinstance(meta.get("tags"), list):
        draft["tags"] = [str(t).strip() for t in meta["tags"] if str(t).strip()]
    elif isinstance(meta.get("tags"), str) and meta["tags"]:
        draft["tags"] = [t.strip() for t in meta["tags"].split(",") if t.strip()]
    if isinstance(meta.get("takeaways"), list):
        draft["takeaways"] = [str(t).strip() for t in meta["takeaways"] if str(t).strip()]
    return draft


def load_draft(path):
    if not os.path.isfile(path):
        raise DraftError("file not found: %s" % path)
    with open(path, encoding="utf-8") as f:
        text = f.read()
    ext = os.path.splitext(path)[1].lower()
    if ext == ".json":
        return _json_to_draft(text), "json"
    if ext in (".md", ".markdown"):
        return _md_to_draft(text), "markdown"
    if ext in (".txt", ".text", ""):
        return _txt_to_draft(text), "text"
    # unknown extension: sniff
    if text.lstrip().startswith(("{", "[")):
        return _json_to_draft(text), "json"
    if text.startswith("---") or re.search(r"^#{1,2} ", text, re.M):
        return _md_to_draft(text), "markdown"
    return _txt_to_draft(text), "text"


# --------------------------------------------------------------------------
# Linguistics helpers
# --------------------------------------------------------------------------
def words(text):
    return re.findall(r"[a-z0-9][a-z0-9'%-]*", text.lower())


def content_terms(text):
    return [w for w in words(text) if w not in STOPWORDS and len(w) > 1]


def top_terms(text, n=12):
    counts = {}
    for w in content_terms(text):
        counts[w] = counts.get(w, 0) + 1
    # slight preference for longer (more specific) terms
    return [w for w, _ in sorted(counts.items(), key=lambda kv: (-kv[1], -len(kv[0])))[:n]]


def _norm(w):
    for suf in ("ing", "ed", "es", "s", "ly", "ment", "tion"):
        if len(w) > len(suf) + 3 and w.endswith(suf):
            w = w[:-len(suf)]
            break
    if len(w) > 3 and w.endswith("e"):
        w = w[:-1]
    return w


def stemmed_set(text):
    return {_norm(w) for w in content_terms(text)}


def cosine(vec_a, vec_b):
    common = set(vec_a) & set(vec_b)
    if not common:
        return 0.0
    num = sum(vec_a[k] * vec_b[k] for k in common)
    da = math.sqrt(sum(v * v for v in vec_a.values()))
    db = math.sqrt(sum(v * v for v in vec_b.values()))
    return num / (da * db) if da and db else 0.0


def tf_vec(text):
    v = {}
    for w in content_terms(text):
        v[w] = v.get(w, 0) + 1
    return v


# --------------------------------------------------------------------------
# 1) Title refinement
# --------------------------------------------------------------------------
def refine_title(title, body_text, existing_titles, existing_ids):
    """Return (title, checks) where checks = [{name, status, detail}].

    Applies safe mechanical SEO fixes (spacing, casing of shouty titles,
    trailing junk, over-length trims that never drop the subject) and flags
    anything that needs a human (clickbait, too short, missing subject).
    """
    checks = []
    original = title
    t = re.sub(r"\s+", " ", title).strip()
    t = re.sub(r"[.,;:|–-]+$", "", t)
    t = t.replace(" - ", " — ")
    t = re.sub(r"\s{2,}", " ", t)

    shouty = [w for w in t.split() if len(w) > 3 and w.isupper()]
    if len(shouty) >= 4:
        t = " ".join(w.capitalize() if w.lower() not in ACRONYMS else w.upper()
                     for w in t.split())
        checks.append({"name": "casing", "status": "fixed",
                       "detail": "shouty all-caps headline converted to title case"})
    else:
        checks.append({"name": "casing", "status": "pass", "detail": "casing is sane"})

    m = CLICKBAIT.search(t)
    if m:
        checks.append({"name": "clickbait", "status": "fail",
                       "detail": "clickbait phrase %r must be removed by hand" % m.group(0)})
    else:
        checks.append({"name": "clickbait", "status": "pass", "detail": "no clickbait patterns"})

    # length: ideal 40–65, hard cap 70 (trim at a separator, never mid-subject)
    if len(t) > 70:
        cut = max(t.rfind(" — "), t.rfind(": "), t.rfind(", "), t.rfind(" for "))
        if cut >= 40:
            t = t[:cut].rstrip(" ,:—-")
            checks.append({"name": "length", "status": "fixed",
                           "detail": "trimmed to %d chars at a natural clause break" % len(t)})
        else:
            t = t[:65].rsplit(" ", 1)[0].rstrip(" ,:—-")
            checks.append({"name": "length", "status": "fixed",
                           "detail": "hard-trimmed to %d chars at a word boundary" % len(t)})
    if len(t) < 30:
        checks.append({"name": "length", "status": "fail",
                       "detail": "headline is only %d chars — too thin for SEO" % len(t)})
    elif len(t) > 65:
        checks.append({"name": "length", "status": "warn",
                       "detail": "%d chars — slightly over the 40–65 sweet spot" % len(t)})
    else:
        checks.append({"name": "length", "status": "pass",
                       "detail": "%d chars (sweet spot 40–65)" % len(t)})

    # subject fidelity: every headline content-word family must appear in the body
    title_terms = stemmed_set(t)
    body_terms = stemmed_set(body_text)
    missing = sorted(w for w in title_terms if w not in body_terms)
    coverage = 0.0 if not title_terms else 1 - len(missing) / len(title_terms)
    if coverage < 0.6:
        checks.append({"name": "subject", "status": "fail",
                       "detail": "headline words absent from the body: %s "
                                 "(coverage %.0f%% — body must support the headline)"
                                 % (", ".join(missing[:6]) or "?", coverage * 100)})
    else:
        checks.append({"name": "subject", "status": "pass",
                       "detail": "%.0f%% of headline terms are grounded in the body"
                                 % (coverage * 100)})

    slug = GEN.slug(t)
    if t in existing_titles:
        checks.append({"name": "unique", "status": "fail",
                       "detail": "an article with this exact headline already exists"})
    elif slug in existing_ids:
        checks.append({"name": "unique", "status": "warn",
                       "detail": "slug exists — a numeric suffix will be appended"})
    else:
        checks.append({"name": "unique", "status": "pass", "detail": "headline is unique"})

    if t != original:
        checks.append({"name": "refined", "status": "fixed",
                       "detail": "%r → %r" % (original, t)})
    return t, checks


# --------------------------------------------------------------------------
# 2) Content verification (semantic)
# --------------------------------------------------------------------------
def infer_category(draft, body_text):
    blob = (draft.get("title", "") + " " + body_text).lower()
    best, best_score = None, -1
    for cat, label, audience, topics, outcome, metric in GEN.CLUSTERS:
        vocab = set()
        for t in topics:
            vocab.update(content_terms(t))
        vocab.update(content_terms(label))
        vocab.update(content_terms(audience))
        score = sum(1 for w in vocab if w in blob)
        if score > best_score:
            best, best_score = cat, score
    return best, best_score


def category_vocab(cat):
    vocab = set()
    for c, label, audience, topics, outcome, metric in GEN.CLUSTERS:
        if c == cat:
            for t in topics:
                vocab.update(content_terms(t))
            vocab.update(content_terms(label))
            vocab.update(content_terms(audience))
            vocab.update(content_terms(outcome))
            vocab.update(content_terms(metric))
    return vocab


def verify_content(draft, category, title, body_text):
    checks = []

    wc = len(body_text.split())
    if wc < MIN_WORDS:
        checks.append({"name": "word-count", "status": "fail",
                       "detail": "%d words — the library floor is %d" % (wc, MIN_WORDS)})
    else:
        checks.append({"name": "word-count", "status": "pass",
                       "detail": "%d words (floor %d)" % (wc, MIN_WORDS)})

    # headline ↔ body topical alignment (cosine over TF vectors)
    cos = cosine(tf_vec(title), tf_vec(body_text))
    if cos < 0.12:
        checks.append({"name": "alignment", "status": "fail",
                       "detail": "headline/body topical similarity %.2f < 0.12 — "
                                 "the body does not appear to be about the headline" % cos})
    else:
        checks.append({"name": "alignment", "status": "pass",
                       "detail": "headline/body topical similarity %.2f" % cos})

    # drift: TF-weighted — the body's frequent terms must sit inside
    # title ∪ category vocabulary (repeated core terms carry the topic)
    counts = {}
    for w in content_terms(body_text):
        counts[w] = counts.get(w, 0) + 1
    dom = sorted(counts, key=lambda w: (-counts[w], -len(w)))[:12]
    allowed = stemmed_set(title) | category_vocab(category)
    total_tf = sum(counts[w] for w in dom) or 1
    related_tf = sum(counts[w] for w in dom if _norm(w) in allowed or w in allowed)
    drift = 1 - (related_tf / total_tf)
    if drift > 0.75:
        checks.append({"name": "drift", "status": "fail",
                       "detail": "only %d/%d of the dominant-term weight relates to the "
                                 "headline or the %s category — thematic drift detected"
                                 % (related_tf, total_tf, category)})
    elif drift > 0.5:
        checks.append({"name": "drift", "status": "warn",
                       "detail": "%d/%d dominant-term weight unrelated — review the angle"
                                 % (total_tf - related_tf, total_tf)})
    else:
        checks.append({"name": "drift", "status": "pass",
                       "detail": "%d/%d dominant-term weight stays on topic"
                                 % (related_tf, total_tf)})

    # category fit: at least one headline term inside the category vocabulary
    cat_hits = sorted(w for w in stemmed_set(title) if w in category_vocab(category))
    if not cat_hits:
        checks.append({"name": "category", "status": "fail",
                       "detail": "no headline term belongs to the %s category — "
                                 "wrong category or wrong headline" % category})
    else:
        checks.append({"name": "category", "status": "pass",
                       "detail": "category anchors: %s" % ", ".join(cat_hits[:5])})

    # broken numeric promises: "7 mistakes…" must actually deliver 7 items
    m = re.search(r"\b(\d+)\s+(tips|ways|reasons|mistakes|steps|rules|ideas|hooks|"
                  r"points|things|questions)\b", title, re.I)
    if m:
        need = int(m.group(1))
        have = len(draft.get("checklist", [])) + len(draft.get("faq", []))
        if have < need:
            checks.append({"name": "promise", "status": "fail",
                           "detail": "headline promises %d %s but the draft only "
                                     "delivers %d list items/answers"
                                     % (need, m.group(2).lower(), have)})
        else:
            checks.append({"name": "promise", "status": "pass",
                           "detail": "%d %s promised, %d delivered"
                                     % (need, m.group(2).lower(), have)})

    # first-person Natwar voice
    first_person = len(re.findall(r"\b(I|my|me|we|our)\b", body_text))
    if first_person < 5:
        checks.append({"name": "voice", "status": "warn",
                       "detail": "only %d first-person references — the site voice is "
                                 "first person (Natwar writing from live work)" % first_person})
    else:
        checks.append({"name": "voice", "status": "pass",
                       "detail": "%d first-person references (Natwar voice)" % first_person})

    # structure required by the reader UI
    if len(draft.get("sections", [])) < 3:
        checks.append({"name": "structure", "status": "fail",
                       "detail": "need ≥3 sections, found %d" % len(draft.get("sections", []))})
    else:
        checks.append({"name": "structure", "status": "pass",
                       "detail": "%d sections, %d checklist items, %d FAQ"
                                 % (len(draft["sections"]), len(draft.get("checklist", [])),
                                    len(draft.get("faq", [])))})

    # direct contradiction scan: a short sentence negating a headline CLAIM word
    # (subject words that also belong to the category vocabulary are exempt —
    # "Colour is not decoration on a clinic logo" is rhetoric, not a contradiction)
    contradiction = None
    claim_words = stemmed_set(title) - category_vocab(category)
    neg = re.compile(r"\b(not|never|no longer|isn't|doesn't|won't|cannot|can't|"
                     r"isnt|doesnt|wont)\b", re.I)
    meta = re.compile(r"contrary to|opposite is true|is a myth|headline is wrong|"
                      r"title is wrong|claim is false", re.I)
    for sent in re.split(r"(?<=[.!?])\s+", body_text):
        if len(sent.split()) > 24:
            continue
        if meta.search(sent):
            contradiction = sent.strip()
            break
        toks = sent.split()
        for i, tok in enumerate(toks):
            if neg.search(tok):
                window = set()
                for w in toks[max(0, i - 1): i + 2]:
                    window |= stemmed_set(w)
                if window & claim_words:
                    contradiction = sent.strip()
                    break
        if contradiction:
            break
    if contradiction:
        checks.append({"name": "contradiction", "status": "fail",
                       "detail": "sentence contradicts the headline: %r" % contradiction[:110]})
    else:
        checks.append({"name": "contradiction", "status": "pass",
                       "detail": "no negated headline claims found"})

    return checks


# --------------------------------------------------------------------------
# 3) Tag generation (5–8)
# --------------------------------------------------------------------------
def generate_tags(title, body_text, category, min_tags=5, max_tags=8):
    vocab = category_vocab(category)
    counts = {}
    for w in content_terms(title) * 3 + content_terms(body_text):
        counts[w] = counts.get(w, 0) + 1
    ranked = sorted(counts, key=lambda w: (-counts[w], -len(w)))
    tags, seen = [], set()
    # 1) category-grounded terms first
    for w in ranked:
        if w in vocab and _norm(w) not in seen and len(w) > 2:
            tags.append(w.capitalize())
            seen.add(_norm(w))
        if len(tags) >= max_tags:
            break
    # 2) top body terms fill the rest
    for w in ranked:
        if len(tags) >= max_tags:
            break
        if _norm(w) not in seen and len(w) > 3:
            tags.append(w.capitalize())
            seen.add(_norm(w))
    # 3) pad from the category's topic bank
    if len(tags) < min_tags:
        for c, label, audience, topics, outcome, metric in GEN.CLUSTERS:
            if c == category:
                for t in topics:
                    for w in content_terms(t):
                        if _norm(w) not in seen and len(w) > 2:
                            tags.append(w.capitalize())
                            seen.add(_norm(w))
                        if len(tags) >= min_tags:
                            break
                    if len(tags) >= min_tags:
                        break
                break
    # keep order but enforce bounds
    out, seen2 = [], set()
    for t in tags:
        k = _norm(t.lower())
        if k not in seen2:
            out.append(t)
            seen2.add(k)
        if len(out) >= max_tags:
            break
    while len(out) < min_tags:
        pad = ["Hisar", "Natwar", "Studio Notes", "Case Study", "Playbook", "Checklist"]
        added = False
        for p in pad:
            if _norm(p.lower()) not in seen2:
                out.append(p)
                seen2.add(_norm(p.lower()))
                added = True
                break
        if not added:
            break
    return out[:max_tags]


# --------------------------------------------------------------------------
# 4) Image pipeline — Pexels → Unsplash → generated SVG
# --------------------------------------------------------------------------
def _http_json(url, headers, timeout=20):
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def _download(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": "natwarrathore-blog-qc/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def image_query(title, category):
    weak = set("""choosing choosing choose using using make made want needs need help
    work working works looks look feel feels keep keeps start starting build building
    write writing read reading run running take taking give giving get gets set setting
    put put show showing tell told ask asks try tries best better right good new way
    one two three four five every any all some more most""".split())
    terms = [w for w in top_terms(title, 8) if w not in weak and len(w) > 3]
    q = " ".join(terms[:4])
    nouns = {"branding": "logo design", "design": "graphic design studio",
             "seo": "website analytics", "reels": "smartphone video",
             "youtube": "video camera studio", "ai": "artificial intelligence",
             "local": "indian small business", "freelance": "freelance workspace",
             "videoediting": "video editing timeline", "hiring": "creative team meeting"}
    if category in nouns:
        q = (q + " " + nouns[category]).strip()
    return re.sub(r"\s+", " ", q).strip()[:110] or "creative studio"


def _manifest_load():
    path = os.path.join(ROOT, "data", "image-manifest.json")
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict) and isinstance(data.get("images"), dict):
            return path, data
    except Exception:
        pass
    return path, {"images": {}}


def _manifest_save(path, data):
    try:
        write_json(path, data)
    except Exception:
        pass


def fetch_stock_photo_ex(query, exclude=None):
    """Try Pexels, then Unsplash, then Pixabay. Returns a dict or None.

    Keys come from the environment only (PEXELS_API_KEY,
    UNSPLASH_ACCESS_KEY, PIXABAY_API_KEY). `exclude` holds source
    keys already used anywhere (see data/image-manifest.json).
    """
    exclude = exclude or set()
    key = os.environ.get("PEXELS_API_KEY", "").strip()
    if key:
        try:
            data = _http_json(
                "https://api.pexels.com/v1/search?query=%s&per_page=8&orientation=landscape"
                % urllib.parse.quote(query),
                {"Authorization": key})
            for p in data.get("photos", []):
                skey = "pexels:%s" % p.get("id")
                if skey in exclude:
                    continue
                src = p.get("src", {})
                url = src.get("large2x") or src.get("large") or src.get("original")
                if url:
                    return {"url": url,
                            "credit": "Photo by %s on Pexels" % (p.get("photographer") or "Pexels"),
                            "source": "Pexels", "source_id": str(p.get("id", "")),
                            "source_key": skey, "page_url": p.get("url", "")}
        except Exception as e:  # noqa: BLE001 — fall through to the next source
            print("  ! Pexels failed (%s) — trying Unsplash" % e, file=sys.stderr)
    key = os.environ.get("UNSPLASH_ACCESS_KEY", "").strip()
    if key:
        try:
            data = _http_json(
                "https://api.unsplash.com/search/photos?query=%s&per_page=8"
                % urllib.parse.quote(query),
                {"Client-ID": key})
            for p in data.get("results", []):
                skey = "unsplash:%s" % p.get("id")
                if skey in exclude:
                    continue
                urls = p.get("urls", {})
                url = urls.get("regular") or urls.get("full")
                if url:
                    who = (p.get("user") or {}).get("name") or "Unsplash"
                    return {"url": url, "credit": "Photo by %s on Unsplash" % who,
                            "source": "Unsplash", "source_id": str(p.get("id", "")),
                            "source_key": skey,
                            "page_url": (p.get("links") or {}).get("html", "")}
        except Exception as e:  # noqa: BLE001
            print("  ! Unsplash failed (%s) — trying Pixabay" % e, file=sys.stderr)
    key = os.environ.get("PIXABAY_API_KEY", "").strip()
    if key:
        try:
            data = _http_json(
                "https://pixabay.com/api/?key=%s&q=%s&image_type=photo&orientation=horizontal&per_page=8"
                % (urllib.parse.quote(key), urllib.parse.quote(query)), {})
            for p in data.get("hits", []):
                skey = "pixabay:%s" % p.get("id")
                if skey in exclude:
                    continue
                url = p.get("largeImageURL") or p.get("webformatURL")
                if url:
                    return {"url": url,
                            "credit": "Photo by %s on Pixabay" % (p.get("user") or "Pixabay"),
                            "source": "Pixabay", "source_id": str(p.get("id", "")),
                            "source_key": skey, "page_url": p.get("pageURL", "")}
        except Exception as e:  # noqa: BLE001
            print("  ! Pixabay failed (%s)" % e, file=sys.stderr)
    return None


def fetch_stock_photo(query):
    """Backward-compatible wrapper. Returns (url, credit) or (None, None)."""
    hit = fetch_stock_photo_ex(query)
    return (hit["url"], hit["credit"]) if hit else (None, None)


def save_photo(data, out_jpg):
    """Center-crop to 16:9 and resize to 1400×788 (the card/OG size)."""
    try:
        from PIL import Image
        import io
        im = Image.open(io.BytesIO(data)).convert("RGB")
        tw, th = 1400, 788
        w, h = im.size
        scale = max(tw / w, th / h)
        im = im.resize((max(tw, int(w * scale)), max(th, int(h * scale))),
                       Image.LANCZOS)
        w, h = im.size
        left, top = (w - tw) // 2, (h - th) // 2
        im = im.crop((left, top, left + tw, top + th))
        im.save(out_jpg, "JPEG", quality=82, optimize=True)
        return True
    except Exception as e:  # noqa: BLE001
        print("  ! image processing failed (%s) — keeping original bytes" % e,
              file=sys.stderr)
        try:
            with open(out_jpg, "wb") as f:
                f.write(data)
            return True
        except Exception:
            return False


def _make_variant(jpg1400, jpg800):
    try:
        from PIL import Image
        with Image.open(jpg1400) as im:
            im.convert("RGB").resize((800, 450), Image.LANCZOS).save(
                jpg800, "JPEG", quality=80, optimize=True)
        return True
    except Exception:
        return False


def _section_images(row, topic, category, allow_fetch, manifest, used):
    """One deduped image per section (first five): stock matched to the
    section heading when a key is available, else a unique generated
    illustration for this article + heading. Stock saves 1400w + 800w."""
    images, alts, caps = [], [], []
    kinds = ["timeline", "captions", "proof", "colour", "export"]
    for i, s in enumerate((row.get("sections") or [])[:5]):
        heading = str(s.get("heading") or "Section").strip()
        hit = (fetch_stock_photo_ex(image_query(heading + " " + topic, category), used)
               if allow_fetch else None)
        done = False
        if hit:
            try:
                data = _download(hit["url"])
                base = os.path.join(COVERS_DIR, "%s-s%d" % (row["id"], i + 1))
                if save_photo(data, base + "-1400.jpg"):
                    _make_variant(base + "-1400.jpg", base + "-800.jpg")
                    used.add(hit["source_key"])
                    rel = "/media/articles/%s-s%d-1400.jpg" % (row["id"], i + 1)
                    manifest["images"][hit["source_key"]] = {
                        "article_id": row["id"], "query": heading, "file": rel,
                        "source": hit["source"], "source_id": hit["source_id"],
                        "page_url": hit.get("page_url", ""),
                        "credit": hit["credit"], "status": 200}
                    images.append(rel)
                    alts.append("%s — %s visual for %s"
                                % (heading, topic, row.get("audience", category)))
                    caps.append("%s · %s" % (hit["credit"], heading))
                    done = True
            except Exception as e:  # noqa: BLE001
                print("  ! section stock failed (%s) — generating illustration" % e,
                      file=sys.stderr)
        if not done:
            fn = "%s-s%d.svg" % (row["id"], i + 1)
            with open(os.path.join(COVERS_DIR, fn), "w", encoding="utf-8") as f:
                f.write(GEN.art_svg("%s %s" % (row["title"], heading),
                                    kinds[i % len(kinds)], i, category))
            images.append("/media/articles/" + fn)
            alts.append("%s — illustration for %s" % (heading, topic))
            caps.append("%s · Generated illustration" % heading)
    return images, alts, caps


def build_images(row, topic, category, query, allow_fetch=True, write_media=True):
    """Returns (images, image_alts, image_captions, source)."""
    if not write_media:
        # qc mode: report the plan without touching the media directories
        images = ["/media/articles/%s.svg" % row["id"]]
        alts = ["Cover illustration for %s" % row["title"]]
        caps = ["My %s cover for %s" % (str(row.get("format", "guide")).lower(), topic)]
        for i, s in enumerate((row.get("sections") or [])[:5]):
            heading = str(s.get("heading") or "Section").strip()
            images.append("/media/articles/%s-s%d.jpg" % (row["id"], i + 1))
            alts.append("%s — %s visual for %s" % (heading, topic, row.get("audience", category)))
            caps.append("%s · planned stock or generated illustration" % heading)
        return images, alts, caps, "planned (qc mode writes nothing)"
    os.makedirs(COVERS_DIR, exist_ok=True)
    os.makedirs(ART_DIR, exist_ok=True)
    cover_path = os.path.join(COVERS_DIR, row["id"])
    source = "generated-svg"
    mpath, manifest = _manifest_load()
    used = set(manifest.get("images", {}).keys())
    if allow_fetch:
        hit = fetch_stock_photo_ex(query, used)
        if hit:
            try:
                data = _download(hit["url"])
                jpg = cover_path + ".jpg"
                if save_photo(data, jpg):
                    used.add(hit["source_key"])
                    manifest["images"][hit["source_key"]] = {
                        "article_id": row["id"], "query": query,
                        "file": "/media/articles/%s.jpg" % row["id"],
                        "source": hit["source"], "source_id": hit["source_id"],
                        "page_url": hit.get("page_url", ""),
                        "credit": hit["credit"], "status": 200}
                    source = hit["source"].lower()
                    images = ["/media/articles/%s.jpg" % row["id"]]
                    alts = ["%s — %s" % (row["title"], query)]
                    caps = [hit["credit"]]
                    s_images, s_alts, s_caps = _section_images(
                        row, topic, category, True, manifest, used)
                    _manifest_save(mpath, manifest)
                    return images + s_images, alts + s_alts, caps + s_caps, source
            except Exception as e:  # noqa: BLE001
                print("  ! stock download failed (%s) — generating cover" % e,
                      file=sys.stderr)
    # fallback: deterministic generated cover + topical art (reader renders
    # the cover eager and one inline figure per section)
    with open(cover_path + ".svg", "w", encoding="utf-8") as f:
        f.write(GEN.cover_svg(row))
    images = ["/media/articles/%s.svg" % row["id"]]
    alts = ["Cover illustration for %s" % row["title"]]
    caps = ["My %s cover for %s" % (str(row.get("format", "guide")).lower(), topic)]
    s_images, s_alts, s_caps = _section_images(
        row, topic, category, allow_fetch, manifest, used)
    _manifest_save(mpath, manifest)
    return images + s_images, alts + s_alts, caps + s_caps, source


# --------------------------------------------------------------------------
# Row building + category inference helpers
# --------------------------------------------------------------------------
def valid_tool_ids():
    try:
        with open(TOOLS_JS, encoding="utf-8") as f:
            src = f.read()
    except OSError:
        return set()
    return {GEN.slug(n) for n in re.findall(r'\bT\("([^"]+)"', src)}


def pick_tools(category, tags):
    real = valid_tool_ids()
    pool = [t for t in TOOL_POOL.get(category, []) if not real or t in real]
    if len(pool) < 3 and real:
        for t in sorted(real):
            if t not in pool:
                pool.append(t)
            if len(pool) >= 3:
                break
    # prefer tools whose words echo the tags/title vocabulary
    def score(t):
        return sum(1 for tag in tags if tag.lower() in t.replace("-", " "))
    pool = sorted(pool, key=score, reverse=True)
    return pool[:3] or ["ai-content-repurposer"]


def infer_angle_format(title):
    tl = title.lower()
    if "checklist" in tl:
        angle, fmt = "Checklist System", "Checklist"
    elif re.search(r"mistake|error|wrong|avoid", tl):
        angle, fmt = "Mistake Audit", "Mistake Audit"
    elif re.search(r"metric|measure|track|benchmark", tl):
        angle, fmt = "Metric Review", "Field Notes"
    elif re.search(r"template|system|steal|swipe", tl):
        angle, fmt = "Reusable Template", "Workflow"
    elif re.search(r"test|experiment", tl):
        angle, fmt = "One-Variable Test", "Field Notes"
    elif re.search(r"workflow|process|step[- ]by[- ]step|pipeline", tl):
        angle, fmt = "Batch Production", "Workflow"
    elif re.search(r"hook|first (second|3 seconds)|attention", tl):
        angle, fmt = "Hook in 2 Seconds", "Playbook"
    elif re.search(r"caption|subtitle|language|hinglish", tl):
        angle, fmt = "Caption-Led Clarity", "Playbook"
    elif re.search(r"proof|trust|review|case study", tl):
        angle, fmt = "Proof Before Promise", "Field Notes"
    elif re.search(r"local|hisar|tier[- ]2|city|near me", tl):
        angle, fmt = "Local Language Edit", "Field Notes"
    elif re.search(r"export|deliver|handover|size", tl):
        angle, fmt = "Review-Ready Export", "Workflow"
    elif re.search(r"how to|guide|plan|strategy", tl):
        angle, fmt = "Strategy-First Plan", "Playbook"
    else:
        angle, fmt = "Strategy-First Plan", "Playbook"
    return angle, fmt


def build_row(draft, existing_ids, existing_titles, force=False, allow_fetch=True,
              write_media=True):
    """Run every QC gate. Returns (row_or_None, report)."""
    body_text = "\n".join(s["body"] for s in draft["sections"])
    report = {"checks": [], "warnings": 0, "failures": 0}

    # category
    cat = draft.get("category")
    inferred, inf_score = infer_category(draft, body_text)
    if cat not in CATEGORY_SHORT:
        cat = inferred
        report["checks"].append({"name": "category-inference", "status": "fixed",
                                 "detail": "category inferred as %r (score %d)"
                                           % (cat, inf_score)})
    if cat not in CATEGORY_SHORT:
        report["checks"].append({"name": "category", "status": "fail",
                                 "detail": "cannot determine a valid category"})
        return None, report

    # title refinement
    title, tchecks = refine_title(draft["title"], body_text, existing_titles, existing_ids)
    report["checks"].extend(tchecks)

    # semantic verification
    report["checks"].extend(verify_content(draft, cat, title, body_text))

    # tags
    tags = draft.get("tags") or generate_tags(title, body_text, cat)
    if len(tags) < 5 or len(tags) > 8:
        tags = (tags + generate_tags(title, body_text, cat))[:8]
        tags = tags[:8] if len(tags) >= 5 else generate_tags(title, body_text, cat)
    report["checks"].append({"name": "tags", "status": "pass",
                             "detail": "%d tags: %s" % (len(tags), ", ".join(tags))})

    report["warnings"] = sum(1 for c in report["checks"] if c["status"] == "warn")
    report["failures"] = sum(1 for c in report["checks"] if c["status"] == "fail")
    if report["failures"] and not force:
        return None, report

    # ---- assemble the library row (same shape as data/articles/bodies) ----
    slug = GEN.slug(title)
    rid, n = slug, 2
    while rid in existing_ids:
        rid = "%s-%d" % (slug, n)
        n += 1

    # cluster = the audience/outcome/metric bank for this category
    cluster = None
    for c in GEN.CLUSTERS:
        if c[0] == cat:
            blob = (title + " " + body_text).lower()
            score = sum(1 for w in content_terms(" ".join(c[3]))
                        if w in blob)
            if cluster is None or score > cluster[0]:
                cluster = (score, c)
    cluster = cluster[1] if cluster else next(c for c in GEN.CLUSTERS if c[0] == cat)
    _, label, audience_cl, topics, outcome, metric = cluster
    # pick the topic inside the cluster that the draft talks about most
    topic = draft.get("topic") or max(
        topics, key=lambda t: sum(1 for w in content_terms(t)
                                  if w in body_text.lower() or w in title.lower()))
    audience = draft.get("audience") or audience_cl
    angle, fmt = infer_angle_format(title)
    if draft.get("format"):
        fmt = draft["format"]
    date = draft.get("date") or datetime.date.today().isoformat()
    try:
        datetime.date.fromisoformat(date)
    except ValueError:
        date = datetime.date.today().isoformat()
    words_n = len(body_text.split())
    read_mins = max(4, round(words_n / 180))

    excerpt = draft.get("excerpt") or body_text
    excerpt = re.sub(r"\s+", " ", excerpt).strip()
    if len(excerpt) > 158:
        cut = excerpt[:155].rsplit(". ", 1)[0]
        excerpt = (cut if ". " in excerpt[:155] else excerpt[:155].rsplit(" ", 1)[0]) + "."
    excerpt = excerpt[:160]

    checklist = list(draft.get("checklist") or [])
    if len(checklist) < 4:
        derived = [s["heading"] for s in draft["sections"][:4]]
        checklist = (checklist + derived + [
            "Opening line states the promise about %s" % topic,
            "Checked on a phone at final size before publishing",
        ])[:6]
    checklist = checklist[:8]

    takeaways = list(draft.get("takeaways") or [])
    if len(takeaways) < 3:
        for s in draft["sections"]:
            first = re.split(r"(?<=[.!?])\s", s["body"].strip())[0]
            if first and first not in takeaways:
                takeaways.append(first)
            if len(takeaways) >= 4:
                break
    takeaways = takeaways[:4]

    row = {
        "id": rid,
        "title": title,
        "excerpt": excerpt,
        "category": cat,
        "categoryLabel": GEN.CATEGORY_LABELS[cat],
        "short": CATEGORY_SHORT[cat],
        "tags": tags[:8],
        "audience": audience,
        "angle": angle,
        "topic": topic,
        "outcome": outcome,
        "metric": metric,
        "format": fmt,
        "city": draft.get("city") or "Hisar",
        "date": date,
        "readMins": read_mins,
        "sections": draft["sections"],
        "takeaways": takeaways,
        "checklist": checklist,
        "faq": draft.get("faq") or [],
        "wordCount": words_n,
    }
    row["tools"] = pick_tools(cat, tags)
    query = image_query(title, cat)
    images, alts, caps, source = build_images(row, topic, cat, query,
                                              allow_fetch=allow_fetch,
                                              write_media=write_media)
    row["images"] = images
    row["imageAlts"] = alts
    row["imageCaptions"] = caps
    report["image_query"] = query
    report["image_source"] = source
    report["row"] = row
    return row, report


# --------------------------------------------------------------------------
# Publishing — index + chunks + sitemaps + blog HTML chips
# --------------------------------------------------------------------------
def load_index():
    with open(INDEX_PATH, encoding="utf-8") as f:
        return json.load(f)


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))


def publish_row(row, index):
    entry = {
        "id": row["id"], "t": row["title"], "c": row["category"],
        "s": row["short"], "d": row["date"], "r": row["readMins"],
        "x": row["excerpt"][:130], "i": row["images"][0],
        "k": row["tags"][:4], "b": len(index) // CHUNK,
        "f": row["format"], "g": row["angle"], "u": row["audience"],
    }
    index = index + [entry]
    chunk_path = os.path.join(BODIES_DIR, "chunk-%03d.json" % entry["b"])
    chunk = []
    if os.path.exists(chunk_path):
        with open(chunk_path, encoding="utf-8") as f:
            chunk = json.load(f)
    chunk.append(row)
    write_json(chunk_path, chunk)
    write_json(INDEX_PATH, index)
    return entry


def update_sitemaps(index):
    rows = [{"id": e["id"], "date": e["d"]} for e in index]
    return GEN.sitemaps(rows)


def built_in_counts():
    """Per-category built-in article counts, read from the blog engine."""
    try:
        with open(ENGINE_JS, encoding="utf-8") as f:
            src = f.read()
    except OSError:
        return {}
    start = src.find("const BLOG_CATEGORIES = {")
    if start < 0:
        return {}
    end = src.find("\n};", start)
    block = src[start:end]
    counts = {}
    for m in re.finditer(r"\n  ([a-z]+): \{[^{}]*?count: (\d+)", block, re.S):
        counts[m.group(1)] = int(m.group(2))
    return counts


def sync_html(index, quiet=False):
    """Regenerate the prerendered filter chips in blog/index.html so the
    pre-JS HTML matches renderBlogFilters() exactly (no count flash, no drift)."""
    if not os.path.exists(BLOG_HTML):
        return None
    with open(BLOG_HTML, encoding="utf-8") as f:
        html = f.read()
    builtins = built_in_counts()
    totals = dict(builtins)
    for e in index:
        totals[e["c"]] = totals.get(e["c"], 0) + 1
    all_count = sum(builtins.values()) + len(index)
    chips = ['<button type="button" class="chip " data-blog-cat="all">All '
             '<span class="ncw-count">%d</span></button>' % all_count,
             '<button type="button" class="chip " data-blog-cat="pinned">★ Pinned '
             '<span class="ncw-count">0</span></button>']
    for cat, c in builtins.items():
        if cat in HIDDEN_CATS:
            continue
        active = "chip--active" if cat == "branding" else ""
        chips.append('<button type="button" class="chip %s" data-blog-cat="%s">%s '
                     '<span class="ncw-count">%d</span></button>'
                     % (active, cat, CATEGORY_SHORT.get(cat, cat.title()),
                        totals.get(cat, c)))
    inner = "".join(chips)
    new_html, n = re.subn(
        r'(<div class="blog-filters" id="blog-filters" role="group" aria-label="Filter by category">).*?(</div>)',
        lambda m: m.group(1) + inner + m.group(2), html, count=1, flags=re.S)
    if n:
        with open(BLOG_HTML, "w", encoding="utf-8") as f:
            f.write(new_html)
    if not quiet:
        print("  blog/index.html chips synced (All = %d)" % all_count)
    return {"all": all_count, "chips": len(chips)}


# --------------------------------------------------------------------------
# Library scan (whole-library QC)
# --------------------------------------------------------------------------
_PILOT_IDS = None


def _pilot_ids():
    global _PILOT_IDS
    if _PILOT_IDS is None:
        try:
            with open(os.path.join(ROOT, "scripts", "pilot-articles.json"), encoding="utf-8") as f:
                _PILOT_IDS = set(json.load(f)["ids"])
        except Exception:
            _PILOT_IDS = set()
    return _PILOT_IDS


def scan_library(limit=0):
    fails, warns, checked = [], [], 0
    real_tools = valid_tool_ids()

    def bad(msg):
        fails.append(msg)

    index = load_index()
    ids = [e["id"] for e in index]
    titles = [e["t"] for e in index]
    if len(set(ids)) != len(ids):
        bad("duplicate ids in index.json")
    if len(set(titles)) != len(titles):
        bad("duplicate titles in index.json")

    chunk_cache = {}
    for i, e in enumerate(index):
        if limit and checked >= limit:
            break
        checked += 1
        b = i // CHUNK
        if e["b"] != b:
            bad("%s: chunk index %s != %s" % (e["id"], e["b"], b))
        if b not in chunk_cache:
            p = os.path.join(BODIES_DIR, "chunk-%03d.json" % b)
            if not os.path.exists(p):
                bad("missing chunk file %s" % p)
                chunk_cache[b] = []
            else:
                with open(p, encoding="utf-8") as f:
                    chunk_cache[b] = json.load(f)
        chunk = chunk_cache[b]
        pos = i % CHUNK
        if pos >= len(chunk) or chunk[pos]["id"] != e["id"]:
            hit = next((j for j, a in enumerate(chunk) if a["id"] == e["id"]), None)
            if hit is None:
                bad("%s: not found in chunk-%03d" % (e["id"], b))
                continue
            pos = hit
        a = chunk[pos]
        if a["title"] != e["t"]:
            bad("%s: title mismatch between index and chunk" % e["id"])
        if a.get("wordCount", 0) < MIN_WORDS:
            bad("%s: %s words < %d" % (e["id"], a.get("wordCount"), MIN_WORDS))
        imgs = a.get("images") or []
        if len(imgs) < 1:
            bad("%s: no cover image" % e["id"])
        else:
            cover = os.path.join(ROOT, imgs[0].lstrip("/"))
            if not (os.path.exists(cover) or os.path.exists(cover + ".svg")):
                bad("%s: cover file missing (%s)" % (e["id"], imgs[0]))
        alts = a.get("imageAlts") or []
        if len(alts) < len(imgs) or any(len(x) <= 12 for x in alts):
            bad("%s: missing/short image alt text" % e["id"])
        if len(a.get("sections") or []) < 3:
            bad("%s: <3 sections" % e["id"])
        if len(a.get("checklist") or []) < 4:
            bad("%s: <4 checklist items" % e["id"])
        if len(a.get("takeaways") or []) < 3:
            bad("%s: <3 takeaways" % e["id"])
        if e["id"] in _pilot_ids():
            if a.get("wordCount", 0) < 1500:
                bad("%s: pilot %s words < 1500" % (e["id"], a.get("wordCount")))
            if len(a.get("sections") or []) < 5:
                bad("%s: pilot <5 sections" % e["id"])
            if len(imgs) < 6:
                bad("%s: pilot %d images < 6" % (e["id"], len(imgs)))
            else:
                for u in imgs[1:]:
                    p = os.path.join(ROOT, u.lstrip("/"))
                    if not (os.path.exists(p) or os.path.exists(p + ".svg")):
                        bad("%s: pilot image missing (%s)" % (e["id"], u))
            if len(a.get("faq") or []) < 3:
                bad("%s: pilot <3 FAQ entries" % e["id"])
        for t in a.get("tools") or []:
            if real_tools and t not in real_tools:
                bad("%s: unknown tool id %r" % (e["id"], t))
        for f_ in a.get("faq") or []:
            if not (f_.get("q") and f_.get("a")):
                bad("%s: malformed FAQ entry" % e["id"])
        try:
            datetime.date.fromisoformat(a.get("date", ""))
        except ValueError:
            bad("%s: bad date %r" % (e["id"], a.get("date")))

    # sitemap consistency
    refs = []
    sindex = os.path.join(ROOT, "sitemap.xml")
    if os.path.exists(sindex):
        with open(sindex, encoding="utf-8") as f:
            refs = re.findall(r"<loc>(.*?)</loc>", f.read())
    art_refs = [r for r in refs if "sitemap-articles-" in r]
    expect = math.ceil((len(index) + sum(built_in_counts().values())) / 1000)
    if len(art_refs) != expect:
        bad("sitemap index has %d article refs, expected %d" % (len(art_refs), expect))
    sitemap_ids = set()
    for r in art_refs:
        p = os.path.join(ROOT, r.rsplit("/", 1)[-1])
        if not os.path.exists(p):
            bad("missing sitemap file %s" % r.rsplit("/", 1)[-1])
            continue
        with open(p, encoding="utf-8") as f:
            for loc in re.findall(r"<loc>.*?\?article=(.*?)</loc>", f.read()):
                sitemap_ids.add(loc)
    missing = set(ids) - sitemap_ids
    if missing:
        bad("%d articles missing from sitemaps (e.g. %s)"
            % (len(missing), sorted(missing)[0]))

    # blog HTML chip counts
    if os.path.exists(BLOG_HTML):
        with open(BLOG_HTML, encoding="utf-8") as f:
            html = f.read()
        m = re.search(r'data-blog-cat="all">All <span class="ncw-count">(\d+)</span>', html)
        builtins = built_in_counts()
        expect_all = sum(builtins.values()) + len(index)
        if m and int(m.group(1)) != expect_all:
            bad("blog/index.html prerendered 'All' count %s != %d "
                "(run sync-html)" % (m.group(1), expect_all))

    return {"checked": checked, "total": len(index),
            "failures": fails, "warnings": warns}


# --------------------------------------------------------------------------
# Commands
# --------------------------------------------------------------------------
def print_report(report, fmt="text"):
    if fmt == "json":
        print(json.dumps({k: v for k, v in report.items() if k != "row"}, indent=2))
        return
    icons = {"pass": "OK  ", "fixed": "FIX ", "warn": "WARN", "fail": "FAIL"}
    print("— QC report: %s" % report.get("draft", "?"))
    for c in report["checks"]:
        print("  [%s] %-18s %s" % (icons.get(c["status"], "????"), c["name"], c["detail"]))
    if "image_source" in report:
        print("  [IMG ] %-18s query=%r source=%s"
              % ("image", report.get("image_query", ""), report.get("image_source")))
    verdict = "FAIL" if report["failures"] else ("PASS (with warnings)" if report["warnings"] else "PASS")
    print("  => %s  (%d failures, %d warnings)"
          % (verdict, report["failures"], report["warnings"]))


def cmd_qc(args):
    try:
        draft, fmt = load_draft(args.draft)
    except DraftError as e:
        print("parse error: %s" % e, file=sys.stderr)
        return 2
    index = load_index()
    row, report = build_row(draft,
                            {e["id"] for e in index},
                            {e["t"] for e in index},
                            force=True, allow_fetch=False, write_media=False)
    report["draft"] = "%s (%s)" % (args.draft, fmt)
    print_report(report, args.format)
    return 1 if report["failures"] else 0


def cmd_publish(args):
    try:
        draft, fmt = load_draft(args.draft)
    except DraftError as e:
        print("parse error: %s" % e, file=sys.stderr)
        return 2
    index = load_index()
    row, report = build_row(draft,
                            {e["id"] for e in index},
                            {e["t"] for e in index},
                            force=args.force,
                            allow_fetch=not args.no_images)
    report["draft"] = "%s (%s)" % (args.draft, fmt)
    if row is None:
        print_report(report, args.format)
        print("publish blocked: fix the FAIL checks above (or pass --force).")
        return 1
    print_report(report, args.format)
    if args.dry_run:
        print("dry run — nothing written. Would publish as id=%r chunk=%d"
              % (row["id"], len(index) // CHUNK))
        return 0
    entry = publish_row(row, index)
    refs = update_sitemaps(load_index())
    sync = sync_html(load_index()) if not args.no_html_sync else None
    print("published: /blog/?article=%s" % entry["id"])
    print("  index=%d entries · chunk-%03d.json · sitemaps=%d refs%s"
          % (len(load_index()), entry["b"], refs,
             " · html chips All=%d" % sync["all"] if sync else ""))
    return 0


def cmd_batch(args):
    if not os.path.isdir(args.directory):
        print("not a directory: %s" % args.directory, file=sys.stderr)
        return 2
    exts = (".md", ".markdown", ".json", ".txt", ".text")
    files = sorted(os.path.join(args.directory, f)
                   for f in os.listdir(args.directory)
                   if f.lower().endswith(exts))
    if not files:
        print("no drafts found in %s" % args.directory)
        return 2
    results = []
    for path in files:
        try:
            draft, fmt = load_draft(path)
        except DraftError as e:
            results.append((os.path.basename(path), "PARSE-ERROR", str(e)))
            continue
        index = load_index()
        row, report = build_row(draft, {e["id"] for e in index},
                                {e["t"] for e in index},
                                force=args.force, allow_fetch=not args.no_images)
        if row is None:
            fails = "; ".join(c["detail"] for c in report["checks"]
                              if c["status"] == "fail")
            results.append((os.path.basename(path), "QC-FAIL", fails[:120]))
            continue
        if args.dry_run:
            results.append((os.path.basename(path), "DRY-RUN", row["title"][:70]))
            continue
        entry = publish_row(row, index)
        update_sitemaps(load_index())
        results.append((os.path.basename(path), "PUBLISHED", "/blog/?article=" + entry["id"]))
    sync_html(load_index())
    for name, status, detail in results:
        print("  %-10s %-34s %s" % (status, name, detail))
    ok = sum(1 for r in results if r[1] in ("PUBLISHED", "DRY-RUN"))
    print("batch: %d/%d processed" % (ok, len(results)))
    return 0 if ok == len(results) else 1


def cmd_scan(args):
    res = scan_library(limit=args.limit)
    print("scan: %d/%d articles checked" % (res["checked"], res["total"]))
    for f in res["failures"][:40]:
        print("  FAIL %s" % f)
    if len(res["failures"]) > 40:
        print("  … %d more" % (len(res["failures"]) - 40))
    if res["failures"]:
        print("=> FAIL (%d problems)" % len(res["failures"]))
        return 1
    print("=> PASS (structure, uniqueness, tool IDs, sitemaps, chips all clean)")
    return 0


def cmd_sync_html(args):
    res = sync_html(load_index())
    return 0 if res else 2


def main(argv=None):
    ap = argparse.ArgumentParser(
        prog="blog-qc.py",
        description="Blog automation & quality control for natwarrathore.in")
    ap.add_argument("--format", choices=["text", "json"], default="text",
                    help="report format for qc/publish")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("qc", help="run the quality gates on a draft (no writes)")
    p.add_argument("draft", help=".md / .json / .txt draft file")
    p.set_defaults(fn=cmd_qc)

    p = sub.add_parser("publish", help="QC + images + write into the library")
    p.add_argument("draft", help=".md / .json / .txt draft file")
    p.add_argument("--dry-run", action="store_true", help="report only, write nothing")
    p.add_argument("--force", action="store_true",
                   help="publish even with FAIL checks (not recommended)")
    p.add_argument("--no-images", action="store_true",
                   help="skip stock APIs, always use the generated cover")
    p.add_argument("--no-html-sync", action="store_true",
                   help="do not rewrite the prerendered chips in blog/index.html")
    p.set_defaults(fn=cmd_publish)

    p = sub.add_parser("batch", help="qc + publish every draft in a directory")
    p.add_argument("directory")
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--force", action="store_true")
    p.add_argument("--no-images", action="store_true")
    p.set_defaults(fn=cmd_batch)

    p = sub.add_parser("scan", help="whole-library QC pass")
    p.add_argument("--limit", type=int, default=0, help="check only the first N")
    p.set_defaults(fn=cmd_scan)

    p = sub.add_parser("sync-html",
                       help="regenerate prerendered chip counts in blog/index.html")
    p.set_defaults(fn=cmd_sync_html)

    args = ap.parse_args(argv)
    return args.fn(args)


if __name__ == "__main__":
    sys.exit(main())
