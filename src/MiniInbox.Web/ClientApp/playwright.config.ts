import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5071',
    trace: 'on-first-retry',
  },
  projects: [
  { name: 'setup', testMatch: /auth\.setup\.ts/ },
  {
    name: 'chromium',
    use: { ...devices['Desktop Chrome'], storageState: 'playwright/.auth/user.json' },
    dependencies: ['setup'],
  },
],
  webServer: {
    command: 'dotnet run --project .. --launch-profile http',
    url: 'http://localhost:5071/Inbox',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})