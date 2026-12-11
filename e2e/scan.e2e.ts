import { readFileSync } from 'node:fs'
import { expect, test, type Page, type Route } from '@playwright/test'
import { addDays } from '../src/domain/dates.ts'
import {
  cards,
  expectNoAxeViolations,
  expectNoHorizontalScroll,
  noonOf,
  trackForeignRequests,
} from './support.ts'

// Ajout par scan et ses replis (docs/mvp.md M1, ADR-0007 critère de validation), J figé par
// page.clock (ADR-0005, D1), à 360 × 740. La caméra est simulée par addInitScript sur les API du
// navigateur (ADR-0007 §9) : c'est le vrai adaptateur de production qui tourne, sans code de test
// dans le build. Open Food Facts est simulé par page.route avec les fixtures réelles du skill.
const TODAY = '2026-12-11'

const OFF_API_HOST = 'world.openfoodfacts.org'
const OFF_IMAGE_HOST = 'images.openfoodfacts.org'
// ADR-0006 §1 : `fields` est le seul paramètre, avec ces trois champs.
const OFF_FIELDS = 'product_name,product_name_fr,image_front_small_url'

const NUTELLA = '3017620422003'
const POMMES = '4006381333931'
const UNKNOWN = '3760000000017'
const BAD_KEY = '3017620422004'

/** Fixture servie pour chaque code, avec son statut HTTP réel (fixtures/CAPTURE.md du skill). */
const OFF_FIXTURES: Record<string, { file: string; status: number }> = {
  [NUTELLA]: { file: 'produit-trouve.json', status: 200 },
  [POMMES]: { file: 'produit-sans-nom-fr.json', status: 200 },
  [UNKNOWN]: { file: 'produit-inconnu.json', status: 404 },
}

// Messages exacts de src/ui/barcodeLookup.ts (ADR-0007 §7).
const MSG_REFUSED = 'Accès à la caméra refusé : saisis le code-barres ou le nom.'
const MSG_UNKNOWN = 'Produit inconnu d’Open Food Facts : saisis son nom. Le code-barres est conservé.'
const MSG_UNAVAILABLE = 'Recherche impossible pour l’instant (réseau ?) : saisis le nom. Le code-barres est conservé.'
const MSG_BAD_KEY = 'Ce code-barres n’est pas reconnu : vérifie les 8, 12 ou 13 chiffres sous les barres.'
const found = (name: string) => `Produit trouvé : ${name}. Choisis l’emplacement et la date, puis enregistre.`

// --- Simulation de la caméra (ADR-0007 §9) ---------------------------------------------------

/** Ce que le faux navigateur expose au test : appels à getUserMedia et stop() reçus par piste. */
type ScanProbe = { getUserMediaCalls: number; tracks: MediaStreamTrack[]; stops: number[] }

declare global {
  interface Window {
    __scanProbe?: ScanProbe
  }
}

type CameraScenario = {
  /** absent : navigateur sans BarcodeDetector (iOS, Firefox). */
  detector: 'present' | 'absent'
  /** refusee : getUserMedia rejette avec NotAllowedError. */
  camera: 'ok' | 'refusee'
  /** Code renvoyé par detect() ; null : rien n'est jamais détecté (viseur qui reste ouvert). */
  code: string | null
}

/**
 * Exécuté dans la page avant tout script de l'application : sérialisé par Playwright, il ne doit
 * rien référencer hors de son corps.
 */
