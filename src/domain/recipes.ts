// Suggestion de recettes : seules les recettes réalisables avec le stock sont proposées,
// et leur score mesure combien elles utilisent d'aliments qui expirent.
import { freshnessOf } from './freshness'
import type { FreshnessStatus, IsoDate, StockItem, Unit } from './types'

export type Ingredient = { name: string; quantity: number; unit: Unit }

export type Recipe = { id: string; name: string; ingredients: Ingredient[] }

export type RecipeSuggestion = { recipe: Recipe; score: number; urgentIngredients: string[] }

// Plus un aliment est proche de sa fin, plus l'utiliser évite du gaspillage. Le périmé
// n'a pas de points : une DLC dépassée présente un risque sanitaire, le lot est écarté.
const URGENT_POINTS = 3
const POINTS: Record<Exclude<FreshnessStatus, 'périmé'>, number> = {
  'à-consommer-vite': URGENT_POINTS,
  'ddm-dépassée': 2,
  ok: 1,
  'sans-date': 1,
}

// La saisie libre ne doit pas faire échouer la correspondance sur la casse ou les accents.
const normalize = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase()

export function suggestRecipes(
  stock: readonly StockItem[],
  recipes: readonly Recipe[],
  today: IsoDate,
): RecipeSuggestion[] {
  // Seuls les lots encore en stock et consommables sans risque peuvent servir une recette.
  const usable = stock.flatMap((item) => {
    if (item.status !== 'en-stock') return []
    const freshness = freshnessOf(item, today)
    if (freshness === 'périmé') return []
    return [{ key: normalize(item.name), unit: item.unit, quantity: item.quantity, points: POINTS[freshness] }]
  })

  const suggestions: RecipeSuggestion[] = []
  for (const recipe of recipes) {
    // Une recette sans ingrédient ne valorise aucun aliment : rien à suggérer.
    if (recipe.ingredients.length === 0) continue

    let score = 0
    const urgentIngredients: string[] = []
    let feasible = true
    for (const ingredient of recipe.ingredients) {
      const key = normalize(ingredient.name)
      // Pas de conversion d'unités : seuls les lots de même unité sont comparables.
      const lots = usable.filter((lot) => lot.key === key && lot.unit === ingredient.unit)
      const available = lots.reduce((sum, lot) => sum + lot.quantity, 0)
      if (lots.length === 0 || available < ingredient.quantity) {
        feasible = false
        break
      }
      // Le lot le plus urgent donne la valeur anti-gaspillage de l'ingrédient.
      const points = Math.max(...lots.map((lot) => lot.points))
      score += points
      // Libellé de la recette, et non du stock : c'est lui que l'écran de la recette affiche.
      if (points === URGENT_POINTS) urgentIngredients.push(ingredient.name)
    }
    if (feasible) suggestions.push({ recipe, score, urgentIngredients })
  }

  // Tri stable (ES2019) : à score égal, l'ordre d'entrée des recettes est conservé.
  return suggestions.sort((a, b) => b.score - a.score)
}
