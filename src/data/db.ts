import Dexie, { type Table } from 'dexie';
import type { Movement, StockItem } from '../domain/types';

export const DB_NAME = 'frigomalin';

export class FrigoMalinDb extends Dexie {
  // `declare` : aucun champ émis, sinon le champ de classe écraserait la table créée par Dexie.
  declare items: Table<StockItem, string>;
  declare movements: Table<Movement, string>;

  constructor(name: string = DB_NAME) {
    super(name);
    this.version(1).stores({
      // id        : clé primaire (UUID)
      // location  : inventaire filtré par emplacement (M2)
      // expiresOn : accueil trié par date limite (M2) ; les aliments sans date n'y figurent pas
      // status    : exclure les aliments consommés ou jetés de l'inventaire (M3)
      // barcode   : retrouver un aliment déjà scanné (M1, S2)
      // [status+location]  : inventaire en stock filtré par emplacement (M2), sans filtre en mémoire
      // [status+expiresOn] : accueil, aliments en stock triés par date limite (M2)
      items: 'id, location, expiresOn, status, barcode, [status+location], [status+expiresOn]',
      // id     : clé primaire (UUID)
      // itemId : historique d'un aliment (M3)
      // at     : bilan des 30 derniers jours (M4)
      // kind   : séparer consommés et jetés (M4)
      movements: 'id, itemId, at, kind',
    });
  }
}

export function newId(): string {
  return crypto.randomUUID();
}

export const db = new FrigoMalinDb();
