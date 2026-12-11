import { expect, test, type Page } from '@playwright/test'
import { addDays } from '../src/domain/dates.ts'
import type { StockItem } from '../src/domain/types.ts'
import {
  cards,
  expectNoAxeViolations,
  expectNoHorizontalScroll,
  noonOf,
  seed,
  TAP_MIN,
  trackForeignRequests,
} from './support.ts'

// Écran Inventaire branché sur IndexedDB : statuts calculés par le domaine (M2), J figé par
// page.clock (ADR-0005, D1), exigences transverses de docs/mvp.md §1, à 360 × 740.
const TODAY = '2026-12-11'
const LONG_NAME = 'Biscuits sablés pur beurre aux pépites de chocolat noir, bio'
const base = { quantity: 1, unit: 'pièce', status: 'en-stock', addedOn: addDays(TODAY, -5) } as const

// Cas M2 utiles à l'écran, plus un congélateur et un placard.
const ITEMS: StockItem[] = [
  { ...base, id: 'jambon', name: 'Jambon blanc', location: 'frigo', expiresOn: addDays(TODAY, 4), dateKind: 'DLC' },
  { ...base, id: 'salade', name: 'Salade batavia', location: 'frigo' },
  { ...base, id: 'yaourt', name: 'Yaourt nature', location: 'frigo', expiresOn: TODAY, dateKind: 'DLC' },
  { ...base, id: 'biscuits', name: LONG_NAME, location: 'placard', expiresOn: addDays(TODAY, -10), dateKind: 'DDM' },
  { ...base, id: 'pois', name: 'Petits pois', location: 'congélateur', expiresOn: addDays(TODAY, 2), dateKind: 'DLC' },
  { ...base, id: 'lait', name: 'Lait demi-écrémé', location: 'frigo', expiresOn: addDays(TODAY, -1), dateKind: 'DLC' },
]

/** Ordre M2 : Périmé → À consommer vite → DDM dépassée → OK (date croissante) → Sans date. */
const EXPECTED_ORDER = [
  ['Lait demi-écrémé', 'Périmé'],
  ['Yaourt nature', 'À consommer vite'],
  [LONG_NAME, 'Encore bon, à vérifier'],
  ['Petits pois', 'OK'],
  ['Jambon blanc', 'OK'],
  ['Salade batavia', 'Sans date'],
] as const

const chip = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Filtrer par emplacement' }).getByRole('button', { name, exact: true })

test.use({ timezoneId: 'Europe/Paris' })

