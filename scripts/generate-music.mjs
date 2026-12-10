// One-off: generates public/music/*.mp3 with ElevenLabs. Run: npm run music  (needs ELEVENLABS_API_KEY in .env)
// Existing files are skipped; delete one to regenerate it.
import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'

const TRACKS = {
  menu: 'Calm futuristic ambient electronic, soft pulsing synth pads, gentle arpeggio, heroic and hopeful, slow tempo, seamless loop feel, no vocals',
  combat: 'Driving tense sci-fi action electronic, pounding bass, fast arpeggiated synths, heavy beat, heroic and intense, no vocals',
  products: 'Light clean corporate technology background music, soft piano and warm synths, gentle steady rhythm, optimistic and modern, quiet, no vocals',
}

const client = new ElevenLabsClient()
mkdirSync('public/music', { recursive: true })
for (const [name, prompt] of Object.entries(TRACKS)) {
  const out = `public/music/${name}.mp3`
  if (existsSync(out)) continue
  const audio = await client.music.compose({
    prompt,
    musicLengthMs: 60000,
    modelId: 'music_v2_5',
    forceInstrumental: true,
    outputFormat: 'mp3_44100_64',
  })
  writeFileSync(out, Buffer.from(await new Response(audio).arrayBuffer()))
  console.log('wrote', out)
}
