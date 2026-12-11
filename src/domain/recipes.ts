// Suggestion de recettes : seules les recettes réalisables avec le stock sont proposées,
// et leur score mesure combien elles utilisent d'aliments qui expirent.
import type { IsoDate, StockItem, Unit } from './types';

export type Ingredient = { name: string; quantity: number; unit: Unit };

export type Recipe = { id: string; name: string; ingredients: Ingredient[] };

export type RecipeSuggestion = { recipe: Recipe; score: number; urgentIngredients: string[] };

export function suggestRecipes(
  _stock: readonly StockItem[],
  _recipes: readonly Recipe[],
  _today: IsoDate,
): RecipeSuggestion[] {
  throw new Error('suggestRecipes : non implémenté');
}
