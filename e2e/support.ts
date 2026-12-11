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

export const cards = (page: Page) => page.getByRole('region', { name: /aliments/i }).getByRole('article')
