// Suite d'un scan ou d'un code saisi (docs/mvp.md M1, ADR-0007 §7) : quoi faire de chaque issue,
// quels champs préremplir et quel message annoncer. Logique pure, testée sans DOM ; le composant
// se contente d'appliquer le résultat.
import type { OffLookupResult } from '../data/openFoodFacts'
import { isValidGtin } from '../domain/barcode'
import type { AddItemValues } from './addItem'
import type { ScanOutcome } from './scanner'

/** Issues du scan qui ouvrent le formulaire manuel avec un message (ADR-0007 §7). */
export type ScanFailureKind = Exclude<ScanOutcome['kind'], 'detecte' | 'annule'>

/** Record : une nouvelle issue d'échec ajoutée à ScanOutcome ne compile pas sans son message. */
export const SCAN_FAILURE_MESSAGE: Record<ScanFailureKind, string> = {
  'non-pris-en-charge': 'Le scan n’est pas disponible sur ce navigateur : saisis le code-barres ou le nom.',
  refuse: 'Accès à la caméra refusé : saisis le code-barres ou le nom.',
  'camera-indisponible': 'Caméra indisponible : saisis le code-barres ou le nom.',
}

export type ScanFollowUp =
  | { kind: 'rechercher'; code: string }
  | { kind: 'saisie-manuelle'; message: string }
  // Décision d'équipe : annulé (sortie, arrière-plan) ferme le viseur, sans relance automatique.
  | { kind: 'fermer' }

export function scanFollowUp(outcome: ScanOutcome): ScanFollowUp {
  switch (outcome.kind) {
    case 'detecte':
      return { kind: 'rechercher', code: outcome.code }
    case 'annule':
      return { kind: 'fermer' }
    default:
      return { kind: 'saisie-manuelle', message: SCAN_FAILURE_MESSAGE[outcome.kind] }
  }
}

export type TypedBarcodeCheck = { ok: true; code: string } | { ok: false; message: string }

/**
 * Code saisi au clavier : clé GTIN vérifiée AVANT toute requête (ADR-0007, point 3), pour ne pas
 * consommer le forfait sur une faute de frappe. Ton neutre : on dit quoi faire.
 */
export function checkTypedBarcode(input: string): TypedBarcodeCheck {
  const code = input.trim()
  if (code === '') return { ok: false, message: 'Saisis le code-barres : les 8, 12 ou 13 chiffres sous les barres.' }
  if (!isValidGtin(code)) {
    return {
      ok: false,
      message: 'Ce code-barres n’est pas reconnu : vérifie les 8, 12 ou 13 chiffres sous les barres.',
    }
  }
  return { ok: true, code }
}

export function searchingMessage(code: string): string {
  return `Code-barres ${code} : recherche du produit…`
}

/**
 * Trouvé : nom et code préremplis. Inconnu ou indisponible : code conservé, nom déjà saisi gardé (M1).
 * Les champs ne portent pas l'image : imageUrl se lit par lookupImageUrl et part en import
 * d'arrière-plan après l'ajout (ADR-0006 §2, S6), sans jamais retarder le formulaire.
 */
export function applyLookup(values: AddItemValues, code: string, result: OffLookupResult): AddItemValues {
  return result.kind === 'trouve' ? { ...values, name: result.name, barcode: code } : { ...values, barcode: code }
}

/** Adresse de l'image de face à importer après l'ajout ; absente si inconnu, indisponible ou sans image. */
export function lookupImageUrl(result: OffLookupResult): string | undefined {
  return result.kind === 'trouve' ? result.imageUrl : undefined
}

/** Image trouvée pour un code précis : elle ne vaut que pour ce code. */
export type FoundImage = { code: string; url: string }

/**
 * Image à importer à l'enregistrement : seulement si le code-barres du champ est encore celui
 * de la recherche. Un code modifié après coup désigne un autre produit : aucune photo (ADR-0006, M1).
 */
export function imageUrlForBarcode(found: FoundImage | undefined, barcode: string): string | undefined {
  return found !== undefined && found.code === barcode.trim() ? found.url : undefined
}

/** Le nom vient d'un tiers : il est rendu en texte React, jamais en HTML. */
export function lookupMessage(result: OffLookupResult): string {
  switch (result.kind) {
    case 'trouve':
      return `Produit trouvé : ${result.name}. Choisis l’emplacement et la date, puis enregistre.`
    case 'inconnu':
      return 'Produit inconnu d’Open Food Facts : saisis son nom. Le code-barres est conservé.'
    case 'indisponible':
      return 'Recherche impossible pour l’instant (réseau ?) : saisis le nom. Le code-barres est conservé.'
  }
}

/** Trouvé : focus sur l'emplacement, 1re des 4 interactions de M1. Sinon : le nom reste à saisir. */
export function focusAfterLookup(result: OffLookupResult): 'location' | 'name' {
  return result.kind === 'trouve' ? 'location' : 'name'
}
