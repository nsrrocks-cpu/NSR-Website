#!/usr/bin/env python3
"""Download curated, freely licensed editorial photos from Wikimedia Commons.

Uses the reviewed Unsplash/Pexels/Pixabay imports and targeted Commons
searches, then stores resized WebP files under media/photos/<cluster>/ with
author/license/source metadata in media/photos/credits.json.
Run from repo root: python3 scripts/fetch-commons-photos.py
"""
import io
import json
import os
import re
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "media", "photos")
UA = "NatwarCreativeWorldBot/1.0 (https://natwarrathore.in; nsrrocks@gmail.com)"


def U(q, must=None, limit=30):
    return {"q": q, "scope": "unsplash", "must": must, "limit": limit}


def C(q, must=None, limit=35):
    return {"q": q, "scope": "commons", "must": must, "limit": limit}


CLUSTERS = [
    {"id": "brand-design", "category": "branding", "target": 12, "sources": [
        U("design work", r"design|graphic|sketch|drawing|art|studio"),
        U("stationery", r"stationery|flatlay|notebook|pencil|pen|desk|card"),
        U("color palette", r"color|colour|palette|paint|brush|swatch|pigment"),
        U("typography", r"typography|type|letter|font|print"),
        U("notebook", r"notebook|sketch|pen|paint|brush|desk|journal"),
        U("Modern printing press", r"print"),
        C("graphic design", r"graphic|design|typography|print|studio|poster|illustration"),
    ]},
    {"id": "packaging", "category": "branding", "target": 10, "sources": [
        U("packaging", r"packag|box|product|present|parcel|wrap"),
        U("glass bottles with labels", r"bottle|label|jar|package"),
        U("cosmetics", r"cosmetic|beauty|makeup|skincare|bottle|packag"),
        U("shopping", r"shop|packag|bag|retail|market"),
        C("packaging design", r"packag|bottle|box|label|can|jar|cosmetic|product|wrapper"),
    ]},
    {"id": "typography", "category": "design", "target": 8, "sources": [
        U("typography", r"typography|type|letter|font"),
        U("letters", r"letter|typography|alphabet|number|type"),
        U("Modern printing press", r"print"),
        C("Typography", r"typography|type|letter|font|print|press|calligraphy|specimen"),
        C("letterpress printing", r"letterpress|print|type|press"),
    ]},
    {"id": "studio", "category": "design", "target": 10, "sources": [
        U("desk", r"desk|workspace|office|computer|laptop|imac|setup|screen|workspace"),
        U("workspace", r"workspace|desk|office|laptop|computer|setup"),
        U("Designer's two-screen setup", r"screen|designer|setup|desk|monitor"),
        U("Coding workstation", r"coding|workstation|computer|desk|monitor|screen"),
        C("Design studios", r"studio|design|office|workspace|desk"),
        C("Graphic designers", r"designer|design|studio|workspace|desk|computer"),
    ]},
    {"id": "video-production", "category": "videoediting", "target": 14, "sources": [
        U("film camera", r"camera|film|lens|cinema"),
        U("video camera", r"camera|video|film|lens"),
        U("camera equipment", r"camera|equipment|lens|tripod"),
        U("film set", r"set|film|studio|camera|lighting|production"),
        U("editing", r"editing|edit|computer|laptop|monitor"),
        C("Film production", r"film|camera|production|crew|set|studio|cinema"),
        C("Film crews", r"film|camera|crew|production|set|cinema"),
        C("Cinematography", r"cinema|camera|film|filming|crew|production"),
    ]},
    {"id": "creator", "category": "reels", "target": 12, "sources": [
        U("studio microphone condenser", r"microphone|studio|podcast|record"),
        U("Mixing session", r"mixing|studio|audio|sound|microphone"),
        U("Man with smartphone and laptop", r"smartphone|phone|laptop"),
        U("Smartphone photographer", r"smartphone|photographer|phone|camera"),
        U("ring light", r"light|posing|ring|studio|influencer|creator"),
        U("recording studio", r"recording|studio|microphone|mixing|audio"),
        C("podcast microphone", r"podcast|microphone|studio|recording|radio|audio"),
        C("content creator", r"creator|youtube|video|vlog|influencer|camera|studio"),
        C("photography studio", r"studio|photograph|camera|lighting|shoot"),
    ]},
    {"id": "ai", "category": "ai", "target": 10, "sources": [
        U("computer code", r"code|monitor|screen|program|programming"),
        U("robot", r"robot|machine|ai|automation"),
        U("technology", r"technology|tech|circuit|digital|computer|device"),
        U("Futuristic facade", r"futuristic|abstract|pattern|digital|tech"),
        U("Coding workstation", r"coding|workstation|computer|screen|code|monitor"),
        C("artificial intelligence", r"artificial intelligence|robot|machine|neural|algorithm|technology|code|computer"),
    ]},
    {"id": "seo", "category": "seo", "target": 10, "sources": [
        U("analytics", r"analytics|data|chart|graph|laptop|phone|finance|marketing"),
        U("marketing", r"marketing|plan|digital|meeting|office|brand|strategy"),
        U("Google analytics phone", r"analytics|phone|google|data|chart"),
        U("office laptop", r"office|laptop|computer|desk|working|business"),
        U("laptop", r"laptop|computer|desk|screen|workspace|keyboard|office"),
        C("Search engine optimization", r"seo|search|optimization|marketing|analytics|serp"),
        C("Web design", r"web|website|design|screen|code|computer|laptop"),
    ]},
    {"id": "freelance", "category": "freelance", "target": 10, "sources": [
        U("coworking", r"coworking|workspace|meeting|office|desk"),
        U("home office", r"office|desk|laptop|workspace|working|computer"),
        U("freelance", r"freelance|coffee|table|notes|laptop|working"),
        U("working", r"working|office|laptop|desk|computer|business"),
        U("coffee laptop", r"laptop|coffee|desk|working|mug|table"),
        C("coworking space", r"coworking|workspace|office|desk|laptop"),
    ]},
    {"id": "hiring", "category": "hiring", "target": 10, "sources": [
        U("meeting room", r"meeting|room|office|chair|table|conference"),
        U("office meeting", r"meeting|office|room|conference|table"),
        U("office", r"office|desk|work|meeting|business|computer|imac|macbook"),
        C("job interview", r"job|interview|meeting|office|handshake|recruit|team|business"),
        C("team meeting", r"team|meeting|office|business|colleagues|work"),
    ]},
    {"id": "cafe", "category": "branding", "target": 12, "sources": [
        U("coffee shop", r"coffee|cafe|café|espresso|latte|barista|cappuccino"),
        U("cafe interior", r"cafe|café|interior|coffee|shop"),
        U("cafe", r"cafe|café|coffee|bakery|bistro"),
        U("barista", r"barista|coffee|cafe|café"),
        U("latte", r"latte|coffee|cafe|café|cappuccino"),
        U("espresso", r"espresso|coffee|cafe|café"),
    ]},
    {"id": "restaurant", "category": "branding", "target": 12, "sources": [
        U("restaurant", r"restaurant|dining|bistro|kitchen|chef|food|table|eatery"),
        U("chef cooking", r"chef|cook|kitchen|food|restaurant"),
        U("chef", r"chef|kitchen|cook|restaurant|food"),
        U("dining", r"dining|restaurant|table|food|bistro"),
        U("kitchen cooking", r"kitchen|cooking|chef|food"),
    ]},
    {"id": "clinic", "category": "branding", "target": 12, "sources": [
        C("medical clinic", r"clinic|doctor|medical|hospital|patient|healthcare|nurse|physician"),
        C("doctor patient", r"doctor|patient|medical|clinic|nurse|hospital|physician"),
        C("dental clinic", r"dental|dentist|clinic|tooth|teeth|orthodont"),
        U("dentist", r"dentist|dental|clinic|tooth"),
        U("Dentist tools and window", r"dentist|dental|tool"),
    ]},
    {"id": "salon", "category": "branding", "target": 10, "sources": [
        U("barber", r"barber|salon|hair|shave|groom"),
        U("hair", r"hair|salon|hairdresser|barber|stylist|hairstyle"),
        U("makeup", r"makeup|beauty|brush|cosmetic|eyeshadow"),
        U("jewelry", r"jewel|jewelry|ring|bracelet|necklace"),
        U("Beauty photoshoot makeup", r"beauty|makeup|salon|model|photoshoot"),
        C("hair salon", r"salon|hair|barber|hairdresser|beauty|spa|nail|makeup"),
    ]},
    {"id": "fitness", "category": "branding", "target": 10, "sources": [
        U("gym", r"gym|fitness|workout|training|weights|exercise"),
        U("yoga", r"yoga|fitness|wellness|exercise"),
        U("running", r"running|runner|run|fitness|jog"),
        U("workout", r"workout|gym|fitness|exercise|training"),
        C("gym interior", r"gym|fitness|workout|training|exercise|weights"),
        C("fitness class", r"fitness|class|workout|gym|exercise|training|yoga"),
    ]},
    {"id": "realestate", "category": "branding", "target": 12, "sources": [
        U("modern house", r"house|home|residence|villa|interior|cottage"),
        U("home interior", r"interior|home|house|kitchen|room|living"),
        U("living room", r"living|room|interior|home|furniture|sofa"),
        U("apartment", r"apartment|building|home|interior|residence"),
        U("kitchen interior", r"kitchen|interior|home|house"),
        U("bedroom", r"bedroom|room|interior|bed|home"),
        C("modern house", r"house|home|villa|residence|apartment|interior|living room|kitchen|bedroom"),
    ]},
    {"id": "retail", "category": "local", "target": 12, "sources": [
        U("storefront", r"storefront|shop|store|boutique|street|market"),
        U("market stall", r"market|stall|vegetable|fruit|shop|vendor"),
        U("clothing store", r"clothing|store|shop|hangers|boutique|fashion"),
        U("grocery", r"grocery|shopping|market|supermarket|store|produce"),
        U("boutique", r"boutique|shop|store|retail"),
        U("shopping", r"shop|store|mall|retail|market|boutique"),
    ]},
    {"id": "laundry", "category": "branding", "target": 8, "sources": [
        U("laundry", r"laundry|laundromat|washing|clothes|dry clean|basket"),
        U("clothes", r"clothes|hangers|dry clean|laundry|fabric"),
        U("washing machine", r"washing|machine|laundry|washer"),
        U("dry cleaned clothes", r"dry clean|clothes|laundry|hanger"),
        U("Woman Window Laundromat", r"laundromat|laundry|dry clean|wash"),
        C("laundry", r"laundry|laundromat|washing|dry clean|washer|clothes"),
    ]},
    {"id": "education", "category": "branding", "target": 10, "sources": [
        U("students", r"student|learning|study|school|university|class|education"),
        U("library", r"library|books|shelves|study|reading"),
        U("learning", r"learning|student|study|education|class|school"),
        U("Polytech student", r"student|study|school|class"),
        C("classroom students", r"classroom|student|school|teacher|lecture|library|study|education"),
        C("library students", r"library|student|study|school|university"),
    ]},
]

