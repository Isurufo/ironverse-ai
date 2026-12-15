# IRONVERSE AI — Unlock Your Superpowers.

Hand-gesture AR superhero simulator. Runs locally and offline after setup.

## Setup (internet needed once)
```
npm install      # also fetches MediaPipe WASM + hand model into public/
npm run build && npm run preview   # http://localhost:4173
```
Dev: `npm run dev`. Verification: `npm run lint`, `npm run typecheck`, `npm test`, and `npm run test:e2e`. Install the Playwright browser once with `npx playwright install chromium` before running browser tests.

## Run with Docker

Install Docker Desktop and make sure it is running. On a new machine, clone the `dev` branch:

```powershell
git clone --branch dev https://github.com/Isurufo/ironverse-ai.git
cd ironverse-ai
```

Create a `.env` file in the repository root. Add `GEMINI_API_KEY=your_gemini_api_key` to enable NOVA's Gemini Live voice. The file is required by Compose even when running offline; leave it empty if Gemini is not needed. Do not commit `.env`.

Build the web image once. Compose uses the `ironverse-ai` image and does not build it itself. The first build needs internet to download the hand-tracking assets.

```powershell
$env:DOCKER_BUILDKIT = "0"
docker build -t ironverse-ai .
Remove-Item Env:DOCKER_BUILDKIT
```

On macOS or Linux, use `DOCKER_BUILDKIT=0 docker build -t ironverse-ai .` for the build command.

Start the app and check the containers:

```powershell
docker compose up -d
docker compose ps
```

Open <http://localhost:8080/?kiosk=1> and allow camera access. Follow logs with `docker compose logs -f`; stop the app with `docker compose down`.

## Exhibition start
Launch Chrome fullscreen on the preview URL, e.g.
`chrome --kiosk --autoplay-policy=no-user-gesture-required "http://localhost:4173/?kiosk=1"`
Allow camera access when Chrome prompts. Use a webcam (720p+), a GPU-capable PC, and a 1080p display. Have the player stand about 1.5–2 m from the camera with both hands visible. A microphone is optional for connected NOVA voice.

### Before doors open

1. Disconnect the PC from the internet and start the kiosk. Open Free Play and confirm the camera and hand tracking start. The local preview uses NOVA's offline answers.
2. Move each hand to the edges of the playing area. Check that effects follow the correct hand, including at the edges. Try with visitors of different heights under the venue lights and with someone standing behind the player.
3. Charge and fire the repulsor, form and throw the energy ball, then remove both hands from view and confirm active effects stop. Bring both hands back and confirm tracking resumes. Play a full Combat Challenge and check that the score appears on the leaderboard.
4. Check that sound plays at a suitable volume. Press Ctrl+Alt+R during play and confirm the kiosk returns to the menu ready for the next visitor. Open Free Play again, step away for about 20 seconds, and confirm it returns to the menu on its own. Run back-to-back sessions on the exhibition PC to check for slowdowns or crashes.

## Operator
Settings: the menu's Settings button (or key 5) opens the Settings page; F2 opens the same settings as a side panel plus staff actions · Ctrl+Alt+R emergency reset · Esc menu · keys 1-4 pick modes. Camera loss recovers automatically.
Combat round length: Settings → Game (30, 45, 60 or 90 s; default 45). It applies from the next round. Each length has its own daily leaderboard, because scores are only fair to compare within one length, so changing it never erases anything.
NOVA's typed and spoken conversations use Gemini Live and automatically follow the visitor's English or Sinhala. F2 → NOVA VOICE turns speech on or off; GEMINI VOICE selects NOVA's voice, and TEST previews it. Visitors can show or hide captions; captions stay visible when speech is muted or unavailable. Visitors get a mute button in the NOVA panel; it resets for the next visitor.
Visitors can also talk to NOVA by voice. It needs internet, and the key lives in `.env`, read only by the assist server (the browser gets a short-lived, single-use token). F2 → NOVA MIC switches it off; the mic is hidden when NOVA is offline.
- **Gemini Live.** Typing uses a text turn; tapping the mic streams microphone audio and receives spoken audio and transcripts. The session closes on a tap, after 15 s of silence, when the chat closes, when the visitor leaves, or after 3 minutes. Audio is streamed to Google to get the answer and is never recorded or saved by us. Set `LIVE_VOICE=off` (or remove `GEMINI_API_KEY`) to turn it off, `LIVE_MODEL` to pick another model. Tune it in `src/config/voice.ts` (`LIVE`). **Check Google's terms before the show:** the free tier lets Google use prompts and audio to improve its products, and the API terms exclude services aimed at people under 18.
- **Offline answers.** When Gemini Live is unavailable, typed questions use built-in FocalID answers, including common Sinhala product, company and contact questions. Microphone chat is unavailable offline.
- **What NOVA knows.** `server/knowledge.md` holds the FocalID facts from the public site (read once at server start-up, so restart the assist server after editing it). Gemini Live uses these facts; offline answers use the local product catalog. With Docker, `./server` is mounted read-only into the assist container, so a restart of that container is enough.
Troubleshooting: hands reversed (your right hand shows on the left, Left/Right swapped) → your camera already mirrors its picture: F2 → tick CAMERA ALREADY MIRRORED; model error → rerun `npm install`; blocked camera → allow in browser; low FPS → graphics LOW (F2) or `?delegate=cpu`.

## Gestures
Open palm = repulsor · fist = charge · open again = fire · palms facing = energy ball (clench both = throw) · crossed arms = shield · both fists 2 s then open both = shockwave · pinch a hologram (Free Play) = grab, move, twist to rotate, pinch with both hands to resize · index finger + hold/pinch = menu select.

No webcam? A card offers simulated hands (mouse + pose panel).

Privacy: camera frames stay in memory, never stored or uploaded. Leaderboard uses anonymous player numbers. Microphone audio is streamed live to Google Gemini Live only after a visitor taps the mic; we never record or save it.
See `docs/` for architecture and verification status.
