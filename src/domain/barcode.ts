// Clé de contrôle GTIN (ADR-0007, point à trancher n° 3, accepté) : le scanner
// ignore un code dont la clé est invalide et poursuit la détection, ce qui écarte
// les lectures partielles ; le même contrôle sert au code saisi au clavier avant
// toute recherche Open Food Facts.

// Noms des formats de BarcodeDetector retenus par l'ADR-0007 (option 1).
export const GTIN_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as const;
export type GtinFormat = (typeof GTIN_FORMATS)[number];

const LENGTHS: Readonly<Record<GtinFormat, number>> = {
  ean_13: 13,
  ean_8: 8,
  upc_a: 12,
  upc_e: 8,
};

// Somme pondérée GS1 : depuis la droite, hors clé, poids 3 puis 1 en alternance.
function hasValidCheckDigit(digits: string): boolean {
  let sum = 0;
  for (let i = digits.length - 2, weight = 3; i >= 0; i -= 1, weight = 4 - weight) {
    sum += Number(digits[i]) * weight;
  }
  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1]);
}

// UPC-E (système 0 ou 1) → UPC-A selon le dernier chiffre du corps : la clé
// d'un UPC-E est celle de l'UPC-A développé.
function expandUpcE(code: string): string | undefined {
  const system = code[0];
  if (system !== '0' && system !== '1') return undefined;
  const [d1, d2, d3, d4, d5, d6] = code.slice(1, 7);
  const check = code[7];
  let body: string;
  if (d6 === '0' || d6 === '1' || d6 === '2') body = `${d1}${d2}${d6}0000${d3}${d4}${d5}`;
  else if (d6 === '3') body = `${d1}${d2}${d3}00000${d4}${d5}`;
  else if (d6 === '4') body = `${d1}${d2}${d3}${d4}00000${d5}`;
  else body = `${d1}${d2}${d3}${d4}${d5}0000${d6}`;
  return `${system}${body}${check}`;
}

function isValidFor(code: string, format: GtinFormat): boolean {
  if (code.length !== LENGTHS[format] || !/^\d+$/.test(code)) return false;
  if (format !== 'upc_e') return hasValidCheckDigit(code);
  const upcA = expandUpcE(code);
  return upcA !== undefined && hasValidCheckDigit(upcA);
}

/**
 * Vrai si `code` n'a que des chiffres, a la longueur du format et une clé GTIN
 * valide. Sans `format` (saisie au clavier), il suffit qu'un des formats convienne :
 * 8 chiffres peuvent être un EAN-8 ou un UPC-E.
 */
export function isValidGtin(code: string, format?: GtinFormat): boolean {
  if (format !== undefined) return isValidFor(code, format);
  return GTIN_FORMATS.some((candidate) => isValidFor(code, candidate));
}
