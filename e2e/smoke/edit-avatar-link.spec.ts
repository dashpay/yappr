import { expect, test, type Page } from '@playwright/test'
import { appUrl, scopedKey } from '../fixtures/app'

// The mobile app's "upload your picture again" card opens this link in a browser that is usually signed out.
const PROFILE = '/user/?id=6yGSpSLh8tRoffdQFnnKKutfJDYMqonrZRip39Wt9rso'
const path = (page: Page) => new URL(page.url()).pathname

test('the avatar-editing link asks a signed-out visitor to sign in, and comes back to it', async ({ page }) => {
  await page.goto(appUrl(`${PROFILE}&edit=avatar`))
  await expect.poll(() => path(page)).toMatch(/\/login\/$/)
  expect(new URL(page.url()).searchParams.get('next')).toBe(`${PROFILE}&edit=avatar`)
})

test('the avatar-editing link says so when the browser is signed in to another account', async ({ context, page }) => {
  // The private key 1 and its public key: the saved session restores on them, and this only reads.
  const identityId = 'Cr8tzGaH9wM7SPDc5vb9QcLqCckkhw9PF3Mm4pAZUnpn'
  const publicKeys = [{ id: 1, type: 0, purpose: 0, securityLevel: 2, data: '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798' }]
  await context.addInitScript((entries) => { for (const [key, value] of entries) localStorage.setItem(key, value) }, [
    [scopedKey('yappr_session'), JSON.stringify({ user: { identityId, balance: 0, publicKeys }, timestamp: Date.now(), signIn: 'key' })],
    [scopedKey(`yappr_secure_pk_${identityId}`), JSON.stringify('cMahea7zqjxrtgAbB7LSGbcQUr1uX1ojuat9jZodMN87JcbXMTcA')],
    [scopedKey(`yappr_skip_dpns:${identityId}`), '1'],
  ])
  await page.goto(appUrl(`${PROFILE}&edit=avatar`))
  await expect(page.getByText('You\'re signed in to a different account in this browser. Switch to this one to change its picture.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Edit avatar' })).toHaveCount(0)
  expect(new URL(page.url()).searchParams.get('edit')).toBe('avatar')
})

test('a plain profile link stays put for a signed-out visitor', async ({ page }) => {
  await page.goto(appUrl(PROFILE))
  await expect(page.getByRole('button', { name: 'Back' })).toBeVisible()
  await page.waitForTimeout(3000)
  expect(path(page)).toMatch(/\/user\/$/)
})
