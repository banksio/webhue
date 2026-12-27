# AGENTS.md

Guidance for coding agents working in `banksio/webhue`.

## Overview

WebHue is a static SvelteKit 3 (Svelte 5 runes) + Tailwind CSS v4 + Bun app deployed to GitHub Pages (`https://banksio.github.io/webhue/`, `BASE_PATH=/webhue`). It connects directly from the browser to a Philips Hue bridge on the local network for analysis and rule debugging (read-only by default, with guarded writes).

## Git, versioning & pushing

- **Autonomous commits, versioning, and pushing are allowed** for this repository.
- Use **Conventional Commits** (scope optional), e.g. `feat: ...`, `fix(lint): ...`, `docs: ...`, `chore(release): ...`.
- Bump `package.json` version (SemVer) when appropriate (`0.x` while pre-1.0).
- Always run `bun run check`, `bun run test`, and `BASE_PATH=/webhue bun run build` before committing and pushing to `main` (which triggers GitHub Pages deployment via `.github/workflows/deploy.yml`).

## Commands

```bash
bun install --frozen-lockfile   # CI-equivalent install
bun run dev                     # Vite dev server
bun run check                   # svelte-kit sync && svelte-check
bun run test                    # Vitest unit tests (one-shot)
BASE_PATH=/webhue bun run build # Static build into build/
bun run preview                 # Serve build/ on http://localhost
```

## Architecture

- `src/lib/hue/`: Browser-side Hue API client & parsers.
  - `client.ts`: `HueClient` uses `fetch(url, { targetAddressSpace: 'local' })` (Chrome/Edge Local Network Access), a concurrency-3 request queue, link-button pairing, and a hard `writesEnabled` guard. `redactBridgeState()` replaces whitelist API keys with stable pseudonyms (`app-1`, `app-2`…) on export.
  - `v2.ts`: Best-effort read-only CLIP v2 `behavior_instance` / `behavior_script` loader (HTTPS self-signed cert + CORS preflight may fail; never throw).
  - `address.ts`, `schedule-time.ts`, `describe.ts`: Pure parsers and plain-English formatters.
  - `lna.ts`, `discovery.ts`: Browser LNA support detection and best-effort `discovery.meethue.com`.
- `src/lib/analysis/`: Pure, framework-free TypeScript (unit-tested with Vitest).
  - `index.ts`: `buildIndex()` builds typed nodes/edges, ghost nodes, synthesized `groups/0`, `config/localtime`, owner edges, and v2 target mappings.
  - `lint.ts`: 14 automated health checks (`runChecks()`), including Tarjan SCC `rule-loop` detection.
  - `trace.ts`: `traceLight()` reverse-traces triggers through groups, scenes, rules, schedules, CLIP sensor chains, and v2 automations.
  - `graph.ts`: `@dagrejs/dagre` LR layout builder for `@xyflow/svelte`.
- `src/lib/stores/`: Svelte 5 runes stores (`bridge.svelte.ts`, `settings.svelte.ts`). Write mode (`settings.writesEnabled`) is **session-only** and must never be persisted.
- `src/lib/demo/`: Realistic messy demo bridge state and capabilities.
- `src/routes/`: Hash-routed SPA views (`/#/`, `/#/[type]`, `/#/[type]/[id]`, `/#/apps`, `/#/apps/[key]`, `/#/automations`, `/#/trace`, `/#/graph`, `/#/health`, `/#/console`).

## Repo-specific gotchas

- **SvelteKit 3 configuration** lives in `vite.config.ts` inside `sveltekit({ ... })` (there is no `svelte.config.js`).
- **Use `#lib/*` imports** (configured in `package.json#imports`) rather than `$lib/*`.
- **Hash router (`router: { type: 'hash' }`):** Do not add `export const ssr` or `export const prerender` in `src/routes/+layout.ts` (SvelteKit 3 throws `router_hash_page_options`). All internal links must start with `#/`.
- **`@xyflow/svelte` v2:** Use `forceColorMode` (not `colorMode`) on `<SvelteFlow>`.
- **Security:** `config.whitelist` keys are live API credentials. Never log or export raw whitelist keys; always pass exports through `redactBridgeState()`.
