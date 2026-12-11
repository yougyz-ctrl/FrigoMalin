// Régénère les icônes de l'application (docs/design/spec-bannieres-pwa.md §6) : public/favicon.svg et trois PNG.
// Script manuel, hors build : les PNG sont versionnés. Rasterisation par Chromium de Playwright (déjà installé).
// Usage : node scripts/generate-icons.mjs
import { writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const BOLT =
  'M25.946 44.938c-.664.845-2.021.375-2.021-.698V33.937a2.26 2.26 0 0 0-2.262-2.262H10.287c-.92 0-1.456-1.04-.92-1.788l7.48-10.471c1.07-1.497 0-3.578-1.842-3.578H1.237c-.92 0-1.456-1.04-.92-1.788L10.013.474c.214-.297.556-.474.92-.474h28.894c.92 0 1.456 1.04.92 1.788l-7.48 10.471c-1.07 1.498 0 3.579 1.842 3.579h11.377c.943 0 1.473 1.088.89 1.83L25.947 44.94z'

const svg = (rect, transform) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">\n  ${rect}\n  <path fill="#FFFFFF" transform="${transform}" d="${BOLT}"/>\n</svg>\n`

const normal = svg('<rect width="512" height="512" rx="113" fill="#1B6B4A"/>', 'translate(97.6 105.4) scale(6.6)')
const maskable = svg('<rect width="512" height="512" fill="#1B6B4A"/>', 'translate(121.6 127.2) scale(5.6)')

writeFileSync('public/favicon.svg', normal)

const browser = await chromium.launch()
try {
  for (const [file, source, size] of [
    ['public/pwa-192x192.png', normal, 192],
    ['public/pwa-512x512.png', normal, 512],
    ['public/maskable-512x512.png', maskable, 512],
  ]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } })
    await page.setContent(
      `<body style="margin:0;background:transparent"><img width="${size}" height="${size}" src="data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}"></body>`,
    )
    writeFileSync(file, await page.screenshot({ omitBackground: true }))
    await page.close()
  }
} finally {
  await browser.close()
}
