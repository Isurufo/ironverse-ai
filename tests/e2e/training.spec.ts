import { expect, test } from '@playwright/test'

test('Free Play opens with guided training that ticks off steps and can be skipped', async ({
  page,
}) => {
  await page.goto('/?debug=1&delegate=cpu')
  await page.keyboard.press('1')
  const card = page.getByTestId('training')
  await expect(card).toContainText('step 1 of 6')
  await expect(card).toContainText('RAISE YOUR HAND')
  await expect(page.getByTestId('power-guide')).toHaveCount(0)

  await page.getByText('simulate hands').click()
  await page.locator('select').nth(1).selectOption('open') // right hand up, palm open: steps 1 and 2 done
  await expect(card).toContainText('FIRE A REPULSOR')
  await expect(card).toContainText('step 3 of 6')

  await card.getByText('Skip training').click()
  await expect(card).toHaveCount(0)
  await expect(page.getByTestId('power-guide')).toBeVisible()
})
