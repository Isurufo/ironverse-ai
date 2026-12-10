import { expect, test } from '@playwright/test'

test('graphics error screen clears by itself when WebGL comes back', async ({ page }) => {
  // The browser refuses the first WebGL context (as when its GPU process is restarting), then recovers.
  await page.addInitScript(`
    const real = HTMLCanvasElement.prototype.getContext
    let refuse = 2
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (/webgl/i.test(type) && refuse > 0) { refuse--; return null }
      return real.call(this, type, ...args)
    }
  `)
  await page.goto('/?debug=1&delegate=cpu')
  await expect(page.getByTestId('error-screen')).toBeVisible()
  await expect(page.getByTestId('error-screen')).toContainText('Trying again automatically')
  await expect(page.getByTestId('error-screen')).toBeHidden({ timeout: 30_000 })
  await expect(page.getByTestId('main-menu')).toBeVisible()
})
