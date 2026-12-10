# Progress

## Done and automatically verified
- Foundation: Vite/React/TS strict, lint, Vitest, Playwright; offline MediaPipe WASM + model in `public/` (e2e confirms no non-localhost requests).
- Tracking: mirroring, side assignment, One-Euro smoothing (frame-rate independent), velocity, finger extension, palm orientation, pinch, loss grace, spectator size gate.
- Gestures: pose hysteresis/confirm, swipe, repulsor, energy ball, shield (energy drain/recharge), shockwave, priority + fuzz invariant test.
- Visuals: plasma orb, rings, arcs, GPU particles, shield hex shader + ripples, shockwave, bloom, quality presets, shake toggle, procedural audio.
- Modes: menu (hand cursor dwell/pinch + keyboard), Free Play, Combat (45 s, combo, hazards, shield defense, daily leaderboard, results, auto-return), AI Lab, operator panel (F2), attract mode, auto-reset, camera-loss recovery, WebGL error boundary.
- Hologram manipulation (Free Play): pinch grabs, hand moves, twist rotates, two pinching hands resize/rotate (`powers/hologram`). Pure logic + tests; engine untouched. Two-hand pinch resizing is only exercised with synthetic data.
- No-camera fallback card offers mouse-driven simulated hands.
- Tests: 60 unit + 6 e2e (simulated hands).

## NOT verified (needs real hardware)
- Real webcam tracking quality, handedness swap, palm-facing sign, thresholds across hand sizes/lighting/distances.
- Real GPU frame rate / latency (e2e ran on software GL at very low FPS), multi-hour soak/memory.
- Spectator interference, kiosk fullscreen on the exhibition PC, audio autoplay policy.

## Not implemented
Separate lightning power (only fist-charge arcs); worker inference; menu swipe navigation (swipe events exist, unused by UI); custom font (system stack).
