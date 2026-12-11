// Affichage des emplacements : libellé et icône. Table partagée entre la vignette de repli
// (ProductPhoto) et la méta de la variante « à consommer » (spec §2.3, « même table »).
import type { StorageLocation } from '../domain/types'

type LocationDisplay = {
  label: string
  /** Tracé SVG 24 × 24, rempli en currentColor. */
  iconPath: string
}

// Record : l'exhaustivité sur STORAGE_LOCATIONS est vérifiée par le compilateur.
export const LOCATION_DISPLAY: Record<StorageLocation, LocationDisplay> = {
  frigo: {
    label: 'Frigo',
    // kitchen (Material Icons, Apache 2.0)
    iconPath:
      'M18 2.01 6 2c-1.1 0-2 .89-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.11-.9-1.99-2-1.99zM18 20H6v-9.02h12V20zm0-11H6V4h12v5zM8 5h2v3H8V5zm0 7h2v5H8v-5z',
  },
  'congélateur': {
    label: 'Congélateur',
    // ac_unit (Material Icons, Apache 2.0)
    iconPath:
      'M22 11h-4.17l3.24-3.24-1.41-1.42L15 11h-2V9l4.66-4.66-1.42-1.41L13 6.17V2h-2v4.17L7.76 2.93 6.34 4.34 11 9v2H9L4.34 6.34 2.93 7.76 6.17 11H2v2h4.17l-3.24 3.24 1.41 1.42L9 13h2v2l-4.66 4.66 1.42 1.41L11 17.83V22h2v-4.17l3.24 3.24 1.42-1.41L13 15v-2h2l4.66 4.66 1.41-1.42L17.83 13H22z',
  },
  placard: {
    label: 'Placard',
    // étagères : meuble à deux tablettes, tracé simple au trait (dessiné pour le projet)
    iconPath: 'M4 2h2v2h12V2h2v20h-2v-2H6v2H4V2zm2 4v5h12V6H6zm0 7v5h12v-5H6z',
  },
}
