import { expect, test } from '@playwright/test'

// Simulated hands (all off) replace CPU hand inference, which otherwise blocks the page for
// seconds per frame in headless Chromium and lets the products idle reset fire mid-test.
const open = async (page: import('@playwright/test').Page) => {
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click()
  await page.getByTestId('menu-products').click()
}

test('products: hub stack → product page → screens → demo', async ({ page }) => {
  await open(page)
  await expect(page.getByTestId('products')).toBeVisible()
  await expect(page.getByLabel('Open Plonio')).toBeVisible() // starts centred on Plonio
  await page.screenshot({ path: 'test-results/products-hub.png' })

  // Side products come forward first; the centred one opens.
  await page.getByTestId('product-repdesk').click()
  await expect(page.getByLabel('Open RepDesk')).toBeVisible()
  await page.getByTestId('product-repdesk').click()
  await expect(page.getByText(/Android rep app/)).toBeVisible() // About page 1 (overview)
  await expect(page.getByTestId('screen-0')).toHaveAttribute('aria-label', /Hold: Overview/)
  await expect(page.getByTestId('screen-1')).toHaveAttribute('aria-label', /Show: Cash handover/)
  await page.screenshot({ path: 'test-results/products-detail.png' })

  await page.getByTestId('try-demo').click()
  await page.getByRole('button', { name: /^CASH$/ }).click()
  await page.getByRole('button', { name: /RECORD PAYMENT/ }).click()
  await expect(
    page.getByText(/Receipt: Rs 20,000 received via Cash. Balance Rs 25,000/),
  ).toBeVisible()
  await page.screenshot({ path: 'test-results/products-demo.png' })
})

test('products: contact QR, then back returns to the product you came from', async ({ page }) => {
  await open(page)
  await page.getByTestId('product-plonio').click() // centred: opens
  await expect(page.getByText(/management system for microfinance/)).toBeVisible()
  await page.getByRole('button', { name: 'Contact us' }).click()
  await expect(page.getByAltText('QR code for focalid.tech')).toBeVisible()
  await page.screenshot({ path: 'test-results/products-contact.png' })
  await page.getByTestId('products-back').click() // contact → product
  await page.getByTestId('products-back').click() // product → hub
  await expect(page.getByLabel('Open Plonio')).toBeVisible()
  await page.getByTestId('products-back').click() // hub → menu
  await expect(page.getByTestId('main-menu')).toBeVisible()
})

test('products: palm swipe goes back and forward like a browser', async ({ page }) => {
  await page.goto('/?debug=1&delegate=cpu')
  const swipe = (direction: 'left' | 'right') =>
    page.evaluate(
      (d) =>
        (
          window as unknown as {
            __ironverse: { runtime: { engine: { bus: { emit: (e: unknown) => void } } } }
          }
        ).__ironverse.runtime.engine.bus.emit({
          type: 'swipe',
          side: 'Right',
          direction: d,
          time: 0,
        }),
      direction,
    )
  await page.getByTestId('menu-products').click()
  await page.getByTestId('product-plonio').click()
  await expect(page.getByText(/management system for microfinance/).first()).toBeVisible()
  await swipe('right') // back to hub
  await expect(page.getByTestId('product-plonio')).toBeVisible()
  await swipe('left') // forward to Plonio
  await expect(page.getByText(/management system for microfinance/).first()).toBeVisible()
  await swipe('right')
  await swipe('right') // hub → menu
  await expect(page.getByTestId('main-menu')).toBeVisible()
})
