import { expect, test, type Page } from '@playwright/test'

test('NOVA answers online, falls back offline, refuses off-topic', async ({ page }) => {
  let online = true
  await page.route('**/api/health', (r) => r.fulfill({ status: online ? 200 : 503, body: '{}' }))
  await page.route('**/api/assist', (r) =>
    online
      ? r.fulfill({ json: { reply: 'MOCK ONLINE ANSWER' } })
      : r.fulfill({ status: 503, body: '{}' }),
  )
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click() // no real hands: keep attract mode away
  await page.getByTestId('nova-orb').click()
  await expect(page.getByTestId('nova-status')).toHaveText('Online')

  await page.getByTestId('nova-input').fill('what is axis 1')
  await page.getByTestId('nova-send').click()
  await expect(page.getByTestId('nova-log')).toContainText('MOCK ONLINE ANSWER')
  await expect(page.getByTestId('nova-panel')).toBeVisible() // typing "1" did not leave the menu

  online = false
  await page.getByTestId('nova-input').fill('Who won the cricket match?')
  await page.getByTestId('nova-send').click()
  await expect(page.getByTestId('nova-log')).toContainText('I only know about FocalID')
  await expect(page.getByTestId('nova-status')).toHaveText('Offline mode')
  await page.screenshot({ path: 'test-results/nova.png' })

  await page.getByLabel('Close assistant').click()
  await page.getByTestId('nova-orb').click()
  await expect(page.getByTestId('nova-log')).not.toContainText('cricket') // chat cleared
})

test('NOVA keyboard types and products button asks about the product', async ({ page }) => {
  await page.route('**/api/health', (r) => r.fulfill({ status: 503, body: '{}' }))
  await page.route('**/api/assist', (r) => r.fulfill({ status: 503, body: '{}' }))
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click() // no real hands: keep attract mode away
  await page.getByTestId('nova-orb').click()
  await page.getByLabel('Toggle on-screen keyboard').click()
  await page.getByRole('button', { name: 'h', exact: true }).click()
  await page.getByRole('button', { name: 'i', exact: true }).click()
  await expect(page.getByTestId('nova-input')).toHaveValue('hi')
  await page.getByLabel('Close assistant').click()

  await page.keyboard.press('4')
  await page.getByTestId('product-repdesk').click() // bring forward
  await page.getByTestId('product-repdesk').click() // open
  await page.getByTestId('ask-nova').click()
  await expect(page.getByTestId('nova-log')).toContainText('RepDesk')
})

test('NOVA keyboard suggests a question, and "Show me" opens the product', async ({ page }) => {
  await page.route('**/api/health', (r) => r.fulfill({ status: 503, body: '{}' }))
  await page.route('**/api/assist', (r) => r.fulfill({ status: 503, body: '{}' }))
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click() // no real hands: keep attract mode away
  await page.getByTestId('nova-orb').click()
  await page.getByLabel('Toggle on-screen keyboard').click()
  await page.getByTestId('nova-input').fill('tell me about rep')
  await page.getByTestId('nova-question').click() // sends "tell me about repdesk"
  await page.getByTestId('nova-show-product').click()
  await expect(page.getByTestId('products')).toBeVisible()
  await expect(page.getByText(/Android rep app/)).toBeVisible() // About page 1 (overview)
  await page.getByTestId('products-back').click() // product → hub, centred on RepDesk
  await expect(page.getByLabel('Open RepDesk')).toBeVisible()
})

/** Stub the browser's speech engine: record what NOVA says (and how fast), report start/end like a real one. */
const stubSpeech = (page: Page) =>
  page.addInitScript(`
    window.__said = []
    window.__rates = []
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
    const voice = { name: 'Test Voice', lang: 'en-US', localService: true, default: true, voiceURI: 'test' }
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      getVoices: () => [voice],
      addEventListener() {},
      cancel() {},
      speak(u) {
        window.__said.push(u.text)
        window.__rates.push(u.rate)
        setTimeout(() => { u.onstart?.(); setTimeout(() => u.onend?.(), 30) }, 0)
      },
    } })
  `)

