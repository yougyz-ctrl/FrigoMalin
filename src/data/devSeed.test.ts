import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addDays } from '../domain/dates';
import type { StockItem } from '../domain/types';
import { FrigoMalinDb } from './db';
import { seedDevDatabase } from './devSeed';

const TODAY = '2026-12-11';

let db: FrigoMalinDb;

beforeEach(() => {
  db = new FrigoMalinDb(`frigomalin-test-${crypto.randomUUID()}`);
});

afterEach(async () => {
  await db.delete();
});

describe('seedDevDatabase', () => {
  it('remplace les données locales par le jeu de test daté par rapport à J', async () => {
    const existing: StockItem = {
      id: 'existant',
      name: 'Aliment saisi',
      quantity: 1,
      unit: 'pièce',
      location: 'frigo',
      status: 'en-stock',
      addedOn: TODAY,
    };
    await db.items.add(existing);

    await seedDevDatabase(TODAY, db);

    expect(await db.items.count()).toBe(40);
    expect(await db.movements.count()).toBe(5);
    expect(await db.items.get('existant')).toBeUndefined();
    const yaourt = (await db.items.toArray()).find((item) => item.name === 'Yaourt nature x4');
    expect(yaourt?.expiresOn).toBe(addDays(TODAY, 3));
  });
});
