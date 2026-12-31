import { expect, test, type Page } from '@playwright/test'
import { appUrl } from '../fixtures/app'

// The mobile app's "upload your picture again" card opens this link in a browser that is usually signed out.
const PROFILE = '/user/?id=6yGSpSLh8tRoffdQFnnKKutfJDYMqonrZRip39Wt9rso'
const path = (page: Page) => new URL(page.url()).pathname

test('the avatar-editing link asks a signed-out visitor to sign in, and comes back to it', async ({ page }) => {
  await page.goto(appUrl(`${PROFILE}&edit=avatar`))
  await expect.poll(() => path(page)).toMatch(/\/login\/$/)
  expect(new URL(page.url()).searchParams.get('next')).toBe(`${PROFILE}&edit=avatar`)
})

test('a plain profile link stays put for a signed-out visitor', async ({ page }) => {
  await page.goto(appUrl(PROFILE))
  await expect(page.getByRole('button', { name: 'Back' })).toBeVisible()
  await page.waitForTimeout(3000)
  expect(path(page)).toMatch(/\/user\/$/)
})