BANNED = re.compile(
    r"\b(logo|logos|coat of arms|flag|flags|map|maps|diagram|chart|charts|graph|graphs|screenshot|painting|drawings?|"
    r"illustration|poster|posters|banner|banners|stamp|stamps|pdf|svg|statue|statues|church|churches|cemetery|grave|graves|"
    r"war|military|soldier|soldiers|airman|airmen|protest|protesters|plaque|signage|sign|signs|book cover|album|"
    r"coin|coins|banknote|navy|army|marine|marines|air force|trump|biden|modi|election|president|minister|senate|"
    r"congress|parliament|ceremony|award|visits|visit|hosts|participates|partners with|official portrait|troops|"
    r"weapons|rifle|tank|ship|aircraft|airplane|missile|police|prison|court|trial|accident|crash|fire|flood|damage|"
    r"MLR|DVIDS|DoD|Pentagon|White House|Capitol|embassy|delegation|summit|conference with|"
    r"19\d\d|18\d\d|mountain|lake|beach|sunset|sunrise|forest|skyline|cityscape|cathedral|temple)\b",
    re.I,
)
EXTRA_BANNED = re.compile(r"\b(cig|smoking|smoker|beer|wine|whisky|alcohol|nude|naked|lingerie|weapon|gun|rifle|covid|coronavirus|mask)\b", re.I)


