// Copies MediaPipe WASM from node_modules and downloads the models once, so the app runs offline.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'

const wasmSrc = 'node_modules/@mediapipe/tasks-vision/wasm'
if (existsSync(wasmSrc)) {
  mkdirSync('public/wasm', { recursive: true })
  cpSync(wasmSrc, 'public/wasm', { recursive: true })
  console.log('[assets] MediaPipe WASM copied to public/wasm')
}

const base = 'https://storage.googleapis.com/mediapipe-models'
const models = [
  [
    'hand_landmarker.task',
    `${base}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
  ],
]
for (const [name, url] of models) {
  const path = `public/models/${name}`
  if (existsSync(path)) continue
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    mkdirSync('public/models', { recursive: true })
    writeFileSync(path, Buffer.from(await res.arrayBuffer()))
    console.log(`[assets] ${name} downloaded`)
  } catch (e) {
    console.warn(`[assets] ${name} download failed (${e.message}). Place it at ${path} manually.`)
  }
}
