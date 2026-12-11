import { useEffect, useState } from 'react'
import type { PhotoRepository } from '../data/photos'
import { loadPhotoUrl } from './itemPhoto'

/**
 * URL `blob:` de la photo d'un aliment (ADR-0006 §7), révoquée au démontage et au changement de
 * photo. `revision` : l'import se termine souvent après le premier rendu de la carte ; l'écran
 * incrémente la révision de cet aliment à ce moment-là, ce qui relance la lecture. Un compteur
 * passé en paramètre suffit : pas de bus d'événements ni d'état global (ADR-0002).
 */
export function useItemPhoto(photos: PhotoRepository, itemId: string, revision: number): string | undefined {
  const [src, setSrc] = useState<string>()

  useEffect(() => {
    let current = true
    let url: string | undefined
    void loadPhotoUrl(photos, itemId, (blob) => URL.createObjectURL(blob)).then((loaded) => {
      if (!current) {
        // Démontée ou relancée pendant la lecture : l'URL créée n'a jamais été affichée.
        if (loaded !== undefined) URL.revokeObjectURL(loaded)
        return
      }
      url = loaded
      setSrc(loaded)
    })
    return () => {
      current = false
      if (url !== undefined) URL.revokeObjectURL(url)
    }
  }, [photos, itemId, revision])

  return src
}