def http_get(url, binary=False, tries=4):
    last = None
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=45) as r:
                data = r.read()
                return data if binary else json.loads(data.decode("utf-8"))
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.2 * (attempt + 1))
    raise last


def strip_html(value):
    text = re.sub(r"<[^>]+>", " ", str(value or ""))
    text = re.sub(r"&[a-z]+;", " ", text, flags=re.I)
    return re.sub(r"\s+", " ", text).strip()


def ok_license(lic):
    lic = (lic or "").strip()
    if not lic:
        return False
    if re.search(r"\b(NC|ND|GFDL|fair use|copyright)\b", lic, re.I):
        return False
    return bool(re.match(r"^(CC0|Public domain|PD|CC BY)", lic, re.I))


def year_ok(meta):
    raw = strip_html(meta.get("DateTimeOriginal", {}).get("value", ""))
    m = re.search(r"(1[89]\d\d|20\d\d)", raw)
    if m and int(m.group(1)) < 2005:
        return False
    return True


def search_titles(source):
    q = source["q"]
    if source["scope"] == "unsplash":
        q = 'incategory:"Images from Unsplash" ' + q
    url = "https://commons.wikimedia.org/w/rest.php/v1/search/page?q=" + urllib.parse.quote(q) + "&limit=" + str(source.get("limit", 30))
    try:
        data = http_get(url)
    except Exception as e:  # noqa: BLE001
        print(f"  search failed [{q}]: {e}")
        return []
    out = []
    must = re.compile(source["must"], re.I) if source.get("must") else None
    for p in data.get("pages", []):
        title = p.get("title", "")
        if not title.lower().endswith((".jpg", ".jpeg", ".png")):
            continue
        if BANNED.search(title) or EXTRA_BANNED.search(title):
            continue
        if must and not must.search(title):
            continue
        out.append(title)
    return out


