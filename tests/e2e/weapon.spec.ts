import { expect, test } from '@playwright/test'

test('weapon lab: build a weapon, equip it, and it shows in Free Play', async ({ page }) => {
  await page.goto('/?debug=1&delegate=cpu')
  await page.keyboard.press('3')
  await page.getByTestId('open-weapon-lab').click()
  await expect(page.getByTestId('weapon-lab')).toBeVisible()
  await expect(page.getByTestId('weapon-name')).toHaveText('PLASMA BEAM MK-1')
  await page.getByTestId('part-fire').click()
  await page.getByTestId('part-scatter').click()
  await page.getByTestId('part-dual').click()
  await expect(page.getByTestId('weapon-name')).toHaveText('FIRE SCATTER MK-2')
  await page.screenshot({ path: 'test-results/weapon-lab.png' })
  await page.getByTestId('weapon-test').click()
  await page.getByTestId('weapon-equip').click()
  await expect(page.getByTestId('weapon-equip')).toHaveText(/Equipped/)
  await page.keyboard.press('Escape')
  await page.keyboard.press('1')
  await expect(page.getByText('FIRE SCATTER MK-2')).toBeVisible()
})

const js = <T>(page: import('@playwright/test').Page, body: string) =>
  page.evaluate(`(() => { const w = window.__ironverse; ${body} })()`) as Promise<T>

test('menu and weapon lab switch game powers off; pinch grabs the weapon', async ({ page }) => {
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click()

  // Main menu: an open palm must not raise a repulsor.
  await page.getByTestId('sim-right').selectOption('open')
  await page.waitForTimeout(1200)
  expect(await js(page, 'return w.runtime.engine.snapshot.repulsor.Right.phase')).toBe('IDLE')

  await page.keyboard.press('3')
  await page.getByTestId('open-weapon-lab').click()
  await expect.poll(() => js(page, 'return !!w.weaponHolo'), { timeout: 15000 }).toBe(true)
  await page.waitForTimeout(800)
  expect(await js(page, 'return w.runtime.engine.snapshot.repulsor.Right.phase')).toBe('IDLE')

  // Pinch once to learn the pinch point, park the weapon there, then re-pinch to grab it.
  await page.getByTestId('sim-right').selectOption('pinch')
  await page.waitForTimeout(500)
  await js(
    page,
    'const l = w.runtime.frame.right.landmarks; const o = w.weaponHolo.objects[0]; o.x = (l[4].x + l[8].x) / 2; o.y = (l[4].y + l[8].y) / 2',
  )
  await page.getByTestId('sim-right').selectOption('open')
  await page.waitForTimeout(500)
  await page.getByTestId('sim-right').selectOption('pinch')
  await expect
    .poll(() => js(page, 'return w.weaponHolo.holders(w.weaponHolo.objects[0]).length'), {
      timeout: 10000,
    })
    .toBe(1)

  // RESET VIEW puts it back home.
  await page.getByTestId('weapon-reset-view').click()
  await expect
    .poll(() => js<number>(page, 'return w.weaponHolo.objects[0].scale'), { timeout: 5000 })
    .toBe(1)
})
