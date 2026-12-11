import { useState } from 'react'
import type { StorageLocation } from '../../domain/types'
import { LOCATION_DISPLAY } from '../locations'
import './ProductPhoto.css'

type ProductPhotoSize = 'sm' | 'md'

type ProductPhotoProps = {
  /** URL affichable (en pratique une URL `blob:` fournie par src/data, ADR-0006), ou absente. */
  src?: string
  /**
   * Texte alternatif explicite : "" quand le nom est déjà écrit à côté (carte, ADR-0006 §7),
   * le nom du produit quand la photo est seule à l'identifier (écran Ajout).
   */
  alt: string
  /** Choisit l'icône de la vignette de repli. */
  location: StorageLocation
  /** 'sm' (56 px, cartes) par défaut ; 'md' (72 px, écran Ajout). */
  size?: ProductPhotoSize
}

// Dimensions en attributs pour réserver la place avant chargement ; égales à --thumb-size-*.
const SIZE_PX: Record<ProductPhotoSize, number> = { sm: 56, md: 72 }

/** Vignette d'un aliment : la photo reçue, sinon une icône locale selon l'emplacement. */
export function ProductPhoto({ src, alt, location, size = 'sm' }: ProductPhotoProps) {
  // Source en échec (hors ligne, URL révoquée) : on bascule sur le repli, sans nouvel essai.
  // Mémoriser l'URL plutôt qu'un booléen réarme l'affichage si une nouvelle photo arrive.
  const [failedSrc, setFailedSrc] = useState<string>()

  if (src !== undefined && src !== failedSrc) {
    const px = SIZE_PX[size]
    return (
      <span className="product-photo" data-size={size}>
        <img
          src={src}
          alt={alt}
          width={px}
          height={px}
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(src)}
        />
      </span>
    )
  }

  // Repli décoratif : le nom est écrit dans la carte, l'emplacement dans le filtre ou la méta.
  return (
    <span className="product-photo product-photo--fallback" data-size={size} data-location={location}>
      <svg
        className="product-photo__icon"
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d={LOCATION_DISPLAY[location].iconPath} />
      </svg>
    </span>
  )
}