test('NOVA speaks the greeting and replies; mute stops it', async ({ page }) => {
  await stubSpeech(page)
  await page.route('**/api/health', (r) => r.fulfill({ status: 200, body: '{}' }))
  await page.route('**/api/assist', (r) => r.fulfill({ json: { reply: 'MOCK ONLINE ANSWER' } }))
  const said = () => page.evaluate<string[]>('window.__said')
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click()
  await page.getByTestId('nova-orb').click()
  await expect.poll(said).toContain('Hello!') // greeting, one sentence per utterance

  await page.getByTestId('nova-input').fill('what is axis')
  await page.getByTestId('nova-send').click()
  await expect.poll(said).toContain('MOCK ONLINE ANSWER')

  await page.getByTestId('nova-mute').click()
  const before = (await said()).length
  await page.getByTestId('nova-input').fill('and plonio')
  await page.getByTestId('nova-send').click()
  await expect(page.getByTestId('nova-log').getByText('MOCK ONLINE ANSWER')).toHaveCount(2)
  expect((await said()).length).toBe(before)
})

test('NOVA voice-only hides the text; the captions button brings it back; speed follows settings', async ({
  page,
}) => {
  await stubSpeech(page)
  await page.addInitScript(
    `localStorage.setItem('ironverse.settings', JSON.stringify({ state: { voiceOnly: true, voiceRate: 1.3 }, version: 0 }))`,
  )
  await page.route('**/api/health', (r) => r.fulfill({ status: 200, body: '{}' }))
  await page.route('**/api/assist', (r) => r.fulfill({ json: { reply: 'MOCK ONLINE ANSWER' } }))
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click()
  await page.getByTestId('nova-orb').click()
  await expect(page.getByTestId('nova-voice-only').first()).toBeVisible()
  await expect(page.getByTestId('nova-text')).toHaveCount(0)
  await expect.poll(() => page.evaluate<number[]>('window.__rates')).toContain(1.3)

  await page.getByTestId('nova-captions').click()
  await expect(page.getByTestId('nova-text').first()).toContainText('Hello')
  await expect(page.getByTestId('nova-voice-only')).toHaveCount(0)
})

test('NOVA mic: a failed token gives a friendly message and typing still works', async ({
  page,
}) => {
  await page.route('**/api/health', (r) => r.fulfill({ status: 200, body: '{}' }))
  await page.route('**/api/scribe-token', (r) =>
    r.fulfill({ status: 503, body: '{"error":"not configured"}' }),
  )
  await page.route('**/api/assist', (r) => r.fulfill({ json: { reply: 'MOCK ONLINE ANSWER' } }))
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click()
  await page.getByTestId('nova-orb').click()
  const mic = page.getByTestId('nova-mic')
  await expect(mic).toBeVisible()

  await mic.click()
  await expect(page.getByTestId('nova-mic-problem')).toContainText("Voice isn't working")
  await expect(mic).toHaveAttribute('aria-pressed', 'false') // mic is not left open

  await page.getByTestId('nova-input').fill('what is axis')
  await page.getByTestId('nova-send').click()
  await expect(page.getByTestId('nova-log')).toContainText('MOCK ONLINE ANSWER')
})

test('NOVA mic: hidden when staff switch it off', async ({ page }) => {
  await page.addInitScript(
    `localStorage.setItem('ironverse.settings', JSON.stringify({ state: { micOn: false }, version: 0 }))`,
  )
  await page.route('**/api/health', (r) => r.fulfill({ status: 200, body: '{}' }))
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click()
  await page.getByTestId('nova-orb').click()
  await expect(page.getByTestId('nova-status')).toHaveText('Online')
  await expect(page.getByTestId('nova-mic')).toHaveCount(0)
})

