import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { sitePlugin } from './scripts/site.ts'

export default defineConfig({
  base: '/pizza-per-inch/',
  plugins: [react(), sitePlugin()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // The app picks its starting currency from the device's time zone, so the tests must not depend
    // on where the machine is: in Manila the app would start on PHP and the tests that expect
    // dollars would fail. UTC belongs to no region, so the browser's language decides, as in CI.
    env: { TZ: 'UTC' },
    css: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // main.tsx only starts the app, and is exempt from tests (see docs/conventions.md).
      exclude: ['**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx'],
      reporter: ['text-summary', 'html', 'json-summary'],
      // A little below what the tests reach today, so a drop is caught without small changes
      // failing the build. Raise them when coverage rises.
      thresholds: { lines: 95, statements: 95, functions: 95, branches: 90 },
    },
  },
})
