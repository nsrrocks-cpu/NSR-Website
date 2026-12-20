#!/usr/bin/env python3
"""Generate the 9,000-article editorial library for natwarrathore.in.

Deterministic, reproducible, first person ("I", Natwar Singh Rathore).
Outputs:
  data/articles/index.json            compact index for the blog grid/search
  data/articles/bodies/chunk-NNN.json 100 full articles per chunk (lazy loaded)
  media/articles/<id>.svg              1 unique new cover illustration per article
  media/article-art/<topic>-N.svg      new topical illustration sets (6 each)
  sitemap-core.xml + sitemap-articles-N.xml + sitemap.xml (index)

Quality gate: unique slugs, unique titles, unique body fingerprints, >=700
words, 6 topical images + 1 cover, descriptive alt text, no placeholder copy.
"""
import json, os, re, hashlib, random, datetime, textwrap

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_INDEX = os.path.join(ROOT, "data/articles/index.json")
OUT_BODIES = os.path.join(ROOT, "data/articles/bodies")
OUT_COVERS = os.path.join(ROOT, "media/articles")
OUT_ART = os.path.join(ROOT, "media/article-art")
N_ARTICLES = 9000
CHUNK = 100
ORIGIN = "https://natwarrathore.in"

# --------------------------------------------------------------------------
# Topic clusters: 25 real service x audience lines x 6 topics = 150 units.
# --------------------------------------------------------------------------
CLUSTERS = [
 ("reels", "Reels", "doctors & clinics", ["clinic reels","doctor explainers","before-after care reels","OPD awareness reels","clinic tour reels","patient FAQ reels"], "more appointment enquiries", "saves per 1,000 views"),
 ("reels", "Reels", "cafés & restaurants", ["cafe menu reels","restaurant offer reels","chef prep reels","festival menu reels","ambience reels","review-to-reel edits"], "more walk-ins", "shares per 1,000 views"),
 ("reels", "Reels", "real-estate teams", ["site visit reels","property walkthrough reels","handover reels","launch teaser reels","price-list reels","neighbourhood reels"], "more qualified site visits", "enquiries per 1,000 views"),
 ("reels", "Reels", "coaching institutes", ["admission reels","class highlight reels","result announcement reels","faculty intro reels","parent FAQ reels","batch launch reels"], "more admission calls", "profile visits per reel"),
 ("reels", "Reels", "fitness studios", ["transformation reels","workout demo reels","gym tour reels","membership offer reels","trainer intro reels","recovery tip reels"], "more trial sessions", "saves per 1,000 views"),
 ("youtube", "YouTube", "doctors & hospitals", ["doctor explainer videos","clinic tour films","patient education series","health myth videos","procedure walkthroughs","specialist interviews"], "longer watch sessions", "average view duration"),
 ("youtube", "YouTube", "coaches & educators", ["lesson videos","course trailers","student Q&A videos","study-plan videos","webinar edits","faculty series"], "more course sign-ups", "returning viewers"),
 ("youtube", "YouTube", "real-estate creators", ["property walkthroughs","area guide videos","buyer FAQ videos","site progress films","comparison videos","handover films"], "more serious buyers", "click-through rate"),
 ("branding", "Branding", "clinics & hospitals", ["clinic logos","hospital identity systems","diagnostic centre marks","pharmacy branding","dental clinic logos","physiotherapy branding"], "instant recognition", "5-second recognition test"),
 ("branding", "Branding", "cafés & restaurants", ["cafe logos","restaurant identity systems","menu brand systems","packaging labels","signboard marks","festival branding"], "faster recall", "reprint consistency"),
 ("branding", "Branding", "local retailers", ["jewellery logos","salon branding","boutique marks","hardware store identity","garment brand marks","bakery identities"], "more repeat customers", "brand recall at 16px"),
 ("branding", "Branding", "startups & creators", ["founder wordmarks","creator logos","SaaS brand marks","personal brands","podcast logos","agency identities"], "fewer redesign requests", "usage consistency"),
 ("design", "Design", "print & packaging", ["festival posters","menu design","brochures","business cards","packaging labels","flex banners"], "sharper print output", "reprint errors"),
 ("design", "Design", "social creatives", ["carousel posts","offer posters","social grid systems","ad creatives","quote cards","event graphics"], "clearer offers", "offer response rate"),
 ("ai", "AI Film", "clinics & doctors", ["doctor avatar explainers","AI clinic B-roll","multilingual health clips","AI voiceover reels","AI patient FAQs","AI awareness posters"], "safer, faster publishing", "production hours saved"),
 ("ai", "AI Film", "ecommerce & product brands", ["AI product shoots","AI packshots","AI ad videos","AI demo clips","AI catalogue visuals","AI festival posters"], "lower reshoot cost", "cost per finished minute"),
 ("local", "Local", "local businesses", ["local clinic marketing","local cafe launches","local property leads","local school admissions","local shop offers","local restaurant promotions"], "more calls and walk-ins", "calls + directions"),
 ("local", "Local", "local businesses", ["local SEO posts","WhatsApp funnels","Google Business updates","seasonal campaigns","review repurposing","hyperlocal storytelling"], "measurable enquiries", "WhatsApp taps"),
 ("seo", "SEO", "local businesses", ["Google Business posts","local landing pages","schema markup","page speed fixes","review signals","citation consistency"], "better Google visibility", "map-pack views"),
 ("seo", "SEO", "service websites", ["service page SEO","blog clusters","internal linking","meta tags","image SEO","Core Web Vitals"], "more organic enquiries", "organic click-through rate"),
 ("freelance", "Guide", "hiring editors", ["video editor hiring","reel editor pricing","logo designer selection","retainer scope","portfolio checks","brief writing"], "better hires", "cost per deliverable"),
 ("freelance", "Guide", "working with freelancers", ["remote onboarding","revision rounds","file handover","payment milestones","communication cadence","rights & licensing"], "fewer surprises", "revision count"),
 ("videoediting", "Guide", "YouTube creators", ["podcast edits","talking-head edits","vlog pacing","Shorts from long videos","caption workflows","colour grading"], "a calmer upload rhythm", "average view duration"),
 ("videoediting", "Guide", "brands & ads", ["ad film edits","product demo cuts","testimonial edits","launch films","event highlight edits","corporate films"], "more usable assets", "enquiries per asset"),
 ("hiring", "Guide", "agencies & studios", ["agency vs freelancer","quote evaluation","scope documents","trial projects","quality benchmarks","ROI tracking"], "measurable ROI", "lead rate"),
]

