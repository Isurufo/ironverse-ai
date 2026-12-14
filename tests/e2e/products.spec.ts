import { expect, test } from '@playwright/test'

// Simulated hands (all off) replace CPU hand inference, which otherwise blocks the page for
// seconds per frame in headless Chromium and lets the products idle reset fire mid-test.
const open = async (page: import('@playwright/test').Page) => {
  await page.goto('/?debug=1&delegate=cpu')
  await page.getByText('simulate hands').click()
  await page.getByTestId('menu-products').click()
}

// Each test stays short on purpose: the app returns to the menu after 120 s without a hand, and
// with software rendering every step takes seconds. Only the hub is screenshotted for the same reason
// (a full-page capture of a product page can take over a minute).
test('products: hub shows the first product, pointing at a node swaps the console', async ({
  page,
}) => {
  await open(page)
  await expect(page.getByTestId('products')).toBeVisible()
  await expect(page.getByTestId('hub-console')).toContainText('AXIS HRM')
  await expect(page.getByText('SaaS products in production', { exact: true })).toBeVisible() // facts row
  await page.screenshot({ path: 'test-results/products-hub.png' })
  await page.getByTestId('product-repdesk').hover()
  await expect(page.getByTestId('hub-console')).toContainText('RepDesk')
})

test('products: product page → screens → feature stepper → rail', async ({ page }) => {
  await open(page)
  await page.getByTestId('product-repdesk').click()
  await expect(page.getByText(/Android rep app/)).toBeVisible() // dossier
  await expect(page.getByTestId('screen-0')).toHaveAttribute('aria-label', /Overview/)
  await expect(page.getByTestId('screen-1')).toHaveAttribute('aria-label', /Cash handover/)
  await page.getByTestId('screen-1').click()
  await expect(page.getByText(/count each rep.s cash at day end/)).toBeVisible()
  await page.getByTestId('feature-2').click() // stepper: third feature
  await expect(page.getByText('Track post-dated cheques and check cash handovers.')).toBeVisible()
  // Plonio, not NorthBeam: the ?debug=1 panel covers the lower rail items.
  await page.getByTestId('rail-plonio').click() // rail switches product
  await expect(page.getByText(/management system for microfinance/)).toBeVisible()
  await page.getByTestId('products-back').click() // product → hub, now on Plonio
  await expect(page.getByTestId('hub-console')).toContainText('Plonio')
})

test('products: RepDesk demo records a payment, and the button toggles back to the overview', async ({
  page,
}) => {
  await open(page)
  await page.getByTestId('product-repdesk').click()
  await page.getByTestId('try-demo').click()
  await page.getByRole('button', { name: /^CASH$/ }).click()
  await page.getByRole('button', { name: /RECORD PAYMENT/ }).click()
  await expect(
    page.getByText(/Receipt: Rs 20,000 received via Cash. Balance Rs 25,000/),
  ).toBeVisible()
  await page.getByTestId('try-demo').click() // toggles back to the overview
  await expect(page.getByTestId('screen-0')).toBeVisible()
})

test('products: the gesture cursor (data-hover) shows the pointed product in the console', async ({
  page,
}) => {
  await open(page)
  await page.getByTestId('product-plonio').evaluate((el) => el.setAttribute('data-hover', ''))
  await expect(page.getByTestId('hub-console')).toContainText('Plonio')
})

test('products: contact QR, then back returns to the product you came from', async ({ page }) => {
  await open(page)
  await page.getByTestId('product-plonio').click()
  await expect(page.getByText(/management system for microfinance/)).toBeVisible()
  await page.getByRole('button', { name: 'Contact us' }).click()
  await expect(page.getByAltText('QR code for focalid.tech')).toBeVisible()
  await page.screenshot({ path: 'test-results/products-contact.png' })
  await page.getByTestId('products-back').click() // contact → product
  await expect(page.getByText(/management system for microfinance/)).toBeVisible()
  await page.getByTestId('products-back').click() // product → hub
  await expect(page.getByTestId('hub-console')).toContainText('Plonio')
  await page.getByTestId('products-menu').click() // hub → menu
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
