---
name: site-interface-overhaul
description: >-
  Overhaul the natwarrathore.in site interface (nav, icons, favicon set,
  blog covers, tools sections, home pointer/touch FX) without touching
  another session's dirty files, and stage/commit only this task's files.
---

# Site interface overhaul workflow

## Guardrails (hard rules)

- Never install or prepare `vork` (github.com/voyager-so/vork) — it only
  installs on Darwin-arm64 / Linux-x86_64; this machine is Linux-aarch64.
- Do not modify the other session's dirty files: `css/cinematic.css`,
  `css/styles.css`, `index.html`, `js/home-effects.js`,
  `js/tools-ambient.js`, `js/tools-data-and-engine.js`,
  `.hallmark/`, `.opencode/skills/*`.
- Stage only this task's files. For `index.html` and `tools/index.html`,
  stage only this task's hunks (use `git hash-object` +
  `git update-index --cacheinfo` with a reconstructed file when the other
  session's uncommitted hunks must be excluded).
- Deploy only on an explicit push; never force-push.

## Immutable cache gotcha

`_headers` sets `Cache-Control: public, max-age=31536000, immutable` for
`/css/*`, `/js/*`, `/assets/*`, `/media/*`. Editing an existing CSS/JS file
is invisible for a year (edge cache HIT). Therefore:
- Do not edit `css/effects.css` or `js/site-effects.js`.
- New shared assets get a fresh version query, e.g. `?v=20261214`.
- Home pointer/touch FX lives in new files: `css/home-pointer.css` +
  `js/home-pointer.js` (linked from `index.html` only).

## Design decisions that matter

- Nav: five destinations, one CTA (`data-site-cta`), mobile drawer in
  `js/site-nav.js`; one breakpoint per page (tools 980, frames 860,
  blog 720, privacy 720, motion 640).
- Tools page is a fixed dark skin: accent text must be the fixed passing
  violet `#9E5BFF`, not theme-scoped `--accent-amber`.
- Icons: tab icon = rounded tile (`favicon.svg` + `favicon.ico`);
  app icon = full-bleed square (`apple-touch-icon.png`, manifest PNGs).
- Home FX: CSS owns all appearance via custom properties
  (`--px/--py`, `--mx/--my`, `--ix/--iy`, `--lx/--ly`); JS only writes the
  properties. All motion uses transform/opacity/translate/paint only.
  Gate on `(hover:hover) and (pointer:fine)` and
  `prefers-reduced-motion: reduce`.
- Tools page sections `.lab-trust`, `.lab-services`, `.lab-cases`,
  `.lab-process`, `.lab-faq`, `.lab-cta` (CSS appended to `css/tools.css`).

## QA gates before any commit

1. `node scripts/verify-phase1.cjs`
2. the 9 jsdom suites in `/data/user/0/ai.antigem/files/usr/tmp/opencode/domtest`
3. `verify-chrome.cjs` (105/105)
4. `verify-contrast.cjs` (0/0 both themes)
5. brace balance 0 on all CSS files
6. zero inline handlers (`on*=0`, no `javascript:` URIs)
7. `node scripts/audit.mjs --offline` — failure set must match HEAD

## Verify headless Chrome

Headless Chrome reports no fine pointer unless launched with
`--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4`.
Use CDP `Input.dispatchMouseEvent` + `Runtime.evaluate` probes for
pointer effects; image reads can be stale — verify with pixel stats
(Pillow) or text output.
