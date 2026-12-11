import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { createStockItem, type StockItemDraft } from './stockItem';

const TODAY = '2026-12-11';

const draft: StockItemDraft = {
  name: '  Yaourt nature  ',
  quantity: 4,
  unit: 'pièce',
  location: 'frigo',
  expiresOn: addDays(TODAY, 3),
  dateKind: 'DLC',
};

describe('createStockItem', () => {
  it('saisie valide → aliment en stock, nom nettoyé, ajouté à J', () => {
    expect(createStockItem(draft, 'id-1', TODAY)).toEqual({
      ok: true,
      item: {
        id: 'id-1',
        name: 'Yaourt nature',
        quantity: 4,
        unit: 'pièce',
        location: 'frigo',
        status: 'en-stock',
        addedOn: TODAY,
        expiresOn: addDays(TODAY, 3),
        dateKind: 'DLC',
      },
    });
  });

  it('sans date ni type → aliment sans date', () => {
    const result = createStockItem(
      { name: 'Riz', quantity: 1, unit: 'kg', location: 'placard' },
      'id-2',
      TODAY,
    );
    expect(result.ok && result.item.expiresOn).toBe(undefined);
    expect(result.ok).toBe(true);
  });

  it.each(['', '   '])('nom vide (%j) → refusé', (name) => {
    expect(createStockItem({ ...draft, name }, 'id', TODAY)).toEqual({
      ok: false,
      reason: 'nom-vide',
    });
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('quantité %d → refusée', (quantity) => {
    expect(createStockItem({ ...draft, quantity }, 'id', TODAY)).toEqual({
      ok: false,
      reason: 'quantité-invalide',
    });
  });

  it('date sans type → refusée', () => {
    expect(createStockItem({ ...draft, dateKind: undefined }, 'id', TODAY)).toEqual({
      ok: false,
      reason: 'date-sans-type',
    });
  });

  it('type sans date → refusé', () => {
    expect(createStockItem({ ...draft, expiresOn: undefined }, 'id', TODAY)).toEqual({
      ok: false,
      reason: 'type-sans-date',
    });
  });

  // M1 : le code-barres scanné ou saisi est conservé dans l'aliment.
  it('code-barres → conservé, nettoyé des espaces', () => {
    const result = createStockItem({ ...draft, barcode: ' 3017620422003 ' }, 'id', TODAY);
    expect(result.ok && result.item.barcode).toBe('3017620422003');
  });

  it.each([undefined, '', '   '])('code-barres absent ou vide (%j) → propriété absente', (barcode) => {
    const result = createStockItem({ ...draft, barcode }, 'id', TODAY);
    expect(result.ok).toBe(true);
    expect(result.ok && 'barcode' in result.item).toBe(false);
  });
});
