import { expect, test, type Page } from '@playwright/test'

// Low graphics keeps software-GL CI fast. Gesture input comes from the in-app simulator.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'ironverse.settings',
      JSON.stringify({ state: { quality: 'low' }, version: 0 }),
    )
    localStorage.removeItem('ironverse.leaderboard')
  })
  await page.goto('/?debug=1&delegate=cpu')
})

const game = (page: Page, fn: string) =>
  page.evaluate(`(() => { const g = window.__ironverse.game; ${fn} })()`)

test('keyboard navigation, operator panel and emergency reset', async ({ page }) => {
  await expect(page.getByTestId('main-menu')).toBeVisible()
  await page.keyboard.press('1')
  await expect(page.getByText('Free play').first()).toBeVisible()
  await expect(page.getByTestId('main-menu')).toHaveCount(0)
  await page.keyboard.press('F2')
  await expect(page.getByTestId('operator-panel')).toBeVisible()
  await page.keyboard.press('Control+Alt+r')
  await expect(page.getByTestId('main-menu')).toBeVisible()
  await expect(page.getByTestId('operator-panel')).toHaveCount(0)
  await page.keyboard.press('3')
  await expect(page.getByTestId('ai-lab')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('main-menu')).toBeVisible()
})

test('combat challenge: countdown → play → hit a target with a gesture → results → menu', async ({
  page,
}) => {
  await page.getByTestId('sim-toggle').check()
  await page.keyboard.press('2')
  await expect
    .poll(() => game(page, 'return g.session.phase'), { timeout: 15000 })
    .toBe('countdown')
  await game(page, 'g.session.remaining = 0.01')
  await expect.poll(() => game(page, 'return g.session.phase'), { timeout: 15000 }).toBe('playing')

  // Park a stationary target under the simulated palm, then do open → fist → open.
  // Right hand sits half the default gap (0.155 of stage width) right of the mouse; offset so it lands on the target.
  await page.mouse.move(640 - 0.155 * 1280, 360)
  await game(
    page,
    "g.spawnTimer = 999; g.targets = [{ id: 1, kind: 'drone', x: 0.5, y: 0.5, radius: 0.08, hp: 1, maxHp: 1, points: 100, baseX: 0.5, baseY: 0.5, phase: 0, speed: 0, pattern: 'drift', dir: 1, hitAge: 10 }]",
  )
  await page.getByTestId('sim-right').selectOption('open')
  await expect(page.getByTestId('engine-state')).toContainText('R:READY', { timeout: 8000 })
  await page.getByTestId('sim-right').selectOption('fist')
  await expect(page.getByTestId('engine-state')).toContainText('R:CHARGING', { timeout: 8000 })
  await page.waitForTimeout(500)
  await page.getByTestId('sim-right').selectOption('open')
  await expect
    .poll(() => game(page, 'return g.scoring.score'), { timeout: 15000 })
    .toBeGreaterThan(0)

  await game(page, 'g.session.remaining = 0.01')
  await expect(page.getByTestId('results')).toBeVisible({ timeout: 10000 })
  await expect(page.getByTestId('results')).toContainText('Player 1')
  await game(page, 'g.session.remaining = 0.01')
  await expect(page.getByTestId('main-menu')).toBeVisible({ timeout: 10000 })
})

test('Settings → Game: the chosen round length runs the next round and picks its leaderboard', async ({
  page,
}) => {
  await page.keyboard.press('5')
  // The debug panel (only with ?debug=1) covers the lowest tab, so click it without the mouse.
  await page.getByTestId('settings-tab-game').dispatchEvent('click')
  await page.getByTestId('round-length').selectOption('30')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('main-menu')).toContainText('30 seconds · destroy the drones')

  await page.getByTestId('sim-toggle').check()
  await page.keyboard.press('2')
  await expect
    .poll(() => game(page, 'return g.session.phase'), { timeout: 15000 })
    .toBe('countdown')
  await game(page, 'g.session.remaining = 0.01')
  await expect.poll(() => game(page, 'return g.session.phase'), { timeout: 15000 }).toBe('playing')
  // A 45 s round would still show about 44 here.
  expect(await game(page, 'return g.session.remaining')).toBeLessThanOrEqual(30)

  await game(page, 'g.session.remaining = 0.01')
  await expect(page.getByTestId('results')).toContainText('30 s round', { timeout: 10000 })
})

test('aim assist: a shot aimed near a moving enemy homes in and destroys it', async ({ page }) => {
  await page.getByTestId('sim-toggle').check()
  await page.keyboard.press('2')
  await expect
    .poll(() => game(page, 'return g.session.phase'), { timeout: 15000 })
    .toBe('countdown')
  await game(page, 'g.session.remaining = 0.01')
  await expect.poll(() => game(page, 'return g.session.phase'), { timeout: 15000 }).toBe('playing')

  // Palm aims at (0.5, 0.5); the moving drone starts 0.12 away, so only assist + homing can hit it.
  await page.mouse.move(640 - 0.155 * 1280, 360)
  await game(
    page,
    "g.spawnTimer = 999; g.targets = [{ id: 1, kind: 'drone', x: 0.62, y: 0.5, radius: 0.05, hp: 1, maxHp: 1, points: 100, baseX: 0.62, baseY: 0.5, phase: 0, speed: 0.05, pattern: 'drift', dir: 1, hitAge: 10 }]",
  )
  await page.getByTestId('sim-right').selectOption('open')
  await expect(page.getByTestId('engine-state')).toContainText('R:READY', { timeout: 8000 })
  await page.waitForTimeout(350) // acquire the confirmed aim lock before charging
  await page.getByTestId('sim-right').selectOption('fist')
  await expect(page.getByTestId('engine-state')).toContainText('R:CHARGING', { timeout: 8000 })
  await page.waitForTimeout(500)
  await page.getByTestId('sim-right').selectOption('open')
  await expect.poll(() => game(page, 'return g.targets.length'), { timeout: 15000 }).toBe(0)
  expect(await game(page, 'return g.scoring.score')).toBeGreaterThan(0)
})
