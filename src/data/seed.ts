// Jeu de 40 produits de test, déterministe : les dates sont des décalages par rapport à `today`.
import type {
  DateKind,
  ExpiryInfo,
  IsoDate,
  Movement,
  MovementKind,
  StockItem,
  StorageLocation,
  Unit,
} from '../domain/types';
import { addDays } from '../domain/dates';
import type { FrigoMalinDb } from './db';

interface SeedEntry {
  name: string;
  /** Quantité restante ; 0 pour un aliment consommé ou jeté. */
  quantity: number;
  unit: Unit;
  location: StorageLocation;
  /** Date limite en jours par rapport à J ; absente = « sans date ». */
  expires?: { inDays: number; kind: DateKind };
  barcode: boolean;
  addedDaysAgo: number;
  /** Mouvement passé. `final` : l'aliment sort du stock (statut = kind). */
  history?: { kind: MovementKind; quantity: number; daysAgo: number; final: boolean };
}

const dlc = (inDays: number) => ({ inDays, kind: 'DLC' as const });
const ddm = (inDays: number) => ({ inDays, kind: 'DDM' as const });

// Les commentaires « M2 » signalent les cas de la table de décision de docs/mvp.md.
const CATALOG: readonly SeedEntry[] = [
  // Frigo (20)
  { name: 'Yaourt nature x4', quantity: 4, unit: 'pièce', location: 'frigo', expires: dlc(3), barcode: true, addedDaysAgo: 5 }, // M2 : DLC J+3
  { name: 'Lait frais entier', quantity: 1, unit: 'L', location: 'frigo', expires: dlc(4), barcode: true, addedDaysAgo: 3,
    history: { kind: 'consommé', quantity: 1, daysAgo: 2, final: false } }, // M2 : DLC J+4 ; consommation partielle
  { name: 'Jambon blanc 4 tranches', quantity: 4, unit: 'pièce', location: 'frigo', expires: dlc(-1), barcode: true, addedDaysAgo: 8 }, // M2 : DLC J−1
  { name: 'Blancs de poulet', quantity: 400, unit: 'g', location: 'frigo', expires: dlc(0), barcode: true, addedDaysAgo: 4 }, // M2 : DLC J
  { name: 'Crème fraîche épaisse', quantity: 200, unit: 'ml', location: 'frigo', expires: dlc(6), barcode: true, addedDaysAgo: 6 },
  { name: 'Comté râpé', quantity: 150, unit: 'g', location: 'frigo', expires: dlc(12), barcode: true, addedDaysAgo: 5 },
  { name: 'Œufs plein air x6', quantity: 6, unit: 'pièce', location: 'frigo', expires: ddm(14), barcode: true, addedDaysAgo: 5 },
  { name: 'Beurre doux', quantity: 250, unit: 'g', location: 'frigo', expires: dlc(25), barcode: true, addedDaysAgo: 10 },
  { name: 'Lardons fumés', quantity: 200, unit: 'g', location: 'frigo', expires: dlc(2), barcode: true, addedDaysAgo: 5 },
  { name: 'Saumon fumé 4 tranches', quantity: 4, unit: 'pièce', location: 'frigo', expires: dlc(1), barcode: true, addedDaysAgo: 6 },
  { name: 'Salade batavia', quantity: 1, unit: 'pièce', location: 'frigo', barcode: false, addedDaysAgo: 2 }, // M2 : sans date
  { name: 'Tomates', quantity: 500, unit: 'g', location: 'frigo', barcode: false, addedDaysAgo: 3 },
  { name: 'Carottes', quantity: 1, unit: 'kg', location: 'frigo', barcode: false, addedDaysAgo: 7 },
  { name: 'Taboulé', quantity: 0, unit: 'g', location: 'frigo', expires: dlc(-11), barcode: false, addedDaysAgo: 16,
    history: { kind: 'jeté', quantity: 300, daysAgo: 10, final: true } },
  { name: 'Lasagnes maison (reste)', quantity: 400, unit: 'g', location: 'frigo', barcode: false, addedDaysAgo: 1 },
  { name: "Jus d'orange frais", quantity: 1, unit: 'L', location: 'frigo', expires: dlc(5), barcode: true, addedDaysAgo: 4 },
  { name: 'Mozzarella', quantity: 125, unit: 'g', location: 'frigo', expires: dlc(7), barcode: false, addedDaysAgo: 5 },
  { name: 'Pâte feuilletée', quantity: 1, unit: 'pièce', location: 'frigo', expires: dlc(9), barcode: true, addedDaysAgo: 5 },
  { name: 'Moutarde de Dijon', quantity: 200, unit: 'g', location: 'frigo', expires: ddm(120), barcode: false, addedDaysAgo: 40 },
  { name: 'Steaks hachés x2', quantity: 0, unit: 'pièce', location: 'frigo', expires: dlc(-3), barcode: true, addedDaysAgo: 8,
    history: { kind: 'consommé', quantity: 2, daysAgo: 5, final: true } },
  // Congélateur (8)
  { name: 'Petits pois surgelés', quantity: 1, unit: 'kg', location: 'congélateur', expires: ddm(200), barcode: true, addedDaysAgo: 30 },
  { name: 'Poêlée de légumes', quantity: 750, unit: 'g', location: 'congélateur', expires: ddm(150), barcode: true, addedDaysAgo: 20 },
  { name: 'Pizza margherita', quantity: 1, unit: 'pièce', location: 'congélateur', expires: ddm(90), barcode: true, addedDaysAgo: 12 },
  { name: 'Glace vanille', quantity: 1, unit: 'L', location: 'congélateur', expires: ddm(300), barcode: true, addedDaysAgo: 25 },
  { name: 'Filets de cabillaud', quantity: 400, unit: 'g', location: 'congélateur', expires: ddm(180), barcode: true, addedDaysAgo: 15 },
  { name: 'Baguettes congelées', quantity: 2, unit: 'pièce', location: 'congélateur', barcode: false, addedDaysAgo: 9 },
  { name: 'Steaks hachés congelés x4', quantity: 4, unit: 'pièce', location: 'congélateur', expires: dlc(2), barcode: true, addedDaysAgo: 6 }, // M2 : congélateur, DLC J+2
  { name: 'Épinards hachés', quantity: 600, unit: 'g', location: 'congélateur', expires: ddm(-5), barcode: true, addedDaysAgo: 60 },
  // Placard (12)
  { name: 'Pâtes penne', quantity: 500, unit: 'g', location: 'placard', expires: ddm(400), barcode: true, addedDaysAgo: 20 },
  { name: 'Riz basmati', quantity: 1, unit: 'kg', location: 'placard', expires: ddm(500), barcode: true, addedDaysAgo: 35 },
  { name: 'Farine T55', quantity: 1, unit: 'kg', location: 'placard', expires: ddm(180), barcode: false, addedDaysAgo: 45 },
  { name: 'Biscuits petit-beurre', quantity: 200, unit: 'g', location: 'placard', expires: ddm(-10), barcode: true, addedDaysAgo: 50 }, // M2 : DDM J−10
  { name: 'Lait demi-écrémé UHT', quantity: 1, unit: 'L', location: 'placard', expires: ddm(4), barcode: true, addedDaysAgo: 60 }, // M2 : DDM J+4
  { name: "Huile d'olive", quantity: 750, unit: 'ml', location: 'placard', expires: ddm(540), barcode: true, addedDaysAgo: 30 },
  { name: 'Thon au naturel', quantity: 3, unit: 'pièce', location: 'placard', expires: ddm(700), barcode: false, addedDaysAgo: 25 },
  { name: 'Pommes de terre', quantity: 2, unit: 'kg', location: 'placard', barcode: false, addedDaysAgo: 6 },
  { name: 'Céréales chocolatées', quantity: 0, unit: 'g', location: 'placard', expires: ddm(-35), barcode: true, addedDaysAgo: 70,
    history: { kind: 'consommé', quantity: 375, daysAgo: 29, final: true } }, // consommée après DDM dépassée
  { name: 'Chips nature', quantity: 0, unit: 'g', location: 'placard', expires: ddm(-45), barcode: false, addedDaysAgo: 90,
    history: { kind: 'jeté', quantity: 150, daysAgo: 31, final: true } }, // hors de la fenêtre de 30 jours
  { name: 'Sauce tomate', quantity: 400, unit: 'g', location: 'placard', expires: ddm(250), barcode: false, addedDaysAgo: 15 },
  { name: 'Chocolat noir', quantity: 100, unit: 'g', location: 'placard', expires: ddm(200), barcode: true, addedDaysAgo: 18 },
];

