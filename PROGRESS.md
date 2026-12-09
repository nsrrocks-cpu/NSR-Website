# Progress log
Branch: upgrade/audit-2026-12
Last updated: 2026-12-10 (Phase 0–2, first pass)
Current phase: 2. Critical fixes (first batch done; D-blocked items queued)

## Environment
- Tools available: headless Chromium via CDP (screenshots, interaction probes, console/network capture), Python http.server preview on 127.0.0.1:8899, curl, node jsdom regression suites (6 suites, in /data/user/0/ai.antigem/files/usr/tmp/opencode/domtest — local harness, all passing at baseline), Pillow for image resizes.
- Tools NOT available: Lighthouse (`npx lighthouse` fails with "Permission denied" in this Termux environment — recorded, not faked; re-run where node/npx works), Playwright (CDP used instead), axe-core (keyboard/CDP checks used instead), real Safari/Firefox/Samsung devices.
- Deployment note: this session's prior workflow pushed straight to main; this audit follows the doc's rules instead — branch only, no force-push, no merge until owner reviews the preview.

## Baseline (before)
- Lighthouse mobile/desktop: NOT MEASURED (tool unavailable here — see Environment). Do not quote scores from this log as Lighthouse results.
- CDP measured (local preview, desktop 1440): initial load 15 resources / ~581 KB encoded, 0 YouTube requests on film section (hero embed lazy), 0 console errors.
- Suites at baseline: check-parse / check-home / check-home-runtime / check-home-interactions / check-tools / check-all-tools (113 tools) — all PASS.
- Broken internal links: 6 regional URLs (/video-editor-hisar etc.) return the SPA fallback homepage (soft-404, HTTP 200 text/html) on live — files do not exist in the repo. See P12.
- nrvisualstudio.com: NO RESPONSE (curl empty/timeout) — domain does not currently serve the site.

## Issues (ID, severity, status, evidence, commit)
- P1 Critical — canonical/og/sitemap/robots point to nrvisualstudio.com, which does not respond. Status: VERIFIED, blocked on D1. No change made (rule: never point canonicals at a domain that doesn't serve the site).
- P2 Critical — case-study modal template text. Status: VERIFIED OK in browser probes: all 6 cases show real filled content; template strings exist only as hidden pre-fill defaults in the closed modal. Impact numbers themselves are unproven claims -> see D5 (T2), unchanged.
- P3 High — counters show 0 without JS. Status: FIXED this pass (real numbers now in HTML; JS still animates 0→target when visible).
- P4 High — garbled "r&BO roll" service text. Status: FIXED this pass ("AI-enhanced B-roll, retention-first editing…"). Repo-wide grep found no other instance of the pattern.
- P5 High — footer "Journal / blog" -> #faq. Status: MITIGATED this pass (link renamed to "FAQ"). Real blog is Phase 6 (7.6), drafts need owner review.
- P6 High — FAQ ₹5,000/$75 vs form bands. Status: PARTLY FIXED: scope-builder USD slider now starts at $75, matching FAQ. Stale "Instant Quote drawer" wording in FAQ replaced with scope-builder wording. Owner to confirm starting prices are real (D3).
- P7 High — name in 3 forms (Natwar Rathore Creative World / NATWAR® Creative World / Natwar Singh Rathore). Status: logged, blocked on D2. Note: "NATWAR®" wordmark was removed from header/footer last round at owner's earlier request; ® symbol itself is unproven — flag for D2.
- P8 High — "six specialists" vs "one founder". Status: FIXED wording this pass ("Six disciplines, one person"). Collaborators question remains D4.
- P9 High — testimonials / client strip / CNBC / booked-out claims. Status: UNCHANGED per T2 (must not edit proof claims without owner confirmation). Blocked on D5. Note: metric lines were tightened in presentation last round; claims themselves pre-date this audit.
- P10 Medium — title trailing full stop + length (74 chars). Status: FIXED this pass (52 chars, no trailing stop).
- P11 Medium — empty alt on decorative slots (orb render, orbit SVG, lab badge, logo renders). Status: VERIFIED by design — those images are aria-hidden decorative slots with alt=""; acceptable. Re-check in Phase 5 pass with a11y sweep.
- P12 Medium — regional pages missing/thin. Status: VERIFIED WORSE than suspected: the 6 pages do not exist (soft-404 fallback). Build-vs-remove decision needed (add to owner decisions). No links removed without approval.
- P13 Medium — no privacy/terms/location line. Status: queued Phase 6 (needs D7 address + D9 analytics facts first).
- P14 Medium — Gmail as business email. Status: logged, D6.
- P15 Medium — section counting (Four crafts / Three moves / Three things). Status: reviewed — refers to three different lists (4 services, 3 process steps, 3 walk cards); not contradictory. No change.
- P16 Medium — duplicate bottom CTAs + two "Scroll to explore". Status: PARTLY FIXED: duplicate scroll cue removed (side label kept). Two CTA banners (closer + walk) kept for now — they are distinct sections (proof closer vs walkthrough end); revisit Phase 6 copy pass.
- P17 Unknown — full test matrix. Status: ongoing; CDP probes + suites cover desktop/mobile interaction; keyboard/screen-reader/Lighthouse pending tooling (Phase 5).

## Decisions
- D1 Main domain: WAITING (evidence: nrvisualstudio.com does not respond; canonicals currently point there)
- D2 Name format: WAITING
- D3 Pricing: WAITING (FAQ/slider now agree at ₹5,000 / $75 — confirm these are real starting prices)
- D4 Team/collaborators: WAITING (site currently reworded to "six disciplines, one person" so solo claim is internally consistent)
- D5 Proof: WAITING (testimonials, CNBC, booked-out, 100+ projects, 10 yrs, 24–48h, client strip names)
- D6 Business email: WAITING
- D7 Business address/service area: WAITING
- D8 Social profiles: WAITING (footer currently has no social links)
- D9 Analytics: WAITING (none installed currently — verified: no GA/Cloudflare beacon tags in HTML)
- D10 Hindi pages: WAITING (no Hindi pages exist; Hinglish copy is inline on the English pages)
- Extra (from P12): build the 6 regional pages properly, or remove the footer links? WAITING

## Done this phase
- Phase 0: branch upgrade/audit-2026-12 created from main 8834a03; this log; before-screenshots in qa-screenshots/ (hero, footer, configurator at audit start).
- Phase 1 baseline: P1–P17 verified as above (curl + grep + CDP + suites). Lighthouse attempted, unavailable (recorded).
- Phase 2 first batch: P3 counters, P4 garbled text, P5 link rename, P6 stale drawer wording, P8 solo/disciplines wording, P10 title, P16 duplicate scroll cue.

## Next 5 actions
1. Owner answers D1–D10 (+ regional pages question) — unblocks canonical/domain, pricing confirmation, proof handling.
2. Phase 3: technical SEO once D1 lands — canonicals to serving domain, sitemap cleanup (fragment URLs like /#work are currently listed — remove), OG image sizing, title/description pass on tools page.
3. Phase 4: performance re-measure with CDP (LCP/CLS via PerformanceObserver) + _headers hardening (cache + security headers, CSP report-only first).
4. Phase 5: keyboard/screen-reader pass, contrast check (muted-ink on void), focus-visible audit, form edge cases (long/Hindi text in scope builder).
5. Phase 6: privacy page draft, blog scaffold + first drafts marked for owner review, regional-page decision execution.
