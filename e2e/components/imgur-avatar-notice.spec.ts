import { expect, test, type Page } from '@playwright/test'

const IMGUR = 'https://i.imgur.com/AbCdEf1.jpeg'
const open = async (page: Page, avatar: string, account = 'alice') => {
  await page.goto(`/imgur-avatar-notice.html?${new URLSearchParams({ avatar, account })}`)
  await expect(page.getByTestId('uploads')).toBeVisible()
}

test('an avatar on Imgur asks for a new upload, and closing it is remembered for that account and picture', async ({ page }) => {
  const notice = page.getByRole('region', { name: 'Your profile picture may not show' })
  await open(page, IMGUR)
  await expect(notice).toBeVisible()
  await notice.getByRole('button', { name: 'Upload picture' }).click()
  await expect(page.getByTestId('uploads')).toHaveText('1')

  await notice.getByRole('button', { name: 'Dismiss' }).click()
  await expect(notice).toHaveCount(0)

  // Shown again for another picture and for another account, so the reload below is not just slow to show it.
  await open(page, 'https://i.imgur.com/Zz99999.png')
  await expect(notice).toBeVisible()
  await open(page, IMGUR, 'bob')
  await expect(notice).toBeVisible()
  await open(page, IMGUR)
  await page.waitForTimeout(500)
  await expect(notice).toHaveCount(0)
})

test('an avatar kept anywhere else shows no notice', async ({ page }) => {
  for (const avatar of ['ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi', 'https://example.com/me.png', '']) {
    await open(page, avatar)
    await page.waitForTimeout(300)
    await expect(page.getByTestId('imgur-avatar-notice')).toHaveCount(0)
  }
})
