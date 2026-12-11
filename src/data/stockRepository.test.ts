import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FrigoMalinDb } from './db';
import { createStockRepository, type StockRepository } from './stockRepository';
import { addDays } from '../domain/dates';
import type { Movement, StockItem, StockStatus, StorageLocation } from '../domain/types';

const TODAY = '2026-12-10';
let db: FrigoMalinDb;
let repo: StockRepository;

function item(
  id: string,
  location: StorageLocation,
  status: StockStatus = 'en-stock',
): StockItem {
  return {
    id,
    name: `Aliment ${id}`,
    quantity: status === 'en-stock' ? 1 : 0,
    unit: 'pièce',
    location,
    status,
    addedOn: TODAY,
    expiresOn: addDays(TODAY, 3),
    dateKind: 'DLC',
  };
}

const ids = (items: StockItem[]): string[] => items.map((i) => i.id).sort();

beforeEach(() => {
  db = new FrigoMalinDb(`frigomalin-test-${crypto.randomUUID()}`);
  repo = createStockRepository(db);
});

afterEach(async () => {
  await db.delete();
});

describe('listInStock', () => {
  it('exclut les aliments consommés et jetés', async () => {
    await db.items.bulkAdd([
      item('a', 'frigo'),
      item('b', 'placard'),
      item('c', 'frigo', 'consommé'),
      item('d', 'congélateur', 'jeté'),
    ]);
    expect(ids(await repo.listInStock())).toEqual(['a', 'b']);
  });

  it("ne renvoie que les aliments en stock de l'emplacement demandé", async () => {
    await db.items.bulkAdd([
      item('a', 'frigo'),
      item('b', 'placard'),
      item('c', 'frigo', 'jeté'),
      item('d', 'congélateur'),
    ]);
    expect(ids(await repo.listInStock('frigo'))).toEqual(['a']);
  });

  it('renvoie [] sur une base vide', async () => {
    expect(await repo.listInStock()).toEqual([]);
    expect(await repo.listInStock('frigo')).toEqual([]);
  });

  it('renvoie [] pour un emplacement sans aliment en stock', async () => {
    await db.items.bulkAdd([item('a', 'frigo'), item('b', 'placard', 'consommé')]);
    expect(await repo.listInStock('placard')).toEqual([]);
  });
});

describe('add', () => {
  it("retrouve l'aliment ajouté à l'identique", async () => {
    const added: StockItem = { ...item('a', 'frigo'), barcode: '3017620422003' };
    await repo.add(added);
    expect(await repo.listInStock()).toEqual([added]);
  });

  it("retrouve un aliment sans date à l'identique", async () => {
    const added: StockItem = {
      id: 'sans-date',
      name: 'Riz',
      quantity: 500,
      unit: 'g',
      location: 'placard',
      status: 'en-stock',
      addedOn: TODAY,
    };
    await repo.add(added);
    expect(await repo.listInStock('placard')).toEqual([added]);
  });
});

describe('remove', () => {
  it("fait disparaître l'aliment sans écrire de mouvement", async () => {
    const movement: Movement = {
      id: 'm1',
      itemId: 'b',
      itemName: 'Aliment b',
      kind: 'consommé',
      quantity: 1,
      unit: 'pièce',
      at: addDays(TODAY, -1),
    };
    await db.movements.add(movement);
    await repo.add(item('a', 'frigo'));
    await repo.add(item('b', 'frigo'));

    await repo.remove('a');

    expect(ids(await repo.listInStock())).toEqual(['b']);
    expect(await db.items.get('a')).toBeUndefined();
    expect(await db.movements.toArray()).toEqual([movement]);
  });

  it("ne lève pas d'erreur pour un id inconnu", async () => {
    await repo.add(item('a', 'frigo'));
    await expect(repo.remove('inconnu')).resolves.toBeUndefined();
    expect(ids(await repo.listInStock())).toEqual(['a']);
  });
});
