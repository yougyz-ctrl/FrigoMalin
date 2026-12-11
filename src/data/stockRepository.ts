import type { StockItem, StorageLocation } from '../domain/types'
import type { FrigoMalinDb } from './db'

/**
 * Accès aux aliments. L'UI dépend de cette interface, jamais de Dexie (ADR-0001) :
 * revenir à `idb` ne réécrirait que `createStockRepository`.
 */
export interface StockRepository {
  /** Aliments au statut « en-stock », non triés : le tri appartient au domaine (`sortByUrgency`). */
  listInStock(location?: StorageLocation): Promise<StockItem[]>
  /** L'aliment arrive déjà validé par `createStockItem`. */
  add(item: StockItem): Promise<void>
  /** Suppression définitive ; un id inconnu est ignoré. */
  remove(id: string): Promise<void>
}

export function createStockRepository(db: FrigoMalinDb): StockRepository {
  return {
    async listInStock(location) {
      if (location === undefined) {
        return db.items.where('status').equals('en-stock').toArray()
      }
      return db.items.where('[status+location]').equals(['en-stock', location]).toArray()
    },

    async add(item) {
      await db.items.add(item)
    },

    async remove(id) {
      // Aucun mouvement écrit : supprimer n'est ni consommer ni jeter (M3), l'aliment
      // n'entre donc pas dans le bilan (M4). La confirmation est faite par l'UI.
      // La photo part dans la même transaction (ADR-0006 §4) : jamais d'orpheline.
      await db.transaction('rw', db.items, db.photos, async () => {
        await db.items.delete(id)
        await db.photos.delete(id)
      })
    },
  }
}
