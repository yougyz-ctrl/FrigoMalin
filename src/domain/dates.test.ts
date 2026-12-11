import { describe, expect, it } from 'vitest';
import { addDays, daysUntil } from './dates';

describe('addDays', () => {
  it("traverse les mois, les années et le changement d'heure", () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
  });

  it('refuse une date mal formée', () => {
    expect(() => addDays('10/12/2026', 1)).toThrow();
  });
});

// Cas de docs/design/spec-tokens-et-carte-produit.md §2.4, J fixé dans les données.
describe('daysUntil', () => {
  const J = '2026-12-11';

  it('cas 1 : J → J vaut 0', () => {
    expect(daysUntil(J, J)).toBe(0);
  });

  it('cas 2 : J → J+1 vaut 1', () => {
    expect(daysUntil(J, '2026-12-12')).toBe(1);
  });

  it('cas 3 : J → J+3 vaut 3', () => {
    expect(daysUntil(J, '2026-12-14')).toBe(3);
  });

  it('cas 4 : date passée → négatif', () => {
    expect(daysUntil(J, '2026-12-10')).toBe(-1);
  });

  it("cas 5 : changement d'année", () => {
    expect(daysUntil('2026-12-31', '2027-01-01')).toBe(1);
  });

  it('cas 6 : année bissextile', () => {
    expect(daysUntil('2028-02-28', '2028-03-01')).toBe(2);
  });

  it("cas 7 : passage à l'heure d'été sans effet", () => {
    expect(daysUntil('2026-03-28', '2026-03-30')).toBe(2);
  });

  it('cas 8 : date invalide ou mal formée → erreur', () => {
    expect(() => daysUntil(J, '2026-13-01')).toThrow();
    expect(() => daysUntil(J, '11/12/2026')).toThrow();
    expect(() => daysUntil('2026-13-01', J)).toThrow();
  });
});
