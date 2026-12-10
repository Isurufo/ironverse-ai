import { expect, test, type Page } from '@playwright/test'

const js = <T>(page: Page, body: string) =>
  page.evaluate(`(() => { const w = window.__ironverse; ${body} })()`) as Promise<T>

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'ironverse.settings',
      JSON.stringify({ state: { quality: 'low' }, version: 0 }),
    )
  })
})

test('no camera → fallback card → simulated hands work', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('none', 'NotFoundError'))
  })
  await page.goto('/')
  await expect(page.getByTestId('no-camera-card')).toBeVisible()
  await page.getByTestId('use-sim-hands').click()
  await expect(page.getByTestId('no-camera-card')).toHaveCount(0)
  await expect(page.getByTestId('engine-state')).toContainText('R:OPEN_PALM', { timeout: 10000 })
})

test('pinch grabs a hologram and drags it with the hand', async ({ page }) => {
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByTestId('sim-toggle').check()
  await page.keyboard.press('1')
  await page.mouse.move(500, 400)
  await expect.poll(() => js(page, 'return !!w.holo'), { timeout: 15000 }).toBe(true)

  // Pinch once in empty space to learn where the pinch point is, park the cube there, then re-pinch.
  await page.getByTestId('sim-right').selectOption('pinch')
  await expect(page.getByTestId('engine-state')).toContainText('R:PINCH', { timeout: 10000 })
  await js(
    page,
    'const l = w.runtime.frame.right.landmarks; const o = w.holo.objects[0]; o.x = (l[4].x + l[8].x) / 2; o.y = (l[4].y + l[8].y) / 2',
  )
  await page.getByTestId('sim-right').selectOption('open')
  await expect(page.getByTestId('engine-state')).toContainText('R:OPEN_PALM', { timeout: 10000 })
  await page.getByTestId('sim-right').selectOption('pinch')
  await expect
    .poll(() => js(page, 'return w.holo.holders(w.holo.objects[0]).length'), { timeout: 10000 })
    .toBe(1)

  const x0 = await js<number>(page, 'return w.holo.objects[0].x')
  await page.mouse.move(800, 400)
  await expect
    .poll(() => js<number>(page, 'return w.holo.objects[0].x'), { timeout: 10000 })
    .toBeGreaterThan(x0 + 0.1)
})
