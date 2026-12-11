import type { FrigoMalinDb } from './db'
import type { OpenFoodFactsClient } from './openFoodFacts'

/** ADR-0006 §4 : d'où vient la photo ; l'utilisateur prime sur Open Food Facts (§5). */
export const PHOTO_SOURCES = ['open-food-facts', 'utilisateur'] as const
export type PhotoSource = (typeof PHOTO_SOURCES)[number]

/** Image réduite, prête à stocker. `ArrayBuffer` plutôt que `Blob` : sûr sous anciens Safari. */
export interface ResizedImage {
  type: string
  bytes: ArrayBuffer
}

export interface StoredPhoto extends ResizedImage {
  itemId: string
  source: PhotoSource
}

/** Adaptateur injectable (ADR-0006 §3). `undefined` : image illisible ou trop lourde, abandon. */
export interface ImageResizer {
  resize(image: Blob): Promise<ResizedImage | undefined>
}

export interface PhotoRepository {
  /** Lecture par aliment ; `undefined` sans photo (l'UI affiche alors la vignette de repli). */
  get(itemId: string): Promise<StoredPhoto | undefined>
  /**
   * Écriture dans sa propre transaction : une `QuotaExceededError` n'annule jamais l'ajout de
   * l'aliment. Ne lève jamais ; `false` si rien n'est écrit (aliment absent, quota, ou import
   * Open Food Facts qui écraserait une photo `utilisateur`).
   */
  save(itemId: string, source: PhotoSource, image: ResizedImage): Promise<boolean>
  /**
   * Import en arrière-plan de l'image Open Food Facts (ADR-0006 §2) : télécharge, réduit, stocke.
   * Ne lève jamais ; `false` sans photo. Aucune requête si `saveData` est vrai.
   */
  importFromOpenFoodFacts(itemId: string, imageUrl: string): Promise<boolean>
  /** Supprime la photo (aucune erreur si absente). */
  remove(itemId: string): Promise<void>
}

export interface PhotoDependencies {
  client: OpenFoodFactsClient
  resizer: ImageResizer
  /** Injecté : `navigator.connection?.saveData` côté production (forfait de Léa). */
  saveData: () => boolean
}

/**
 * Purge à appeler DANS la transaction de sortie du stock (consommé, jeté), qui doit inclure
 * `db.photos` (ADR-0006 §4). La suppression d'un aliment la fait déjà (`StockRepository.remove`).
 */
export async function purgePhoto(db: FrigoMalinDb, itemId: string): Promise<void> {
  await db.photos.delete(itemId)
}

export function createPhotoRepository(db: FrigoMalinDb, deps: PhotoDependencies): PhotoRepository {
  const repo: PhotoRepository = {
    get: (itemId) => db.photos.get(itemId),

    async save(itemId, source, image) {
      try {
        return await db.transaction('rw', db.items, db.photos, async () => {
          // Aliment supprimé ou sorti entre-temps : pas de photo orpheline.
          const item = await db.items.get(itemId)
          if (item === undefined || item.status !== 'en-stock') return false
          const existing = await db.photos.get(itemId)
          if (source === 'open-food-facts' && existing?.source === 'utilisateur') return false
          await db.photos.put({ itemId, source, type: image.type, bytes: image.bytes })
          return true
        })
      } catch {
        return false
      }
    },

    async importFromOpenFoodFacts(itemId, imageUrl) {
      if (deps.saveData()) return false
      try {
        const blob = await deps.client.fetchImage(imageUrl)
        if (blob === undefined) return false
        const image = await deps.resizer.resize(blob)
        if (image === undefined) return false
        return await repo.save(itemId, 'open-food-facts', image)
      } catch {
        return false
      }
    },

    async remove(itemId) {
      await purgePhoto(db, itemId)
    },
  }
  return repo
}
