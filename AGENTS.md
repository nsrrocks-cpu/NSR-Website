# Natwar Creative World - Design System & Guidelines

## Visual Design System
- **Primary Palette**: `--void: #060910`, `--acid: #9F7AEA`, `--electric: #7C3AED`, `--bone: #F4F4F5`
- **Spacing Scale**: `clamp(1rem, 0.875rem + 0.5vw, 1rem)` for body, `clamp(2rem, 1.5rem + 7.4vw, 9rem)` for hero titles
- **Typography**: `font-family: "Sora", system-ui, sans-serif`; `font-family: "Sora", system-ui, sans-serif;`
- **Border Radius**: `var(--radius: 2px)` consistently used
- **Shadow System**: `var(--hair: rgba(244, 244, 245, 0.08))` for subtle depth, `var(--hair-strong: rgba(244, 244, 245, 0.15))` for strong shadows

## Mobile-First Viewport Rules
- **360px** (iPhone SE): No horizontal overflow, all touch targets ≥ 44px, text readable without zoom
- **375px** (iPhone 12/13): Standard viewport, grid columns adjust from 1→2→3
- **768px** (iPad): 2-column grid layout, enhanced spacing
- **1024px** (Laptop): 3-column grid, full feature exposure
- **1440px** (Desktop): Full layout with maximum spacing, no overflow

**Zero Horizontal Overflow Rule**: 
- `html { overflow-x: hidden; }`
- `body { overflow-x: hidden; }`
- All grids use `repeat(auto-fit, minmax(min-content, 1fr))` or explicit column counts with `gap` that never overflow
- Images always have `width: 100%; height: auto;` with `max-width: 100%`

## Cloudflare Pages Build Safety Rules
- **Never force-push** on audit work branches - use `git switch -c audit-branch` and PR workflow
- **CSP Headers** in `_headers` must remain enforced (CSP, HSTS, X-Frame-Options, X-Content-Type-Options)
- **Cache Control**: `public, max-age=31536000, immutable` for `/css/*`, `/js/*`, `/media/*`
- **Sitemap**: `/sitemap.xml` must always include the root URL and primary tools/categories pages
- **Robots.txt**: `User-agent: *` + `Allow: /` - keep publicly indexable
- **Brace balance**: Must remain 0 in `cinematic.css` (append-only override layer)
- **All 7 jsdom suites must pass**: `118/118 tools, 0 failures` before any commit

## Accessibility Non-Negotiables
- **Contrast 0/0 both themes**: Dark and Light must have zero real WCAG failures
- **Focus-visible**: `2px solid var(--border-focus)` with `8px` offset, `var(--accent-glow)` shadow
- **Reduced motion**: `@media (prefers-reduced-motion: reduce)` disables ALL animations, transitions, and particle systems
- **Skip link**: `.skip-link` must be present and focusable
- ** ARIA labels**: All interactive elements must have meaningful `aria-label` or accessible text
- **Keyboard navigation**: Tab order must be logical and intuitive, Escape closes modals/drawers

## Tool Standards (100+ tools)
- **Every tool must**: Accept real user input, validate empty/invalid states, produce accurate output
- **No stub/placeholder tools**: All 100+ tools must have real client-side logic
- **Consistent UI**: Title + 1-line description + instructions + Primary action + Reset + Copy/Download
- **Mobile responsive**: Zero horizontal overflow, grids adapt from 1→2→3 columns
- **Toast feedback**: All primary actions show toast feedback (Sonner or custom)
- **No autoplay audio**: Never autoplay, never auto-focus form fields on load

## Performance Budgets
- **LCP**: < 1500ms (ideally < 1000ms)
- **CLS**: < 0.1 (ideally < 0.05)
- **TTFB**: < 50ms (local), < 100ms (global)
- **Total page weight**: < 1MB CSS, < 1.5MB images, < 200KB scripts
- **Cache TTL**: 1 year immutable for all static assets

## DEVELOPMENT WORKFLOW
1. **Feature branch**: `feature/descriptive-name` — never work directly on `main`
2. **Commit messages**: Conventional commits: `feat:`, `fix:`, `polish:`, `chore:`
3. **Before commit**: Run all 7 jsdom suites, verify contrast 0/0 both themes, verify brace balance 0
4. **After commit**: Push triggers Cloudflare Pages auto-deploy; verify live within 40s
5. **Post-deploy**: Manual verification of key flows (WhatsApp CTA, tool interactions, theme switch)
