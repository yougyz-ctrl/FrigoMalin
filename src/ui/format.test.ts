import { describe, expect, it } from 'vitest'
import { addDays } from '../domain/dates'
import { formatQuantity, formatShortDate } from './format'

const TODAY = '2026-12-11'

describe('formatQuantity (spec §2.2, cas 5)', () => {
  it.each([
    [4, 'pièce', '4 pièces'],
    [1, 'pièce', '1 pièce'],
    [300, 'g', '300 g'],
    [1.5, 'kg', '1,5 kg'],
    [1, 'L', '1 L'],
    [500, 'ml', '500 ml'],
  ] as const)('%s + %s → « %s »', (quantity, unit, expected) => {
    expect(formatQuantity(quantity, unit)).toBe(expected)
  })
})

describe('formatShortDate', () => {
  it('J+2 (2026-12-13) → « 13/12 »', () => {
    expect(formatShortDate(addDays(TODAY, 2))).toBe('13/12')
  })
})
