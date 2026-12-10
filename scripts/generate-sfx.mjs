// One-off: generates public/sfx/*.mp3 with ElevenLabs. Run: npm run sfx  (needs ELEVENLABS_API_KEY in .env)
// Existing files are skipped; delete one to regenerate it.
import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'

const SOUNDS = {
  blast: [
    'Sci-fi energy repulsor blast from a palm, bright zap with a deep bass thump, short tail',
    1.2,
  ],
  impact: ['Energy bolt hitting a metal drone, crunchy electric explosion with debris, punchy', 1],
  'ball-fire': [
    'Large plasma energy ball launched, rising charge whoosh then heavy boom, sci-fi',
    1.5,
  ],
  shockwave: [
    'Massive sci-fi shockwave, deep sub-bass boom with rolling rumble and shimmering tail',
    3,
  ],
  'shield-on': ['Energy shield activating, rising electric hum swell, futuristic', 1],
  'shield-off': ['Energy shield powering down, falling electric hum fade, futuristic', 1],
  'enemy-fire': [
    'Small hostile sci-fi drone firing a single energy orb, quick electric zap, menacing',
    0.8,
  ],
  'player-hit': [
    'Energy blast hitting the player armor, heavy electric thud with crackle and alarm buzz, sci-fi',
    1,
  ],
  tick: ['Tiny soft futuristic UI tick, very short', 0.5],
  // Suit-up intro, one per phase so each lines up with its animation (SuitUp.tsx / audio.suitUp).
  'su-scan': [
    'Futuristic biometric hand scanner beep, clean high digital scan sweep, short, sci-fi HUD',
    0.6,
  ],
  'su-servo': [
    'Robotic armor servo motors whirring fast as metal plates slide into place, mechanical, sci-fi',
    0.6,
  ],
  'su-clank': [
    'Heavy metal helmet faceplate slamming shut and locking, deep metallic clank with a pneumatic hiss, armor',
    0.6,
  ],
  'su-hum': [
    'Powered armor systems booting up, rising electric hum swell with soft digital chirps, sci-fi',
    1.2,
  ],
  'su-boom': [
    'Arc reactor ignition, deep cinematic bass boom with a bright energy shimmer tail, sci-fi suit online',
    1.5,
  ],
  select: ['Futuristic holographic UI confirm chime, bright and short', 0.6],
}

const client = new ElevenLabsClient()
mkdirSync('public/sfx', { recursive: true })
for (const [name, [text, durationSeconds]] of Object.entries(SOUNDS)) {
  const out = `public/sfx/${name}.mp3`
  if (existsSync(out)) continue
  const audio = await client.textToSoundEffects.convert({
    text,
    modelId: 'eleven_text_to_sound_v3',
    durationSeconds,
    promptInfluence: 0.6,
  })
  writeFileSync(out, Buffer.from(await new Response(audio).arrayBuffer()))
  console.log('wrote', out)
}