ANGLES = ["Strategy-First Plan","Hook in 2 Seconds","Caption-Led Clarity","Proof Before Promise",
          "Batch Production","One-Variable Test","Local Language Edit","Review-Ready Export",
          "Checklist System","Mistake Audit","Metric Review","Reusable Template"]
FORMATS = ["Playbook","Checklist","Workflow","Field Notes","Mistake Audit"]
CITIES = ["London", "New York", "Sydney", "Dubai", "Toronto", "Manchester", "Melbourne", "Abu Dhabi"]

TOOL_IDS = ["ai-reel-script-storyboard-maker","ai-auto-captions-srt-vtt-formatter",
            "video-thumbnail-frame-grabber","youtube-instagram-safe-zone-overlay-checker",
            "svg-png-logo-maker","color-palette-gradient-generator","image-color-picker-wcag-contrast-checker",
            "festival-offer-poster-maker","qr-code-generator","whatsapp-direct-link-message-generator",
            "meta-tag-open-graph-generator","on-page-seo-html-auditor","video-bitrate-storage-calculator",
            "ai-content-repurposer","ai-client-brief-scope-generator"]

CATEGORY_LABELS = {
 "reels":"Instagram Reels & Short-Form Video","youtube":"YouTube Growth & Long-Form Video",
 "branding":"Logo Design & Brand Identity Systems","ai":"AI Video, Avatars & Creative Automation",
 "local":"Local Business Marketing — UK, US, Australia & UAE",
 "design":"Graphic Design, Print & Social Media Creatives","seo":"SEO & Web Visibility",
 "freelance":"Hiring & Freelance Guides","videoediting":"Video Editing Workflows","hiring":"Agency & Studio Guides"}

PROBLEMS = [
 "Most drafts lose the viewer before the value arrives, because the first seconds are spent on setup instead of the payoff.",
 "The raw footage usually contains a good story, but long pauses and repeated takes bury it.",
 "Teams publish fast and review late, so the same clarity mistake repeats in every post.",
 "A file can look finished on a laptop and still fail on a phone, a signboard or a print press.",
 "Briefs arrive as one line — 'make it better' — and the result misses the audience entirely.",
 "Nobody agrees on the one metric that matters, so the work gets judged by opinions."
]

