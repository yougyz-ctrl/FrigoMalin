import { readFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { addDays } from '../src/domain/dates.ts'
import type { StockItem } from '../src/domain/types.ts'
import {
  cards,
  expectNoAxeViolations,
  expectNoHorizontalScroll,
  expectTapTargets,
  noonOf,
  seed,
  trackForeignRequests,
  waitControlled,
} from './support.ts'

// Socle local-first (docs/mvp.md M5, ADR-0003) et bandeaux S5 (docs/design/spec-bannieres-pwa.md),
// sur le build de production servi sous /frigomalin/, à 360 × 740. Open Food Facts est simulé par
// route : ni vrai réseau ni caméra.
const TODAY = '2026-12-11'
const OFF_API_HOST = 'world.openfoodfacts.org'
const OFF_IMAGE_HOST = 'images.openfoodfacts.org'
const NUTELLA = '3017620422003'
const OFF_FIELDS = 'product_name,product_name_fr,image_front_small_url'
// PNG 1 × 1 : l'image de face simulée.
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function pngChunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  let crc = 0xffffffff
  for (const byte of body) crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8)
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const checksum = Buffer.alloc(4)
  checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0)
  return Buffer.concat([length, body, checksum])
}

/** PNG RVB en dégradé, largeur × hauteur choisies : une vraie image à réduire (le 1 × 1 ne l'est pas). */
function gradientPng(width: number, height: number): Buffer {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 2, 0, 0, 0], 8)
  const rows = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const start = y * (width * 3 + 1) + 1
    for (let x = 0; x < width; x += 1) {
      rows[start + x * 3] = Math.floor((x * 255) / width)
      rows[start + x * 3 + 1] = Math.floor((y * 255) / height)
      rows[start + x * 3 + 2] = 128
    }
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(rows)),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

const base = { quantity: 1, unit: 'pièce', status: 'en-stock', addedOn: addDays(TODAY, -5) } as const
// 2 aliments déjà enregistrés ; le 3e est ajouté par le scan (Nutella).
const SEEDED: StockItem[] = [
  { ...base, id: 'jambon', name: 'Jambon blanc', location: 'frigo', expiresOn: addDays(TODAY, 4), dateKind: 'DLC' },
  { ...base, id: 'salade', name: 'Salade batavia', location: 'frigo' },
]

type OffTrace = { api: string[]; images: string[]; problems: string[] }

/** Simule les deux hôtes Open Food Facts, vérifie ADR-0006 (GET, `fields` seul, ni Referer ni cookie). */
async function mockOpenFoodFacts(
  context: BrowserContext,
  imageStatus: 200 | 404,
  image: Buffer = PNG_1X1,
): Promise<OffTrace> {
  const trace: OffTrace = { api: [], images: [], problems: [] }
  await context.route('**/*.openfoodfacts.org/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() !== 'GET') trace.problems.push(`méthode ${request.method()} : ${request.url()}`)
    if ((await request.headerValue('referer')) !== null) trace.problems.push(`Referer : ${request.url()}`)
    if ((await request.headerValue('cookie')) !== null) trace.problems.push(`cookie : ${request.url()}`)
    if (url.hostname === OFF_API_HOST && url.pathname === `/api/v2/product/${NUTELLA}`) {
      trace.api.push(request.url())
      if ([...url.searchParams.keys()].join() !== 'fields' || url.searchParams.get('fields') !== OFF_FIELDS) {
        trace.problems.push(`paramètres autres que fields= : ${request.url()}`)
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: readFileSync(new URL('./fixtures/produit-trouve.json', import.meta.url)),
      })
      return
    }
    if (url.hostname === OFF_IMAGE_HOST && url.pathname.startsWith('/images/products/')) {
      trace.images.push(request.url())
      await route.fulfill({
        status: imageStatus,
        contentType: 'image/png',
        headers: { 'access-control-allow-origin': '*' },
        body: imageStatus === 200 ? image : '',
      })
      return
    }
    trace.problems.push(`requête non prévue : ${request.url()}`)
    await route.abort()
  })
  return trace
}

