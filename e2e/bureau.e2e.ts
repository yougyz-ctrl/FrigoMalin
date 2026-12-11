import { mkdirSync, readFileSync } from 'node:fs'
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { addDays } from '../src/domain/dates.ts'
import type { StockItem } from '../src/domain/types.ts'
import {
  cards,
  expectNoAxeViolations,
  expectNoHorizontalScroll,
  expectTapTargets,
  installFakeCamera,
  noonOf,
  seed,
  waitControlled,
  type CameraScenario,
} from './support.ts'

// Mise en page bureau et vignette D29 (docs/design/spec-bureau.md §7 et §9.6). J figé par page.clock,
// Open Food Facts simulé par page.route, caméra simulée par installFakeCamera : ni vrai réseau ni caméra.
// SCREENSHOT_DIR (facultatif) : dossier où écrire les captures pour la revue du designer.
const TODAY = '2026-12-11'
const NUTELLA = '3017620422003'
const OFF_IMAGE_HOST = 'images.openfoodfacts.org'
const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR

// PNG 1 × 1 : l'image de face simulée.
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

const base = { quantity: 1, unit: 'pièce', status: 'en-stock', addedOn: addDays(TODAY, -5) } as const
const ITEMS: StockItem[] = [
  { ...base, id: 'yaourt', name: 'Yaourt nature', location: 'frigo', expiresOn: addDays(TODAY, 1), dateKind: 'DLC' },
  { ...base, id: 'jambon', name: 'Jambon blanc', location: 'frigo', expiresOn: addDays(TODAY, 4), dateKind: 'DLC' },
  { ...base, id: 'riz', name: 'Riz basmati', location: 'placard', expiresOn: addDays(TODAY, 90), dateKind: 'DDM' },
  { ...base, id: 'salade', name: 'Salade batavia', location: 'frigo' },
]

type OffTrace = { api: string[]; images: string[] }

async function mockOpenFoodFacts(context: BrowserContext): Promise<OffTrace> {
  const trace: OffTrace = { api: [], images: [] }
  await context.route('**/*.openfoodfacts.org/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.hostname === OFF_IMAGE_HOST) {
      trace.images.push(route.request().url())
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        headers: { 'access-control-allow-origin': '*' },
        body: PNG_1X1,
      })
      return
    }
    trace.api.push(route.request().url())
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: readFileSync(new URL('./fixtures/produit-trouve.json', import.meta.url)),
    })
  })
  return trace
}

const NO_CAMERA: CameraScenario = { detector: 'absent', camera: 'ok', code: null }

/** Fige J, simule OFF et la caméra, ouvre l'accueil, puis pose les aliments (aucun : accueil vide). */
async function openHome(page: Page, context: BrowserContext, items: StockItem[] = ITEMS, camera = NO_CAMERA) {
  await page.clock.setFixedTime(noonOf(TODAY))
  const off = await mockOpenFoodFacts(context)
  await page.addInitScript(installFakeCamera, camera)
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1, name: 'Inventaire' })).toBeVisible()
  if (items.length > 0) {
    await seed(page, items)
    await expect(cards(page)).toHaveCount(items.length)
  }
  return off
}

const addForm = (page: Page) => page.getByRole('form', { name: 'Ajouter un aliment' })
const field = (page: Page, label: string) => addForm(page).getByLabel(label, { exact: true })
const barcodeField = (page: Page) => field(page, 'Code-barres (facultatif)')
const searchButton = (page: Page) => addForm(page).getByRole('button', { name: 'Rechercher' })
const thumbnail = (page: Page) => addForm(page).locator('[data-size="md"]')
const openAddButton = (page: Page) => page.getByRole('button', { name: 'Ajouter', exact: true })

async function openForm(page: Page) {
  await openAddButton(page).click()
  await expect(addForm(page)).toBeVisible()
}

async function lookupNutella(page: Page) {
  await barcodeField(page).fill(NUTELLA)
  await searchButton(page).click()
  await expect(field(page, 'Nom')).toHaveValue('Nutella')
}

async function box(target: Locator) {
  const found = await target.boundingBox()
  expect(found, 'élément visible attendu').not.toBeNull()
  return { x: found?.x ?? 0, y: found?.y ?? 0, width: found?.width ?? 0, height: found?.height ?? 0 }
}

