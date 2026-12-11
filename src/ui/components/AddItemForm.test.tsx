import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { OpenFoodFactsClient } from '../../data/openFoodFacts'
import { DATE_KINDS, STORAGE_LOCATIONS, UNITS } from '../../domain/types'
import { DATE_KIND_TITLE } from '../format'
import { LOCATION_DISPLAY } from '../locations'
import { AddItemForm } from './AddItemForm'

// Rendu initial du formulaire d'ajout manuel (M1, repli manuel). L'interaction (refus, focus,
// enregistrement) est couverte par e2e/ajout-suppression.e2e.ts : pas de DOM simulé dans Vitest.
const TODAY = '2026-12-11'
const noop = () => {}
// Client injecté : le rendu ne doit jamais lancer de recherche (aucune requête sans action).
const products: OpenFoodFactsClient = {
  lookup: () => Promise.reject(new Error('non appelé au rendu')),
  fetchImage: () => Promise.reject(new Error('non appelé au rendu')),
}
const render = () =>
  renderToStaticMarkup(
    <AddItemForm
      today={TODAY}
      newId={() => 'id-1'}
      products={products}
      onSubmit={() => Promise.resolve()}
      onCancel={noop}
    />,
  )

/** id du contrôle relié au label de texte `text`, ou undefined. */
function controlIdOf(html: string, text: string): string | undefined {
  const escaped = text.replace(/[()]/g, (c) => `\\${c}`)
  const match = new RegExp(`<label[^>]*for="([^"]+)"[^>]*>${escaped}</label>`).exec(html)
  return match?.[1]
}

describe('AddItemForm', () => {
  it('formulaire nommé par son titre, sous sa classe racine, validé par le domaine seul', () => {
    const html = render()
    expect(html).toContain('class="add-item-form"')
    expect(html).toMatch(/<h2 id="([^"]+)"[^>]*>Ajouter un aliment<\/h2>/)
    const headingId = /<h2 id="([^"]+)"/.exec(html)?.[1]
    expect(html).toContain(`aria-labelledby="${headingId}"`)
    // noValidate : pas de bulle native, le refus vient de createStockItem.
    // React sérialise « noValidate="" » ; les attributs HTML ne tiennent pas compte de la casse.
    expect(html).toMatch(/novalidate=""/i)
  })

  it('chaque champ a un label visible relié à son contrôle', () => {
    const html = render()
    for (const label of [
      'Code-barres (facultatif)',
      'Nom',
      'Quantité',
      'Unité',
      'Emplacement',
      'Date limite (facultative)',
      'Type de date',
    ]) {
      const id = controlIdOf(html, label)
      expect(id, label).toBeDefined()
      expect(html).toContain(`id="${id}"`)
    }
  })

  it('date limite : input type="date"', () => {
    const html = render()
    const id = controlIdOf(html, 'Date limite (facultative)')
    expect(html).toMatch(new RegExp(`<input[^>]*type="date"[^>]*id="${id}"|<input[^>]*id="${id}"[^>]*type="date"`))
  })

  it('options tirées des constantes du domaine et des libellés d’affichage', () => {
    const html = render()
    for (const unit of UNITS) expect(html).toContain(`<option value="${unit}"`)
    for (const location of STORAGE_LOCATIONS) {
      expect(html).toMatch(new RegExp(`<option value="${location}"[^>]*>${LOCATION_DISPLAY[location].label}</option>`))
    }
    for (const kind of DATE_KINDS) {
      expect(html).toMatch(new RegExp(`<option value="${kind}"[^>]*>${kind} : ${DATE_KIND_TITLE[kind]}</option>`))
    }
    expect(html).toContain('<option value="" selected="">Sans date</option>')
  })

  it('aucune erreur au premier affichage', () => {
    const html = render()
    expect(html).not.toContain('aria-invalid')
    expect(html).not.toContain('role="alert"')
  })

  it('boutons Enregistrer (envoi) et Annuler', () => {
    const html = render()
    expect(html).toMatch(/<button type="submit"[^>]*>Enregistrer<\/button>/)
    expect(html).toMatch(/<button type="button"[^>]*>Annuler<\/button>/)
  })

  it('code-barres : clavier numérique et bouton « Rechercher » qui n’envoie pas le formulaire', () => {
    const html = render()
    const id = controlIdOf(html, 'Code-barres (facultatif)')
    const input = new RegExp(`<input[^>]*id="${id}"[^>]*>`).exec(html)?.[0] ?? ''
    expect(input).toMatch(/inputmode="numeric"/i)
    expect(html).toMatch(/<button type="button"[^>]*>Rechercher<\/button>/)
  })

  it('région role="status" (<output>, rôle implicite) présente dès l’ouverture, vide', () => {
    expect(render()).toMatch(/<output class="add-item-form__status"><\/output>/)
  })

  it('vignette de repli md à l’emplacement par défaut, décorative, sans <img>', () => {
    const html = render()
    expect(html).toMatch(/<span class="product-photo product-photo--fallback" data-size="md" data-location="frigo">/)
    expect(html).toMatch(/<svg class="product-photo__icon" aria-hidden="true"/)
    expect(html).not.toContain('<img')
  })

  it('aucune image distante à l’ouverture : l’URL Open Food Facts n’est jamais affichée', () => {
    // L’état « produit trouvé » exige un DOM : il est couvert en e2e (aucune requête avant « Enregistrer »).
    const html = render()
    expect(html).not.toContain('<img')
    expect(html).not.toContain('openfoodfacts')
  })

  it('sans adaptateur de scan, pas de bouton « Scanner »', () => {
    expect(render()).not.toContain('>Scanner<')
  })
})