test.describe('Inventaire', () => {
  let foreignRequests: string[] = []

  test.beforeEach(async ({ page, baseURL }) => {
    foreignRequests = trackForeignRequests(page, new URL(baseURL ?? '').origin)
    // J figé avant le premier chargement (ADR-0005, D1).
    await page.clock.setFixedTime(noonOf(TODAY))
    await page.goto('./')
    await expect(page.getByRole('heading', { level: 1, name: 'Inventaire' })).toBeVisible()
    // Message vide affiché = première lecture terminée, donc base créée par Dexie.
    await expect(page.getByText('Ton inventaire est vide pour l’instant.')).toBeVisible()
  })

  test.afterEach(() => {
    expect(foreignRequests).toEqual([])
  })

  test('base vide : message global, puis message propre au filtre Placard', async ({ page }) => {
    await expectNoAxeViolations(page)
    await chip(page, 'Placard').click()
    await expect(chip(page, 'Placard')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('Rien dans le placard pour l’instant.')).toBeVisible()
    await expect(cards(page)).toHaveCount(0)
    await expectNoAxeViolations(page)
  })

  test.describe('avec des aliments', () => {
    test.beforeEach(async ({ page }) => {
      await seed(page, ITEMS)
      await expect(cards(page)).toHaveCount(ITEMS.length)
    })

    test('cartes triées par urgence, statut calculé pour J (M2)', async ({ page }) => {
      await expect(cards(page).getByRole('heading', { level: 2 })).toHaveText(EXPECTED_ORDER.map(([name]) => name))
      for (const [name, status] of EXPECTED_ORDER) {
        await expect(page.getByRole('article', { name, exact: true }).getByText(status, { exact: true })).toBeVisible()
      }
      // DDM dépassée : jamais « Périmé ».
      await expect(page.getByRole('article', { name: LONG_NAME }).getByText(/périm/i)).toHaveCount(0)
    })

    test('filtre Congélateur : seul le congélateur s’affiche', async ({ page }) => {
      await chip(page, 'Congélateur').click()
      await expect(chip(page, 'Congélateur')).toHaveAttribute('aria-pressed', 'true')
      await expect(chip(page, 'Tous')).toHaveAttribute('aria-pressed', 'false')
      await expect(cards(page).getByRole('heading', { level: 2 })).toHaveText(['Petits pois'])
      // Congélateur : pas d'alerte « à consommer vite » malgré la DLC à J+2.
      await expect(cards(page).getByText('OK', { exact: true })).toBeVisible()
    })

    test('ADR-0005 : DLC à J « À consommer vite », puis « Périmé » au retour au premier plan à J+1', async ({
      page,
    }) => {
      const yaourt = page.getByRole('article', { name: 'Yaourt nature' })
      await expect(yaourt.getByText('À consommer vite', { exact: true })).toBeVisible()

      await page.clock.setFixedTime(noonOf(addDays(TODAY, 1)))
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

      await expect(yaourt.getByText('Périmé', { exact: true })).toBeVisible()
      await expect(yaourt.getByText('À consommer vite', { exact: true })).toHaveCount(0)
    })

    test('aucun défilement horizontal à 360 px, menu fermé puis ouvert', async ({ page }) => {
      await expectNoHorizontalScroll(page)
      await page.getByRole('button', { name: `Plus d'actions pour ${LONG_NAME}` }).click()
      await expectNoHorizontalScroll(page)
    })

    test('0 violation axe, menu fermé puis ouvert, et avec un filtre actif', async ({ page }) => {
      await expectNoAxeViolations(page)
      await page.getByRole('button', { name: "Plus d'actions pour Yaourt nature" }).click()
      await expectNoAxeViolations(page)
      await chip(page, 'Congélateur').click()
      await expectNoAxeViolations(page)
    })

    test('chaque bouton visible fait au moins 48 × 48 px (puces et carte)', async ({ page }) => {
      const card = page.getByRole('article', { name: LONG_NAME })
      const more = card.getByRole('button', { name: `Plus d'actions pour ${LONG_NAME}` })
      await more.click()
      await expect(more).toHaveAttribute('aria-expanded', 'true')

      const chips = page.getByRole('group', { name: 'Filtrer par emplacement' }).getByRole('button')
      await expect(chips).toHaveCount(4)
      const buttons = card.getByRole('button')
      await expect(buttons).toHaveCount(5)
      for (const button of [...(await chips.all()), ...(await buttons.all())]) {
        const box = await button.boundingBox()
        expect(box, (await button.textContent()) ?? '').not.toBeNull()
        expect(box?.width ?? 0).toBeGreaterThanOrEqual(TAP_MIN)
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(TAP_MIN)
      }
    })

    test('clavier : Tab traverse « Ajouter » et les 4 puces puis atteint ⋯, Entrée ouvre, Échap referme', async ({
      page,
    }) => {
      // Première carte après tri : le lait périmé. « Ajouter » (en-tête) précède les puces.
      const more = page.getByRole('button', { name: "Plus d'actions pour Lait demi-écrémé" })
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button', { name: 'Ajouter', exact: true })).toBeFocused()
      for (let i = 0; i < 5; i += 1) await page.keyboard.press('Tab')
      await expect(more).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(more).toHaveAttribute('aria-expanded', 'true')
      await expect(page.getByRole('button', { name: 'Supprimer' }).first()).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(more).toHaveAttribute('aria-expanded', 'false')
      await expect(more).toBeFocused()
    })
  })
})