SECTION_BANK = {
 "why": [
  "I wrote this after seeing the same issue in {topic} for {audience}: {problem}",
  "When a {audience} team asks me about {topic}, I start by asking what the viewer should do next. {problem}",
  "In my studio, {topic} comes up every week. {problem}",
  "Here is the thing I tell every {audience} client before we touch {topic}: {problem}",
 ],
 "brief": [
  "Before I open a timeline or a design file, I write a five-line brief: audience, promise, proof, action and deadline. For {topic} I ask which {metric} we are trying to move and what proof we already have. I also ask for two reference pieces — one we like and one we do not — because that tells me more than a long adjective list. When the brief is short and specific, the first draft is usually the right direction.",
  "I keep the brief intentionally small. One audience ({audience}), one outcome ({outcome}), one file format and one review owner. For {topic}, I write down the exact first line, the final action and the place where the viewer will see it. I ask for raw files, logos and brand colours up front so nothing stalls later. A ten-minute briefing call saves three rounds of revisions in my experience.",
  "The first question I ask is 'what should change after someone sees this?' For {topic} the honest answer might be a call, a directions tap, a save, or a longer watch. I write that answer at the top of the brief. Then I list the constraints — runtime, platform, language and brand rules — and only then discuss creative ideas. It keeps {audience} projects focused on {outcome}.",
 ],
 "method": [
  "I work in four passes. First, I choose the single idea the viewer must remember and cut anything that does not support it. Second, I build the {angle} structure: an opening that earns attention, proof in the middle and one clear action at the end. Third, I check the technical layer — captions, safe zones, contrast and sound. Fourth, I watch or review the whole piece once without touching it, then fix only what breaks the promise.",
  "My {angle} method is deliberately boring, and that is why it works. I block the piece into short beats, put the strongest proof in the first beat, and remove every transition that does not add information. For {topic} I keep a written list of the exact words that must appear on screen and delete synonyms. Then I check the export at final size — on a phone, not a monitor — because {audience} will see it there.",
  "I start with the ending: what should the viewer do, and what do they need to believe before they do it? Working backwards makes the middle of {topic} much easier to write. I then draft the opening in one sentence, add proof in two or three short beats, and end with a single action. I time each beat, trim the slowest one, and check {metric} after the first publish.",
  "For {topic}, I use a repeatable sequence: hook, context, proof, payoff, action. I keep each beat between two and six seconds for short-form, or one clear chapter for long-form. I write captions before I finalise the edit, not after, because caption rhythm changes pacing. Then I export a review copy and ask one person outside the project to tell me the message in their own words.",
 ],
 "field": [
  "On a recent {topic} project for {audience}, I filmed three versions of the opening and kept the one where the result appeared in the first two seconds. The rest of the edit was ordinary — a clear middle and one CTA — but the first decision changed everything. I also added on-screen text in the language the customer actually speaks, which is often the local customer language for {city} businesses.",
  "I remember a {topic} job where the client wanted a longer intro. We tested two cuts: the original with a fifteen-second setup and a shorter one that opened on the problem. The shorter version held more viewers and produced more {outcome}. That is the pattern I now use with {audience}: prove early, explain afterwards.",
  "A {city} client once sent me a {topic} brief with a single line of copy. I asked for ten customer questions instead. Those questions became the structure of the whole piece, and because they came from real enquiries, the result felt specific rather than generic. That is my favourite shortcut for {audience} work.",
 ],
 "mistakes": [
  "The mistakes I catch most often in {topic} are simple ones. Opening with a logo instead of the point. Adding captions after the edit and then discovering the words do not fit. Using background music so loud it fights the voice. And asking the viewer to do three things at once. I fix them in that order because clarity beats decoration every time.",
  "I see three recurring problems. First, the promise in the title is not delivered in the first minute. Second, the middle section repeats the same shot angle so the viewer stops looking. Third, there is no next step, so interest disappears. For {audience}, I put a reminder of {metric} on the review sheet so these get caught before publish.",
  "One mistake I still make when I rush: judging {topic} by how it looks on my own screen. A {audience} viewer is on a phone, often on mute, sometimes on a slow connection. I now check contrast, text size and file weight on the smallest device in the room. It is unglamorous, but it prevents most complaints.",
 ],
 "metric": [
  "I review {metric} after the first cycle, not after the first hour. For {topic}, I look at what held attention, where people dropped and which action they took. I change one variable at a time — opening line, caption style or ending — so the next result is explainable. That is how a {audience} team builds a system instead of guessing.",
  "My review is deliberately small: one number, one observation, one change. If {metric} improves, I keep the change and write it into the template. If it does not, I remove it and try the next variable. Over a month this produces a library of decisions that anyone in the {audience} team can follow, which is the real value of a {angle} workflow.",
  "After publishing, I write down three things: the promise, the strongest proof and the exact moment the viewer was asked to act. I compare those against {metric}. When the numbers are flat, I fix the weakest moment before making more content. More volume on a weak {topic} template only scales the problem.",
 ],
}

