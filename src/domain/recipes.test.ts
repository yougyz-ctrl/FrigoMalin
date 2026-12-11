import { describe, expect, it } from 'vitest'
import { addDays } from './dates'
import { SOON_THRESHOLD_DAYS } from './freshness'
import { suggestRecipes } from './recipes'
import type { Ingredient, Recipe } from './recipes'
import type { DateKind, StockItem, StockStatus, StorageLocation, Unit } from './types'

// J fixé dans les données, sans horloge simulée.
const TODAY = '2026-12-11'

type ItemOptions = {
  /** Décalage de la date limite par rapport à J ; absent = aliment sans date. */
  offset?: number
  dateKind?: DateKind
  location?: StorageLocation
  status?: StockStatus
}

let nextId = 0

// Par défaut : frigo, en stock, DLC. Le frigo est nécessaire pour que freshnessOf
// renvoie « à-consommer-vite » (le congélateur suspend l'urgence).
function item(name: string, quantity: number, unit: Unit, options: ItemOptions = {}): StockItem {
  const { offset, dateKind = 'DLC', location = 'frigo', status = 'en-stock' } = options
  const base = { id: `item-${nextId++}`, name, quantity, unit, location, status, addedOn: TODAY }
  return offset === undefined ? base : { ...base, expiresOn: addDays(TODAY, offset), dateKind }
}

const ingredient = (name: string, quantity: number, unit: Unit): Ingredient => ({
  name,
  quantity,
  unit,
})

const recipe = (id: string, ...ingredients: Ingredient[]): Recipe => ({
  id,
  name: `Recette ${id}`,
  ingredients,
})

const ids = (stock: readonly StockItem[], recipes: readonly Recipe[]): string[] =>
  suggestRecipes(stock, recipes, TODAY).map((suggestion) => suggestion.recipe.id)

describe('suggestRecipes : cas limites', () => {
  it('stock vide → []', () => {
    expect(suggestRecipes([], [recipe('omelette', ingredient('œufs', 3, 'pièce'))], TODAY)).toEqual([])
  })

  it('aucune recette réalisable → []', () => {
    const stock = [item('lait', 1, 'L', { offset: 10 })]
    const recipes = [
      recipe('omelette', ingredient('œufs', 3, 'pièce')),
      recipe('gratin', ingredient('pommes de terre', 500, 'g'), ingredient('lait', 1, 'L')),
    ]
    expect(suggestRecipes(stock, recipes, TODAY)).toEqual([])
  })

  it('recette réalisable → renvoyée avec son score et la recette d’entrée', () => {
    const omelette = recipe('omelette', ingredient('œufs', 3, 'pièce'))
    expect(suggestRecipes([item('œufs', 6, 'pièce', { offset: 10 })], [omelette], TODAY)).toEqual([
      { recipe: omelette, score: 1, urgentIngredients: [] },
    ])
  })
})

describe('suggestRecipes : correspondance ingrédient / aliment', () => {
  it('ingrédient absent du stock → recette exclue', () => {
    const stock = [item('œufs', 6, 'pièce', { offset: 10 })]
    const recipes = [recipe('omelette', ingredient('œufs', 3, 'pièce'), ingredient('lait', 0.2, 'L'))]
    expect(ids(stock, recipes)).toEqual([])
  })

  it('casse et accents ignorés : « Crème Fraîche » en stock sert « creme fraiche »', () => {
    const stock = [item('Crème Fraîche', 20, 'ml', { offset: 10 })]
    const recipes = [recipe('sauce', ingredient('creme fraiche', 20, 'ml'))]
    expect(ids(stock, recipes)).toEqual(['sauce'])
  })

  it('même nom mais unité différente → recette exclue', () => {
    const stock = [item('farine', 1, 'kg', { offset: 60, dateKind: 'DDM', location: 'placard' })]
    const recipes = [recipe('crêpes', ingredient('farine', 250, 'g'))]
    expect(ids(stock, recipes)).toEqual([])
  })

  it('quantité insuffisante (200 g en stock pour 250 g demandés) → recette exclue', () => {
    const stock = [item('farine', 200, 'g', { offset: 60, dateKind: 'DDM', location: 'placard' })]
    expect(ids(stock, [recipe('crêpes', ingredient('farine', 250, 'g'))])).toEqual([])
  })

  it('quantité exactement égale (250 g pour 250 g) → recette gardée', () => {
    const stock = [item('farine', 250, 'g', { offset: 60, dateKind: 'DDM', location: 'placard' })]
    expect(ids(stock, [recipe('crêpes', ingredient('farine', 250, 'g'))])).toEqual(['crêpes'])
  })

  it.each<[string, StockStatus]>([
    ['aliment consommé → ignoré, recette exclue', 'consommé'],
    ['aliment jeté → ignoré, recette exclue', 'jeté'],
  ])('%s', (_label, status) => {
    const stock = [item('œufs', 6, 'pièce', { offset: 10, status })]
    expect(ids(stock, [recipe('omelette', ingredient('œufs', 3, 'pièce'))])).toEqual([])
  })
})