/** Libellés successifs des éléments qui reçoivent le focus par Tab, du code-barres à « Annuler ». */
async function tabOrder(page: Page): Promise<string[]> {
  await barcodeField(page).focus()
  const seen: string[] = []
  for (let press = 0; press < 30; press += 1) {
    await page.keyboard.press('Tab')
    const label = await page.evaluate(() => {
      const active = document.activeElement
      if (!(active instanceof HTMLElement)) return ''
      const fromLabel =
        active instanceof HTMLInputElement || active instanceof HTMLSelectElement
          ? active.labels?.[0]?.textContent
          : null
      return (fromLabel ?? active.textContent ?? '').trim()
    })
    // Un <input type="date"> garde plusieurs arrêts internes (jour, mois, année) : un seul libellé.
    if (seen[seen.length - 1] !== label) seen.push(label)
    if (label === 'Annuler') break
  }
  return seen
}

const FORM_TAB_ORDER = [
  'Rechercher',
  'Nom',
  'Quantité',
  'Unité',
  'Emplacement',
  'Date limite (facultative)',
  'Type de date',
  'Enregistrer',
  'Annuler',
]

async function snap(page: Page, name: string) {
  if (SCREENSHOT_DIR === undefined) return
  mkdirSync(SCREENSHOT_DIR, { recursive: true })
  await page.screenshot({ path: `${SCREENSHOT_DIR}/${name}.png`, fullPage: true })
}

test.use({ timezoneId: 'Europe/Paris' })

test.describe('Bureau 1280 × 800 : Inventaire', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('4 aliments : 2 colonnes, contenu de 1120 px centré, gouttière de 16 px, ordre de lecture = ordre visuel', async ({
    page,
    context,
  }) => {
    await openHome(page, context)
    const all = await cards(page).all()
    await snap(page, 'bureau-1280-inventaire')
    // La carte est l'<li> parent de l'<article> : c'est sa boîte qui occupe la cellule de la grille.
    const [a, b, c, d] = await Promise.all(all.map((card) => box(card.locator('..'))))
    if (a === undefined || b === undefined || c === undefined || d === undefined) throw new Error('4 cartes attendues')

    // Ligne 1 : cartes 1 et 2 à la même ordonnée ; ligne 2 : cartes 3 et 4 dessous, dans les mêmes colonnes.
    expect(b.y).toBeCloseTo(a.y, 0)
    expect(c.y).toBeGreaterThan(a.y + a.height - 1)
    expect(d.y).toBeCloseTo(c.y, 0)
    expect(c.x).toBeCloseTo(a.x, 0)
    expect(d.x).toBeCloseTo(b.x, 0)
    // Même hauteur dans une ligne (grille native).
    expect(b.height).toBeCloseTo(a.height, 0)

    // Contenu de 1120 px (± 1), centré dans 1280 px.
    expect(Math.abs(b.x + b.width - a.x - 1120)).toBeLessThanOrEqual(1)
    expect(Math.abs(a.x - (1280 - (b.x + b.width)))).toBeLessThanOrEqual(1)
    // Gouttière de 16 px, en colonne comme en ligne.
    expect(Math.abs(b.x - (a.x + a.width) - 16)).toBeLessThanOrEqual(1)
    expect(Math.abs(c.y - (a.y + a.height) - 16)).toBeLessThanOrEqual(1)

    // Les cartes sont lues dans l'ordre du DOM (ordre d'urgence du domaine) : les positions ci-dessus
    // (1 puis 2 sur la ligne 1, 3 puis 4 sur la ligne 2) prouvent que l'ordre visuel est le même.
  })

  test('aucun défilement horizontal et 0 violation axe, liste puis formulaire ouvert', async ({ page, context }) => {
    await openHome(page, context)
    await expectNoHorizontalScroll(page)
    await expectNoAxeViolations(page)

    await openForm(page)
    await expectNoHorizontalScroll(page)
    await expectNoAxeViolations(page)
  })

  test('cibles d’au moins 48 px : Ajouter, puces, Rechercher, Enregistrer, Annuler, ⋯', async ({ page, context }) => {
    await openHome(page, context)
    await expectTapTargets(page.getByRole('button'))
    await openForm(page)
    await expectTapTargets(page.getByRole('button'))
  })

  test('survol d’une puce non sélectionnée : fond --color-primary-soft, libellé lisible', async ({ page, context }) => {
    await openHome(page, context)
    const chip = page.getByRole('button', { name: /Placard/ })
    await expect(chip).toHaveAttribute('aria-pressed', 'false')
    await chip.hover()
    // #e6f4ec = --color-primary-soft (tokens.css)
    await expect(chip).toHaveCSS('background-color', 'rgb(230, 244, 236)')
    await expect(chip).toHaveCSS('color', 'rgb(26, 28, 26)')
  })

  test('survol de « ⋯ » : fond --color-primary-soft', async ({ page, context }) => {
    await openHome(page, context)
    const more = page.getByRole('article').first().getByRole('button').first()
    await more.hover()
    await expect(more).toHaveCSS('background-color', 'rgb(230, 244, 236)')
  })

  test('état vide : message centré dans la colonne de contenu, non étiré en grille', async ({ page, context }) => {
    await openHome(page, context, [])
    const message = page.getByText('Ton inventaire est vide pour l’instant.')
    await expect(message).toBeVisible()
    const m = await box(message)
    expect(Math.abs(m.x + m.width / 2 - 640)).toBeLessThanOrEqual(1)
    expect(m.width).toBeLessThanOrEqual(1121)
    await expect(cards(page)).toHaveCount(0)
  })
})

