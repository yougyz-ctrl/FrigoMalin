import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FrigoMalinDb } from './db'
import { createPhotoRepository, purgePhoto, type ImageResizer, type PhotoRepository } from './photos'
import { createStockRepository, type StockRepository } from './stockRepository'
import { OFF_TIMEOUT_MS, createOpenFoodFactsClient, type FetchLike } from './openFoodFacts'
import { addDays } from '../domain/dates'
import type { StockItem } from '../domain/types'

const TODAY = '2026-12-10'
const IMAGE_URL = 'https://images.openfoodfacts.org/images/products/301/762/042/2003/front_en.879.200.jpg'
const ITEM: StockItem = {
  id: 'a',
  name: 'Nutella',
  quantity: 1,
  unit: 'pièce',
  location: 'placard',
  status: 'en-stock',
  addedOn: TODAY,
  expiresOn: addDays(TODAY, 30),
  dateKind: 'DDM',
}

let db: FrigoMalinDb
let stock: StockRepository
let calls: string[]
let saveData: boolean
let respond: FetchLike

const jpeg = (type = 'image/jpeg', status = 200) =>
  Promise.resolve(new Response(new Uint8Array([1, 2, 3]), { status, headers: { 'Content-Type': type } }))

const fakeResizer: ImageResizer = {
  resize: async () => ({ type: 'image/jpeg', bytes: new Uint8Array([9, 9]).buffer }),
}

function photos(resizer: ImageResizer = fakeResizer): PhotoRepository {
  const fetchFn: FetchLike = (url, init) => {
    calls.push(url)
    return respond(url, init)
  }
  return createPhotoRepository(db, {
    client: createOpenFoodFactsClient(fetchFn),
    resizer,
    saveData: () => saveData,
  })
}

beforeEach(async () => {
  db = new FrigoMalinDb(`frigomalin-test-${crypto.randomUUID()}`)
  stock = createStockRepository(db)
  calls = []
  saveData = false
  respond = () => jpeg()
  await stock.add(ITEM)
})

afterEach(async () => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  await db.delete()
})

