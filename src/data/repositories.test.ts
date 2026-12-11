import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addDays } from '../domain/dates';
import type { StockItem } from '../domain/types';
import { FrigoMalinDb } from './db';
import { createRepositories } from './repositories';

const TODAY = '2026-12-11';

let db: FrigoMalinDb;

beforeEach(() => {
  db = new FrigoMalinDb(`frigomalin-test-${crypto.randomUUID()}`);
});

afterEach(async () => {
  await db.delete();
});

describe('createRepositories', () => {
  it('fournit un dépôt de stock branché sur la base donnée', async () => {
    const item: StockItem = {
      id: 'a',
      name: 'Yaourt nature',
      quantity: 4,
      unit: 'pièce',
      location: 'frigo',
      status: 'en-stock',
      addedOn: TODAY,
      expiresOn: addDays(TODAY, 2),
      dateKind: 'DLC',
    };
    const { stock } = createRepositories(db);
    await stock.add(item);
    expect(await db.items.toArray()).toEqual([item]);
    expect(await stock.listInStock('frigo')).toEqual([item]);
  });
});
