# WebHue

Static Philips Hue bridge explorer and rule debugger built with SvelteKit 3 (Svelte 5 runes), Tailwind CSS v4, Svelte Flow, and Bun. Loosely modelled on WinHue, it connects directly from your browser to a Hue bridge on your LAN and focuses on **analysis and debugging** rather than light control.

**Live site:** <https://banksio.github.io/webhue/>

> **Setup note:** In repository settings → **Pages**, set the source to **GitHub Actions**.

## Features

- **Read-only by default:** Inspect your entire bridge safely. Toggle **Read-only → Writes ON** (session-only, never persisted) to unlock guarded fixes (enable/disable or delete rules, schedules, CLIP sensors, scenes, and resourcelinks, plus a raw request console). Every write displays an exact HTTP request confirmation dialog before sending.
- **"Why did this light change?" reverse trace (`/#/trace`):** Walks reverse edges from a light through groups (including implicit group `0`), scenes (with background-fetched `lightstates`), rules, schedules, upstream CLIP sensor chains, and best-effort v2 automations — sorted by most-recent trigger.
- **Interactive dependency graph (`/#/graph`):** Powered by `@xyflow/svelte` + `@dagrejs/dagre` (left-to-right columns: *Triggers → Rules/Schedules → Targets*), with N-hop focus mode and edge/node filters.
- **14 automated lint/health checks (`/#/health`):** Detects broken references, `resourcedeleted` rules, rule feedback loops (Tarjan SCC), orphaned whitelist owners, unlinked automations, group `0` targets, conflicting rules, expired schedules, orphan CLIP sensors, unused scenes, hot rules, near-limit capacities, stale apps, and device health issues (unreachable lights / low battery).
- **Demo bridge & JSON import/export:** Works offline or in any browser via the built-in messy demo bridge or imported v1 JSON dumps.

---

## Connecting to your bridge

### Browser requirements (Local Network Access)

Because the GitHub Pages site is served over `https://` while the Hue bridge v1 API is `http://<ip>/api`, browsers normally block requests as mixed content. Every bridge request uses:

```ts
fetch(url, { targetAddressSpace: 'local' })
```

- **Supported for live connections:** Google Chrome and Microsoft Edge with **Local Network Access (LNA)**.
- **Not currently supported for live HTTPS connections:** Firefox and Safari (demo mode and JSON import still work in all browsers). You can also run locally on `http://localhost` via `bun run preview`, where mixed content does not apply.

### First-time pairing

1. Open <https://banksio.github.io/webhue/> in Chrome or Edge.
2. Click **Discover** (uses `discovery.meethue.com`, best-effort) or enter your bridge's local IP address manually.
3. Click **Pair with bridge**. The first click triggers Chrome's **Local Network Access** permission prompt — click **Allow**.
4. Press the physical **link button** on top of your Hue bridge. WebHue polls `POST /api` until paired, saves the generated API key in `localStorage`, and loads the full bridge state.
5. Scene `lightstates` are fetched in the background (concurrency 3) with a progress badge in the top bar.

### Revoking or resetting the LNA permission

1. Click the site settings icon (sliders or lock) to the left of the browser address bar.
2. Find **Local network access** (or **Insecure content** / **Private network** depending on browser version).
3. Switch it back to **Ask**, **Allow**, or **Block**, then reload the page.

### Troubleshooting

| Issue | What to check |
|---|---|
| **Permission denied / blocked** | Reset **Local network access** in site settings, reload, and click **Connect** / **Pair** again. |
| **Unsupported browser** | Switch to Chrome or Edge, run locally via `bun run preview`, or use **Try demo** / **Import JSON**. |
| **Timed out / unreachable** | Confirm the IP address is correct and your device is on the same LAN/subnet (not guest Wi-Fi or VPN). |
| **Discovery failed / 429** | `discovery.meethue.com` is rate-limited and may block CORS. Enter your bridge IP manually from your router or Hue app. |

---

## Hue app automations (v2) caveat

Since roughly 2021, the official Hue app stores automations (*Wake up*, *Go to sleep*, *Coming home*, and newer accessory setups) as **CLIP v2 `behavior_instance`** resources, which are **invisible to the v1 API**. Legacy automations and third-party apps (Hue Essentials, iConnectHue, Hue Labs leftovers) use v1 rules/schedules/CLIP sensors/resourcelinks — where most rogue behavior lives.

After loading v1 state, WebHue makes a **best-effort** read-only attempt to fetch:
- `GET https://<ip>/clip/v2/resource/behavior_instance`
- `GET https://<ip>/clip/v2/resource/behavior_script`

Because the v2 API is **HTTPS-only with a self-signed certificate** and requires the custom `hue-application-key` header (CORS preflight), this may fail. On failure, WebHue displays a dismissible notice with a link to open `https://<ip>` (to trust the certificate) and continues normally with v1 data.

---

## Privacy & security

- Your bridge API key is stored **only in your browser's `localStorage`** (use **Forget bridge** on the Connect screen to remove it) and is never sent anywhere except your local bridge.
- `config.whitelist` keys are themselves valid Hue API credentials. **JSON exports always redact whitelist keys**, replacing them with stable pseudonyms (`app-1`, `app-2`…) across `config.whitelist`, `.owner` fields, and schedule `/api/<key>/...` command addresses so ownership relationships remain intact.
- Write mode (`Writes ON`) is **session-only** and resets to read-only on reload.

---

## Local development

```bash
bun install
bun run dev        # start dev server
bun run check      # svelte-check + TypeScript
bun run test       # run Vitest unit tests
BASE_PATH=/webhue bun run build   # production static build into build/
bun run preview    # preview production build locally on http://localhost
```