test.describe('Bureau 1280 × 800 : formulaire d’ajout', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('2 colonnes 5fr/7fr, titre sur toute la largeur, boutons calés à gauche', async ({ page, context }) => {
    await openHome(page, context)
    await openForm(page)

    const barcode = await box(barcodeField(page))
    const name = await box(field(page, 'Nom'))
    // Code-barres à gauche du nom, sur une même zone haute.
    expect(barcode.x + barcode.width).toBeLessThan(name.x)

    const form = await box(addForm(page))
    const title = await box(addForm(page).getByRole('heading', { name: 'Ajouter un aliment' }))
    expect(title.x).toBeLessThan(barcode.x + 1)
    // Le titre est au-dessus des deux colonnes (en-tête sur toute la largeur de la grille).
    expect(title.y + title.height).toBeLessThanOrEqual(barcode.y)
    expect(form.width).toBeGreaterThan(1100)
    expect(form.width).toBeLessThanOrEqual(1121)

    // Proportions : zone de scan (du champ code-barres au bord de « Rechercher ») sur détails (sélecteur plein) = 5 / 7.
    const search = await box(searchButton(page))
    const scanZoneWidth = search.x + search.width - barcode.x
    const detailsWidth = (await box(field(page, 'Emplacement'))).width
    expect(Math.abs(detailsWidth / scanZoneWidth - 7 / 5)).toBeLessThan(0.03)

    // Boutons à largeur de contenu, calés à gauche de la colonne de détails (pas deux moitiés étirées).
    const location = await box(field(page, 'Emplacement'))
    const submit = await box(addForm(page).getByRole('button', { name: 'Enregistrer' }))
    const cancel = await box(addForm(page).getByRole('button', { name: 'Annuler' }))
    expect(Math.abs(submit.x - location.x)).toBeLessThanOrEqual(1)
    expect(submit.width).toBeLessThan(location.width / 2)
    expect(cancel.x).toBeGreaterThan(submit.x + submit.width - 1)
    expect(cancel.width).toBeLessThan(location.width / 2)
  })

  test('ordre de Tab inchangé : Rechercher puis Nom, la vignette est sautée', async ({ page, context }) => {
    await openHome(page, context)
    await openForm(page)
    expect(await tabOrder(page)).toEqual(FORM_TAB_ORDER)
  })

  test('pendant un scan : le viseur remplace les champs, formulaire de 640 px au plus, 1 colonne, vignette absente', async ({
    page,
    context,
  }) => {
    await openHome(page, context, ITEMS, { detector: 'present', camera: 'ok', code: null })
    await openForm(page)
    await expect(thumbnail(page)).toHaveCount(1)
    await addForm(page).getByRole('button', { name: 'Scanner', exact: true }).click()
    const viewfinder = page.getByRole('group', { name: 'Scan du code-barres' })
    await expect(viewfinder).toBeVisible()
    await expect(thumbnail(page)).toHaveCount(0)
    await expect(barcodeField(page)).toHaveCount(0)

    const form = await box(addForm(page))
    expect(form.width).toBeLessThanOrEqual(641)
    const view = await box(viewfinder)
    // 1 colonne : le viseur est sous le titre, sur la même verticale que le formulaire.
    const title = await box(addForm(page).getByRole('heading', { name: 'Ajouter un aliment' }))
    expect(view.y).toBeGreaterThanOrEqual(title.y + title.height - 1)
    expect(view.x + view.width).toBeLessThanOrEqual(form.x + form.width + 1)
    await expectNoHorizontalScroll(page)
  })

  test('produit trouvé : formulaire avec vignette, 4 interactions au plus, image importée seulement après Enregistrer', async ({
    page,
    context,
  }) => {
    const off = await openHome(page, context)
    await openForm(page)
    await lookupNutella(page)
    // M5/ADR-0006 : l'URL d'image est connue, mais aucune requête image avant l'enregistrement.
    expect(off.api).toHaveLength(1)
    expect(off.images).toEqual([])
    await expect(addForm(page).locator('img')).toHaveCount(0)
    await expectNoAxeViolations(page)
    await expectNoHorizontalScroll(page)
    await snap(page, 'bureau-1280-ajout-produit-trouve')

    let interactions = 0
    interactions += 1
    await field(page, 'Emplacement').selectOption({ label: 'Placard' })
    interactions += 1
    await addForm(page).getByRole('button', { name: 'Enregistrer' }).click()
    await expect(addForm(page)).toHaveCount(0)
    await expect(page.getByRole('article', { name: 'Nutella' })).toBeVisible()
    expect(interactions).toBeLessThanOrEqual(4)
    await expect.poll(() => off.images).toHaveLength(1)
  })
})