const addForm = (page: Page) => page.getByRole('form', { name: 'Ajouter un aliment' })

/** Recherche du code-barres Nutella puis enregistrement (même client Open Food Facts que le scan). */
async function addNutellaByLookup(page: Page) {
  // Pas de BarcodeDetector : la saisie du code passe par le même client Open Food Facts que le scan.
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await addForm(page).getByLabel('Code-barres (facultatif)', { exact: true }).fill(NUTELLA)
  await addForm(page).getByRole('button', { name: 'Rechercher' }).click()
  await expect(addForm(page).getByLabel('Nom', { exact: true })).toHaveValue('Nutella')
  await addForm(page).getByLabel('Emplacement', { exact: true }).selectOption({ label: 'Placard' })
  await addForm(page).getByRole('button', { name: 'Enregistrer' }).click()
  await expect(addForm(page)).toHaveCount(0)
}

async function openHome(page: Page) {
  await page.goto('./')
  await expect(page.getByText('Ton inventaire est vide pour l’instant.')).toBeVisible()
}

test.use({ timezoneId: 'Europe/Paris', serviceWorkers: 'allow' })

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(noonOf(TODAY))
  // Pas de BarcodeDetector : le bouton « Scanner » est absent, la caméra n'est jamais sollicitée.
  await page.addInitScript(() => Reflect.deleteProperty(window, 'BarcodeDetector'))
})

