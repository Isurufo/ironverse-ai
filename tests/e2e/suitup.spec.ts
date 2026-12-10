import { expect, test } from '@playwright/test'

test('suit-up intro plays over the menu, then clears itself', async ({ page }) => {
  await page.goto('/?debug=1&delegate=cpu')
  await expect(page.getByTestId('main-menu')).toBeVisible()
  // No real hands in CI: trigger it the way a new visitor's first hand does.
  await page.evaluate(`window.__ironverse.app.getState().setSuitUp(true)`)
  const intro = page.getByTestId('suit-up')
  await expect(intro).toBeVisible()
  await expect(intro).toContainText('SUIT ONLINE')
  await expect(intro).toContainText('VISION SYSTEM')
  await expect(intro).toHaveCount(0, { timeout: 5000 })
  await expect(page.getByTestId('main-menu')).toBeVisible()
})

test('simulated hands never count as a new visitor', async ({ page }) => {
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click()
  await page.locator('select').nth(1).selectOption('open')
  await page.waitForTimeout(1500)
  await expect(page.getByTestId('suit-up')).toHaveCount(0)
})
