import type { IsoDate } from '../domain/types';
import { db, type FrigoMalinDb } from './db';
import { seedDatabase } from './seed';

/**
 * Développement uniquement : charge le jeu de test dans la base de l'application (la même que
 * celle des dépôts, cf. createRepositories), pour voir un inventaire peuplé sur une base neuve.
 * REMPLACE les aliments et mouvements locaux. Importé seulement par un `import()` dynamique sous
 * `import.meta.env.DEV` dans main.tsx : Vite l'écarte du build publié, qui ne touche jamais aux
 * données d'un vrai utilisateur. Base paramétrable pour les tests.
 */
export function seedDevDatabase(today: IsoDate, database: FrigoMalinDb = db): Promise<void> {
  return seedDatabase(database, today);
}
