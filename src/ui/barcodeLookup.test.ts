import { describe, expect, it } from 'vitest'
import type { OffLookupResult } from '../data/openFoodFacts'
import type { AddItemValues } from './addItem'
import {
  applyLookup,
  checkTypedBarcode,
  focusAfterLookup,
  lookupMessage,
  SCAN_FAILURE_MESSAGE,
  scanFollowUp,
  searchingMessage,
} from './barcodeLookup'

// Scan et recherche du code-barres (docs/mvp.md M1, ADR-0007 §7) : chaque issue mène à la fiche
// préremplie ou au formulaire manuel, code conservé quand il existe.
const NUTELLA = '3017620422003'

const EMPTY: AddItemValues = {
  name: '',
  quantity: '1',
  unit: 'pièce',
  location: 'frigo',
  expiresOn: '',
  dateKind: '',
  barcode: '',
}

const FOUND: OffLookupResult = {
  kind: 'trouve',
  name: 'Nutella',
  imageUrl: 'https://images.openfoodfacts.org/images/products/x.jpg',
}

describe('scanFollowUp', () => {
  it('code détecté → recherche Open Food Facts avec ce code', () => {
    expect(scanFollowUp({ kind: 'detecte', code: NUTELLA })).toEqual({ kind: 'rechercher', code: NUTELLA })
  })

  it.each(['non-pris-en-charge', 'refuse', 'camera-indisponible'] as const)(
    '%s → formulaire manuel avec le message de l’ADR-0007 §7',
    (kind) => {
      expect(scanFollowUp({ kind })).toEqual({ kind: 'saisie-manuelle', message: SCAN_FAILURE_MESSAGE[kind] })
    },
  )

  it('annulé → le viseur se ferme, sans message ni relance', () => {
    expect(scanFollowUp({ kind: 'annule' })).toEqual({ kind: 'fermer' })
  })
})

describe('SCAN_FAILURE_MESSAGE', () => {
  it('reprend les textes de l’ADR-0007 §7', () => {
    expect(SCAN_FAILURE_MESSAGE['non-pris-en-charge']).toBe(
      'Le scan n’est pas disponible sur ce navigateur : saisis le code-barres ou le nom.',
    )
    expect(SCAN_FAILURE_MESSAGE.refuse).toBe('Accès à la caméra refusé : saisis le code-barres ou le nom.')
    expect(SCAN_FAILURE_MESSAGE['camera-indisponible']).toMatch(/saisis le code-barres ou le nom\.$/)
  })
})

describe('checkTypedBarcode', () => {
  it('code valide, espaces autour retirés → accepté', () => {
    expect(checkTypedBarcode(` ${NUTELLA} `)).toEqual({ ok: true, code: NUTELLA })
  })

  it.each(['3017620422004', '301762042200', '30176204220a3'])('%s → refusé avant toute requête', (input) => {
    const check = checkTypedBarcode(input)
    expect(check.ok).toBe(false)
    expect(!check.ok && check.message).toMatch(/chiffres/)
  })

  it('champ vide → refusé, avec un message qui dit quoi saisir', () => {
    const check = checkTypedBarcode('   ')
    expect(check.ok).toBe(false)
    expect(!check.ok && check.message).toMatch(/Saisis le code-barres/)
  })
})

describe('applyLookup', () => {
  it('trouvé → nom et code-barres préremplis, le reste de la saisie conservé', () => {
    const values = { ...EMPTY, quantity: '2', location: 'placard' } as const
    expect(applyLookup(values, NUTELLA, FOUND)).toEqual({ ...values, name: 'Nutella', barcode: NUTELLA })
  })

  it.each([{ kind: 'inconnu' }, { kind: 'indisponible' }] as const)(
    '$kind → code conservé, nom déjà saisi gardé',
    (result) => {
      const values = { ...EMPTY, name: 'Pâte à tartiner' }
      expect(applyLookup(values, NUTELLA, result)).toEqual({ ...values, barcode: NUTELLA })
    },
  )

  it('ne modifie pas la saisie reçue', () => {
    const values = { ...EMPTY }
    applyLookup(values, NUTELLA, FOUND)
    expect(values).toEqual(EMPTY)
  })
})

describe('lookupMessage et focusAfterLookup', () => {
  it('trouvé → nom annoncé ; le focus va à l’emplacement (≤ 4 interactions)', () => {
    expect(lookupMessage(FOUND)).toContain('Nutella')
    expect(focusAfterLookup(FOUND)).toBe('location')
  })

  it.each([{ kind: 'inconnu' }, { kind: 'indisponible' }] as const)(
    '$kind → message clair, code conservé ; le focus va au nom',
    (result) => {
      expect(lookupMessage(result)).toMatch(/code-barres est conservé/)
      expect(focusAfterLookup(result)).toBe('name')
    },
  )

  it('inconnu et indisponible se distinguent', () => {
    expect(lookupMessage({ kind: 'inconnu' })).not.toBe(lookupMessage({ kind: 'indisponible' }))
  })

  it('recherche en cours : le code est annoncé', () => {
    expect(searchingMessage(NUTELLA)).toContain(NUTELLA)
  })
})