def image_info(titles):
    out = []
    for i in range(0, len(titles), 20):
        chunk = titles[i:i + 20]
        url = (
            "https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo"
            "&iiprop=url%7Csize%7Cextmetadata&iiurlwidth=1400&titles=" +
            urllib.parse.quote("|".join(chunk))
        )
        try:
            data = http_get(url)
        except Exception as e:  # noqa: BLE001
            print("  imageinfo failed:", e)
            continue
        for p in data.get("query", {}).get("pages", {}).values():
            ii = (p.get("imageinfo") or [{}])[0]
            if ii.get("thumburl"):
                out.append((p.get("title", ""), ii))
        time.sleep(0.08)
    return out


def candidate_ok(title, ii):
    if BANNED.search(title) or EXTRA_BANNED.search(title):
        return False
    w, h = ii.get("width") or 0, ii.get("height") or 0
    if w < 1200 or h < 650:
        return False
    if not (1.28 <= w / max(h, 1) <= 2.1):
        return False
    em = ii.get("extmetadata", {})
    if not ok_license(em.get("LicenseShortName", {}).get("value", "")):
        return False
    if not year_ok(em):
        return False
    return True


def download_convert(title, ii, cluster_id):
    data = http_get(ii["thumburl"], binary=True)
    if len(data) < 8000:
        return None
    try:
        img = Image.open(io.BytesIO(data))
        img.load()
    except Exception:
        return None
    if img.width < 900 or img.height < 500:
        return None
    img = img.convert("RGB")
    target_ratio = 16 / 9
    ratio = img.width / img.height
    if ratio > target_ratio + 0.12:
        new_w = int(img.height * target_ratio)
        left = (img.width - new_w) // 2
        img = img.crop((left, 0, left + new_w, img.height))
    elif ratio < target_ratio - 0.12:
        new_h = int(img.width / target_ratio)
        top = int((img.height - new_h) * 0.35)
        img = img.crop((0, top, img.width, top + new_h))
    if img.width > 1400:
        img = img.resize((1400, int(round(img.height * 1400 / img.width))), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=76, method=6)
    raw = buf.getvalue()
    if len(raw) > 380000:
        buf = io.BytesIO()
        img.save(buf, "WEBP", quality=66, method=6)
        raw = buf.getvalue()
    em = ii.get("extmetadata", {})
    artist = strip_html(em.get("Artist", {}).get("value", ""))[:160]
    credit = strip_html(em.get("Credit", {}).get("value", ""))[:160]
    license_name = strip_html(em.get("LicenseShortName", {}).get("value", ""))
    license_url = em.get("LicenseUrl", {}).get("value", "")
    return {
        "raw": raw,
        "cluster": cluster_id,
        "title": title[5:] if title.startswith("File:") else title,
        "artist": artist or credit or "Wikimedia Commons contributor",
        "license": license_name,
        "licenseUrl": license_url,
        "source": "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_")),
        "width": img.width,
        "height": img.height,
        "bytes": len(raw),
    }


