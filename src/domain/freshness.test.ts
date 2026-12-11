import { describe, expect, it } from 'vitest'
import { addDays } from './dates'
import { freshnessOf, sortByUrgency } from './freshness'
import type { DateKind, ExpiryInfo, FreshnessStatus, StorageLocation } from './types'

// Cas de docs/mvp.md §2, critère M2, J fixé dans les données (pas d'horloge simulée).
const TODAY = '2026-12-11'

describe('freshnessOf : cas du critère M2', () => {
  it.each<[string, StorageLocation, DateKind, number, FreshnessStatus]>([
    ['DLC à J−1 → Périmé', 'frigo', 'DLC', -1, 'périmé'],
    ['DLC à J → À consommer vite', 'frigo', 'DLC', 0, 'à-consommer-vite'],
    ['DLC à J+3 → À consommer vite', 'frigo', 'DLC', 3, 'à-consommer-vite'],
    ['DLC à J+4 → OK', 'frigo', 'DLC', 4, 'ok'],
    ['DDM à J−10 → DDM dépassée', 'placard', 'DDM', -10, 'ddm-dépassée'],
    ['DDM à J+4 → OK', 'placard', 'DDM', 4, 'ok'],
    ['congélateur, DLC à J+2 → OK', 'congélateur', 'DLC', 2, 'ok'],
    ['congélateur, DLC à J−1 → Périmé', 'congélateur', 'DLC', -1, 'périmé'],
    ['congélateur, DDM à J−1 → DDM dépassée', 'congélateur', 'DDM', -1, 'ddm-dépassée'],
  ])('%s', (_label, location, dateKind, offset, expected) => {
    expect(freshnessOf({ location, expiresOn: addDays(TODAY, offset), dateKind }, TODAY)).toBe(expected)
  })

  it('sans date → Sans date', () => {
    expect(freshnessOf({ location: 'frigo' }, TODAY)).toBe('sans-date')
  })
})

describe('freshnessOf : cas complémentaires', () => {
  it.each<[string, StorageLocation, DateKind, number, FreshnessStatus]>([
    ['DDM à J+3 → À consommer vite', 'placard', 'DDM', 3, 'à-consommer-vite'],
    ['DDM à J → À consommer vite', 'placard', 'DDM', 0, 'à-consommer-vite'],
  ])('%s', (_label, location, dateKind, offset, expected) => {
    expect(freshnessOf({ location, expiresOn: addDays(TODAY, offset), dateKind }, TODAY)).toBe(expected)
  })

  it.each([-1, -30, -365])('DDM dépassée à J%i → jamais Périmé', (offset) => {
    const status = freshnessOf({ location: 'placard', expiresOn: addDays(TODAY, offset), dateKind: 'DDM' }, TODAY)
    expect(status).not.toBe('périmé')
    expect(status).toBe('ddm-dépassée')
  })
})

describe('freshnessOf : seuil de 3 jours à cheval sur l’année', () => {
  const NEW_YEAR_EVE = '2026-12-29'

  it.each<[string, string, FreshnessStatus]>([
    ['DLC au 2027-01-01 (J+3) → À consommer vite', '2027-01-01', 'à-consommer-vite'],
    ['DLC au 2027-01-02 (J+4) → OK', '2027-01-02', 'ok'],
  ])('%s', (_label, expiresOn, expected) => {
    expect(freshnessOf({ location: 'frigo', expiresOn, dateKind: 'DLC' }, NEW_YEAR_EVE)).toBe(expected)
  })
})

describe('sortByUrgency : ordre du critère M2', () => {
  type Case = { id: string; location: StorageLocation } & ExpiryInfo
  const dated = (id: string, location: StorageLocation, dateKind: DateKind, offset: number): Case => ({
    id,
    location,
    dateKind,
    expiresOn: addDays(TODAY, offset),
  })

  // Les 10 cas de M2, mélangés. Égalités exactes (statut et date) : h/a (Périmé, J−1) et f/d (OK, J+4).
  const shuffled: Case[] = [
    { id: 'j-sans-date', location: 'placard' },
    dated('f-ddm-j+4', 'placard', 'DDM', 4),
    dated('i-congel-ddm-j-1', 'congélateur', 'DDM', -1),
    dated('c-dlc-j+3', 'frigo', 'DLC', 3),
    dated('h-congel-dlc-j-1', 'congélateur', 'DLC', -1),
    dated('a-dlc-j-1', 'frigo', 'DLC', -1),
    dated('d-dlc-j+4', 'frigo', 'DLC', 4),
    dated('g-congel-dlc-j+2', 'congélateur', 'DLC', 2),
    dated('b-dlc-j', 'frigo', 'DLC', 0),
    dated('e-ddm-j-10', 'placard', 'DDM', -10),
  ]

  it('Périmé → À consommer vite → DDM dépassée → OK → Sans date, puis date croissante', () => {
    expect(sortByUrgency(shuffled, TODAY).map((item) => freshnessOf(item, TODAY))).toEqual([
      'périmé',
      'périmé',
      'à-consommer-vite',
      'à-consommer-vite',
      'ddm-dépassée',
      'ddm-dépassée',
      'ok',
      'ok',
      'ok',
      'sans-date',
    ])
  })

  it('même statut → départagé par la date croissante, et tri stable en cas d’égalité', () => {
    expect(sortByUrgency(shuffled, TODAY).map((item) => item.id)).toEqual([
      'h-congel-dlc-j-1',
      'a-dlc-j-1',
      'b-dlc-j',
      'c-dlc-j+3',
      'e-ddm-j-10',
      'i-congel-ddm-j-1',
      'g-congel-dlc-j+2',
      'f-ddm-j+4',
      'd-dlc-j+4',
      'j-sans-date',
    ])
  })

  it('stable : deux aliments identiques gardent l’ordre d’entrée', () => {
    const first = dated('premier', 'frigo', 'DLC', 2)
    const second = dated('second', 'frigo', 'DLC', 2)
    expect(sortByUrgency([first, second], TODAY).map((item) => item.id)).toEqual(['premier', 'second'])
    expect(sortByUrgency([second, first], TODAY).map((item) => item.id)).toEqual(['second', 'premier'])
  })

  it('renvoie une copie sans modifier l’entrée', () => {
    const input = [...shuffled]
    const sorted = sortByUrgency(input, TODAY)
    expect(sorted).not.toBe(input)
    expect(input).toEqual(shuffled)
  })
})
