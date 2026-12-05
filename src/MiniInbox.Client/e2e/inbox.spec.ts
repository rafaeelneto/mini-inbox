import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const signedOut = { cookies: [], origins: [] }

const unique = (label: string) => `${label} ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

async function openInbox(page: Page) {
  await page.goto('/inbox')
  await expect(page.locator('[data-hub-status="connected"]')).toBeAttached()
}

test('sends a message and confirms it', async ({ page }) => {
  await openInbox(page)
  const body = unique('E2E send')

  await page.getByRole('textbox', { name: 'Message', exact: true }).fill(body)
  await page.getByRole('button', { name: 'Send' }).click()

  const item = page.getByRole('list', { name: 'Messages' }).getByRole('listitem').filter({ hasText: body })
  await expect(item).toBeVisible()
  await expect(item.getByText('Sending…')).toBeHidden()
  await expect(page.getByRole('textbox', { name: 'Message', exact: true })).toHaveValue('')
})

test('can send using only the keyboard', async ({ page }) => {
  await openInbox(page)
  const body = unique('Keyboard')

  await page.getByRole('textbox', { name: 'Message', exact: true }).focus()
  await page.keyboard.type(body)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Send' })).toBeFocused()
  await page.keyboard.press('Enter')

  await expect(page.getByRole('list', { name: 'Messages' }).getByText(body)).toBeVisible()
})

test('shows and announces an inbound message in real time', async ({ page }) => {
  await openInbox(page)
  const body = unique('Inbound')

  const response = await page.request.post('/api/messages/inbound', { data: { body } })
  expect(response.status()).toBe(201)

  await expect(page.getByRole('list', { name: 'Messages' }).getByText(body)).toBeVisible()
  await expect(page.locator('[aria-live="polite"]')).toHaveText(`New message from Ana Souza: ${body}`)
})

test('has no detectable WCAG 2.2 AA violations', async ({ page }) => {
  await openInbox(page)
  await page.getByRole('textbox', { name: 'Message', exact: true }).fill('Olá! €')

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()

  expect(results.violations.map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target) })))
    .toEqual([])
})

test('API returns 401, not a redirect, without a session', async ({ playwright }) => {
  const anonymous = await playwright.request.newContext({ storageState: signedOut })
  const response = await anonymous.get('/api/messages', { maxRedirects: 0 })
  expect(response.status()).toBe(401)
  await anonymous.dispose()
})

test('rejects a send without the antiforgery header', async ({ page }) => {
  await page.goto('/inbox')
  // page.request has the auth cookie but doesn't add X-XSRF-TOKEN the way axios does
  const response = await page.request.post('/api/messages', {
    data: { clientMessageId: crypto.randomUUID(), body: 'forged' },
  })
  expect(response.status()).toBe(400)
})

test('redirects to sign-in and back when there is no session', async ({ browser }) => {
  const context = await browser.newContext({ storageState: signedOut })
  const page = await context.newPage()
  await page.goto('/inbox')
  await expect(page).toHaveURL(/\/login\?returnUrl=(\/|%2F)inbox$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeFocused()

  await page.getByRole('textbox', { name: 'Email' }).fill(process.env.E2E_EMAIL ?? 'admissions@demo.edu')
  await page.getByLabel('Password').fill(process.env.E2E_PASSWORD!)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/inbox$/)
  await context.close()
})

test('unknown API routes are 404, not the SPA', async ({ request }) => {
  const response = await request.get('/api/does-not-exist')
  expect(response.status()).toBe(404)
})

test('sign-in page has no detectable WCAG 2.2 AA violations', async ({ browser }) => {
  const context = await browser.newContext({ storageState: signedOut })
  const page = await context.newPage()
  await page.goto('/login')
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.map((v) => v.id)).toEqual([])
  await context.close()
})

// The semantic tokens mirror in dark mode (docs/design-tokens.md); prove the pairs still pass contrast.
test.describe('dark mode', () => {
  test.use({ colorScheme: 'dark' })

  test('inbox has no detectable WCAG 2.2 AA violations', async ({ page }) => {
    await openInbox(page)
    await expect(page.locator('html')).toHaveClass(/dark-mode/)
    await page.getByRole('textbox', { name: 'Message', exact: true }).fill('Olá! €')
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(results.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) }))).toEqual([])
  })

  test('sign-in page has no detectable WCAG 2.2 AA violations', async ({ browser }) => {
    const context = await browser.newContext({ storageState: signedOut, colorScheme: 'dark' })
    const page = await context.newPage()
    await page.goto('/login')
    await expect(page.locator('html')).toHaveClass(/dark-mode/)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(results.violations.map((v) => v.id)).toEqual([])
    await context.close()
  })
})

test('theme toggle switches and remembers the color scheme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await openInbox(page)
  await page.getByRole('button', { name: 'Use dark theme' }).click()
  await expect(page.locator('html')).toHaveClass(/dark-mode/)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark-mode/)
  await page.getByRole('button', { name: 'Use light theme' }).click()
  await expect(page.locator('html')).not.toHaveClass(/dark-mode/)
})

test('files under a _ folder are not routes', async ({ page }) => {
  await page.goto('/inbox/_components/InboxThread')
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
})

test('signing out lands on sign-in without a return URL', async ({ page }) => {
  await openInbox(page)
  await page.getByRole('button', { name: 'Sign out' }).click()

  // reason 'signed-out': the user chose to leave, so there's nothing to come back to
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/inbox')
  await expect(page).toHaveURL(/\/login\?returnUrl=(\/|%2F)inbox$/)
})

test('a session that expires on the page sends the user to sign-in and back', async ({ page, context }) => {
  await openInbox(page)
  await context.clearCookies()          // the server no longer knows us: the next API call is a 401

  await page.getByRole('textbox', { name: 'Message', exact: true }).fill(unique('After expiry'))
  await page.getByRole('button', { name: 'Send' }).click()

  // reason 'expired': emitted by the axios interceptor, redirected by main.ts
  await expect(page).toHaveURL(/\/login\?returnUrl=(\/|%2F)inbox$/)
})
