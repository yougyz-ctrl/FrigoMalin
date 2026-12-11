import { describe, expect, it } from 'vitest';
import { STORAGE_LOCATIONS, UNITS, type DateKind, type StorageLocation } from '../domain/types';
import { addDays } from '../domain/dates';
import { buildSeed, ean13CheckDigit } from './seed';

const TODAY = '2026-12-10';
const { items, movements } = buildSeed(TODAY);

describe('buildSeed', () => {
  it('produit 40 aliments aux ids uniques', () => {
    expect(items).toHaveLength(40);
    expect(new Set(items.map((i) => i.id)).size).toBe(40);
  });

  it('couvre chaque emplacement (20 / 8 / 12) et chaque unité', () => {
    const count = (loc: StorageLocation) => items.filter((i) => i.location === loc).length;
    expect(STORAGE_LOCATIONS.map(count)).toEqual([20, 8, 12]);
    for (const unit of UNITS) expect(items.some((i) => i.unit === unit)).toBe(true);
  });

  it.each<[string, StorageLocation | undefined, DateKind, number]>([
    ['DLC à J−1', undefined, 'DLC', -1],
    ['DLC à J', undefined, 'DLC', 0],
    ['DLC à J+3', undefined, 'DLC', 3],
    ['DLC à J+4', undefined, 'DLC', 4],
    ['DDM à J−10', undefined, 'DDM', -10],
    ['DDM à J+4', undefined, 'DDM', 4],
    ['congélateur avec DLC à J+2', 'congélateur', 'DLC', 2],
  ])('couvre le cas M2 « %s »', (_label, location, dateKind, inDays) => {
    const expiresOn = addDays(TODAY, inDays);
    const found = items.some(
      (i) =>
        i.status === 'en-stock' &&
        i.dateKind === dateKind &&
        i.expiresOn === expiresOn &&
        (location === undefined || i.location === location),
    );
    expect(found).toBe(true);
  });

  it('contient au moins 5 aliments en stock sans date', () => {
    expect(items.filter((i) => i.status === 'en-stock' && i.expiresOn === undefined).length).toBeGreaterThanOrEqual(5);
  });

  it('a une date limite et un type présents ensemble ou absents ensemble', () => {
    for (const i of items) expect(i.expiresOn === undefined).toBe(i.dateKind === undefined);
    for (const m of movements) expect(m.expiresOn === undefined).toBe(m.dateKind === undefined);
  });

  it('donne des EAN-13 valides, de préfixe 200-299, à environ deux tiers des aliments', () => {
    const barcodes = items.flatMap((i) => (i.barcode === undefined ? [] : [i.barcode]));
    expect(barcodes.length).toBeGreaterThanOrEqual(24);
    expect(barcodes.length).toBeLessThanOrEqual(30);
    for (const code of barcodes) {
      expect(code).toMatch(/^2\d{12}$/);
      expect(Number(code.charAt(12))).toBe(ean13CheckDigit(code.slice(0, 12)));
    }
    expect(new Set(barcodes).size).toBe(barcodes.length);
  });

  it('a des quantités positives en stock et nulles une fois sorti du stock', () => {
    for (const i of items) {
      if (i.status === 'en-stock') expect(i.quantity).toBeGreaterThan(0);
      else expect(i.quantity).toBe(0);
    }
  });

  it("a un historique cohérent : un mouvement final par aliment sorti, J−31 compris, et une consommation après DDM", () => {
    const itemIds = new Set(items.map((i) => i.id));
    for (const m of movements) {
      expect(itemIds.has(m.itemId)).toBe(true);
      expect(m.at <= TODAY).toBe(true);
    }
    for (const i of items.filter((x) => x.status !== 'en-stock')) {
      expect(movements.some((m) => m.itemId === i.id && m.kind === i.status)).toBe(true);
    }
    expect(movements.some((m) => m.at === addDays(TODAY, -31))).toBe(true);
    expect(
      movements.some((m) => m.kind === 'consommé' && m.dateKind === 'DDM' && m.expiresOn !== undefined && m.expiresOn < m.at),
    ).toBe(true);
  });

  it('ne date aucun ajout dans le futur', () => {
    for (const i of items) expect(i.addedOn <= TODAY).toBe(true);
  });

  it('est déterministe', () => {
    expect(buildSeed(TODAY)).toEqual(buildSeed(TODAY));
  });
});
