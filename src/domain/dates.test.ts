import { describe, expect, it } from 'vitest'
import { addDays, daysUntil } from './dates'

describe('addDays', () => {
  it("traverse les mois, les années et le changement d'heure", () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
  })

  it('refuse une date mal formée', () => {
    expect(() => addDays('10/12/2026', 1)).toThrow()
  })
})

// Cas de docs/design/spec-tokens-et-carte-produit.md §2.4, J fixé dans les données.
describe('daysUntil', () => {
  const J = '2026-12-11'

  it('cas 1 : J → J vaut 0', () => {
    expect(daysUntil(J, J)).toBe(0)
  })

  it('cas 2 : J → J+1 vaut 1', () => {
    expect(daysUntil(J, '2026-12-12')).toBe(1)
  })

  it('cas 3 : J → J+3 vaut 3', () => {
    expect(daysUntil(J, '2026-12-14')).toBe(3)
  })

  it('cas 4 : date passée → négatif', () => {
    expect(daysUntil(J, '2026-12-10')).toBe(-1)
  })

  it("cas 5 : changement d'année", () => {
    expect(daysUntil('2026-12-31', '2027-01-01')).toBe(1)
  })

  it('cas 6 : année bissextile', () => {
    expect(daysUntil('2028-02-28', '2028-03-01')).toBe(2)
  })

  it("cas 7 : passage à l'heure d'été sans effet", () => {
    expect(daysUntil('2026-03-28', '2026-03-30')).toBe(2)
  })

  it('cas 8 : date invalide ou mal formée → erreur', () => {
    expect(() => daysUntil(J, '2026-13-01')).toThrow()
    expect(() => daysUntil(J, '11/12/2026')).toThrow()
    expect(() => daysUntil('2026-13-01', J)).toThrow()
  })
})

// Cas limites : J fixé dans les données, aucune horloge.
describe('dates : cas limites', () => {
  const J = '2026-12-11'

  it('date inexistante : addDays refuse le 30 février', () => {
    expect(() => addDays('2026-02-30', 1)).toThrow()
  })

  it("date inexistante : daysUntil refuse le 29 février d'une année non bissextile", () => {
    expect(() => daysUntil(J, '2026-02-29')).toThrow()
    expect(() => daysUntil('2026-02-29', J)).toThrow()
  })

  it("règle séculaire : 2100 n'est pas bissextile, le 29 février 2100 est refusé", () => {
    expect(() => daysUntil(J, '2100-02-29')).toThrow()
  })

  it('règle séculaire : 2000 est bissextile, le 29 février 2000 est accepté', () => {
    expect(daysUntil('2000-02-28', '2000-02-29')).toBe(1)
  })

  it('règle séculaire : du 28 février au 1er mars 2100 vaut 1 jour', () => {
    expect(daysUntil('2100-02-28', '2100-03-01')).toBe(1)
  })

  it("passage à l'heure d'hiver : 2 jours du 24 au 26 octobre 2026", () => {
    expect(daysUntil('2026-10-24', '2026-10-26')).toBe(2)
  })

  it("passage à l'heure d'hiver : addDays('2026-10-25', 1) vaut le 26 octobre", () => {
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26')
  })

  it('fin de mois : le 30 avril + 1 jour vaut le 1er mai', () => {
    expect(addDays('2026-04-30', 1)).toBe('2026-05-01')
  })

  it('ajouter 0 jour renvoie la même date', () => {
    expect(addDays(J, 0)).toBe(J)
  })

  it.each<[string, string, string, number]>([
    ['365 jours sur une année non bissextile', '2026-01-01', '2027-01-01', 365],
    ['366 jours sur une année bissextile', '2028-01-01', '2029-01-01', 366],
  ])('longue durée : %s', (_label, from, to, expected) => {
    expect(daysUntil(from, to)).toBe(expected)
  })

  it.each([-400, -1, 0, 1, 400])('réciprocité : daysUntil(d, addDays(d, %i)) vaut %i', (n) => {
    expect(daysUntil(J, addDays(J, n))).toBe(n)
  })
})