test.describe('M5 : local-first, installable, hors ligne', () => {
  test('3 aliments dont 1 scanné avec photo : service worker, manifeste, rechargement hors ligne, 0 tiers hors OFF', async ({
    page,
    context,
    baseURL,
  }) => {
    const foreign = trackForeignRequests(page, new URL(baseURL ?? '').origin)
    const off = await mockOpenFoodFacts(context, 200)

    await openHome(page)
    // 0 requête tierce à l'affichage.
    expect(foreign).toEqual([])

    // Manifeste lié et valide.
    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
    expect(manifestHref).not.toBeNull()
    const manifestResponse = await page.request.get(new URL(manifestHref ?? '', page.url()).href)
    expect(manifestResponse.ok()).toBe(true)
    const manifest: unknown = await manifestResponse.json()
    expect(manifest).toMatchObject({
      name: 'FrigoMalin',
      display: 'standalone',
      start_url: '/frigomalin/',
      scope: '/frigomalin/',
      icons: expect.arrayContaining([
        expect.objectContaining({ sizes: '192x192', type: 'image/png' }),
        expect.objectContaining({ sizes: '512x512', type: 'image/png' }),
        expect.objectContaining({ purpose: 'maskable' }),
      ]),
    })

    await seed(page, SEEDED)
    await addNutellaByLookup(page)
    await expect(cards(page)).toHaveCount(3)

    // ADR-0006 : au plus 1 requête API et 1 image par scan, 0 Referer ni cookie, 2 hôtes OFF seulement.
    expect(off.problems).toEqual([])
    expect(off.api.length).toBeLessThanOrEqual(1)
    expect(off.images.length).toBeLessThanOrEqual(1)
    expect(off.api.length + off.images.length).toBeLessThanOrEqual(2)
    const others = foreign.filter((url) => ![OFF_API_HOST, OFF_IMAGE_HOST].includes(new URL(url).hostname))
    expect(others).toEqual([])

    // Rechargement en ligne : 0 requête tierce à l'affichage.
    await waitControlled(page)
    const foreignBefore = foreign.length
    await page.reload()
    await expect(cards(page)).toHaveCount(3)
    expect(foreign).toHaveLength(foreignBefore)

    // Hors ligne : document servi par le service worker (ADR-0003), 3 aliments et la photo.
    await context.setOffline(true)
    const response = await page.reload()
    expect(response?.fromServiceWorker()).toBe(true)
    await expect(cards(page)).toHaveCount(3)
    await expect(page.getByRole('article', { name: 'Nutella' })).toBeVisible()
    expect(foreign).toHaveLength(foreignBefore)
  })

  test('photo scannée : 1 image demandée au scan, puis affichée en blob: hors ligne', async ({ page, context }) => {
    const off = await mockOpenFoodFacts(context, 200)
    await openHome(page)
    await addNutellaByLookup(page)
    // ADR-0006 : l'image est lue au scan, stockée en base, affichée par une URL blob:.
    await expect.poll(() => off.images).toHaveLength(1)
    const photo = page.getByRole('article', { name: 'Nutella' }).locator('img')
    await expect(photo).toHaveAttribute('src', /^blob:/)

    await waitControlled(page)
    await context.setOffline(true)
    await page.reload()
    await expect(photo).toHaveAttribute('src', /^blob:/)
    expect(off.images).toHaveLength(1)
  })

  test('vraie réduction : image de 800 × 400 réduite à 240 px au plus, en blob: valide', async ({ page, context }) => {
    const off = await mockOpenFoodFacts(context, 200, gradientPng(800, 400))
    await openHome(page)
    await addNutellaByLookup(page)
    await expect.poll(() => off.images).toHaveLength(1)
    const photo = page.getByRole('article', { name: 'Nutella' }).locator('img')
    await expect(photo).toHaveAttribute('src', /^blob:/)

    const size = await photo.evaluate(async (img) => {
      if (!(img instanceof HTMLImageElement)) return { width: 0, height: 0, type: '' }
      await img.decode()
      const blob = await (await fetch(img.src)).blob()
      return { width: img.naturalWidth, height: img.naturalHeight, type: blob.type }
    })
    expect(size.width).toBeGreaterThan(0)
    expect(size.height).toBeGreaterThan(0)
    expect(Math.max(size.width, size.height)).toBeLessThanOrEqual(240)
    // Réduit, pas recopié : l'original faisait 800 px, et le ratio 2:1 est conservé.
    expect(Math.max(size.width, size.height)).toBe(240)
    expect(size.width).toBe(2 * size.height)
    expect(size.type).toBe('image/jpeg')
  })

  test('requêtes image : sans Referer ni cookie, et aucune requête image au rechargement ni à l’affichage', async ({
    page,
    context,
  }) => {
    const imageRequests: string[] = []
    page.on('request', (request) => {
      if (request.resourceType() === 'image') imageRequests.push(request.url())
    })
    const off = await mockOpenFoodFacts(context, 200)
    await openHome(page)
    expect(off.images).toEqual([])
    await addNutellaByLookup(page)
    await expect.poll(() => off.images).toHaveLength(1)
    await expect(page.getByRole('article', { name: 'Nutella' }).locator('img')).toHaveAttribute('src', /^blob:/)
    expect(off.problems).toEqual([])

    // Au rechargement, la photo vient de la base : ni image ni API redemandée.
    const apiBefore = off.api.length
    await page.reload()
    await expect(page.getByRole('article', { name: 'Nutella' }).locator('img')).toHaveAttribute('src', /^blob:/)
    expect(off.images).toHaveLength(1)
    expect(off.api).toHaveLength(apiBefore)
    // Aucune requête réseau de type image : l'<img> lit une URL blob:, jamais l'hôte distant.
    expect(imageRequests.filter((url) => !url.startsWith('blob:') && !url.startsWith('data:'))).toEqual([])
  })

  test('code-barres modifié après la recherche : la photo du produit trouvé n’est pas associée à un autre code', async ({
    page,
    context,
  }) => {
    const off = await mockOpenFoodFacts(context, 200)
    await openHome(page)
    await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
    await addForm(page).getByLabel('Code-barres (facultatif)', { exact: true }).fill(NUTELLA)
    await addForm(page).getByRole('button', { name: 'Rechercher' }).click()
    await expect(addForm(page).getByLabel('Nom', { exact: true })).toHaveValue('Nutella')

    // L'utilisateur corrige le code vers un autre produit (clé valide) avant d'enregistrer.
    await addForm(page).getByLabel('Code-barres (facultatif)', { exact: true }).fill('4006381333931')
    await addForm(page).getByRole('button', { name: 'Enregistrer' }).click()
    await expect(addForm(page)).toHaveCount(0)
    await expect(cards(page)).toHaveCount(1)

    // Attendu (ADR-0006, M1) : aucune photo, et aucune image importée pour un autre produit.
    await page.reload()
    await expect(cards(page)).toHaveCount(1)
    await expect(cards(page).first().locator('img')).toHaveCount(0)
    expect(off.images).toEqual([])
  })

  test('image en 404 : l’aliment est ajouté avec la vignette de repli', async ({ page, context }) => {
    const off = await mockOpenFoodFacts(context, 404)
    await openHome(page)
    await addNutellaByLookup(page)

    await expect(cards(page)).toHaveCount(1)
    await expect(page.getByRole('article', { name: 'Nutella' })).toBeVisible()
    await expect(page.getByRole('article', { name: 'Nutella' }).locator('img')).toHaveCount(0)
    expect(off.problems).toEqual([])
    // L'image a bien été demandée (et a répondu 404) : le repli n'est pas dû à l'absence de requête.
    await expect.poll(() => off.images).toHaveLength(1)
  })
})

