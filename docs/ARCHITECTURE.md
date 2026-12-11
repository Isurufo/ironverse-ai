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
- **Handedness and mirroring.** MediaPipe labels assume a mirrored image. A normal camera gives an unmirrored frame, so we flip x and swap the labels (`toDisplay`, `realSide` in `coords.ts`). Some laptop cameras already mirror: the staff setting `cameraMirrored` (F2 → CAMERA ALREADY MIRRORED) turns both flips off and stops `Stage` flipping the picture. `runtime.cameraMirrored` reads it every frame. If both hands get the same label, screen x decides.
- **Stage.** Video, WebGL canvas and overlays share one cover-fit box with the camera's aspect, so normalized coordinates match every layer. Ortho camera, zoom = stage px height, 1 world unit = stage height.
- **Depth-free aiming.** Blasts fly along the palm normal "into the screen": land at the palm, shifted by palm tilt. Forward-thrust detection (`approachRate`) is optional (off); the reliable path is fist→open release.
- **Priority arbitration** in `GestureEngine`: shockwave > shield > ball > repulsor. Ultimate needs both fists held 1.8 s (beyond 1.5 s full charge) so normal dual blasts are not hijacked.
- **GPU particles.** Ring-buffer pool simulated in the vertex shader; CPU writes spawn data only. Time rebased every 10 min for float32 precision.
- **Procedural audio**: no licensed assets; needs one user gesture (or Chrome `--autoplay-policy=no-user-gesture-required`).
- **Spectator protection**: hands smaller than `minHandSize` ignored, max 2 hands. A stronger player-lock is future work.
- **NOVA voice.** Typed chat goes browser → `/api/assist` (Claude) → browser speech. Live voice goes browser ⇄ Gemini Live over one WebSocket (speech in, NOVA's voice and both transcripts back), which skips the speech-to-text → Claude → text-to-speech relay (measured about 1.2 s from the end of speech to first sound on the test page). API keys never reach the browser: `server/assist.mjs` mints a one-time token at `/api/live-token` (or `/api/scribe-token` for the fallback). The server also owns the system prompt and the FocalID facts (`server/knowledge.md`), so live and typed answers agree. `hooks/useMic.ts` tries live first and falls back to Scribe dictation when live is off or fails to start. The transcript flows into the same chat store (`voiceText`), and replies already spoken live are not read out again by the browser voice.
- **Live voice and Google's terms.** The free Gemini tier lets Google use prompts and audio to improve its products, and the API terms exclude services aimed at under-18s. For a public, kid-friendly show, use a paid billing project or switch it off (`LIVE_VOICE=off`).

## Lifecycle
IDLE → READY → CHARGING → ACTIVE/RELEASE → COOLDOWN → IDLE (`types/gestures.ts`).

## Known limits
Palm-facing sign convention and thresholds are derived from synthetic data; they need tuning with real hands/cameras.
