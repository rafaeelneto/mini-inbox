import { expect, test as setup } from '@playwright/test'

const authFile = 'playwright/.auth/user.json'

setup('sign in as the demo user', async ({ page }) => {
  const email = process.env.E2E_EMAIL ?? 'admissions@demo.edu'
  const password = process.env.E2E_PASSWORD
  if (!password) throw new Error('Set E2E_PASSWORD to the DemoUser:Password user secret')

  await page.goto('/Account/Login')
  await page.getByRole('textbox', { name: 'Email' }).fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL(/\/Inbox$/)
  await page.context().storageState({ path: authFile })
})
