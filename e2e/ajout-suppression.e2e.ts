import { expect, test, type Page } from '@playwright/test'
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
} from './support.ts'

// Ajout manuel (repli de M1, sans scan) et suppression avec confirmation (M3), J figé par
// page.clock (ADR-0005, D1), exigences transverses de docs/mvp.md §1, à 360 × 740.
const TODAY = '2026-12-11'
const base = { quantity: 1, unit: 'pièce', status: 'en-stock', addedOn: addDays(TODAY, -5) } as const

const ITEMS: StockItem[] = [
  { ...base, id: 'jambon', name: 'Jambon blanc', location: 'frigo', expiresOn: addDays(TODAY, 4), dateKind: 'DLC' },
  { ...base, id: 'salade', name: 'Salade batavia', location: 'frigo' },
  { ...base, id: 'yaourt', name: 'Yaourt nature', location: 'frigo', expiresOn: TODAY, dateKind: 'DLC' },
  { ...base, id: 'lait', name: 'Lait demi-écrémé', location: 'frigo', expiresOn: addDays(TODAY, -1), dateKind: 'DLC' },
]
const NAME_REQUIRED = 'Indique le nom de l’aliment.'

const addButton = (page: Page) => page.getByRole('button', { name: 'Ajouter', exact: true })
const addForm = (page: Page) => page.getByRole('form', { name: 'Ajouter un aliment' })
/** Champ du formulaire d'ajout, par son libellé exact (« Emplacement » existe aussi dans le filtre). */
const field = (page: Page, label: string) => addForm(page).getByLabel(label, { exact: true })
const headings = (page: Page) => cards(page).getByRole('heading', { level: 2 })
const moreButton = (page: Page, name: string) => page.getByRole('button', { name: `Plus d'actions pour ${name}` })
const confirmDialog = (page: Page) => page.getByRole('dialog', { name: 'Supprimer cet aliment ?' })

async function askDelete(page: Page, name: string) {
  await moreButton(page, name).click()
  await page.getByRole('article', { name, exact: true }).getByRole('button', { name: 'Supprimer' }).click()
  await expect(confirmDialog(page)).toBeVisible()
}

test.use({ timezoneId: 'Europe/Paris' })

