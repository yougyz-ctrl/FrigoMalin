import { db, type FrigoMalinDb } from './db'
import { createPhotoRepository, type PhotoDependencies, type PhotoRepository } from './photos'
import { createStockRepository, type StockRepository } from './stockRepository'

export type Repositories = { stock: StockRepository; photos: PhotoRepository }

/**
 * Fabrique des dépôts pour la racine de composition (ADR-0004, décision 2) : `src/ui/main.tsx`
 * obtient les dépôts sans jamais importer l'instance `db` ni `dexie`. Base paramétrable pour les tests.
 * Client, réducteur d'image et `saveData` sont injectés (ADR-0006 §2-3) : remplaçables en test.
 */
export function createRepositories(photoDeps: PhotoDependencies, database: FrigoMalinDb = db): Repositories {
  return {
    stock: createStockRepository(database),
    photos: createPhotoRepository(database, photoDeps),
  }
}
