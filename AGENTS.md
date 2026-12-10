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
- No TS suppressions, no fake detection data in production paths (`synthetic.ts`/`simulatedHands.ts` are dev/test/attract only).
- Never record, store or upload camera frames. Leaderboard = anonymous player numbers only.

## Dev tools
- `?debug=1` shows the debug panel (simulated hands follow the mouse) and `window.__ironverse`.
- `?delegate=cpu` forces CPU inference. `?kiosk=1` hides the cursor.
- Operator: F2 panel, Ctrl+Alt+R emergency reset, Esc to menu, 1/2/3 on menu.