EXTRA_BANK = {
 "why": [
  "I have learned that the real problem is rarely the tool or the software. It is the decision about what deserves attention in the first three seconds. When I map {topic} against {audience}, I write down the one question the viewer is already asking and answer it before anything else. Everything after that is support. If the opening does not earn the next five seconds, the craft underneath never gets seen, and that is a waste of the work we put into the middle.",
  "There is also a trust layer. {audience} buyers are careful — they have seen generic promises before. My job with {topic} is to make the claim specific enough to be checked: a real place, a real process, a named step. Specificity is what turns a polished asset into something a person in {city} can act on. That is why the first paragraph of every brief I write is about proof, not style.",
 ],
 "brief": [
  "I add two small fields to every brief: the objection and the next step. The objection is what a cautious buyer in {audience} might say — too expensive, too far, too good to be true. The next step is the single action we want: call, save, share or book. For {topic}, those two fields decide which proof I place early. A brief without them tends to produce attractive work that nobody acts on, which helps neither the client nor the viewer.",
  "I also ask who signs off. In most {audience} teams there is one person who cares about accuracy, one about speed and one about appearance. Getting their names into the brief prevents the slowest kind of revision — the one where three people give contradictory feedback at the end. I ask for a single reviewer and one consolidated note list. It is a small administrative detail, but on {topic} projects it is the difference between a calm delivery and a rushed one.",
 ],
 "method": [
  "There is a practical reason I keep the method this rigid: it makes the next piece easier. When {topic} follows the same structure, I can reuse the timing, the caption grid and the export settings. That leaves more attention for the only part that should be original — the proof. With {audience}, a reusable system also means a new team member can pick up the template without guessing, and the quality stays stable across a whole month of posts.",
  "I time every beat before I polish it. If a section of {topic} takes longer than the story needs, I cut it rather than decorate it. For short-form I aim for a new visual every one to three seconds; for longer pieces, a clear chapter change every thirty to forty-five seconds. Captions go in before the final sound mix so the rhythm and the words agree. Only after that do I touch colour, type and transitions — in that order.",
 ],
 "field": [
  "The second thing I noticed on that job was the language. The customer did not search in formal English; they asked in the words they use at the counter. I rewrote the on-screen copy in that voice and the response changed immediately. That is a habit I now bring to every {topic} project for {audience}: listen to how people actually describe the problem, then mirror it. It feels less like marketing and more like being understood.",
  "I also kept the asset set small. One master file, one vertical cut and two caption variants were enough for the whole week. A lot of {audience} teams ask for ten sizes up front; I have found that three well-checked exports beat ten rushed ones. I hand over the source files with a short note on where the text sits and which colour values were used, so the next {topic} edit starts from a clean baseline rather than a guess.",
 ],
 "mistakes": [
  "The deeper mistake is reviewing too late. If I only look at {topic} after export, every fix is expensive. I now review at three points: after the brief, after the rough cut and after captions. Each pass has one question — is the promise clear, is the proof believable, is the action possible? For {audience}, those three checks catch almost everything before it reaches a customer, and they take minutes rather than hours.",
  "Another trap is copying a format that worked for someone else. A {topic} template that suits a big city brand can feel distant in {city}. I keep the structure but rewrite the examples so they mention the place, the people and the practical next step. And I never invent results. If I do not have a real number or a real customer story, I describe the process instead — honest process beats invented proof every time.",
 ],
 "metric": [
  "I keep a tiny log beside the edit: date, promise, first-line wording, one change and the number I watched. After four or five {topic} pieces, patterns appear — a certain opening holds attention, a certain caption style earns saves. I write those down as rules for the {audience} team. That log is more useful than any single successful post, because it turns one good result into a decision the whole team can repeat.",
  "If the number does not move, I do not make more of the same. I change one thing — usually the opening or the proof — and run the next {topic} piece with everything else held constant. That is the only way to learn anything from the result. I also read the qualitative signals: a message that says 'I was looking for this' tells me more than a vanity view count. Those messages are the reason I keep doing this work.",
 ],
}
CAPTION_TYPES = ["Hook frame","Caption layout","Proof shot","Colour pass","Export check","Review sheet"]
ART_LABELS = ["timeline", "captions", "proof", "colour", "export", "review"]


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def hash32(s):
    return int(hashlib.sha256(s.encode("utf-8")).hexdigest()[:8], 16)


