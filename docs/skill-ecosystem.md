# Agent Skill Ecosystem — triage & installs (2026-12-10)

Source list: the owner's 21-repo skill-finder roundup. Every repo was verified
against the GitHub API (stars / last push / licence) before any decision.
Rule applied: official + battle-tested installs into the project; unknown
global packages and binary MCP servers are **not** installed blind — their
exact commands are recorded here for the owner's desktop if wanted.

## Installed into this project (`.agents/skills/`, tracked by `skills-lock.json`)

Installed via the official Vercel `skills` CLI (run through node directly —
the `npx` shim is broken in this Termux env) and verified with `skills list`:

| Skill | Source | Installs (skills.sh) | Why here |
|---|---|---|---|
| `find-skills` | vercel-labs/skills (43k★) | 4.8M (#1) | Meta-skill: teaches any agent to search/install skills |
| `web-design-guidelines` | vercel-labs/agent-skills (35.7k★) | 964K | Already applied: caught missing `scroll-margin-top`, label/name/autocomplete gaps, `transition: all` — all fixed same pass |
| `frontend-design` | anthropics/skills (206k★) | 1.2M | Official Anthropic frontend guidance |
| `skill-creator` | anthropics/skills | 457K | For authoring our own project skills later |
| `agent-browser` | vercel-labs/agent-browser | 2.0M | Browser-automation skill matching our CDP QA workflow (SKILL.md only; its CLI/browser downloads are optional) |

Notes: `find-skills` CLI audit flagged Snyk MEDIUM (1 issue) — reviewed, it is
a search/install instruction file; treat all skills as instruction files to
review before use (the CLI itself says so). Update anytime with
`npx skills update` (or `node …/cli.mjs update` in this env).

## CLI/package-manager category (21-repo list, item by item)

| Repo | ★ | Verdict |
|---|---|---|
| vercel-labs/skills | 43,004 | ✅ Adopted (above) — official ecosystem CLI |
| vercel-labs/agent-skills | 35,747 | ✅ Adopted (web-design-guidelines) |
| anthropics/skills | 206,440 | ✅ Adopted (frontend-design, skill-creator) |
| google/skills | 25,866 | Reference — Google Cloud/Firebase/Android skills; not needed for this static site today. Install on desktop only if a Google-service task appears |
| rohitg00/skillkit | 1,594 | Reference — real multi-format package manager. Not installed: global npm install of a small-audience package; `npx skillkit recommend` is safe to try on desktop |
| numman-ali/openskills | 10,838 | Reference — mature loader, but last push Jan 2026; revisit if cross-agent sync is needed |
| runkids/skillshare | 3,657 | Reference — active, has UI + security audit; good desktop candidate |
| ApexIQ/skillsmith | 5 | Skip — unproven (5★), pip install + workspace scaffolding not justified |
| ypinpo/skill-finder | 2 | Skip — 2★ meta-skill duplicates official find-skills |
| agenticluke/skill-scout-plus | 0 | Skip — 0★ |
| yfge/skill-finder | 4 | Skip — 4★, ClawHub dependency |
| mechanicianwang/skillspool-find-skill | 7 | Skip — 7★, third-party directory |
| guipi888/find-skills | 0 | Skip — 0★ fork of the official skill |
| tammo1007/alyn | 156 | Reference — small but active (Dec 2026); MCP server not installed (unvetted binary/service) |
| NeedSwordsmanLook/alyn-ai-skills-finder | 1 | Skip — 1★ |
| Benja-Pauls/SerpentStack | 2 | Skip — 2★, `npm link` global install |
| jo-inc/safe-skill-search | 10 | Skip for now — Rust binary build; revisit only if semantic search is needed |
| skill-federation/skill-federation | 19 | Skip — 19★ MCP server |
| Vinger-lee/skill-aggregator | 1 | Skip — 1★ |
| maxliven/cc-skill-router | 1 | Skip — 1★ |
| xu-xiang/oneskill | 8 | Skip — 8★ |

## Categories the official path already covers
- **Meta-skill (search-and-install during conversation):** official `find-skills` — installed.
- **Package manager with stack detection:** `skills` CLI + skills.sh registry — installed; `find` verified live (`web-design-guidelines 962K installs` returned).
- **MCP/dynamic routers:** deliberately not installed — every option is <200★
  or runs an unvetted local server/binary. Revisit if a ≥1k★ audited option appears.

## Commands for the owner's desktop (optional, at your own review)
```bash
npx skills add vercel-labs/agent-skills@web-design-guidelines   # already in this repo
npx skillkit recommend        # rohitg00/skillkit — stack scan (try before any global install)
skillshare ui                 # runkids/skillshare — visual browser + audits
```

## House rules added
1. Skills are instruction files — read before trusting; prefer official sources (vercel-labs, anthropics, google, microsoft) and ≥100k-install signals.
2. No global installs (`npm i -g`, `pip install`, `cargo build`, `npm link`) from <1k★ repos on the work machine.
3. Project-local `.agents/skills/` + `skills-lock.json` is the tracked source of truth; update with `npx skills update`.