describe('suggestRecipes : points selon la fraîcheur', () => {
  it('DLC à J−1 → recette exclue (périmé, règle sanitaire)', () => {
    const stock = [item('jambon', 4, 'pièce', { offset: -1, dateKind: 'DLC' })]
    expect(ids(stock, [recipe('croque', ingredient('jambon', 2, 'pièce'))])).toEqual([])
  })

  it('DDM à J−1 → recette gardée, 2 points', () => {
    const stock = [item('biscuits', 200, 'g', { offset: -1, dateKind: 'DDM', location: 'placard' })]
    expect(suggestRecipes(stock, [recipe('tiramisu', ingredient('biscuits', 200, 'g'))], TODAY)).toEqual([
      expect.objectContaining({ score: 2, urgentIngredients: [] }),
    ])
  })

  it(`expire à J+${SOON_THRESHOLD_DAYS} → 3 points, ingrédient urgent`, () => {
    const stock = [item('yaourt', 4, 'pièce', { offset: SOON_THRESHOLD_DAYS })]
    expect(suggestRecipes(stock, [recipe('smoothie', ingredient('yaourt', 2, 'pièce'))], TODAY)).toEqual([
      expect.objectContaining({ score: 3, urgentIngredients: ['yaourt'] }),
    ])
  })

  it(`expire à J+${SOON_THRESHOLD_DAYS + 1} → 1 point`, () => {
    const stock = [item('yaourt', 4, 'pièce', { offset: SOON_THRESHOLD_DAYS + 1 })]
    expect(suggestRecipes(stock, [recipe('smoothie', ingredient('yaourt', 2, 'pièce'))], TODAY)).toEqual([
      expect.objectContaining({ score: 1, urgentIngredients: [] }),
    ])
  })

  // PRODUCT.md §4 : le congélateur n'est jamais « à consommer vite » (freshnessOf renvoie « ok »).
  it('congélateur, DLC à J+2 → 1 point, ingrédient non urgent', () => {
    const stock = [item('steak haché', 2, 'pièce', { offset: 2, location: 'congélateur' })]
    expect(suggestRecipes(stock, [recipe('burger', ingredient('steak haché', 1, 'pièce'))], TODAY)).toEqual([
      expect.objectContaining({ score: 1, urgentIngredients: [] }),
    ])
  })

  it('sans date → 1 point', () => {
    const stock = [item('sel', 1, 'kg', { location: 'placard' })]
    expect(suggestRecipes(stock, [recipe('saumure', ingredient('sel', 1, 'kg'))], TODAY)).toEqual([
      expect.objectContaining({ score: 1, urgentIngredients: [] }),
    ])
  })

  it('score = somme des points ; urgentIngredients ne liste que les ingrédients à 3 points', () => {
    const stock = [
      item('poulet', 500, 'g', { offset: 1 }), // à consommer vite : 3
      item('riz', 1, 'kg', { offset: -5, dateKind: 'DDM', location: 'placard' }), // DDM dépassée : 2
      item('oignon', 3, 'pièce', { offset: 20 }), // ok : 1
    ]
    const recipes = [
      recipe(
        'poulet-riz',
        ingredient('poulet', 400, 'g'),
        ingredient('riz', 1, 'kg'),
        ingredient('oignon', 1, 'pièce'),
      ),
    ]
    expect(suggestRecipes(stock, recipes, TODAY)).toEqual([
      expect.objectContaining({ score: 6, urgentIngredients: ['poulet'] }),
    ])
  })
})