test.describe('Précache du service worker (ADR-0003, ADR-0006)', () => {
  test('contient la coque, le favicon, le manifeste et l’icône 192, sans 512, maskable ni .map', async ({
    request,
  }) => {
    const sw = await (await request.get('./sw.js')).text()
    const list = /precacheAndRoute\(\[(.*?)\]/s.exec(sw)?.[1] ?? ''
    const urls = [...list.matchAll(/url:"([^"]+)"/g)].map((match) => match[1])
    expect(urls.length).toBeGreaterThan(0)

    expect(urls).toContain('index.html')
    expect(urls.some((url) => /^assets\/.+\.js$/.test(url))).toBe(true)
    expect(urls.some((url) => /^assets\/.+\.css$/.test(url))).toBe(true)
    expect(urls).toContain('favicon.svg')
    expect(urls).toContain('manifest.webmanifest')
    expect(urls).toContain('pwa-192x192.png')

    expect(urls).not.toContain('pwa-512x512.png')
    expect(urls).not.toContain('maskable-512x512.png')
    expect(urls.filter((url) => url.endsWith('.map'))).toEqual([])
  })

  test('aucun runtimeCaching vers un tiers ; navigateFallback sur /frigomalin/index.html', async ({ request }) => {
    const sw = await (await request.get('./sw.js')).text()
    const workboxFile = /\["\.\/(workbox-[^"]+)"\]/.exec(sw)?.[1]
    expect(workboxFile).toBeDefined()
    const workbox = await (await request.get(`./${workboxFile}.js`)).text()

    expect(sw.toLowerCase()).not.toContain('openfoodfacts')
    expect(workbox.toLowerCase()).not.toContain('openfoodfacts')
    // Seule route enregistrée : la navigation vers index.html. Aucune route d'exécution (fetch tiers).
    expect(sw.match(/registerRoute\(/g)).toHaveLength(1)
    expect(sw).toContain('NavigationRoute(e.createHandlerBoundToURL("/frigomalin/index.html"))')
    expect(sw).not.toMatch(/https?:\/\//)
  })
})

const offlineBanner = (page: Page) => page.getByRole('status', { name: 'Connexion' })
const updateBanner = (page: Page) => page.getByRole('status', { name: 'Mise à jour' })

/**
 * Simule la publication d'une nouvelle version : Playwright n'intercepte pas la requête de mise à
 * jour du script du service worker, donc on enregistre le même sw.js sous une autre URL. Le
 * navigateur installe un second worker, qui attend la confirmation (registerType 'prompt').
 */
async function publishNewVersion(page: Page) {
  await page.evaluate(async (scriptUrl) => {
    await navigator.serviceWorker.register(scriptUrl, { scope: '/frigomalin/' })
  }, '/frigomalin/sw.js?version=suivante')
}

test.describe('Bandeaux d’état (S5) à 360 × 740', () => {
  test('hors ligne : bandeau avec texte et icône, sans fermeture ; « Saisir à la main » ouvre le formulaire ; retour du réseau', async ({
    page,
    context,
  }) => {
    await openHome(page)
    await expect(offlineBanner(page)).toHaveCount(0)

    await context.setOffline(true)
    const banner = offlineBanner(page)
    await expect(banner).toBeVisible()
    await expect(banner.getByText('Tu es hors ligne')).toBeVisible()
    await expect(banner.getByText('Ton inventaire reste disponible', { exact: false })).toBeVisible()
    await expect(banner.locator('svg')).toBeVisible()
    await expect(banner.getByRole('button')).toHaveCount(1)
    await expect(banner.getByRole('button', { name: /fermer/i })).toHaveCount(0)
    await expectNoHorizontalScroll(page)

    await banner.getByRole('button', { name: 'Saisir à la main' }).click()
    await expect(addForm(page)).toBeVisible()

    await context.setOffline(false)
    await expect(offlineBanner(page)).toHaveCount(0)
  })

  test('nouvelle version : « Plus tard » masque le bandeau et rend le focus au titre', async ({ page }) => {
    await openHome(page)
    await waitControlled(page)
    await expect(updateBanner(page)).toHaveCount(0)

    await publishNewVersion(page)
    const banner = updateBanner(page)
    await expect(banner).toBeVisible()
    await expect(banner.getByText('Nouvelle version disponible')).toBeVisible()
    await expect(banner.getByText('Mets à jour pour profiter des dernières améliorations.')).toBeVisible()
    await expect(banner.getByRole('button', { name: 'Mettre à jour' })).toBeVisible()
    await expectNoHorizontalScroll(page)

    await banner.getByRole('button', { name: 'Plus tard' }).click()
    await expect(updateBanner(page)).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1, name: 'Inventaire' })).toBeFocused()
  })

  test('nouvelle version : « Mettre à jour » active la nouvelle version et recharge l’application', async ({
    page,
  }) => {
    await openHome(page)
    await waitControlled(page)
    await publishNewVersion(page)
    await expect(updateBanner(page)).toBeVisible()

    const reloaded = page.waitForEvent('load')
    await updateBanner(page).getByRole('button', { name: 'Mettre à jour' }).click()
    await reloaded
    await expect(page.getByRole('heading', { level: 1, name: 'Inventaire' })).toBeVisible()
    await expect(updateBanner(page)).toHaveCount(0)
  })

  test('les deux bandeaux ensemble : 0 violation axe WCAG 2 AA, 0 px de défilement horizontal, contenu visible', async ({
    page,
    context,
  }) => {
    await openHome(page)
    await waitControlled(page)
    await publishNewVersion(page)
    await expect(updateBanner(page)).toBeVisible()
    await context.setOffline(true)
    await expect(offlineBanner(page)).toBeVisible()

    // Hors ligne avant Nouvelle version dans l'ordre du DOM.
    const boxes = [await offlineBanner(page).boundingBox(), await updateBanner(page).boundingBox()]
    expect(boxes[0]?.y ?? Infinity).toBeLessThan(boxes[1]?.y ?? 0)

    await expectNoAxeViolations(page)
    await expectNoHorizontalScroll(page)
    await expectTapTargets(page.getByRole('status').getByRole('button'))
    // Le titre et le bouton « Ajouter » restent visibles sous les bandeaux, dans l'écran de 740 px.
    for (const target of [
      page.getByRole('heading', { level: 1, name: 'Inventaire' }),
      page.getByRole('button', { name: 'Ajouter', exact: true }),
    ]) {
      await expect(target).toBeInViewport()
    }
  })
})