describe('import de la photo Open Food Facts', () => {
  it('import réussi, puis photo lue', async () => {
    const repo = photos()
    expect(await repo.importFromOpenFoodFacts('a', IMAGE_URL)).toBe(true)
    const photo = await repo.get('a')
    expect(photo?.source).toBe('open-food-facts')
    expect(photo?.type).toBe('image/jpeg')
    expect(new Uint8Array(photo?.bytes ?? new ArrayBuffer(0))).toEqual(new Uint8Array([9, 9]))
  })

  it('envoie la requête image sans Referer ni cookie', async () => {
    let init: RequestInit | undefined
    respond = (_url, i) => {
      init = i
      return jpeg()
    }
    await photos().importFromOpenFoodFacts('a', IMAGE_URL)
    expect(init?.referrerPolicy).toBe('no-referrer')
    expect(init?.credentials).toBe('omit')
  })

  it.each<[string, FetchLike, string]>([
    ['404', () => jpeg('image/jpeg', 404), IMAGE_URL],
    ['Content-Type invalide', () => jpeg('text/html'), IMAGE_URL],
    ['réseau coupé (TypeError)', () => Promise.reject(new TypeError('Failed to fetch')), IMAGE_URL],
    [
      'plus de 1 Mo',
      () => Promise.resolve(new Response(new Uint8Array(1_000_001), { headers: { 'Content-Type': 'image/jpeg' } })),
      IMAGE_URL,
    ],
    ['mauvais domaine', () => jpeg(), 'https://evil.example/images/products/x.jpg'],
    ['mauvais chemin', () => jpeg(), 'https://images.openfoodfacts.org/other/x.jpg'],
  ])('%s : aucune photo, aliment intact', async (_cas, fn, url) => {
    respond = fn
    expect(await photos().importFromOpenFoodFacts('a', url)).toBe(false)
    expect(await db.photos.count()).toBe(0)
    expect(await db.items.get('a')).toEqual(ITEM)
  })

  it('mauvais domaine : aucune requête émise', async () => {
    await photos().importFromOpenFoodFacts('a', 'https://evil.example/x.jpg')
    expect(calls).toEqual([])
  })

  it('délai dépassé : aucune photo, aliment intact', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    respond = (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new DOMException('abort', 'AbortError')))
      })
    const pending = photos().importFromOpenFoodFacts('a', IMAGE_URL)
    await vi.advanceTimersByTimeAsync(OFF_TIMEOUT_MS)
    expect(await pending).toBe(false)
    expect(await db.photos.count()).toBe(0)
    expect(await db.items.get('a')).toEqual(ITEM)
  })

  it('réduction impossible : aucune photo', async () => {
    const repo = photos({ resize: async () => undefined })
    expect(await repo.importFromOpenFoodFacts('a', IMAGE_URL)).toBe(false)
    expect(await db.photos.count()).toBe(0)
  })

  it("n'écrase pas une photo utilisateur", async () => {
    const repo = photos()
    const own = { type: 'image/jpeg', bytes: new Uint8Array([7]).buffer }
    expect(await repo.save('a', 'utilisateur', own)).toBe(true)
    expect(await repo.importFromOpenFoodFacts('a', IMAGE_URL)).toBe(false)
    expect((await repo.get('a'))?.source).toBe('utilisateur')
  })

  it("la photo utilisateur remplace celle d'Open Food Facts", async () => {
    const repo = photos()
    await repo.importFromOpenFoodFacts('a', IMAGE_URL)
    await repo.save('a', 'utilisateur', { type: 'image/jpeg', bytes: new Uint8Array([7]).buffer })
    expect((await repo.get('a'))?.source).toBe('utilisateur')
  })

  it('saveData vrai : aucune requête image', async () => {
    saveData = true
    expect(await photos().importFromOpenFoodFacts('a', IMAGE_URL)).toBe(false)
    expect(calls).toEqual([])
    expect(await db.photos.count()).toBe(0)
  })

  it('aliment absent : pas de photo orpheline', async () => {
    expect(await photos().importFromOpenFoodFacts('inconnu', IMAGE_URL)).toBe(false)
    expect(await db.photos.count()).toBe(0)
  })
})

describe('purge', () => {
  it("suppression de l'aliment : 0 photo restante", async () => {
    await photos().importFromOpenFoodFacts('a', IMAGE_URL)
    await stock.remove('a')
    expect(await db.photos.count()).toBe(0)
    expect(await db.items.count()).toBe(0)
  })

  it('sortie du stock (consommé) : 0 photo restante', async () => {
    await photos().importFromOpenFoodFacts('a', IMAGE_URL)
    await db.transaction('rw', db.items, db.photos, async () => {
      await db.items.update('a', { status: 'consommé', quantity: 0 })
      await purgePhoto(db, 'a')
    })
    expect(await db.photos.count()).toBe(0)
  })

  it("sortie du stock (jeté) annulée : la photo reste avec l'aliment", async () => {
    await photos().importFromOpenFoodFacts('a', IMAGE_URL)
    await expect(
      db.transaction('rw', db.items, db.photos, async () => {
        await purgePhoto(db, 'a')
        throw new Error('échec')
      }),
    ).rejects.toThrow()
    expect(await db.photos.count()).toBe(1)
  })
})

describe('quota', () => {
  it('quota dépassé sur la photo : aliment enregistré', async () => {
    vi.spyOn(db.photos, 'put').mockRejectedValue(new DOMException('quota', 'QuotaExceededError'))
    await stock.add({ ...ITEM, id: 'b' })
    expect(await photos().importFromOpenFoodFacts('b', IMAGE_URL)).toBe(false)
    expect(await db.items.get('b')).toEqual({ ...ITEM, id: 'b' })
    expect(await db.photos.count()).toBe(0)
  })
})
