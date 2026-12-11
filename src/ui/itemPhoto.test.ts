import { describe, expect, it, vi } from 'vitest'
import type { PhotoRepository, StoredPhoto } from '../data/photos'
import { imageUrlForBarcode, lookupImageUrl } from './barcodeLookup'
import { loadPhotoUrl, startPhotoImport } from './itemPhoto'

// Pas de DOM dans Vitest : la logique du hook et du branchement est testée ici, le rendu par e2e.
const PHOTO: StoredPhoto = {
  itemId: 'a',
  source: 'open-food-facts',
  type: 'image/jpeg',
  bytes: new Uint8Array([1, 2, 3]).buffer,
}

function fakePhotos(overrides: Partial<PhotoRepository> = {}): PhotoRepository {
  return {
    get: () => Promise.resolve(undefined),
    save: () => Promise.resolve(false),
    importFromOpenFoodFacts: () => Promise.resolve(false),
    remove: () => Promise.resolve(),
    ...overrides,
  }
}

describe('loadPhotoUrl', () => {
  it('photo stockée → URL créée à partir d’un Blob du bon type', async () => {
    const createUrl = vi.fn((blob: Blob) => `blob:test/${blob.type}/${blob.size}`)
    const url = await loadPhotoUrl(fakePhotos({ get: () => Promise.resolve(PHOTO) }), 'a', createUrl)
    expect(url).toBe('blob:test/image/jpeg/3')
    expect(createUrl).toHaveBeenCalledTimes(1)
  })

  it('sans photo → pas d’URL, donc le repli', async () => {
    const createUrl = vi.fn(() => 'blob:x')
    expect(await loadPhotoUrl(fakePhotos(), 'a', createUrl)).toBeUndefined()
    expect(createUrl).not.toHaveBeenCalled()
  })

  it('lecture en échec → pas d’URL, sans lever', async () => {
    const photos = fakePhotos({ get: () => Promise.reject(new Error('base illisible')) })
    expect(await loadPhotoUrl(photos, 'a', () => 'blob:x')).toBeUndefined()
  })
})

describe('startPhotoImport', () => {
  it('lance l’import sans bloquer l’appelant et notifie à la fin', async () => {
    let finish: (imported: boolean) => void = () => {}
    const importFromOpenFoodFacts = vi.fn(() => new Promise<boolean>((resolve) => (finish = resolve)))
    const onImported = vi.fn()
    startPhotoImport(fakePhotos({ importFromOpenFoodFacts }), 'a', 'https://images.openfoodfacts.org/x.jpg', onImported)
    expect(importFromOpenFoodFacts).toHaveBeenCalledWith('a', 'https://images.openfoodfacts.org/x.jpg')
    expect(onImported).not.toHaveBeenCalled()
    finish(true)
    await vi.waitFor(() => expect(onImported).toHaveBeenCalledTimes(1))
  })

  it('import sans photo écrite → aucune notification', async () => {
    const onImported = vi.fn()
    const importFromOpenFoodFacts = vi.fn(() => Promise.resolve(false))
    startPhotoImport(fakePhotos({ importFromOpenFoodFacts }), 'a', 'https://images.openfoodfacts.org/x.jpg', onImported)
    await vi.waitFor(() => expect(importFromOpenFoodFacts).toHaveBeenCalled())
    await Promise.resolve()
    expect(onImported).not.toHaveBeenCalled()
  })

  it('sans imageUrl (saisie manuelle) → aucun import', () => {
    const importFromOpenFoodFacts = vi.fn(() => Promise.resolve(true))
    startPhotoImport(fakePhotos({ importFromOpenFoodFacts }), 'a', undefined, () => {})
    expect(importFromOpenFoodFacts).not.toHaveBeenCalled()
  })
})

describe('imageUrlForBarcode', () => {
  const found = { code: '3017620422003', url: 'https://images.openfoodfacts.org/nutella.jpg' }
  it('code inchangé → l’image de la recherche', () => {
    expect(imageUrlForBarcode(found, '3017620422003')).toBe(found.url)
    expect(imageUrlForBarcode(found, ' 3017620422003 ')).toBe(found.url)
  })
  it('code remplacé après la recherche → aucune image (pas celle d’un autre produit)', () => {
    expect(imageUrlForBarcode(found, '4006381333931')).toBeUndefined()
    expect(imageUrlForBarcode(found, '')).toBeUndefined()
  })
  it('aucune recherche réussie → aucune image', () => {
    expect(imageUrlForBarcode(undefined, '3017620422003')).toBeUndefined()
  })
})

describe('lookupImageUrl', () => {
  it('produit trouvé avec image → son adresse', () => {
    expect(lookupImageUrl({ kind: 'trouve', name: 'Lait', imageUrl: 'https://images.openfoodfacts.org/x.jpg' })).toBe(
      'https://images.openfoodfacts.org/x.jpg',
    )
  })
  it('trouvé sans image, inconnu ou indisponible → rien à importer', () => {
    expect(lookupImageUrl({ kind: 'trouve', name: 'Lait' })).toBeUndefined()
    expect(lookupImageUrl({ kind: 'inconnu' })).toBeUndefined()
    expect(lookupImageUrl({ kind: 'indisponible' })).toBeUndefined()
  })
})
