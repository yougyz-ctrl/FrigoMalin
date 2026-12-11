// Arithmétique de dates du domaine : pure, la date du jour est toujours passée en paramètre.
import type { IsoDate } from './types'

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

const MS_PER_DAY = 86_400_000

/**
 * Jour calendaire UTC (nombre de jours depuis l'époque) d'une date AAAA-MM-JJ.
 * Lève une erreur si la date est mal formée ou n'existe pas (ex. 2026-13-01, 2026-02-30) :
 * Date.UTC normaliserait silencieusement ces valeurs, ce qui fausserait le délai affiché.
 */
function toUtcDay(date: IsoDate): number {
  const match = ISO_DATE.exec(date)
  if (!match) throw new Error(`Date invalide, attendu AAAA-MM-JJ : ${date}`)
  const [, y, m, d] = match
  const ms = Date.UTC(Number(y), Number(m) - 1, Number(d))
  if (new Date(ms).toISOString().slice(0, 10) !== date) {
    throw new Error(`Date inexistante : ${date}`)
  }
  return ms / MS_PER_DAY
}

/**
 * Ajoute `days` jours à une date AAAA-MM-JJ, en UTC pour ignorer le fuseau et l'heure d'été.
 * Passe par toUtcDay pour refuser une date inexistante (2026-02-30) au lieu de la normaliser
 * en silence vers le 3 mars : une date saisie fausse ne doit pas devenir une autre date valide.
 */
export function addDays(date: IsoDate, days: number): IsoDate {
  return new Date((toUtcDay(date) + days) * MS_PER_DAY).toISOString().slice(0, 10)
}

/**
 * Nombre de jours calendaires de `today` à `date` : 0 le jour même, négatif si la date est passée.
 * Calcul en UTC, comme addDays : minuit UTC à minuit UTC fait toujours 24 h, donc l'heure d'été
 * ne décale jamais le résultat. Source unique du délai (BadgeUrgence, futur seuil de 3 jours du statut).
 */
export function daysUntil(today: IsoDate, date: IsoDate): number {
  return toUtcDay(date) - toUtcDay(today)
}
