import { expect, test } from '@playwright/test'

test('"Camera already mirrored" un-flips the picture and is remembered after a reload', async ({
  page,
}) => {
  await page.goto('/?debug=1&delegate=cpu')
  const video = page.locator('video').first()
  await expect(video).toHaveCSS('transform', 'matrix(-1, 0, 0, 1, 0, 0)') // normal camera: we mirror it

  await page.keyboard.press('F2')
  await page.getByTestId('camera-mirrored-toggle').check()
  await expect(video).toHaveCSS('transform', 'none') // camera mirrors already: do not flip twice

  await page.reload()
  await expect(page.locator('video').first()).toHaveCSS('transform', 'none') // saved for next visitor
})
