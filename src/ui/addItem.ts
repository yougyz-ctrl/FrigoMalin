// Saisie manuelle d'un aliment (repli de M1) : conversion des champs du formulaire en brouillon
// du domaine, et affichage des refus. Aucune validation ici : createStockItem décide seul
// (.claude/rules/ui.md, « aucun composant ne recalcule une règle métier »).
import type { StockItemDraft, StockItemRejection } from '../domain/stockItem'
import type { DateKind, IsoDate, StorageLocation, Unit } from '../domain/types'

/** Valeurs brutes des champs, telles que le DOM les donne ('' = champ vide). */
export type AddItemValues = {
  name: string
  quantity: string
  unit: Unit
  location: StorageLocation
  /** Valeur d'un input type="date" : AAAA-MM-JJ ou ''. */
  expiresOn: IsoDate | ''
  dateKind: DateKind | ''
  /** Code-barres scanné ou saisi ('' = aucun) ; nettoyé par le domaine. */
  barcode: string
}

export type AddItemField = 'barcode' | 'name' | 'quantity' | 'expiresOn' | 'dateKind'

/** Les champs vides deviennent absents ; une quantité vide devient NaN, que le domaine refuse. */
export function toDraft(values: AddItemValues): StockItemDraft {
  return {
    name: values.name,
    quantity: values.quantity.trim() === '' ? Number.NaN : Number(values.quantity),
    unit: values.unit,
    location: values.location,
    expiresOn: values.expiresOn === '' ? undefined : values.expiresOn,
    dateKind: values.dateKind === '' ? undefined : values.dateKind,
    barcode: values.barcode.trim() === '' ? undefined : values.barcode,
  }
}

/**
 * Champ à corriger et message, par motif de refus du domaine. Record : un nouveau motif ajouté à
 * STOCK_ITEM_REJECTIONS ne compile pas tant qu'il n'a pas son message. Ton neutre : on dit quoi
 * faire, pas ce qui est faux.
 */
export const REJECTION_DISPLAY: Record<StockItemRejection, { field: AddItemField; message: string }> = {
  'nom-vide': { field: 'name', message: 'Indique le nom de l’aliment.' },
  'quantité-invalide': { field: 'quantity', message: 'Indique une quantité supérieure à 0.' },
  // Une date sans type ne permet pas de distinguer « Périmé » de « DDM dépassée » (M2).
  'date-sans-type': { field: 'dateKind', message: 'Choisis le type de date : DLC ou DDM.' },
  'type-sans-date': { field: 'expiresOn', message: 'Indique la date limite, ou choisis « Sans date ».' },
}