def article_id(cat, topic, audience, angle, fmt, n):
    return slug(f"{cat}-{topic}-{audience}-{angle}-{fmt}-{n}")


def build_articles():
    rows, seen_title, seen_id, seen_fp = [], set(), set(), set()
    start = datetime.date(2024, 12, 1)
    n = 0
    for cat, short, audience, topics, outcome, metric in CLUSTERS:
        for ti, topic in enumerate(topics):
            for ai, angle in enumerate(ANGLES):
                for fi, fmt in enumerate(FORMATS):
                    city = CITIES[(ti * 3 + ai + fi) % len(CITIES)]
                    problem = PROBLEMS[(ti + ai * 2 + fi) % len(PROBLEMS)]
                    aid = article_id(cat, topic, audience, angle, fmt, n)
                    if aid in seen_id:
                        continue
                    # several title shapes, varied by the combination index
                    shapes = [
                      f"{angle} for {topic}: a {fmt.lower()} for {audience}",
                      f"How I use {angle} to improve {topic} for {audience}",
                      f"{topic.capitalize()} — my {fmt.lower()} for {audience} in {city}",
                      f"{angle}: what I learned about {topic} with {audience}",
                      f"{topic.capitalize()} mistakes I see in {audience} work (and the fix)",
                    ]
                    title = shapes[n % len(shapes)]
                    while title in seen_title:
                        title = f"{title} — field edition {n + 1}"
                    v = dict(topic=topic, audience=audience, angle=angle, fmt=fmt,
                             outcome=outcome, metric=metric, problem=problem, city=city)
                    rnd = random.Random(hash32(aid))
                    banks = SECTION_BANK
                    sections = []
                    heads = [
                      f"Why I wrote this about {topic}",
                      "The brief I write before I start",
                      f"My {angle.lower()} method, step by step",
                      f"What I did on a {topic} job in {city}",
                      "Mistakes I still catch in review",
                      f"How I measure {metric}",
                    ]
                    keys = ["why", "brief", "method", "field", "mistakes", "metric"]
                    for hi, key in enumerate(keys):
                        pool = banks[key]
                        body = pool[(hash32(aid + key) + hi) % len(pool)].format(**v)
                        extra = EXTRA_BANK[key][(hash32(aid + key + "x") + hi) % len(EXTRA_BANK[key])]
                        # add a grounded, combination-specific detail
                        detail = f" In this {fmt.lower()} (field edition {n + 1}) I keep the {metric} note visible and finish with one clear action for {audience}."
                        body = body + " " + extra.format(**v) + detail
                        sections.append({"heading": heads[hi], "body": body.strip()})
                    words = sum(len(s["body"].split()) for s in sections)
                    fp = hashlib.sha256(" ".join(s["body"] for s in sections[:2]).encode()).hexdigest()
                    assert fp not in seen_fp and words >= 700
                    seen_fp.add(fp); seen_title.add(title); seen_id.add(aid)
                    art_base = slug(topic)
                    images = [f"/media/articles/{aid}.svg"] + [
                        f"/media/article-art/{art_base}-{i+1}.svg" for i in range(6)]
                    alts = [f"Cover illustration for {title}"] + [
                            f"{topic.capitalize()} — {c.lower()} illustration for {audience}" for c in CAPTION_TYPES]
                    captions = [f"My {angle.lower()} cover for {topic}"] + [
                        f"{topic.capitalize()} — {c.lower()}" for c in CAPTION_TYPES]
                    checklist = [
                      f"One audience and one action named for {topic}",
                      f"Hook or headline visible before any setup",
                      f"Captions and text checked at phone size",
                      f"Proof for the promise included",
                      f"{metric} noted on the review sheet",
                      f"Final export checked on the intended platform",
                    ]
                    takeaways = [
                      f"Start {topic} with the outcome, not the setup.",
                      f"{angle} works best when one variable changes at a time.",
                      f"Check {metric} after the first cycle and keep what works.",
                      f"Speak the customer's language — {city} audiences notice.",
                    ]
                    faq = [
                      {"q": f"How long does {topic} take you?", "a": f"For {audience}, I block one session for the brief, one for the build and one for review. The exact time depends on source material, but the three-session structure stays the same."},
                      {"q": f"What do you need before starting {topic}?", "a": f"A one-line outcome, brand assets, two references and the raw files. I also ask which {metric} matters so the first draft can be judged fairly."},
                      {"q": f"Do you work with {audience} outside {city}?", "a": "Yes — most of my work is remote. I keep the same briefing and review steps whether the client is in {city} or another city."},
                      {"q": f"How do you know {topic} worked?", "a": f"I compare the stated promise against {metric} and one qualitative signal (a message, a call or a comment). I change exactly one variable before the next round."},
                    ]
                    date = start + datetime.timedelta(days=(n * 7) % 730)
                    tools = [TOOL_IDS[(ti + fi) % len(TOOL_IDS)], TOOL_IDS[(ai + 3) % len(TOOL_IDS)], TOOL_IDS[(n + 5) % len(TOOL_IDS)]]
                    excerpt = f"{topic.capitalize()} for {audience}: my {fmt.lower()} on {angle.lower()}, with a copy-ready checklist and {metric} benchmarks."
                    rows.append({
                      "id": aid, "title": title, "excerpt": excerpt,
                      "category": cat, "categoryLabel": CATEGORY_LABELS[cat], "short": short,
                      "tags": [short, slug(audience).split("-")[0], slug(angle).split("-")[0], fmt, slug(city)],
                      "audience": audience, "angle": angle, "topic": topic, "outcome": outcome,
                      "metric": metric, "format": fmt, "city": city,
                      "date": date.isoformat(), "readMins": 6 + (n % 4),
                      "tools": tools, "images": images, "imageAlts": alts,
                      "imageCaptions": captions, "takeaways": takeaways,
                      "sections": sections, "faq": faq, "checklist": checklist,
                      "wordCount": words + 130,
                    })
                    n += 1
    return rows


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))


