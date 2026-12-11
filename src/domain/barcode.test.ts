import { describe, expect, it } from 'vitest';
import { isValidGtin } from './barcode';

// Codes réels (Nutella 400 g, exemples GS1 publiés) ; chaque clé est recalculée
// à la main dans l'intitulé. Le code invalide ne diffère que par sa clé.
describe('isValidGtin', () => {
  it.each([
    ['EAN-13 3017620422003 (clé 3) → valide', '3017620422003', 'ean_13', true],
    ['EAN-13 3017620422004 (clé attendue 3) → invalide', '3017620422004', 'ean_13', false],
    ['EAN-8 96385074 (clé 4) → valide', '96385074', 'ean_8', true],
    ['EAN-8 96385075 (clé attendue 4) → invalide', '96385075', 'ean_8', false],
    ['UPC-A 036000291452 (clé 2) → valide', '036000291452', 'upc_a', true],
    ['UPC-A 036000291453 (clé attendue 2) → invalide', '036000291453', 'upc_a', false],
    ['UPC-E 01234565 → 012345000065 (clé 5) → valide', '01234565', 'upc_e', true],
    ['UPC-E 01234566 (clé attendue 5) → invalide', '01234566', 'upc_e', false],
    ['UPC-E 04252614 → 042100005264, dernier chiffre 1 → valide', '04252614', 'upc_e', true],
    ['UPC-E 01234531 → 012300000451, dernier chiffre 3 → valide', '01234531', 'upc_e', true],
    ['UPC-E 01234543 → 012340000053, dernier chiffre 4 → valide', '01234543', 'upc_e', true],
    ['UPC-E de système 2 (22345673) → invalide', '22345673', 'upc_e', false],
  ] as const)('%s', (_label, code, format, expected) => {
    expect(isValidGtin(code, format)).toBe(expected);
  });

  it('chaîne vide → invalide', () => {
    expect(isValidGtin('')).toBe(false);
  });

  it('chaîne avec une lettre → invalide', () => {
    expect(isValidGtin('301762042200A')).toBe(false);
  });

  it('chiffres de mauvaise longueur → invalide', () => {
    expect(isValidGtin('30176204220')).toBe(false);
    expect(isValidGtin('301762042200', 'ean_13')).toBe(false);
  });

  it('espaces autour du code → invalide (aucun nettoyage implicite)', () => {
    expect(isValidGtin(' 3017620422003')).toBe(false);
  });

  it('format omis : la longueur choisit le format (saisie au clavier)', () => {
    expect(isValidGtin('3017620422003')).toBe(true);
    expect(isValidGtin('036000291452')).toBe(true);
    expect(isValidGtin('96385074')).toBe(true);
    expect(isValidGtin('04252614')).toBe(true);
  });

  it('format imposé : un UPC-E valide est refusé comme EAN-8 (clé EAN-8 attendue 0)', () => {
    expect(isValidGtin('04252614', 'ean_8')).toBe(false);
  });
});
