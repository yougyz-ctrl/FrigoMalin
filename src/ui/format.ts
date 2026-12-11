// Libellés d'affichage dérivés des types du domaine (spec §2.2, « Libellés dérivés des types »).
// Purs et sans horloge : une IsoDate est découpée, jamais convertie en Date (fuseau).
import type { DateKind, IsoDate, Unit } from '../domain/types'

const NUMBER_FR = new Intl.NumberFormat('fr-FR')

/** « 4 pièces », « 1 pièce », « 300 g », « 1,5 kg » : seule l'unité « pièce » prend un pluriel. */
export function formatQuantity(quantity: number, unit: Unit): string {
  const label = unit === 'pièce' && quantity > 1 ? 'pièces' : unit
  return `${NUMBER_FR.format(quantity)} ${label}`
}

/** « 2026-12-13 » → « 13/12 ». */
export function formatShortDate(date: IsoDate): string {
  const [, month, day] = date.split('-')
  return `${day}/${month}`
}

/** Développé de l'abréviation, pour l'attribut `title` de `<abbr>`. */
export const DATE_KIND_TITLE: Record<DateKind, string> = {
  DLC: 'Date limite de consommation',
  DDM: 'Date de durabilité minimale',
}
