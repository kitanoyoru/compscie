import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

import { tutorPlugin } from './scripts/tutor/vite-plugin.ts'

export default defineConfig({
  base: '/compscie/',
  // The tutor API reads and writes the repository on disk: the dev server has it, unit tests do not.
  plugins: [react(), ...(process.env.VITEST ? [] : [tutorPlugin()])],
  test: {
    environment: 'jsdom',
    // Lets tests read real design tokens with `global.css?raw` (Vitest blanks CSS otherwise).
    css: { include: [/src\/styles\/global\.css/] },
    globalSetup: ['./vitest.global-setup.ts'],
    globals: true,
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
  },
})