/** EAN-13 à clé valide, préfixe 250 (plage 200-299 à usage interne : jamais un vrai produit). */
export function seedBarcode(index: number): string {
  const body = `250341${String(index).padStart(6, '0')}`;
  return body + ean13CheckDigit(body);
}

export function ean13CheckDigit(body12: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(body12.charAt(i)) * (i % 2 === 0 ? 1 : 3);
  return (10 - (sum % 10)) % 10;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Fonction pure : même `today`, même résultat, ids compris. */
export function buildSeed(today: IsoDate): { items: StockItem[]; movements: Movement[] } {
  const items: StockItem[] = [];
  const movements: Movement[] = [];

  CATALOG.forEach((entry, i) => {
    const id = `seed-${pad(i + 1)}`;
    const expiry: ExpiryInfo = entry.expires
      ? { expiresOn: addDays(today, entry.expires.inDays), dateKind: entry.expires.kind }
      : {};
    const finalKind = entry.history?.final ? entry.history.kind : undefined;

    items.push({
      id,
      name: entry.name,
      ...(entry.barcode ? { barcode: seedBarcode(i + 1) } : {}),
      quantity: entry.quantity,
      unit: entry.unit,
      location: entry.location,
      status: finalKind ?? 'en-stock',
      addedOn: addDays(today, -entry.addedDaysAgo),
      ...expiry,
    });

    if (entry.history) {
      movements.push({
        id: `seed-mvt-${pad(movements.length + 1)}`,
        itemId: id,
        itemName: entry.name,
        kind: entry.history.kind,
        quantity: entry.history.quantity,
        unit: entry.unit,
        at: addDays(today, -entry.history.daysAgo),
        ...expiry,
      });
    }
  });

  return { items, movements };
}

/** Vide les tables puis les remplit avec le jeu de test, dans une seule transaction. */
export async function seedDatabase(db: FrigoMalinDb, today: IsoDate): Promise<void> {
  const { items, movements } = buildSeed(today);
  await db.transaction('rw', db.items, db.movements, async () => {
    await db.items.clear();
    await db.movements.clear();
    await db.items.bulkAdd(items);
    await db.movements.bulkAdd(movements);
  });
}
