# Progress

## Done and automatically verified
- Foundation: Vite/React/TS strict, lint, Vitest, Playwright; offline MediaPipe WASM + model in `public/` (e2e confirms no non-localhost requests).
- Tracking: mirroring, side assignment, One-Euro smoothing (frame-rate independent), velocity, finger extension, palm orientation, pinch, loss grace, spectator size gate.
- Gestures: pose hysteresis/confirm, swipe, repulsor, energy ball, shield (energy drain/recharge), shockwave, priority + fuzz invariant test.
- Visuals: plasma orb, rings, arcs, GPU particles, shield hex shader + ripples, shockwave, bloom, quality presets, shake toggle, procedural audio.
- Modes: menu (hand cursor dwell/pinch + keyboard), Free Play, Combat (round length 30/45/60/90 s set by staff in Settings, default 45; combo, hazards, shield defense, daily leaderboard per length, results, auto-return), AI Lab, operator panel (F2), attract mode, auto-reset, camera-loss recovery, WebGL error boundary.
- Hologram manipulation (Free Play): pinch grabs, hand moves, twist rotates, two pinching hands resize/rotate (`powers/hologram`). Pure logic + tests; engine untouched. Two-hand pinch resizing is only exercised with synthetic data.
- No-camera fallback card offers mouse-driven simulated hands.
- Latest readiness run passed lint, type checking, the production build, 101 unit tests, and 29 Playwright tests. The offline smoke test loaded MediaPipe without requests leaving localhost.

## NOT verified (needs real hardware)
- Real webcam tracking quality, handedness swap, palm-facing sign, thresholds across hand sizes/lighting/distances. Check crossed hands in particular because tracking falls back to screen position when MediaPipe labels both hands the same.
- Real GPU frame rate / latency (e2e ran on software GL at very low FPS), multi-hour soak/memory.
- Spectator interference, kiosk fullscreen on the exhibition PC, audio autoplay policy.
- Use the [pre-opening checklist](../README.md#before-doors-open) on the exhibition PC.

## Not implemented
Separate lightning power (only fist-charge arcs), worker inference, and swipe navigation on the main menu. The main menu supports dwell and pinch. Swipe navigation is available in the AI Lab and Products.