def main():
    os.makedirs(OUT, exist_ok=True)
    credits = []
    seen_titles = set()
    for cluster in CLUSTERS:
        cid = cluster["id"]
        target = cluster["target"]
        picked = []

        def run_source(source):
            try:
                found = search_titles(source)
            except Exception as e:  # noqa: BLE001
                print(f"[{cid}] search {source['q']} failed: {e}", flush=True)
                return []
            print(f"[{cid}] search '{source['q']}' -> {len(found)}", flush=True)
            return found

        with ThreadPoolExecutor(max_workers=4) as ex:
            batches = list(ex.map(run_source, cluster["sources"]))
        pool_titles = []
        for b in batches:
            pool_titles.extend(b)
        uniq = []
        for t in pool_titles:
            if t in seen_titles or t in uniq:
                continue
            uniq.append(t)
        # fetch imageinfo concurrently in chunks of 20
        chunks = [uniq[i:i + 20] for i in range(0, min(len(uniq), 120), 20)]
        infos = []
        if chunks:
            with ThreadPoolExecutor(max_workers=4) as ex:
                futs = [ex.submit(image_info, c) for c in chunks]
                for f in as_completed(futs):
                    try:
                        infos.extend(f.result())
                    except Exception as e:  # noqa: BLE001
                        print(f"[{cid}] imageinfo failed: {e}", flush=True)
        valid = [(t, ii) for t, ii in infos if candidate_ok(t, ii)]
        print(f"[{cid}] candidates {len(valid)} / {len(uniq)} (target {target})", flush=True)
        # prefilter seen
        valid = [(t, ii) for t, ii in valid if t not in seen_titles]
        for t, ii in valid[:target + 12]:
            seen_titles.add(t)
        with ThreadPoolExecutor(max_workers=6) as ex:
            futs = {ex.submit(download_convert, t, ii, cid): (t, ii) for t, ii in valid[:target + 12]}
            results = []
            for f in as_completed(futs):
                t, ii = futs[f]
                try:
                    meta = f.result()
                except Exception as e:  # noqa: BLE001
                    print(f"[{cid}] download failed {t}: {e}", flush=True)
                    continue
                if meta:
                    results.append((t, meta))
        # keep deterministic order as returned by candidate ranking
        order = {t: i for i, (t, ii) in enumerate(valid)}
        results.sort(key=lambda x: order.get(x[0], 999))
        for t, meta in results[:target]:
            index = len(picked) + 1
            fname = f"{cid}-{index:02d}.webp"
            folder = os.path.join(OUT, cid)
            os.makedirs(folder, exist_ok=True)
            with open(os.path.join(folder, fname), "wb") as f:
                f.write(meta.pop("raw"))
            meta["file"] = f"/media/photos/{cid}/{fname}"
            picked.append(meta)
            credits.append(meta)
            print(f"  + {meta['file']} | {meta['license']} | {meta['title'][:64]}", flush=True)
        print(f"[{cid}] picked {len(picked)}", flush=True)

    with open(os.path.join(OUT, "credits.json"), "w", encoding="utf-8") as f:
        json.dump(credits, f, ensure_ascii=False, indent=2)
    lines = ["# Photo credits", "", "All photographs are sourced from Wikimedia Commons under their respective free licenses.", ""]
    by_cluster = {}
    for c in credits:
        by_cluster.setdefault(c["cluster"], []).append(c)
    for cid, rows in by_cluster.items():
        lines.append(f"## {cid}")
        lines.append("")
        for r in rows:
            lines.append(f"- **{r['title']}** — {r['artist']} — {r['license']} — [source]({r['source']}) — `{r['file']}`")
        lines.append("")
    with open(os.path.join(OUT, "CREDITS.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    total_mb = sum(c["bytes"] for c in credits) / (1024 * 1024)
    print(f"Done: {len(credits)} photos, {total_mb:.1f} MB")


if __name__ == "__main__":
    main()
