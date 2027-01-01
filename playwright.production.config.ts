import { defineConfig } from '@playwright/test'
const executablePath = process.env.CHROME_PATH
export default defineConfig({
  testDir: './tests',
  testMatch: ['production-browser.pw.ts','gmail-import.pw.ts','analysis-status.pw.ts'],
  // Same opt-in path as live.spec.ts, including installed-browser diagnostics.
  // CI without CHROME_PATH still uses the pinned Playwright Chromium.
  ...(executablePath ? { use: { launchOptions: { executablePath, args: ['--no-sandbox', '--no-proxy-server', '--enable-unsafe-swiftshader'] } } } : {}),
})
