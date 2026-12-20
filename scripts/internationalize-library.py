#!/usr/bin/env python3
"""Internationalise the generated article library in place.

The original generator (generate-articles.py, kept for provenance) seeded all
9,006 programmatic articles with Indian city names, "Hisar" studio phrasing,
"Tier-2 India" audiences and Hinglish captions. This script rewrites those
fields in place to an international-first (UK / US / Australia / UAE / Canada)
vocabulary while preserving every article id, URL, cover path and sitemap
entry. The 10 hand-written pilot articles (scripts/pilot-articles.json) are
never touched.

It is idempotent: running it again leaves already-migrated rows unchanged.
Usage:  python3 scripts/internationalize-library.py [--dry-run]
"""
import argparse
import glob
import importlib.util
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS = os.path.join(ROOT, "scripts")
INDEX_PATH = os.path.join(ROOT, "data/articles/index.json")
BODIES_DIR = os.path.join(ROOT, "data/articles/bodies")
COVERS_DIR = os.path.join(ROOT, "media/articles")
ART_DIR = os.path.join(ROOT, "media/article-art")
PILOT_PATH = os.path.join(SCRIPTS, "pilot-articles.json")

# Ordered phrase rules — longer, more specific phrases first so that city and
# category replacements compose cleanly.
PHRASE_RULES = [
    ("Local Business Marketing — Hisar, Haryana & Tier-2 India",
     "Local Business Marketing — UK, US, Australia & UAE"),
    ("In my Hisar edit suite", "In my studio"),
    ("Hinglish", "the local customer language"),
    ("Tier-2 India", "local businesses"),
]
CITY_MAP = [
    ("Delhi NCR", "New York"),
    ("Hisar", "London"),
    ("Pune", "Sydney"),
    ("Jaipur", "Dubai"),
    ("Chandigarh", "Toronto"),
    ("Gurgaon", "Manchester"),
    ("Panipat", "Melbourne"),
    ("Ambala", "Abu Dhabi"),
]
# Hand-written articles that must not be bulk-rewritten: the 10 pilot pieces
# plus two earlier manual publishes. The UK/US/AU/UAE package article is
# intentionally kept verbatim (it honestly mentions working across India and
# London/New York/Sydney/Dubai); the clinic-colours piece is migrated for its
# Hisar wording only, keeping its custom tags.
GENERIC_SKIP = {
    "logo-design-packages-for-uk-us-australian-uae-brands",
}
KEEP_TAGS = {
    "logo-colours-that-work-for-clinics-a-palette-patients-trust",
}

# Any residual mentions after the rules above (checked by the verifier).
LEFTOVER = re.compile(r"\b(Hisar|hisar|HISAR|India|Indian|Hinglish|Haryana|Tier-2|Tier 2|"
                      r"Delhi|Pune|Jaipur|Chandigarh|Gurgaon|Panipat|Ambala|Hindi|INR)\b|₹")