test.describe('Ajout manuel et suppression', () => {
  let foreignRequests: string[] = []

  test.beforeEach(async ({ page, baseURL }) => {
    foreignRequests = trackForeignRequests(page, new URL(baseURL ?? '').origin)
    await page.clock.setFixedTime(noonOf(TODAY))
    await page.goto('./')
    // Message vide affiché = première lecture terminée, donc base créée par Dexie.
    await expect(page.getByText('Ton inventaire est vide pour l’instant.')).toBeVisible()
    await seed(page, ITEMS)
    await expect(cards(page)).toHaveCount(ITEMS.length)
  })

  test.afterEach(() => {
    expect(foreignRequests).toEqual([])
  })

  test('DLC à J+1 : l’aliment ajouté prend sa place dans le tri, et reste après rechargement', async ({ page }) => {
    await addButton(page).click()
    await expect(addButton(page)).toHaveAttribute('aria-expanded', 'true')
    await expect(field(page, 'Nom')).toBeFocused()
    await expectNoAxeViolations(page)
    await expectNoHorizontalScroll(page)

    await field(page, 'Nom').fill('Crème fraîche')
    await field(page, 'Quantité').fill('200')
    await field(page, 'Unité').selectOption('g')
    await field(page, 'Emplacement').selectOption({ label: 'Frigo' })
    await field(page, 'Date limite (facultative)').fill(addDays(TODAY, 1))
    await field(page, 'Type de date').selectOption('DLC')
    await page.getByRole('button', { name: 'Enregistrer' }).click()

    // Formulaire fermé, focus rendu à « Ajouter ».
    await expect(addForm(page)).toHaveCount(0)
    await expect(addButton(page)).toBeFocused()

    // M2 : Périmé → À consommer vite (J, puis J+1) → OK → Sans date.
    const expected = ['Lait demi-écrémé', 'Yaourt nature', 'Crème fraîche', 'Jambon blanc', 'Salade batavia']
    await expect(headings(page)).toHaveText(expected)
    const creme = page.getByRole('article', { name: 'Crème fraîche' })
    await expect(creme.getByText('À consommer vite', { exact: true })).toBeVisible()
    await expect(creme.getByText('200 g')).toBeVisible()

    await page.reload()
    await expect(headings(page)).toHaveText(expected)
  })

  test('nom vide : message relié au champ, focus sur le champ, rien n’est ajouté', async ({ page }) => {
    await addButton(page).click()
    await page.getByRole('button', { name: 'Enregistrer' }).click()

    const alert = page.getByRole('alert')
    await expect(alert).toHaveText(NAME_REQUIRED)
    const name = field(page, 'Nom')
    await expect(name).toBeFocused()
    await expect(name).toHaveAttribute('aria-invalid', 'true')
    await expect(name).toHaveAccessibleDescription(NAME_REQUIRED)
    await expectNoAxeViolations(page)
    await expectNoHorizontalScroll(page)
    await expectTapTargets(addForm(page).locator('input, select, button'))

    await expect(cards(page)).toHaveCount(ITEMS.length)
    await page.reload()
    await expect(cards(page)).toHaveCount(ITEMS.length)
  })

  test('date sans type : le refus désigne le type de date', async ({ page }) => {
    await addButton(page).click()
    await field(page, 'Nom').fill('Beurre')
    await field(page, 'Date limite (facultative)').fill(addDays(TODAY, 10))
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    const kind = field(page, 'Type de date')
    await expect(kind).toBeFocused()
    await expect(kind).toHaveAttribute('aria-invalid', 'true')
    await expect(field(page, 'Nom')).not.toHaveAttribute('aria-invalid', 'true')
    await expect(cards(page)).toHaveCount(ITEMS.length)
  })

  test('Annuler le formulaire : rien n’est ajouté, focus rendu à « Ajouter »', async ({ page }) => {
    await addButton(page).click()
    await field(page, 'Nom').fill('Beurre')
    await addForm(page).getByRole('button', { name: 'Annuler' }).click()
    await expect(addForm(page)).toHaveCount(0)
    await expect(addButton(page)).toBeFocused()
    await expect(cards(page)).toHaveCount(ITEMS.length)
  })

  test('écriture refusée par IndexedDB : message clair, formulaire conservé', async ({ page }) => {
    // Simule un stockage plein : toute écriture « add » échoue.
    await page.evaluate(() => {
      IDBObjectStore.prototype.add = () => {
        throw new DOMException('Stockage plein', 'QuotaExceededError')
      }
    })
    await addButton(page).click()
    await field(page, 'Nom').fill('Beurre')
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByRole('alert')).toContainText('L’aliment n’a pas pu être enregistré')
    await expect(field(page, 'Nom')).toHaveValue('Beurre')
    await expect(cards(page)).toHaveCount(ITEMS.length)
    await expectNoAxeViolations(page)
  })

  test('Supprimer puis Annuler (ou Échap) : l’aliment reste, focus rendu à ⋯', async ({ page }) => {
    await askDelete(page, 'Yaourt nature')
    await expect(confirmDialog(page)).toContainText('Yaourt nature')
    await expectNoAxeViolations(page)
    await expectNoHorizontalScroll(page)
    await expectTapTargets(confirmDialog(page).getByRole('button'))

    await confirmDialog(page).getByRole('button', { name: 'Annuler' }).click()
    await expect(confirmDialog(page)).toBeHidden()
    await expect(moreButton(page, 'Yaourt nature')).toBeFocused()

    await askDelete(page, 'Yaourt nature')
    await page.keyboard.press('Escape')
    await expect(confirmDialog(page)).toBeHidden()
    await expect(moreButton(page, 'Yaourt nature')).toBeFocused()

    await page.reload()
    await expect(cards(page)).toHaveCount(ITEMS.length)
    await expect(page.getByRole('article', { name: 'Yaourt nature' })).toBeVisible()
  })

  test('Supprimer puis confirmer : l’aliment disparaît, y compris après rechargement', async ({ page }) => {
    await askDelete(page, 'Yaourt nature')
    await confirmDialog(page).getByRole('button', { name: 'Supprimer' }).click()
    await expect(confirmDialog(page)).toBeHidden()
    await expect(cards(page)).toHaveCount(ITEMS.length - 1)
    await expect(page.getByRole('article', { name: 'Yaourt nature' })).toHaveCount(0)

    await page.reload()
    await expect(cards(page)).toHaveCount(ITEMS.length - 1)
    await expect(page.getByRole('article', { name: 'Yaourt nature' })).toHaveCount(0)
  })

  test('suppression refusée par IndexedDB : message clair dans la confirmation, aliment conservé', async ({ page }) => {
    await page.evaluate(() => {
      IDBObjectStore.prototype.delete = () => {
        throw new DOMException('Lecture seule', 'ReadOnlyError')
      }
    })
    await askDelete(page, 'Yaourt nature')
    await confirmDialog(page).getByRole('button', { name: 'Supprimer' }).click()
    await expect(confirmDialog(page).getByRole('alert')).toContainText('L’aliment n’a pas pu être supprimé')
    await expectNoAxeViolations(page)
    await confirmDialog(page).getByRole('button', { name: 'Annuler' }).click()
    await expect(cards(page)).toHaveCount(ITEMS.length)
  })

  test('« Ajouter » fait au moins 48 × 48 px', async ({ page }) => {
    await expectTapTargets(addButton(page))
  })
})
