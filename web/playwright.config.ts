import os from 'node:os'
import path from 'node:path'

import { defineConfig, devices } from '@playwright/test'

// Keep in step with `LOCAL_ROOT` and `NOW` in e2e/helpers.ts.
const LOCAL_ROOT = path.join(os.tmpdir(), 'compscie-e2e-root')
const NOW = '2026-11-19T18:00:00Z'

const HOSTED = 'http://localhost:4173'
const LOCAL = 'http://localhost:4174'
const chrome = devices['Desktop Chrome']

/**
 * Two builds, two suites.
 * - `hosted`: the LeetCode-only site that GitHub Pages serves, built and previewed.
 * - `local`: the local platform on the dev server, whose tutor API reads a temporary repository
 *   with a fixed record. `local-write` holds the one test that changes that record and runs last.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { trace: 'retain-on-failure', reducedMotion: 'reduce' },
  projects: [
    { name: 'hosted', testMatch: 'hosted.spec.ts', use: { ...chrome, baseURL: HOSTED } },
    { name: 'local', testMatch: 'local.spec.ts', use: { ...chrome, baseURL: LOCAL } },
    { name: 'local-write', testMatch: 'local-write.spec.ts', dependencies: ['local'], use: { ...chrome, baseURL: LOCAL } },
  ],
  webServer: [
    {
      // Locally: build the hosted site, then preview it, so `yarn e2e` is self-contained and works
      // without yarn on PATH. In CI the job has already built it, so only the preview runs.
      command: process.env.CI
        ? 'npx vite preview --port 4173 --strictPort'
        : 'node scripts/build-hosted.mjs && npx vite preview --port 4173 --strictPort',
      url: `${HOSTED}/compscie/`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      // Never reused: the temporary repository must be fresh, and no other dev server may answer.
      command: 'node scripts/tutor/e2e-root.ts && npx vite --port 4174 --strictPort',
      url: `${LOCAL}/compscie/`,
      env: { TUTOR_ROOT: LOCAL_ROOT, TUTOR_NOW: NOW },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