def load_generator():
    spec = importlib.util.spec_from_file_location(
        "gen_articles", os.path.join(SCRIPTS, "generate-articles.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def rewrite_text(text):
    out = text
    for old, new in PHRASE_RULES:
        out = out.replace(old, new)
    for old, new in CITY_MAP:
        out = re.sub(r"\b%s\b" % re.escape(old), new, out)
    return out


def rewrite_row(row):
    """Return a migrated copy of a body row (id/paths untouched)."""
    new = json.loads(json.dumps(row))
    # Preserve ids, media paths, tool ids, dates and numeric fields.
    skip = {"id", "images", "tools", "date", "readMins", "wordCount"}

    def walk(value, key=None):
        if key in skip:
            return value
        if isinstance(value, str):
            return rewrite_text(value)
        if isinstance(value, list):
            return [walk(v, key) for v in value]
        if isinstance(value, dict):
            return {k: walk(v, k) for k, v in value.items()}
        return value

    new = walk(new)
    # Tags / index keyword tokens are derived from the migrated fields.
    if new["id"] not in KEEP_TAGS:
        new["tags"] = [
            new["short"], slug(new["audience"]).split("-")[0],
            slug(new["angle"]).split("-")[0], new["format"], slug(new["city"]),
        ]
    return new


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--skip-media", action="store_true")
    args = ap.parse_args()

    with open(PILOT_PATH, encoding="utf-8") as f:
        pilot = set(json.load(f)["ids"])
    with open(INDEX_PATH, encoding="utf-8") as f:
        index = json.load(f)
    chunk_paths = sorted(glob.glob(os.path.join(BODIES_DIR, "chunk-*.json")))
    chunks = []
    for p in chunk_paths:
        with open(p, encoding="utf-8") as f:
            chunks.append(json.load(f))

    skip_ids = pilot | GENERIC_SKIP
    by_id = {}
    touched = 0
    new_chunks = []
    for chunk in chunks:
        out = []
        for row in chunk:
            if row["id"] in skip_ids:
                out.append(row)
                continue
            prev = json.dumps(row, sort_keys=True, ensure_ascii=False)
            new = rewrite_row(row)
            if json.dumps(new, sort_keys=True, ensure_ascii=False) != prev:
                touched += 1
            by_id[new["id"]] = new
            out.append(new)
        new_chunks.append(out)

    new_index = []
    for entry in index:
        if entry["id"] in skip_ids:
            new_index.append(entry)
            continue
        row = by_id[entry["id"]]
        e = dict(entry)
        e["t"] = row["title"]
        e["x"] = row["excerpt"][:130]
        e["k"] = row["tags"][:4]
        e["u"] = row["audience"]
        new_index.append(e)

    # Sanity gates before writing anything.
    titles = [e["t"] for e in new_index]
    assert len(titles) == len(set(titles)), "city migration collided two titles"
    assert len(new_index) == len(index)
    leftover = []
    for row in by_id.values():
        def strings(v, key=None):
            if key in ("id", "images", "tools"):
                return
            if isinstance(v, str):
                yield v
            elif isinstance(v, list):
                for x in v:
                    yield from strings(x, key)
            elif isinstance(v, dict):
                for k, x in v.items():
                    yield from strings(x, k)
        for s in strings(row):
            if LEFTOVER.search(s):
                leftover.append((row["id"], s[:160]))
                break
    if leftover:
        print("LEFTOVER mentions in %d rows, e.g. %r" % (len(leftover), leftover[:3]))
        return 1

    print("rows migrated: %d of %d (pilot preserved: %d)"
          % (touched, len(by_id), len(pilot)))
    if args.dry_run:
        return 0

    for p, chunk in zip(chunk_paths, new_chunks):
        with open(p, "w", encoding="utf-8") as f:
            json.dump(chunk, f, ensure_ascii=False, separators=(",", ":"))
    with open(INDEX_PATH, "w", encoding="utf-8") as f:
        json.dump(new_index, f, ensure_ascii=False, separators=(",", ":"))

    if not args.skip_media:
        gen = load_generator()
        covers = 0
        for row in by_id.values():
            cover = os.path.join(COVERS_DIR, row["id"] + ".svg")
            if os.path.exists(cover):
                with open(cover, "w", encoding="utf-8") as f:
                    f.write(gen.cover_svg(row))
                covers += 1
        # Refresh pooled section art labels (still kept as onerror fallbacks).
        kinds = ["timeline", "captions", "proof", "colour", "export", "review"]
        art_written = set()
        for row in by_id.values():
            for img in row["images"][1:]:
                base = os.path.basename(img)
                m = re.match(r"^(.*)-(\d+)\.svg$", base)
                if not m:
                    continue
                path = os.path.join(ART_DIR, base)
                if base in art_written or not os.path.exists(path):
                    continue
                idx = int(m.group(2)) - 1
                with open(path, "w", encoding="utf-8") as f:
                    f.write(gen.art_svg(row["topic"], kinds[idx], idx, row["category"]))
                art_written.add(base)
        print("media refreshed: covers=%d pooled_art=%d" % (covers, len(art_written)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
