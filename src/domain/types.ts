// Types du domaine FrigoMalin : purs, sans import ni logique métier.

/** Date seule au format AAAA-MM-JJ, sans heure, pour éviter les décalages de fuseau. */
export type IsoDate = string;

export const DATE_KINDS = ['DLC', 'DDM'] as const;
/** DLC : « à consommer jusqu'au » (risque sanitaire). DDM : « à consommer de préférence avant ». */
export type DateKind = (typeof DATE_KINDS)[number];

export const UNITS = ['pièce', 'g', 'kg', 'ml', 'L'] as const;
export type Unit = (typeof UNITS)[number];

export const STORAGE_LOCATIONS = ['frigo', 'congélateur', 'placard'] as const;
/** Nommé StorageLocation pour ne pas masquer le type global `Location` du DOM. */
export type StorageLocation = (typeof STORAGE_LOCATIONS)[number];

export const STOCK_STATUSES = ['en-stock', 'consommé', 'jeté'] as const;
/** Cycle de vie stocké de l'aliment. */
export type StockStatus = (typeof STOCK_STATUSES)[number];

export const FRESHNESS_STATUSES = [
  'périmé',
  'à-consommer-vite',
  'ddm-dépassée',
  'ok',
  'sans-date',
] as const;
/**
 * Statut de fraîcheur, toujours CALCULÉ à partir de la date du jour, jamais stocké.
 * L'ordre du tableau est l'ordre de tri de l'accueil (docs/mvp.md, M2).
 */
export type FreshnessStatus = (typeof FRESHNESS_STATUSES)[number];

export const MOVEMENT_KINDS = ['consommé', 'jeté'] as const;
export type MovementKind = (typeof MOVEMENT_KINDS)[number];

/** Date limite et type : présents ensemble ou absents ensemble (statut « sans date »). */
export type ExpiryInfo =
  | { expiresOn: IsoDate; dateKind: DateKind }
  | { expiresOn?: undefined; dateKind?: undefined };

export type StockItem = {
  id: string;
  name: string;
  /** EAN-13, absent pour une saisie manuelle. */
  barcode?: string;
  /** Quantité restante : strictement positive tant que l'aliment est en stock, 0 ensuite. */
  quantity: number;
  unit: Unit;
  location: StorageLocation;
  status: StockStatus;
  addedOn: IsoDate;
} & ExpiryInfo;

/**
 * Consommation (totale ou partielle) ou rejet. Le nom, l'unité et la date limite sont
 * copiés au moment du mouvement pour que le bilan reste juste après suppression de l'aliment.
 */
export type Movement = {
  id: string;
  itemId: string;
  itemName: string;
  kind: MovementKind;
  quantity: number;
  unit: Unit;
  at: IsoDate;
} & ExpiryInfo;
