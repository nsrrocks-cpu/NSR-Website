#!/usr/bin/env python3
"""Generate responsive -480/-800 WebP/JPEG siblings for editorial photos,
art frames and home/blog imagery. Self-hosted, deterministic, idempotent.
Run: python3 scripts/build-responsive-images.py
"""
import os
import pathlib
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
MEDIA = ROOT / "media"
WIDTHS = (480, 800)
TARGET_GLOBS = [
    "photos/*/*.webp",
    "art/*.webp",
    "blog/*.webp",
    "*.webp",
    "*.jpg",
]
EXCLUDE_PARTS = ("clients/", "logos/", "motion/", "mockups/")

def variants_for(path: pathlib.Path):
    rel = path.relative_to(MEDIA).as_posix()
    if any(rel.startswith(x) for x in EXCLUDE_PARTS):
        return
    try:
        with Image.open(path) as im:
            w, h = im.size
            fmt = im.format
            if w < 900:
                return
            for tw in WIDTHS:
                if tw >= w - 60:
                    continue
                out = path.with_name(f"{path.stem}-{tw}{path.suffix}")
                if out.exists() and out.stat().st_mtime >= path.stat().st_mtime:
                    continue
                th = max(1, round(h * tw / w))
                resized = im.resize((tw, th), Image.LANCZOS)
                if fmt == "WEBP":
                    resized.save(out, "WEBP", quality=74, method=6)
                elif fmt == "JPEG":
                    resized.save(out, "JPEG", quality=78, optimize=True, progressive=True)
                else:
                    resized.save(out, fmt)
    except Exception as exc:
        print("skip", rel, exc)

def main():
    count = 0
    for pattern in TARGET_GLOBS:
        for path in sorted(MEDIA.glob(pattern)):
            if path.is_file() and not any(path.stem.endswith(f"-{w}") for w in WIDTHS):
                variants_for(path)
                count += 1
    print(f"Responsive variants ready for {count} source images.")

if __name__ == "__main__":
    main()
