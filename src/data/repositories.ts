import { db, type FrigoMalinDb } from './db';
import { createStockRepository, type StockRepository } from './stockRepository';

export type Repositories = { stock: StockRepository };

/**
 * Fabrique des dépôts pour la racine de composition (ADR-0004, décision 2) : `src/ui/main.tsx`
 * obtient les dépôts sans jamais importer l'instance `db` ni `dexie`. Base paramétrable pour les tests.
 */
export function createRepositories(database: FrigoMalinDb = db): Repositories {
  return { stock: createStockRepository(database) };
}
