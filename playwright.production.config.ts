import { defineConfig } from '@playwright/test'
export default defineConfig({testDir:'./tests',testMatch:['production-browser.pw.ts','gmail-import.pw.ts','analysis-status.pw.ts']})
