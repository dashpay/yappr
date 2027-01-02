import { expect, test } from '@playwright/test'

test('shows a spinner icon while following a contact without shifting button dimensions', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 960 })
  await page.goto('/dashpay-contacts-modal.html')
  const dialog = page.getByRole('dialog', { name: 'Dash Pay Contacts' })
  await expect(dialog.getByText('Bob Chen')).toBeVisible()

  const bobButton = dialog.getByRole('button', { name: 'Follow', exact: true }).nth(1)
  const beforeBox = await bobButton.boundingBox()
  expect(beforeBox).not.toBeNull()

  await bobButton.click()

  const loadingButton = dialog.getByRole('button', { name: 'Following', exact: true })
  await expect(loadingButton).toBeDisabled()
  await expect(loadingButton).toHaveAttribute('aria-busy', 'true')
  await expect(loadingButton.locator('svg.animate-spin')).toBeVisible()
  await expect(loadingButton).not.toContainText('...')

  const afterBox = await loadingButton.boundingBox()
  expect(afterBox).not.toBeNull()
  expect(afterBox!.width).toBeCloseTo(beforeBox!.width, 1)
  expect(afterBox!.height).toBeCloseTo(beforeBox!.height, 1)

  await page.evaluate(() => window.contactsTest.resolveNext())
  await expect(dialog.getByText('Bob Chen')).toHaveCount(0)
})

test('shows matching spinner icons in row and footer during Follow All', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 960 })
  await page.goto('/dashpay-contacts-modal.html')
  const dialog = page.getByRole('dialog', { name: 'Dash Pay Contacts' })
  await expect(dialog.getByText('Alice Rivera')).toBeVisible()

  await dialog.getByRole('button', { name: 'Follow All (2)' }).click()

  const rowLoadingButton = dialog.getByRole('button', { name: 'Following', exact: true })
  const footerLoadingButton = dialog.getByRole('button', { name: 'Following...' })
  await expect(rowLoadingButton).toHaveAttribute('aria-busy', 'true')
  await expect(footerLoadingButton).toHaveAttribute('aria-busy', 'true')
  await expect(rowLoadingButton.locator('svg.animate-spin')).toBeVisible()
  await expect(footerLoadingButton.locator('svg.animate-spin')).toBeVisible()
  await expect(rowLoadingButton).not.toContainText('...')
})

for (const { name, extra, viewport } of [
  { name: 'a short list', extra: 1, viewport: { width: 1280, height: 600 } },
  { name: 'a list longer than the dialog', extra: 12, viewport: { width: 1280, height: 720 } },
  { name: 'a small phone', extra: 12, viewport: { width: 320, height: 480 } },
]) {
  test(`keeps Follow All below the contacts with ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto(`/dashpay-contacts-modal.html?extra=${extra}`)
    const dialog = page.getByRole('dialog', { name: 'Dash Pay Contacts' })
    const followAll = dialog.getByRole('button', { name: `Follow All (${extra + 2})` })
    const lastFollow = dialog.getByRole('button', { name: 'Follow', exact: true }).last()
    await lastFollow.scrollIntoViewIfNeeded()

    const dialogBox = (await dialog.boundingBox())!
    const followAllBox = (await followAll.boundingBox())!
    const lastFollowBox = (await lastFollow.boundingBox())!
    expect(lastFollowBox.y + lastFollowBox.height).toBeLessThanOrEqual(followAllBox.y)
    expect(dialogBox.y + dialogBox.height - (followAllBox.y + followAllBox.height)).toBeLessThan(20)
    expect(dialogBox.y).toBeGreaterThanOrEqual(0)
    expect(dialogBox.y + dialogBox.height).toBeLessThanOrEqual(viewport.height)
  })
}

test('counts as the one contacts prompt however it was opened', async ({ page }) => {
  await page.goto('/dashpay-contacts-modal.html')
  await expect(page.getByRole('dialog', { name: 'Dash Pay Contacts' }).getByText('Bob Chen')).toBeVisible()
  const prompted = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes('yappr_contacts_prompted:')))
  expect(prompted).toHaveLength(1)
})
