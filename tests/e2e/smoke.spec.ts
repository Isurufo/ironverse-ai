import { expect, test } from '@playwright/test'

test('MediaPipe loads offline from local assets and the app runs without console errors', async ({
  page,
}) => {
  const errors: string[] = []
  const external: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // MediaPipe prints its own INFO lines through console.error; they are not failures.
  page.on(
    'console',
    (m) => m.type() === 'error' && !m.text().startsWith('INFO:') && errors.push(m.text()),
  )
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (u.hostname !== 'localhost' && u.protocol.startsWith('http')) external.push(r.url())
  })
  await page.goto('/?debug=1&delegate=cpu')
  await expect(page.getByText(/Camera ready/)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/AI ready/)).toBeVisible({ timeout: 100_000 })
  expect(external, 'no network requests leave localhost').toEqual([])
  expect(errors).toEqual([])
})

test('simulated hands drive the repulsor lifecycle end to end', async ({ page }) => {
  await page.goto('/?debug=1')
  await page.getByTestId('sim-toggle').check()
  await page.keyboard.press('1') // powers are off on the menu; Free Play has them
  const state = page.getByTestId('engine-state')
  await page.getByTestId('sim-right').selectOption('open')
  await expect(state).toContainText('R:READY', { timeout: 5000 })
  await page.screenshot({ path: 'test-results/repulsor-ready.png' })
  await page.getByTestId('sim-right').selectOption('fist')
  await expect(state).toContainText('R:CHARGING', { timeout: 5000 })
  await page.waitForTimeout(900)
  await page.screenshot({ path: 'test-results/repulsor-charging.png' })
  await page.getByTestId('sim-right').selectOption('open')
  await page.waitForTimeout(180)
  await page.screenshot({ path: 'test-results/repulsor-fired.png' })
})
