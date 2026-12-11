import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FrigoMalinDb } from './db';
import { addDays } from '../domain/dates';
import { seedDatabase } from './seed';

const TODAY = '2026-12-10';
let db: FrigoMalinDb;

beforeEach(async () => {
  db = new FrigoMalinDb(`frigomalin-test-${crypto.randomUUID()}`);
  await seedDatabase(db, TODAY);
});

afterEach(async () => {
  await db.delete();
});

describe('seedDatabase', () => {
  it('remplit les tables', async () => {
    expect(await db.items.count()).toBe(40);
    expect(await db.movements.count()).toBe(5);
  });

  it('remplace les données au lieu de les dupliquer', async () => {
    await seedDatabase(db, TODAY);
    expect(await db.items.count()).toBe(40);
    expect(await db.movements.count()).toBe(5);
  });
});

describe('requêtes indexées', () => {
  it('filtre par emplacement', async () => {
    expect(await db.items.where('location').equals('placard').count()).toBe(12);
  });

  it("exclut de l'inventaire les aliments consommés ou jetés", async () => {
    expect(await db.items.where('status').equals('en-stock').count()).toBe(36);
  });

  it('trie par date limite, sans les aliments sans date', async () => {
    const sorted = await db.items.orderBy('expiresOn').toArray();
    expect(sorted).toHaveLength(34);
    const dates = sorted.map((i) => i.expiresOn ?? '');
    expect(dates).toEqual([...dates].sort());
  });

  it('lit les mouvements des 30 derniers jours', async () => {
    const recent = await db.movements.where('at').aboveOrEqual(addDays(TODAY, -30)).toArray();
    expect(recent.map((m) => m.kind).sort()).toEqual(['consommé', 'consommé', 'consommé', 'jeté']);
  });

  it('filtre les aliments en stock par emplacement en une requête', async () => {
    expect(await db.items.where('[status+location]').equals(['en-stock', 'frigo']).count()).toBe(18);
  });

  it('trie les aliments en stock par date limite en une requête', async () => {
    const sorted = await db.items
      .where('[status+expiresOn]')
      .between(['en-stock', ''], ['en-stock', '\uffff'])
      .toArray();
    expect(sorted).toHaveLength(30);
    expect(sorted.every((i) => i.status === 'en-stock')).toBe(true);
    expect(sorted[0]?.expiresOn).toBe(addDays(TODAY, -10));
  });

  it('retrouve un aliment par code-barres', async () => {
    const first = await db.items.where('barcode').startsWith('250').first();
    expect(first).toBeDefined();
  });
});
