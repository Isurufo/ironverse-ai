import { expect, test } from '@playwright/test'

test('NOVA answers offline and refuses off-topic', async ({ page }) => {
  await page.route('**/api/health', (r) => r.fulfill({ status: 503, body: '{}' }))
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click() // no real hands: keep attract mode away
  await page.getByTestId('nova-orb').click()
  await expect(page.getByTestId('nova-status')).toHaveText('Offline mode')

  await page.getByTestId('nova-input').fill('what is axis 1')
  await page.getByTestId('nova-send').click()
  await expect(page.locator('[data-testid="nova-text"]').last()).toContainText('Features')
  await expect(page.getByTestId('nova-panel')).toBeVisible() // typing "1" did not leave the menu

  await page.getByTestId('nova-input').fill('Who won the cricket match?')
  await page.getByTestId('nova-send').click()
  await expect(page.locator('[data-testid="nova-text"]').last()).toContainText('I only know about FocalID')
  await expect(page.getByTestId('nova-status')).toHaveText('Offline mode')

  await page.screenshot({ path: 'test-results/nova.png' })

  await page.getByLabel('Close assistant').click()
  await page.getByTestId('nova-orb').click()
  await expect(page.getByTestId('nova-log')).not.toContainText('cricket') // chat cleared
})

test('NOVA keyboard types and products button asks about the product', async ({ page }) => {
  await page.route('**/api/health', (r) => r.fulfill({ status: 503, body: '{}' }))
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
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click() // no real hands: keep attract mode away
  await page.getByTestId('nova-orb').click()
  await page.getByLabel('Toggle on-screen keyboard').click()
  await page.getByTestId('nova-input').fill('tell me about rep')
  await page.getByTestId('nova-question').click() // sends "tell me about repdesk"
  await page.getByTestId('nova-show-product-repdesk').click()
  await expect(page.getByTestId('products')).toBeVisible()
  await expect(page.getByText(/Android rep app/)).toBeVisible() // About page 1 (overview)
  await page.getByTestId('products-back').click() // product → hub, centred on RepDesk
  await expect(page.getByLabel('Open RepDesk')).toBeVisible()
})

test('NOVA mic: a failed Gemini token gives a friendly message and typing still works', async ({
  page,
}) => {
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, live: true } }))
  await page.route('**/api/live-token', (r) =>
    r.fulfill({ status: 503, body: '{"error":"not configured"}' }),
  )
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
  await expect(page.getByTestId('nova-log')).toContainText('AXIS HRM')
})

test('NOVA mic: hidden when staff switch it off', async ({ page }) => {
  await page.addInitScript(
    `localStorage.setItem('ironverse.settings', JSON.stringify({ state: { micOn: false }, version: 0 }))`,
  )
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, live: true } }))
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

test('NOVA Gemini Live: a tap streams the talk into chat and a second tap ends it', async ({
  page,
}) => {
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, live: true } }))
  await page.route('**/api/live-token', (r) =>
    r.fulfill({
      json: { token: 'auth_tokens/test', model: 'gemini-test', instruction: 'be NOVA' },
    }),
  )
  let setup: {
    setup?: {
      model?: string
      systemInstruction?: { parts?: { text?: string }[] }
      generationConfig?: { speechConfig?: { voiceConfig?: { prebuiltVoiceConfig?: { voiceName?: string } } } }
    }
  } = {}
  let closed = false
  let answered = false
  // A stand-in for Gemini Live: setup -> setupComplete, then a text turn and mic piece -> replies.
  await page.routeWebSocket(/generativelanguage\.googleapis\.com/, (ws) => {
    ws.onClose(() => (closed = true))
    ws.onMessage((raw) => {
      const m = JSON.parse(String(raw))
      if (m.setup) {
        setup = m
        ws.send(JSON.stringify({ setupComplete: {} }))
      } else if (m.clientContent) {
        ws.send(JSON.stringify({ serverContent: { outputTranscription: { text: 'Typed answer.' } } }))
        ws.send(JSON.stringify({ serverContent: { turnComplete: true } }))
      } else if (m.realtimeInput?.audio && !answered) {
        answered = true
        const silence = Buffer.alloc(96000).toString('base64') // 2 s of 24 kHz 16-bit audio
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
  await page.getByTestId('nova-input').fill('what products do you have?')
  await page.getByTestId('nova-send').click()
  await expect(page.getByTestId('nova-log')).toContainText('Typed answer.', slow)
  const mic = page.getByTestId('nova-mic')
  await mic.click()
  await expect(page.getByTestId('nova-log')).toContainText('What products do you have?', slow)
  await expect(page.getByTestId('nova-log')).toContainText(
    'We offer AXIS HRM, Plonio, RepDesk and NorthBeam.',
  )
  await expect(page.getByLabel('NOVA is thinking')).toHaveCount(0)
  await expect(mic).toHaveAttribute('aria-pressed', 'true') // the session stays open for the next question
  expect(setup.setup?.model).toBe('models/gemini-test')
  expect(setup.setup?.systemInstruction?.parts?.[0]?.text).toBe('be NOVA')
  expect(setup.setup?.generationConfig?.speechConfig?.voiceConfig?.prebuiltVoiceConfig?.voiceName).toBe('Kore')
  await expect(page.getByText(/goes to Google/)).toBeVisible()

  await mic.click() // a tap ends the session: mic off, socket closed
  await expect(mic).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => closed, slow).toBe(true)
})

test('NOVA Gemini Live: if the session cannot start, mic closes cleanly', async ({ page }) => {
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, live: true } }))
  await page.route('**/api/live-token', (r) => r.fulfill({ status: 503, body: '{"error":"x"}' }))
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click()
  await page.getByTestId('nova-orb').click()
  await page.getByTestId('nova-mic').click()
  await expect(page.getByTestId('nova-mic-problem')).toContainText("Voice isn't working", slow)
  await expect(page.getByTestId('nova-mic')).toHaveAttribute('aria-pressed', 'false')
})
