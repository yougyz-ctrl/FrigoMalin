import { describe, expect, it } from 'vitest'
import { addDays } from '../domain/dates'
import { createStockItem, STOCK_ITEM_REJECTIONS } from '../domain/stockItem'
import { REJECTION_DISPLAY, toDraft, type AddItemValues } from './addItem'

// Saisie manuelle (docs/mvp.md M1, repli manuel) : l'UI convertit les champs, le domaine décide.
const TODAY = '2026-12-11'

const VALID: AddItemValues = {
  name: 'Crème fraîche',
  quantity: '200',
  unit: 'g',
  location: 'frigo',
  expiresOn: addDays(TODAY, 1),
  dateKind: 'DLC',
  barcode: '',
}

/** Champ désigné par le refus du domaine pour une saisie donnée. */
function rejectedField(values: AddItemValues) {
  const result = createStockItem(toDraft(values), 'id-1', TODAY)
  return result.ok ? undefined : REJECTION_DISPLAY[result.reason].field
}

describe('toDraft', () => {
  it('convertit une saisie complète sans rien décider à la place du domaine', () => {
    expect(toDraft(VALID)).toEqual({
      name: 'Crème fraîche',
      quantity: 200,
      unit: 'g',
      location: 'frigo',
      expiresOn: addDays(TODAY, 1),
      dateKind: 'DLC',
    })
  })

  it('champs de date vides : date et type absents', () => {
    const draft = toDraft({ ...VALID, expiresOn: '', dateKind: '' })
    expect(draft.expiresOn).toBeUndefined()
    expect(draft.dateKind).toBeUndefined()
  })

  it('code-barres vide : absent ; sinon transmis au domaine, qui le nettoie', () => {
    expect(toDraft(VALID).barcode).toBeUndefined()
    expect(toDraft({ ...VALID, barcode: '   ' }).barcode).toBeUndefined()
    expect(toDraft({ ...VALID, barcode: '3017620422003' }).barcode).toBe('3017620422003')
  })

  it('quantité vide ou illisible : NaN, que le domaine refuse', () => {
    expect(toDraft({ ...VALID, quantity: '' }).quantity).toBeNaN()
    expect(toDraft({ ...VALID, quantity: 'abc' }).quantity).toBeNaN()
    expect(toDraft({ ...VALID, quantity: '1.5' }).quantity).toBe(1.5)
  })

  it('saisie valide : aliment créé en stock, ajouté à J', () => {
    const result = createStockItem(toDraft(VALID), 'id-1', TODAY)
    expect(result).toEqual({
      ok: true,
      item: { ...toDraft(VALID), id: 'id-1', status: 'en-stock', addedOn: TODAY },
    })
  })
})

describe('REJECTION_DISPLAY', () => {
  it('chaque motif de refus du domaine a un message en français non vide', () => {
    for (const reason of STOCK_ITEM_REJECTIONS) {
      expect(REJECTION_DISPLAY[reason].message.length).toBeGreaterThan(0)
    }
  })

  it('chaque refus est relié au champ à corriger', () => {
    expect(rejectedField({ ...VALID, name: '   ' })).toBe('name')
    expect(rejectedField({ ...VALID, quantity: '0' })).toBe('quantity')
    expect(rejectedField({ ...VALID, quantity: '' })).toBe('quantity')
    expect(rejectedField({ ...VALID, dateKind: '' })).toBe('dateKind')
    expect(rejectedField({ ...VALID, expiresOn: '' })).toBe('expiresOn')
    expect(rejectedField(VALID)).toBeUndefined()
  })

  it('aucun message ne culpabilise ni ne parle de « périmé »', () => {
    for (const reason of STOCK_ITEM_REJECTIONS) {
      expect(REJECTION_DISPLAY[reason].message).not.toMatch(/périm|erreur|invalide/i)
    }
  })
})
