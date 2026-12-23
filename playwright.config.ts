import { defineConfig, devices } from '@playwright/test'

// Runs against the production build (vite preview), the same files GitHub Pages serves.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  // Every tool is its own test, so they can run side by side
  fullyParallel: true,
  workers: process.env.CI ? 3 : 5,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:4387', trace: 'retain-on-failure', acceptDownloads: true },
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1280, height: 900 } } }],
  webServer: { command: 'npx vite preview --port 4387 --strictPort --bypass-lock', url: 'http://localhost:4387', reuseExistingServer: !process.env.CI },
})
