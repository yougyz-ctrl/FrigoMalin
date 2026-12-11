// Statut de fraîcheur (PRODUCT.md §4, docs/mvp.md M2) : calculé à partir du jour, jamais stocké.
import { daysUntil } from './dates';
import { FRESHNESS_STATUSES } from './types';
import type { ExpiryInfo, FreshnessStatus, IsoDate, StockItem } from './types';

/** « À consommer vite » : date limite dans 3 jours ou moins, le jour même compris (M2 : J et J+3). */
export const SOON_THRESHOLD_DAYS = 3;

export function freshnessOf(
  item: Pick<StockItem, 'location'> & ExpiryInfo,
  today: IsoDate,
): FreshnessStatus {
  // Sans date : jamais d'alerte.
  if (item.expiresOn === undefined) return 'sans-date';

  const days = daysUntil(today, item.expiresOn);

  // Seule une DLC dépassée présente un risque sanitaire. Une DDM dépassée reste
  // « encore consommable, à vérifier » : la présenter comme périmée pousserait à jeter
  // un produit encore bon, ce que FrigoMalin veut éviter.
  if (days < 0) return item.dateKind === 'DLC' ? 'périmé' : 'ddm-dépassée';

  // Le congélateur suspend l'urgence (pas d'alerte « à consommer vite »), mais ne masque
  // pas une date dépassée (docs/mvp.md, critère M2).
  if (item.location === 'congélateur') return 'ok';

  return days <= SOON_THRESHOLD_DAYS ? 'à-consommer-vite' : 'ok';
}

type Sortable = Pick<StockItem, 'location'> & ExpiryInfo;

/**
 * Accueil trié par urgence (docs/mvp.md, M2) : l'ordre de FRESHNESS_STATUSES fait foi,
 * puis la date limite la plus proche. Le tri natif est stable (ES2019) : à égalité, l'ordre
 * d'entrée est conservé pour que la liste ne « saute » pas d'un affichage à l'autre.
 */
export function sortByUrgency<T extends Sortable>(items: readonly T[], today: IsoDate): T[] {
  // Statut calculé une seule fois par aliment, et non à chaque comparaison.
  const ranked = items.map((item) => ({
    item,
    rank: FRESHNESS_STATUSES.indexOf(freshnessOf(item, today)),
  }));
  ranked.sort((a, b) => a.rank - b.rank || compareDates(a.item.expiresOn, b.item.expiresOn));
  return ranked.map(({ item }) => item);
}

// AAAA-MM-JJ trie correctement en ordre lexical : pas besoin d'objet Date.
function compareDates(a: IsoDate | undefined, b: IsoDate | undefined): number {
  if (a === b || a === undefined || b === undefined) return 0;
  return a < b ? -1 : 1;
}
