// Logique sans React de la photo d'un aliment (ADR-0006 §2 et §7), testée sans DOM :
// les hooks et composants n'ont plus qu'à l'appeler.
import type { PhotoRepository } from '../data/photos'

/** Création d'URL injectée : `URL.createObjectURL` en production, une doublure en test. */
export type CreateObjectUrl = (blob: Blob) => string

/** Photo stockée → URL `blob:` ; `undefined` sans photo ou si la lecture échoue (repli affiché). */
export async function loadPhotoUrl(
  photos: PhotoRepository,
  itemId: string,
  createUrl: CreateObjectUrl,
): Promise<string | undefined> {
  try {
    const photo = await photos.get(itemId)
    if (photo === undefined) return undefined
    return createUrl(new Blob([photo.bytes], { type: photo.type }))
  } catch {
    return undefined
  }
}

/**
 * Lance l'import de l'image Open Food Facts SANS attendre (ADR-0006 §2) : l'ajout de l'aliment ne
 * dépend jamais de la photo (M1). `onImported` n'est appelé que si une photo a bien été écrite.
 * Sans `imageUrl` (saisie manuelle, produit sans image) : aucun effet.
 */
export function startPhotoImport(
  photos: PhotoRepository,
  itemId: string,
  imageUrl: string | undefined,
  onImported: () => void,
): void {
  if (imageUrl === undefined) return
  photos.importFromOpenFoodFacts(itemId, imageUrl).then(
    (imported) => {
      if (imported) onImported()
    },
    // importFromOpenFoodFacts ne lève jamais ; garde-fou : une promesse rejetée ne doit rien casser.
    () => {},
  )
}