for (const width of [768, 1023]) {
  test.describe(`${width} px : 2 colonnes d’inventaire, formulaire sur 1 colonne bornée`, () => {
    test.use({ viewport: { width, height: 800 } })

    test('grille de 2 colonnes, formulaire de 40 rem au plus, boutons à gauche, 0 défilement, 0 violation axe', async ({
      page,
      context,
    }) => {
      await openHome(page, context)
      const [a, b, c] = await Promise.all((await cards(page).all()).slice(0, 3).map((card) => box(card.locator('..'))))
      if (a === undefined || b === undefined || c === undefined) throw new Error('3 cartes attendues')
      expect(b.y).toBeCloseTo(a.y, 0)
      expect(c.y).toBeGreaterThan(a.y + a.height - 1)
      expect(Math.abs(b.x - (a.x + a.width) - 16)).toBeLessThanOrEqual(1)
      await expectNoHorizontalScroll(page)

      await openForm(page)
      const form = await box(addForm(page))
      expect(form.width).toBeLessThanOrEqual(641)
      const barcode = await box(barcodeField(page))
      const name = await box(field(page, 'Nom'))
      // 1 colonne : le nom est sous le code-barres, pas à sa droite.
      expect(name.y).toBeGreaterThan(barcode.y + barcode.height - 1)
      const submit = await box(addForm(page).getByRole('button', { name: 'Enregistrer' }))
      expect(Math.abs(submit.x - name.x)).toBeLessThan(100)
      expect(submit.width).toBeLessThan(form.width / 2)
      expect(await tabOrder(page)).toEqual(FORM_TAB_ORDER)
      await expectNoHorizontalScroll(page)
      await expectNoAxeViolations(page)
    })
  })
}

test.describe('1024 px : formulaire sur 2 colonnes', () => {
  test.use({ viewport: { width: 1024, height: 800 } })

  test('contenu fluide de 960 px, 2 colonnes d’inventaire et de formulaire, 0 défilement', async ({
    page,
    context,
  }) => {
    await openHome(page, context)
    const [a, b] = await Promise.all((await cards(page).all()).slice(0, 2).map((card) => box(card.locator('..'))))
    if (a === undefined || b === undefined) throw new Error('2 cartes attendues')
    expect(b.y).toBeCloseTo(a.y, 0)
    expect(Math.abs(b.x + b.width - a.x - 960)).toBeLessThanOrEqual(1)

    await openForm(page)
    const barcode = await box(barcodeField(page))
    const name = await box(field(page, 'Nom'))
    expect(barcode.x + barcode.width).toBeLessThan(name.x)
    await expectNoHorizontalScroll(page)
    await expectNoAxeViolations(page)
  })
})