test('NOVA mic: hidden when NOVA is offline (no internet means no speech to text)', async ({
  page,
}) => {
  await page.route('**/api/health', (r) => r.fulfill({ status: 503, body: '{}' }))
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click()
  await page.getByTestId('nova-orb').click()
  await expect(page.getByTestId('nova-status')).toHaveText('Offline mode')
  await expect(page.getByTestId('nova-mic')).toHaveCount(0)
})

// Opening the (fake) mic, the audio worklet and the socket are several async hops. With software WebGL
// keeping the CPU busy, one hop can take 0.3 to 8 s, so the default 5 s wait is too short.
const slow = { timeout: 45_000 }

test('NOVA live voice: a tap streams the talk into the chat, browser voice stays quiet, a tap ends it', async ({
  page,
}) => {
  await stubSpeech(page)
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, live: true } }))
  await page.route('**/api/live-token', (r) =>
    r.fulfill({
      json: { token: 'auth_tokens/test', model: 'gemini-test', instruction: 'be NOVA' },
    }),
  )
  let setup: { setup?: { model?: string; systemInstruction?: { parts?: { text?: string }[] } } } =
    {}
  let closed = false
  let answered = false
  // A stand-in for Gemini Live: setup -> setupComplete, then the first microphone piece -> a reply.
  await page.routeWebSocket(/generativelanguage\.googleapis\.com/, (ws) => {
    ws.onClose(() => (closed = true))
    ws.onMessage((raw) => {
      const m = JSON.parse(String(raw))
      if (m.setup) {
        setup = m
        ws.send(JSON.stringify({ setupComplete: {} }))
      } else if (m.realtimeInput?.audio && !answered) {
        answered = true
        const silence = Buffer.alloc(9600).toString('base64') // 0.2 s of 24 kHz 16-bit audio
        const content = (c: object) => ws.send(JSON.stringify({ serverContent: c }))
        content({ inputTranscription: { text: 'What products ' } })
        content({ inputTranscription: { text: 'do you have?' } })
        content({ modelTurn: { parts: [{ inlineData: { data: silence } }] } })
        content({ outputTranscription: { text: 'We offer AXIS HRM, ' } })
        content({ outputTranscription: { text: 'Plonio, RepDesk and NorthBeam.' } })
        content({ turnComplete: true })
      }
    })
  })
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click()
  await page.getByTestId('nova-orb').click()
  const said = () => page.evaluate<string[]>('window.__said')
  await expect.poll(said).toContain('Hello!') // the greeting still uses the browser voice

  const mic = page.getByTestId('nova-mic')
  await mic.click()
  await expect(page.getByTestId('nova-log')).toContainText('What products do you have?', slow)
  await expect(page.getByTestId('nova-log')).toContainText(
    'We offer AXIS HRM, Plonio, RepDesk and NorthBeam.',
  )
  await expect(mic).toHaveAttribute('aria-pressed', 'true') // the session stays open for the next question
  expect(setup.setup?.model).toBe('models/gemini-test')
  expect(setup.setup?.systemInstruction?.parts?.[0]?.text).toBe('be NOVA')
  expect((await said()).join(' ')).not.toContain('We offer') // live voice speaks it, not the browser
  await expect(page.getByText(/goes to Google/)).toBeVisible()

  await mic.click() // a tap ends the session: mic off, socket closed
  await expect(mic).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => closed, slow).toBe(true)
})

test('NOVA live voice: if it cannot start, the mic falls back to dictation', async ({ page }) => {
  let scribeAsked = false
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, live: true } }))
  await page.route('**/api/live-token', (r) => r.fulfill({ status: 503, body: '{"error":"x"}' }))
  await page.route('**/api/scribe-token', (r) => {
    scribeAsked = true
    return r.fulfill({ status: 503, body: '{"error":"not configured"}' })
  })
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click()
  await page.getByTestId('nova-orb').click()
  await page.getByTestId('nova-mic').click()
  await expect(page.getByTestId('nova-mic-problem')).toContainText("Voice isn't working", slow)
  expect(scribeAsked).toBe(true)
  await expect(page.getByTestId('nova-mic')).toHaveAttribute('aria-pressed', 'false')
})