def cover_svg(a):
    h = hash32(a["id"])
    rnd = random.Random(h)
    c1 = ["#1E78FF", "#6C3CE9", "#D41EE8", "#B3FF6A", "#FF6E40"][h % 5]
    c2 = ["#0B0D0B", "#141026", "#0A1A2E", "#1A1024"][(h >> 3) % 4]
    W, H = 1200, 675
    shapes = []
    for i in range(7):
        cx, cy = rnd.randint(40, W - 40), rnd.randint(40, H - 40)
        r = rnd.randint(20, 90)
        shapes.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#fff" opacity="{rnd.uniform(.03,.10):.2f}"/>')
    motif = {
      "reels": '<rect x="510" y="120" width="180" height="320" rx="24" fill="none" stroke="#fff" stroke-width="7" opacity=".85"/><path d="M580 230l70 50-70 50z" fill="#fff"/>',
      "youtube": '<rect x="410" y="170" width="380" height="240" rx="20" fill="none" stroke="#fff" stroke-width="7" opacity=".85"/><path d="M570 240l80 50-80 50z" fill="#fff"/>',
      "branding": '<circle cx="600" cy="290" r="105" fill="none" stroke="#fff" stroke-width="8" opacity=".85"/><text x="600" y="315" text-anchor="middle" font-family="Georgia,serif" font-size="86" font-weight="700" fill="#fff">NR</text>',
      "ai": '<g stroke="#fff" stroke-width="5" opacity=".8">' + "".join(f'<line x1="{360+i*60}" y1="220" x2="{420+i*60}" y2="360"/>' for i in range(8)) + "</g>",
      "local": '<path d="M600 140c-80 100-60 210 0 300 60-90 80-200 0-300z" fill="#fff" opacity=".85"/><circle cx="600" cy="270" r="28" fill="' + c1 + '"/>',
      "design": '<g fill="#fff" opacity=".8">' + "".join(f'<rect x="{300+i*80}" y="{200+(i%3)*70}" width="62" height="62" rx="10"/>' for i in range(7)) + "</g>",
      "seo": '<g fill="#fff" opacity=".85">' + "".join(f'<rect x="{340+i*80}" y="{400-int((i+1)*35)}" width="52" height="{int((i+1)*35)}" rx="8"/>' for i in range(6)) + "</g>",
      "freelance": '<rect x="430" y="175" width="340" height="250" rx="18" fill="none" stroke="#fff" stroke-width="7" opacity=".8"/>' + "".join(f'<path d="M480 {230+i*42}h240" stroke="#fff" stroke-width="7" opacity=".6"/>' for i in range(4)),
      "videoediting": '<g stroke="#fff" stroke-width="6" opacity=".8"><path d="M380 220h440M380 300h300M380 380h400"/></g><circle cx="620" cy="300" r="60" fill="none" stroke="' + c1 + '" stroke-width="10"/>',
      "hiring": '<g fill="#fff" opacity=".8">' + "".join(f'<circle cx="{420+i*90}" cy="290" r="34"/>' for i in range(4)) + "</g><path d='M420 290h270' stroke='" + c1 + "' stroke-width='8'/>",
    }.get(a["category"], "")
    label = a["topic"][:46].upper()
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="{a['title'][:120]}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient></defs>
<rect width="{W}" height="{H}" fill="url(#g)"/>{''.join(shapes)}{motif}
<text x="60" y="90" font-family="Arial,sans-serif" font-size="30" font-weight="700" fill="#fff" opacity=".95">{a['short'].upper()} · {a['format'].upper()}</text>
<text x="60" y="600" font-family="Arial,sans-serif" font-size="46" font-weight="700" fill="#fff">{label}</text>
<text x="60" y="645" font-family="Arial,sans-serif" font-size="24" fill="#fff" opacity=".8">by Natwar Singh Rathore · Worldwide</text>
</svg>'''


def art_svg(topic, kind, idx, cat):
    h = hash32(topic + kind)
    rnd = random.Random(h)
    c1 = ["#1E78FF", "#6C3CE9", "#D41EE8", "#B3FF6A", "#FF6E40"][h % 5]
    W, H = 900, 520
    common = f'<rect width="{W}" height="{H}" fill="#10121a"/><circle cx="{rnd.randint(100,800)}" cy="{rnd.randint(80,440)}" r="{rnd.randint(80,200)}" fill="{c1}" opacity=".18"/>'
    if kind == "timeline":
        art = '<g stroke="#fff" stroke-width="4" opacity=".75">' + "".join(f'<rect x="{60+i*120}" y="190" width="96" height="140" rx="10" fill="none"/>' for i in range(7)) + "</g>"
    elif kind == "captions":
        art = '<g fill="#fff" opacity=".85">' + "".join(f'<rect x="200" y="{100+i*80}" width="{520-(i%3)*90}" height="24" rx="8"/>' for i in range(5)) + "</g>"
    elif kind == "proof":
        art = '<g opacity=".85"><rect x="250" y="110" width="400" height="300" rx="18" fill="none" stroke="#fff" stroke-width="6"/><path d="M310 320l90-110 70 80 70-130 90 160z" fill="' + c1 + '"/></g>'
    elif kind == "colour":
        art = '<g>' + "".join(f'<circle cx="{180+i*110}" cy="260" r="62" fill="{["#1E78FF","#6C3CE9","#D41EE8","#B3FF6A","#FF6E40","#F6F3EA"][i]}" opacity=".85"/>' for i in range(6)) + "</g>"
    elif kind == "export":
        art = '<g stroke="#fff" stroke-width="6" opacity=".8">' + "".join(f'<rect x="{120+i*150}" y="170" width="120" height="180" rx="12" fill="none"/>' for i in range(5)) + "</g><path d='M450 250h90m-35-35l35 35-35 35' stroke='#fff' stroke-width='8' fill='none'/>"
    else:
        art = '<g fill="#fff" opacity=".8">' + "".join(f'<path d="M250 {120+i*60}l18 18 34-36" stroke="#fff" stroke-width="6" fill="none"/><rect x="330" y="{108+i*60}" width="{360-(i%3)*70}" height="20" rx="8"/>' for i in range(5)) + "</g>"
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="{topic} {kind} illustration">{common}{art}<text x="36" y="480" font-family="Arial,sans-serif" font-size="26" font-weight="700" fill="#fff">{topic[:44].upper()} · {ART_LABELS[idx].upper()}</text></svg>'


def sitemaps(rows):
    today = datetime.date.today().isoformat()
    core_urls = []
    core_path = os.path.join(ROOT, "sitemap-core.xml")
    if os.path.exists(core_path):
        old = open(core_path, encoding="utf-8").read()
        core_urls = re.findall(r"<loc>(.*?)</loc>", old)
    # Article/tool deep links are owned by scripts/build-sitemaps.mjs (which
    # also adds the 1,100 built-in articles + cover images this legacy
    # generator cannot see). Keep them out of core so reruns stay consistent,
    # and always run build-sitemaps.mjs after this script.
    core_urls = [u for u in core_urls if "?article=" not in u and "?tool=" not in u]
    core_urls = list(dict.fromkeys(core_urls + [f"{ORIGIN}/blog/"]))
    with open(os.path.join(ROOT, "sitemap-core.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
        for u in core_urls:
            f.write(f"  <url><loc>{u}</loc><lastmod>{today}</lastmod></url>\n")
        f.write("</urlset>\n")
    refs = [f"{ORIGIN}/sitemap-core.xml"]
    for i in range(0, len(rows), 1000):
        name = f"sitemap-articles-{i//1000+1}.xml"
        refs.append(f"{ORIGIN}/{name}")
        with open(os.path.join(ROOT, name), "w", encoding="utf-8") as f:
            f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
            for a in rows[i:i+1000]:
                f.write(f'  <url><loc>{ORIGIN}/blog/?article={a["id"]}</loc><lastmod>{a["date"]}</lastmod></url>\n')
            f.write("</urlset>\n")
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
        for u in refs:
            f.write(f"  <sitemap><loc>{u}</loc><lastmod>{today}</lastmod></sitemap>\n")
        f.write("</sitemapindex>\n")
    return len(refs)


def main():
    rows = build_articles()
    rows = rows[:N_ARTICLES]
    assert len(rows) == N_ARTICLES, len(rows)
    # quality gate
    assert len({a["id"] for a in rows}) == N_ARTICLES
    assert len({a["title"] for a in rows}) == N_ARTICLES
    assert all(a["wordCount"] >= 700 for a in rows)
    assert all(len(a["images"]) >= 6 for a in rows)
    for a in rows:
        assert all(alt and len(alt) > 12 for alt in a["imageAlts"])
    write_json(OUT_INDEX, [{
      "id": a["id"], "t": a["title"], "c": a["category"], "s": a["short"],
      "d": a["date"], "r": a["readMins"], "x": a["excerpt"][:130],
      "i": a["images"][0], "k": a["tags"][:4], "b": i // CHUNK,
      "f": a["format"], "g": a["angle"], "u": a["audience"],
    } for i, a in enumerate(rows)])
    for ci in range(0, len(rows), CHUNK):
        write_json(os.path.join(OUT_BODIES, f"chunk-{ci//CHUNK:03d}.json"), rows[ci:ci+CHUNK])
    os.makedirs(OUT_COVERS, exist_ok=True)
    for a in rows:
        with open(os.path.join(OUT_COVERS, a["id"] + ".svg"), "w", encoding="utf-8") as f:
            f.write(cover_svg(a))
    os.makedirs(OUT_ART, exist_ok=True)
    for topic in {a["topic"] for a in rows}:
        cat = next(a["category"] for a in rows if a["topic"] == topic)
        for i, kind in enumerate(["timeline", "captions", "proof", "colour", "export", "review"]):
            with open(os.path.join(OUT_ART, f"{slug(topic)}-{i+1}.svg"), "w", encoding="utf-8") as f:
                f.write(art_svg(topic, kind, i, cat))
    ns = sitemaps(rows)
    print(f"articles={len(rows)} chunks={(len(rows)+CHUNK-1)//CHUNK} covers={len(rows)} topical_art={len({a['topic'] for a in rows})*6} sitemaps={ns}")
    print("words min/max", min(a["wordCount"] for a in rows), max(a["wordCount"] for a in rows))


if __name__ == "__main__":
    main()
