import { expect, test } from '@playwright/test'

test('Settings button opens the settings page, a change applies, Back returns to the menu', async ({
  page,
}) => {
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByTestId('menu-settings').click()
  await expect(page.getByTestId('settings-screen')).toBeVisible()
  await expect(page.getByTestId('main-menu')).toHaveCount(0)

  await page.getByTestId('camera-mirrored-toggle').check()
  await expect(page.locator('video').first()).toHaveCSS('transform', 'none')

  await page.getByTestId('settings-back').click()
  await expect(page.getByTestId('main-menu')).toBeVisible()
})

test('key 5 opens settings and Esc goes back to the menu', async ({ page }) => {
  await page.goto('/?debug=1&delegate=cpu')
  await expect(page.getByTestId('main-menu')).toBeVisible()
  await page.keyboard.press('5')
  await expect(page.getByTestId('settings-screen')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('main-menu')).toBeVisible()
})
