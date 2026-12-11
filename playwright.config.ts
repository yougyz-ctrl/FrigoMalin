import { defineConfig } from '@playwright/test'

const PORT = 4173
const BASE_URL = `http://localhost:${PORT}/frigomalin/`

// Parcours e2e à 360 × 740 (docs/mvp.md l.37). Suffixe *.e2e.ts : Vitest ne ramasse pas ces fichiers.
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  use: {
    browserName: 'chromium',
    baseURL: BASE_URL,
    viewport: { width: 360, height: 740 },
  },
  webServer: {
    // En CI, le workflow a déjà construit dist (avec 404.html) : on teste exactement ce qui sera publié (ADR-0010).
    command: process.env.CI
      ? `npm run preview -- --port ${PORT} --strictPort`
      : `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
  },
})
