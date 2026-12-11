// Création d'un aliment à partir d'une saisie (docs/mvp.md, M1) : refus typés, sans throw,
// car l'UI peut les provoquer (.claude/rules/domain.md).
import type { DateKind, ExpiryInfo, IsoDate, StockItem, StorageLocation, Unit } from './types';

/** Saisie brute : date et type indépendants, pour pouvoir refuser l'un sans l'autre. */
export type StockItemDraft = {
  name: string;
  quantity: number;
  unit: Unit;
  location: StorageLocation;
  expiresOn?: IsoDate;
  dateKind?: DateKind;
  /** Code-barres scanné ou saisi (M1) : facultatif, conservé dans l'aliment. */
  barcode?: string;
};

export const STOCK_ITEM_REJECTIONS = [
  'nom-vide',
  'quantité-invalide',
  'date-sans-type',
  'type-sans-date',
] as const;
export type StockItemRejection = (typeof STOCK_ITEM_REJECTIONS)[number];

export type CreateStockItemResult =
  | { ok: true; item: StockItem }
  | { ok: false; reason: StockItemRejection };

/** `id` et `today` injectés : le domaine ne génère ni identifiant ni date. */
export function createStockItem(
  draft: StockItemDraft,
  id: string,
  today: IsoDate,
): CreateStockItemResult {
  const name = draft.name.trim();
  if (name === '') return { ok: false, reason: 'nom-vide' };
  // Un aliment en stock a une quantité strictement positive (types.ts) ; NaN et Infinity
  // viendraient d'un champ mal saisi.
  if (!Number.isFinite(draft.quantity) || draft.quantity <= 0) {
    return { ok: false, reason: 'quantité-invalide' };
  }

  // Date et type vont ensemble (ExpiryInfo) : sans le type, on ne sait pas si une date
  // dépassée est « Périmé » ou « DDM dépassée ».
  const { expiresOn, dateKind } = draft;
  let expiry: ExpiryInfo;
  if (expiresOn !== undefined && dateKind !== undefined) expiry = { expiresOn, dateKind };
  else if (expiresOn !== undefined) return { ok: false, reason: 'date-sans-type' };
  else if (dateKind !== undefined) return { ok: false, reason: 'type-sans-date' };
  else expiry = {};

  // Vide après nettoyage = absent : une saisie manuelle n'a pas de code-barres (types.ts).
  const barcode = draft.barcode?.trim() ?? '';

  return {
    ok: true,
    item: {
      id,
      name,
      ...(barcode === '' ? {} : { barcode }),
      quantity: draft.quantity,
      unit: draft.unit,
      location: draft.location,
      status: 'en-stock',
      addedOn: today,
      ...expiry,
    },
  };
}
