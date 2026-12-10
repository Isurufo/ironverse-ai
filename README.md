# IRONVERSE AI — Unlock Your Superpowers.

Hand-gesture AR superhero simulator. Runs locally and offline after setup.

## Setup (internet needed once)
```
npm install      # also fetches MediaPipe WASM + hand model into public/
npm run build && npm run preview   # http://localhost:4173
```
Dev: `npm run dev`. Tests: `npm test`, `npm run test:e2e`.

## Exhibition start
Launch Chrome fullscreen on the preview URL, e.g.
`chrome --kiosk --autoplay-policy=no-user-gesture-required "http://localhost:4173/?kiosk=1"`
Allow the camera once. Hardware: webcam (720p+), GPU-capable PC, 1080p display. Player stands ~1.5–2 m away, hands visible.

## Operator
F2 settings · Ctrl+Alt+R emergency reset · Esc menu · keys 1/2/3 pick modes. Camera loss recovers automatically.
NOVA speaks its replies with the PC's own voices (F2 → NOVA VOICE: on/off, pick a voice, speed, voice-only default, TEST). Visitors can show or hide the text with the captions button; text always shows if the voice is muted, missing or blocked. The `--autoplay-policy` flag above lets it speak without a click. Windows' "Natural" voices sound best but need internet; offline voices (Zira, David) are more robotic. Visitors get a mute button in the NOVA panel; it resets for the next visitor.
Troubleshooting: model error → rerun `npm install`; blocked camera → allow in browser; low FPS → graphics LOW (F2) or `?delegate=cpu`.

## Gestures
Open palm = repulsor · fist = charge · open again = fire · palms facing = energy ball (clench both = throw) · crossed arms = shield · both fists 2 s then open both = shockwave · pinch a hologram (Free Play) = grab, move, twist to rotate, pinch with both hands to resize · index finger + hold/pinch = menu select.

No webcam? A card offers simulated hands (mouse + pose panel).

Privacy: camera frames stay in memory, never stored or uploaded. Leaderboard uses anonymous player numbers.
See `docs/` for architecture and verification status.