function installFakeCamera(scenario: CameraScenario) {
  const probe: ScanProbe = { getUserMediaCalls: 0, tracks: [], stops: [] }
  window.__scanProbe = probe

  if (scenario.detector === 'absent') {
    Reflect.deleteProperty(window, 'BarcodeDetector')
  } else {
    class FakeBarcodeDetector {
      static async getSupportedFormats() {
        return ['ean_13', 'ean_8', 'upc_a', 'upc_e']
      }
      async detect() {
        return scenario.code === null ? [] : [{ rawValue: scenario.code, format: 'ean_13' }]
      }
    }
    Object.defineProperty(window, 'BarcodeDetector', { value: FakeBarcodeDetector, configurable: true, writable: true })
  }

  async function getUserMedia(): Promise<MediaStream> {
    probe.getUserMediaCalls += 1
    if (scenario.camera === 'refusee') throw new DOMException('Permission refusée', 'NotAllowedError')
    // Vrai flux pour <video> : un canvas repeint en continu, pour que requestVideoFrameCallback se déclenche.
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 48
    const context = canvas.getContext('2d')
    let frame = 0
    const paint = () => {
      if (context === null) return
      frame += 1
      context.fillStyle = frame % 2 === 0 ? '#202020' : '#e0e0e0'
      context.fillRect(0, 0, canvas.width, canvas.height)
    }
    paint()
    const timer = setInterval(paint, 50)
    const stream = canvas.captureStream(20)
    for (const track of stream.getTracks()) {
      const index = probe.stops.push(0) - 1
      probe.tracks.push(track)
      const stop = track.stop.bind(track)
      track.stop = () => {
        probe.stops[index] += 1
        stop()
        if (probe.tracks.every((t) => t.readyState === 'ended')) clearInterval(timer)
      }
    }
    return stream
  }

  Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: getUserMedia, configurable: true })
}

/** État de la fausse caméra, lu dans la page. */
function cameraState(page: Page) {
  return page.evaluate(() => {
    const probe = window.__scanProbe
    return {
      getUserMediaCalls: probe?.getUserMediaCalls ?? -1,
      stops: probe?.stops ?? [],
      live: probe?.tracks.filter((track) => track.readyState === 'live').length ?? -1,
    }
  })
}

// --- Simulation d'Open Food Facts --------------------------------------------------------------

const fixtureBody = (file: string) => readFileSync(new URL(`./fixtures/${file}`, import.meta.url))

/** Écart de la requête avec l'ADR-0006 §1, ou null si elle est conforme. */
async function requestProblem(route: Route): Promise<string | null> {
  const request = route.request()
  const url = new URL(request.url())
  const code = /^\/api\/v2\/product\/(\d+)$/.exec(url.pathname)?.[1]
  if (url.hostname !== OFF_API_HOST || code === undefined) return `requête non prévue : ${request.url()}`
  if (request.method() !== 'GET') return `méthode ${request.method()} : ${request.url()}`
  if ([...url.searchParams.keys()].join() !== 'fields' || url.searchParams.get('fields') !== OFF_FIELDS) {
    return `paramètres autres que fields= : ${request.url()}`
  }
  if ((await request.headerValue('referer')) !== null) return `en-tête Referer envoyé : ${request.url()}`
  if ((await request.headerValue('cookie')) !== null) return `cookie envoyé : ${request.url()}`
  if (OFF_FIXTURES[code] === undefined) return `code sans fixture : ${code}`
  return null
}

// --- Écran d'ajout -------------------------------------------------------------------------------

const addForm = (page: Page) => page.getByRole('form', { name: 'Ajouter un aliment' })
const field = (page: Page, label: string) => addForm(page).getByLabel(label, { exact: true })
const statusRegion = (page: Page) => addForm(page).getByRole('status')
const scanButton = (page: Page) => addForm(page).getByRole('button', { name: 'Scanner', exact: true })
const viewfinder = (page: Page) => page.getByRole('group', { name: 'Scan du code-barres' })
const manualButton = (page: Page) => viewfinder(page).getByRole('button', { name: 'Saisir à la main' })
const barcodeField = (page: Page) => field(page, 'Code-barres (facultatif)')

test.use({ timezoneId: 'Europe/Paris' })

