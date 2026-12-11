import AxeBuilder from '@axe-core/playwright'
import { expect, type Locator, type Page } from '@playwright/test'
import type { StockItem } from '../src/domain/types.ts'

// Aides partagées des parcours e2e : exigences transverses de docs/mvp.md §1, à 360 × 740.
export const TAP_MIN = 48

/** Midi heure locale : loin de minuit, quel que soit le décalage UTC. */
export const noonOf = (day: string) => new Date(`${day}T12:00:00`)

/** Requêtes HTTP émises vers une autre origine que l'application (M5 : 0 à l'affichage). */
export function trackForeignRequests(page: Page, appOrigin: string): string[] {
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.protocol.startsWith('http') && url.origin !== appOrigin) foreign.push(request.url())
  })
  return foreign
}

export async function expectNoAxeViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id} : ${v.help}`)).toEqual([])
}

export async function expectNoHorizontalScroll(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
}

/** Chaque cible visible fait au moins 48 × 48 px. */
export async function expectTapTargets(targets: Locator) {
  for (const target of await targets.all()) {
    if (!(await target.isVisible())) continue
    const box = await target.boundingBox()
    const name = (await target.getAttribute('aria-label')) ?? (await target.textContent()) ?? ''
    expect(box, name).not.toBeNull()
    expect(box?.width ?? 0, name).toBeGreaterThanOrEqual(TAP_MIN)
    expect(box?.height ?? 0, name).toBeGreaterThanOrEqual(TAP_MIN)
  }
}

/**
 * Remplit la base depuis le test, sans code de test dans le build : IndexedDB brut, ouvert SANS
 * numéro de version pour laisser Dexie seul maître du schéma. Le premier chargement a créé la base.
 */
export async function seed(page: Page, items: StockItem[]) {
  await page.evaluate(
    (rows) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('frigomalin')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const database = request.result
          const tx = database.transaction('items', 'readwrite')
          for (const row of rows) tx.objectStore('items').put(row)
          tx.oncomplete = () => {
            database.close()
            resolve()
          }
          tx.onerror = () => reject(tx.error)
        }
      }),
    items,
  )
  await page.reload()
}

/** Le service worker est actif ET contrôle la page (au rechargement suivant la première visite). */
export async function waitControlled(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
}

export const cards = (page: Page) => page.getByRole('region', { name: /aliments/i }).getByRole('article')

// --- Simulation de la caméra (ADR-0007 §9), partagée par les parcours de scan ---

/** Ce que le faux navigateur expose au test : appels à getUserMedia et stop() reçus par piste. */
export type ScanProbe = { getUserMediaCalls: number; tracks: MediaStreamTrack[]; stops: number[] }

declare global {
  interface Window {
    __scanProbe?: ScanProbe
  }
}

export type CameraScenario = {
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
export function installFakeCamera(scenario: CameraScenario) {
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