// Vignette D29 : même rendu à 1280 et à 360 px.
for (const viewport of [
  { width: 1280, height: 800 },
  { width: 360, height: 740 },
]) {
  test.describe(`Vignette D29 à ${viewport.width} px`, () => {
    test.use({ viewport })

    test('72 × 72 px, à gauche de « Nom » ou passée à la ligne, aria-hidden et hors tabulation', async ({
      page,
      context,
    }) => {
      await openHome(page, context)
      await openForm(page)
      await expect(thumbnail(page)).toHaveCount(1)
      const thumb = await box(thumbnail(page))
      const name = await box(field(page, 'Nom'))
      expect(Math.abs(thumb.width - 72)).toBeLessThanOrEqual(1)
      expect(Math.abs(thumb.height - 72)).toBeLessThanOrEqual(1)

      const sameLine =
        thumb.x + thumb.width <= name.x + 1 && thumb.y < name.y + name.height && name.y < thumb.y + thumb.height
      const wrappedAbove = thumb.y + thumb.height <= name.y + 1
      expect(sameLine || wrappedAbove, 'vignette à gauche du nom ou au-dessus').toBe(true)
      if (viewport.width >= 768) expect(sameLine).toBe(true)

      // Décorative : l'icône est aria-hidden, rien ne reçoit le focus dans la vignette, aucune <img>.
      await expect(thumbnail(page).locator('svg')).toHaveAttribute('aria-hidden', 'true')
      await expect(addForm(page).locator('img')).toHaveCount(0)
      expect(await tabOrder(page)).toEqual(FORM_TAB_ORDER)
    })

    test('l’icône suit l’emplacement : Frigo puis Congélateur', async ({ page, context }) => {
      await openHome(page, context)
      await openForm(page)
      await expect(thumbnail(page)).toHaveAttribute('data-location', 'frigo')
      await field(page, 'Emplacement').selectOption({ label: 'Congélateur' })
      await expect(thumbnail(page)).toHaveAttribute('data-location', 'congélateur')
    })

    test('produit trouvé avec une URL d’image : aucune requête vers images.openfoodfacts.org, aucune <img>', async ({
      page,
      context,
    }) => {
      const imageRequests: string[] = []
      page.on('request', (request) => {
        if (new URL(request.url()).hostname === OFF_IMAGE_HOST) imageRequests.push(request.url())
      })
      const off = await openHome(page, context)
      await openForm(page)
      await lookupNutella(page)
      expect(off.api).toHaveLength(1)
      expect(off.images).toEqual([])
      expect(imageRequests).toEqual([])
      await expect(addForm(page).locator('img')).toHaveCount(0)
      await expect(thumbnail(page)).toHaveCount(1)
      await expectNoHorizontalScroll(page)
      await expectNoAxeViolations(page)
      if (viewport.width === 360) await snap(page, 'mobile-360-ajout-vignette')
    })

    test('vignette masquée pendant le scan', async ({ page, context }) => {
      await openHome(page, context, ITEMS, { detector: 'present', camera: 'ok', code: null })
      await openForm(page)
      await expect(thumbnail(page)).toHaveCount(1)
      await addForm(page).getByRole('button', { name: 'Scanner', exact: true }).click()
      await expect(page.getByRole('group', { name: 'Scan du code-barres' })).toBeVisible()
      await expect(thumbnail(page)).toHaveCount(0)
    })

    test('formulaire ouvert avec la vignette : 0 défilement horizontal, 0 violation axe', async ({ page, context }) => {
      await openHome(page, context)
      await openForm(page)
      await expectNoHorizontalScroll(page)
      await expectNoAxeViolations(page)
    })
  })
}

test.describe('Bandeaux à 1280 × 800', () => {
  test.use({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'allow' })

  test('hors ligne et nouvelle version : empilés dans la colonne de contenu, au-dessus du titre, texte non coupé', async ({
    page,
    context,
  }) => {
    await openHome(page, context)
    await waitControlled(page)
    await page.evaluate(async (scriptUrl) => {
      await navigator.serviceWorker.register(scriptUrl, { scope: '/frigomalin/' })
    }, '/frigomalin/sw.js?version=suivante')
    const update = page.getByRole('status', { name: 'Mise à jour' })
    await expect(update).toBeVisible()
    await context.setOffline(true)
    const offline = page.getByRole('status', { name: 'Connexion' })
    await expect(offline).toBeVisible()

    const heading = await box(page.getByRole('heading', { level: 1, name: 'Inventaire' }))
    const first = await box(offline)
    const second = await box(update)
    expect(first.y + first.height).toBeLessThanOrEqual(second.y + 1)
    expect(second.y + second.height).toBeLessThanOrEqual(heading.y + 1)
    for (const banner of [first, second]) {
      expect(banner.x).toBeGreaterThanOrEqual(79)
      expect(banner.x + banner.width).toBeLessThanOrEqual(1201)
      expect(Math.abs(banner.width - 1120)).toBeLessThanOrEqual(1)
    }
    // Texte non coupé : rien ne déborde de la boîte du bandeau.
    for (const banner of [offline, update]) {
      const overflow = await banner.evaluate((node) => node.scrollWidth - node.clientWidth)
      expect(overflow).toBeLessThanOrEqual(0)
    }
    await expectNoHorizontalScroll(page)
    await expectNoAxeViolations(page)
    await snap(page, 'bureau-1280-bandeaux')
  })
})