test.describe('Ajout par scan (M1)', () => {
  let foreignRequests: string[] = []
  let offProblems: string[] = []
  let offRequests: string[] = []
  /** Réseau coupé : posé avec context.setOffline(true), lu par la simulation d'Open Food Facts. */
  let offline = false

  /** Installe la fausse caméra, ouvre l'accueil vide, vérifie 0 requête OFF, puis ouvre « Ajouter ». */
  async function openAddForm(page: Page, scenario: CameraScenario) {
    await page.addInitScript(installFakeCamera, scenario)
    await page.goto('./')
    await expect(page.getByText('Ton inventaire est vide pour l’instant.')).toBeVisible()
    // M5 : aucune requête Open Food Facts à l'affichage de la liste.
    expect(offRequests).toEqual([])
    await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
    await expect(addForm(page)).toBeVisible()
  }

  test.beforeEach(async ({ page, baseURL }) => {
    foreignRequests = trackForeignRequests(page, new URL(baseURL ?? '').origin)
    offProblems = []
    offRequests = []
    offline = false
    await page.clock.setFixedTime(noonOf(TODAY))
    await page.route('**/*.openfoodfacts.org/**', async (route) => {
      offRequests.push(route.request().url())
      const problem = await requestProblem(route)
      if (problem !== null) {
        // Toute requête non prévue est abandonnée ET fait échouer le test (afterEach).
        offProblems.push(problem)
        await route.abort()
        return
      }
      // page.route intercepte la requête AVANT l'émulation hors ligne de setOffline(true) : sans
      // ce relais, la fixture serait servie malgré le réseau coupé. Requête conforme, donc attendue.
      if (offline) {
        await route.abort('internetdisconnected')
        return
      }
      const code = new URL(route.request().url()).pathname.split('/').pop() ?? ''
      const fixture = OFF_FIXTURES[code]
      await route.fulfill({
        status: fixture.status,
        contentType: 'application/json',
        // Requête cross-origin depuis l'application : Open Food Facts répond avec CORS ouvert.
        headers: { 'access-control-allow-origin': '*' },
        body: fixtureBody(fixture.file),
      })
    })
  })

  test.afterEach(() => {
    expect(offProblems).toEqual([])
    // M5 : aucun tiers hors des deux hôtes Open Food Facts.
    const others = foreignRequests.filter((url) => ![OFF_API_HOST, OFF_IMAGE_HOST].includes(new URL(url).hostname))
    expect(others).toEqual([])
  })

  test('produit trouvé par le scan : aliment sur l’accueil en 4 interactions au plus après la détection', async ({
    page,
  }) => {
    await openAddForm(page, { detector: 'present', camera: 'ok', code: NUTELLA })
    await scanButton(page).click()

    // Détection, puis fiche préremplie sans écran intermédiaire ; focus sur l'emplacement.
    await expect(statusRegion(page)).toHaveText(found('Nutella'))
    await expect(field(page, 'Nom')).toHaveValue('Nutella')
    await expect(barcodeField(page)).toHaveValue(NUTELLA)
    await expect(field(page, 'Emplacement')).toBeFocused()
    expect(offRequests).toHaveLength(1)
    // §5 : la caméra est coupée dès la détection.
    await expect.poll(() => cameraState(page)).toEqual({ getUserMediaCalls: 1, stops: [1], live: 0 })
    await expectNoAxeViolations(page)
    await expectNoHorizontalScroll(page)

    let interactions = 0
    const interact = async (action: () => Promise<unknown>) => {
      interactions += 1
      await action()
    }
    await interact(() => field(page, 'Emplacement').selectOption({ label: 'Placard' }))
    await interact(() => field(page, 'Date limite (facultative)').fill(addDays(TODAY, 60)))
    await interact(() => field(page, 'Type de date').selectOption('DDM'))
    await interact(() => addForm(page).getByRole('button', { name: 'Enregistrer' }).click())

    await expect(addForm(page)).toHaveCount(0)
    await expect(cards(page)).toHaveCount(1)
    await expect(page.getByRole('article', { name: 'Nutella' })).toBeVisible()
    expect(interactions).toBeLessThanOrEqual(4)
  })

  test('échec 1/4, produit inconnu : formulaire manuel, code conservé, message clair', async ({ page }) => {
    await openAddForm(page, { detector: 'present', camera: 'ok', code: UNKNOWN })
    await scanButton(page).click()

    await expect(statusRegion(page)).toHaveText(MSG_UNKNOWN)
    await expect(barcodeField(page)).toHaveValue(UNKNOWN)
    await expect(field(page, 'Nom')).toHaveValue('')
    await expect(field(page, 'Nom')).toBeFocused()
    await expectNoAxeViolations(page)
    await expectNoHorizontalScroll(page)

    // Le formulaire manuel reste utilisable : le nom saisi suffit.
    await field(page, 'Nom').fill('Confiture maison')
    await addForm(page).getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByRole('article', { name: 'Confiture maison' })).toBeVisible()
  })

  test('échec 2/4, caméra refusée : formulaire manuel avec le message de l’ADR-0007 §7', async ({ page }) => {
    await openAddForm(page, { detector: 'present', camera: 'refusee', code: NUTELLA })
    await scanButton(page).click()

    await expect(statusRegion(page)).toHaveText(MSG_REFUSED)
    await expect(viewfinder(page)).toHaveCount(0)
    await expect(barcodeField(page)).toBeFocused()
    await expect(barcodeField(page)).toHaveValue('')
    expect((await cameraState(page)).getUserMediaCalls).toBe(1)
    expect(offRequests).toEqual([])
    await expectNoAxeViolations(page)
    await expectNoHorizontalScroll(page)
  })

  test('échec 3/4, BarcodeDetector absent : pas de « Scanner », la saisie du code reste possible', async ({ page }) => {
    await openAddForm(page, { detector: 'absent', camera: 'ok', code: null })

    await expect(barcodeField(page)).toBeVisible()
    await expect(scanButton(page)).toHaveCount(0)
    await barcodeField(page).fill(POMMES)
    await addForm(page).getByRole('button', { name: 'Rechercher' }).click()

    // Repli sur le nom non français (skill §3).
    await expect(statusRegion(page)).toHaveText(found('Pommes Würzsalz'))
    await expect(field(page, 'Nom')).toHaveValue('Pommes Würzsalz')
    await expect(barcodeField(page)).toHaveValue(POMMES)
    // Aucune demande d'autorisation inutile (§3).
    expect((await cameraState(page)).getUserMediaCalls).toBe(0)
    expect(offRequests).toHaveLength(1)
  })

  test('échec 4/4, réseau coupé : formulaire manuel, code conservé, message clair', async ({ page, context }) => {
    await openAddForm(page, { detector: 'present', camera: 'ok', code: NUTELLA })
    await context.setOffline(true)
    offline = true
    await scanButton(page).click()

    await expect(statusRegion(page)).toHaveText(MSG_UNAVAILABLE)
    expect(offRequests).toHaveLength(1)
    await expect(barcodeField(page)).toHaveValue(NUTELLA)
    await expect(field(page, 'Nom')).toHaveValue('')
    await expect(field(page, 'Nom')).toBeFocused()
    await expectNoAxeViolations(page)
    await expectNoHorizontalScroll(page)
  })

  test('code saisi avec une mauvaise clé : refusé, 0 requête Open Food Facts', async ({ page }) => {
    await openAddForm(page, { detector: 'present', camera: 'ok', code: null })
    await barcodeField(page).fill(BAD_KEY)
    await addForm(page).getByRole('button', { name: 'Rechercher' }).click()

    await expect(addForm(page).getByRole('alert')).toHaveText(MSG_BAD_KEY)
    await expect(barcodeField(page)).toBeFocused()
    await expect(barcodeField(page)).toHaveAttribute('aria-invalid', 'true')
    expect(offRequests).toEqual([])
  })

  test('« Saisir à la main » quitte le viseur : 0 piste caméra active, stop() reçu par chaque piste', async ({
    page,
  }) => {
    await openAddForm(page, { detector: 'present', camera: 'ok', code: null })
    await scanButton(page).click()

    await expect(viewfinder(page)).toBeVisible()
    await expect(manualButton(page)).toBeFocused()
    await expect.poll(async () => (await cameraState(page)).live).toBeGreaterThan(0)
    await expectNoAxeViolations(page)
    await expectNoHorizontalScroll(page)

    await manualButton(page).click()
    await expect(viewfinder(page)).toHaveCount(0)
    await expect(barcodeField(page)).toBeFocused()
    const state = await cameraState(page)
    expect(state.live).toBe(0)
    expect(state.stops.length).toBeGreaterThan(0)
    expect(state.stops.every((count) => count === 1)).toBe(true)
    expect(offRequests).toEqual([])
  })
})
