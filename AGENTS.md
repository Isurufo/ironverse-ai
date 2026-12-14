# AGENTS.md — IRONVERSE AI

Hand-gesture AR superhero simulator for a public exhibition (Dec 18–19, 2026). Offline, kiosk, kid-friendly.

## Commands
- `npm install` — also copies MediaPipe WASM and downloads the hand model into `public/` (needs internet once).
- `npm run dev` | `npm run build` | `npm run preview`
- Gates: `npm run lint`, `npm run typecheck`, `npm test` (Vitest), `npm run test:e2e` (Playwright, builds + serves on :4173).
- Use `npm run typecheck` (local TS 5.9), not a global `tsc`.

## Architecture rules
- Data flow: camera → `core/tracking` (HandProcessor) → `core/gestures` (GestureEngine) → events/snapshot → renderers (`powers/`, `effects/`), game (`modes/combat`), audio.
- High-frequency data lives in `runtime` (`core/tracking/runtime.ts`), never in React state. Renderers read `runtime.frame` / `runtime.engine.snapshot` inside `useFrame`/rAF. React gets 10 Hz projections via `stores/hud`.
- Coordinates: display space = mirrored, 0..1, y down. Distances use aspect-corrected units (stage height = 1). World (Three) = `displayToWorld`.
- Gesture priority: shockwave > shield > energy ball > repulsor. Lost tracking cancels powers.
- All thresholds in `src/config/*`. No magic numbers in logic.
- Game logic (`modes/combat/game.ts`) is pure and injectable-RNG; keep it free of rendering.
- Combat round length is a staff setting (`roundS`; allowed values in `ROUND_S`, `config/combat.ts`). `CombatScene` reads it once per run and passes it to `Session.start(playS)`; the game reads it back from `session.playS`, so there is one source. Scores are only comparable within one length, so the leaderboard is per length (`boardFor`/`withEntry` in `stores/leaderboard.ts`); the results screen shows the length of the run just played (`useHud().roundS`).
- No TS suppressions, no fake detection data in production paths (`synthetic.ts`/`simulatedHands.ts` are dev/test/attract only).
- Never record, store or upload camera frames. Leaderboard = anonymous player numbers only.
- Typed questions and tap-to-talk mic audio share one Gemini Live conversation (`stores/assistant.ts`, `core/assistant/live.ts`). NOVA follows the visitor's English or Sinhala; offline typed answers include common Sinhala questions. Mic audio streams only while the visitor has tapped the mic; it is never recorded or stored by us. Sessions close on a tap, silence (`LIVE.silenceCloseS`), closing NOVA, leaving the screen, `LIVE.connectTimeoutMs` or `LIVE.maxSessionS`. When Gemini is unavailable, typed questions use `core/assistant/offline.ts`; mic input is unavailable.
- API keys stay in `server/assist.mjs`; the browser only gets a short-lived, single-use token from `/api/live-token`. `LIVE_VOICE=off` or no `GEMINI_API_KEY` turns Gemini Live off.
- `server/knowledge.md` is the server's source of FocalID facts for Gemini Live. It is read once at start-up. Keep it plain text, from the public site only, with no secrets.

## Dev tools
- `?debug=1` shows the debug panel (simulated hands follow the mouse) and `window.__ironverse`.
- `?delegate=cpu` forces CPU inference. `?kiosk=1` hides the cursor.
- Operator: F2 panel, Ctrl+Alt+R emergency reset, Esc to menu, 1-5 on menu (5 = Settings page, also the menu's Settings button). Settings rows live once in `components/shared/SettingsControls.tsx`, used by both the page (one tab at a time, via the `only` prop) and the F2 panel (all groups).
- Look: glass panels without `backdrop-filter` (gradients only, it costs a re-blur per frame). Tokens in `src/index.css` `@theme`; Orbitron (`font-tech`) is for scores and big numbers, JetBrains Mono for `.k` labels. `.k` lives in `@layer components` so Tailwind colour classes can override it.
- Products screen (`components/products/`): drawn on a fixed 1920×1080 stage (`PRODUCTS_STAGE`) scaled to fit, styles are `.po-*` in `src/index.css`, per-product `accent` is in `config/products.ts`. CSS animation only (no animation library); keep each products e2e test short, because the app returns to the menu after 120 s without a hand.