describe('suggestRecipes : plusieurs lots du même aliment', () => {
  it('deux lots de 150 g pour 250 g demandés → quantités additionnées, recette gardée', () => {
    const stock = [
      item('farine', 150, 'g', { offset: 30, dateKind: 'DDM', location: 'placard' }),
      item('Farine', 150, 'g', { offset: 60, dateKind: 'DDM', location: 'placard' }),
    ]
    expect(ids(stock, [recipe('crêpes', ingredient('farine', 250, 'g'))])).toEqual(['crêpes'])
  })

  it('un lot périmé + un lot frais insuffisant seul → le lot périmé ne compte pas, recette exclue', () => {
    const stock = [
      item('lait', 1, 'L', { offset: -1, dateKind: 'DLC' }),
      item('lait', 0.5, 'L', { offset: 10, dateKind: 'DLC' }),
    ]
    expect(ids(stock, [recipe('béchamel', ingredient('lait', 1, 'L'))])).toEqual([])
  })

  it('un lot à DLC J−1 + un lot à DLC J+10 suffisant seul → recette gardée, 1 point du lot frais', () => {
    const stock = [
      item('lait', 1, 'L', { offset: -1, dateKind: 'DLC' }),
      item('lait', 1, 'L', { offset: 10, dateKind: 'DLC' }),
    ]
    expect(suggestRecipes(stock, [recipe('béchamel', ingredient('lait', 1, 'L'))], TODAY)).toEqual([
      expect.objectContaining({ score: 1, urgentIngredients: [] }),
    ])
  })

  it('un lot à J+1 et un lot à J+10 → points du lot le plus urgent : 3 points, ingrédient urgent', () => {
    const stock = [item('jambon', 2, 'pièce', { offset: 10 }), item('jambon', 2, 'pièce', { offset: 1 })]
    expect(suggestRecipes(stock, [recipe('croque', ingredient('jambon', 2, 'pièce'))], TODAY)).toEqual([
      expect.objectContaining({ score: 3, urgentIngredients: ['jambon'] }),
    ])
  })
})

describe('suggestRecipes : recette sans ingrédient', () => {
  it('recette sans ingrédient → exclue', () => {
    const stock = [item('œufs', 6, 'pièce', { offset: 10 })]
    expect(ids(stock, [recipe('vide'), recipe('omelette', ingredient('œufs', 3, 'pièce'))])).toEqual(['omelette'])
  })
})

describe('suggestRecipes : libellés de urgentIngredients', () => {
  it('deux ingrédients urgents → listés dans l’ordre de la recette, pas dans celui du stock', () => {
    const stock = [item('courgettes', 3, 'pièce', { offset: 2 }), item('tomates', 6, 'pièce', { offset: 1 })]
    const recipes = [recipe('ratatouille', ingredient('tomates', 2, 'pièce'), ingredient('courgettes', 2, 'pièce'))]
    expect(suggestRecipes(stock, recipes, TODAY)).toEqual([
      expect.objectContaining({ score: 6, urgentIngredients: ['tomates', 'courgettes'] }),
    ])
  })

  it('nom de la recette différent du stock par la casse et les accents → libellé de la recette', () => {
    const stock = [item('Crème Fraîche', 200, 'ml', { offset: 1 })]
    expect(suggestRecipes(stock, [recipe('sauce', ingredient('creme fraiche', 200, 'ml'))], TODAY)).toEqual([
      expect.objectContaining({ score: 3, urgentIngredients: ['creme fraiche'] }),
    ])
  })
})

describe('suggestRecipes : tri', () => {
  it('tri par score décroissant', () => {
    const stock = [
      item('lait', 1, 'L', { offset: 20 }), // 1
      item('crème', 200, 'ml', { offset: 0 }), // 3
      item('pâtes', 500, 'g', { offset: -2, dateKind: 'DDM', location: 'placard' }), // 2
    ]
    const recipes = [
      recipe('a-lait', ingredient('lait', 1, 'L')), // 1
      recipe('b-carbo', ingredient('crème', 200, 'ml'), ingredient('pâtes', 250, 'g')), // 5
      recipe('c-pates', ingredient('pâtes', 250, 'g')), // 2
    ]
    expect(suggestRecipes(stock, recipes, TODAY).map(({ recipe: r, score }) => [r.id, score])).toEqual([
      ['b-carbo', 5],
      ['c-pates', 2],
      ['a-lait', 1],
    ])
  })

  it('trois recettes à égalité → ordre d’entrée conservé', () => {
    const stock = [
      item('tomates', 6, 'pièce', { offset: 2 }),
      item('courgettes', 3, 'pièce', { offset: 2 }),
      item('aubergines', 2, 'pièce', { offset: 2 }),
    ]
    const recipes = [
      recipe('salade', ingredient('tomates', 2, 'pièce')),
      recipe('poêlée', ingredient('courgettes', 2, 'pièce')),
      recipe('caviar', ingredient('aubergines', 2, 'pièce')),
    ]
    expect(ids(stock, recipes)).toEqual(['salade', 'poêlée', 'caviar'])
    expect(ids(stock, [...recipes].reverse())).toEqual(['caviar', 'poêlée', 'salade'])
  })
})
