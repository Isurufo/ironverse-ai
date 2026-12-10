# Architecture

```
Webcam ─► HandTracker (MediaPipe, main thread) ─► HandProcessor ─► GestureEngine ─► bus + PowerSnapshot
                                                  (mirror, side,    (poses, swipe,        │
                                                   One-Euro, size    two-hand, power      ├─► powers/* + effects/* (R3F, reads in useFrame)
                                                   gate, features)   state machines)      ├─► modes/combat (game rules, scoring, session)
                                                                                           ├─► core/audio (procedural Web Audio)
                                                                                           └─► stores/hud (10 Hz) ─► React HUD / menus
```

## Key decisions
- **Main-thread inference.** MediaPipe Tasks Vision workers need classic-worker `importScripts`, awkward with Vite module workers. Inference runs on `requestVideoFrameCallback` (once per new frame, skipping duplicates). Revisit a worker only if profiling on exhibition hardware shows frame drops. GPU delegate has an 8 s init timeout then CPU fallback.
- **Handedness.** MediaPipe labels assume a mirrored image; we feed the raw frame, so labels are swapped (`swapHandedness`). If both hands get the same label, screen x decides.
- **Stage.** Video, WebGL canvas and overlays share one cover-fit box with the camera's aspect, so normalized coordinates match every layer. Ortho camera, zoom = stage px height, 1 world unit = stage height.
- **Depth-free aiming.** Blasts fly along the palm normal "into the screen": land at the palm, shifted by palm tilt. Forward-thrust detection (`approachRate`) is optional (off); the reliable path is fist→open release.
- **Priority arbitration** in `GestureEngine`: shockwave > shield > ball > repulsor. Ultimate needs both fists held 1.8 s (beyond 1.5 s full charge) so normal dual blasts are not hijacked.
- **GPU particles.** Ring-buffer pool simulated in the vertex shader; CPU writes spawn data only. Time rebased every 10 min for float32 precision.
- **Procedural audio**: no licensed assets; needs one user gesture (or Chrome `--autoplay-policy=no-user-gesture-required`).
- **Spectator protection**: hands smaller than `minHandSize` ignored, max 2 hands. A stronger player-lock is future work.

## Lifecycle
IDLE → READY → CHARGING → ACTIVE/RELEASE → COOLDOWN → IDLE (`types/gestures.ts`).

## Known limits
Palm-facing sign convention and thresholds are derived from synthetic data; they need tuning with real hands/cameras.
