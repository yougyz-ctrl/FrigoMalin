import type { FreshnessStatus, IsoDate } from '../../domain/types'
import './BadgeUrgence.css'

export type BadgeUrgenceProps = {
  /** Calculé par le domaine avec `today`. */
  status: FreshnessStatus
  /** item.expiresOn, absent si sans date. */
  expiresOn?: IsoDate
  /** daysUntil(today, item.expiresOn), calculé par l'écran : le composant ne compare aucune date. */
  daysLeft?: number
}

// event (Material Icons Outlined, Apache 2.0) : distinct de schedule (StatusBadge) pour ne pas confondre les badges.
const EVENT_ICON_PATH =
  'M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2zm-2 5h-5v5h5v-5z'

/**
 * Délai relatif en langage courant ; jamais « périmé », « dépassé » ni « urgent » (ton sans culpabilité).
 * Non exportée : react/only-export-components interdit un export non-composant ici ; testée via le rendu.
 */
function formatDaysLeft(n: number): string {
  if (n === 0) return "Aujourd'hui"
  if (n === 1) return 'Demain'
  return `Dans ${n} jours`
}

/** Affiche le délai restant (« Aujourd'hui », « Demain », « Dans n jours ») d'un aliment à consommer vite. */
export function BadgeUrgence({ status, expiresOn, daysLeft }: BadgeUrgenceProps) {
  // Seul `à-consommer-vite` a un délai utile (spec §2.4) : ni compte à rebours pour une DDM
  // dépassée (M2), ni « depuis » pour un périmé. Un délai non entier ou négatif est une
  // incohérence de données : on n'invente pas de texte.
  if (
    status !== 'à-consommer-vite' ||
    expiresOn === undefined ||
    daysLeft === undefined ||
    !Number.isInteger(daysLeft) ||
    daysLeft < 0
  ) {
    return null
  }
  return (
    <span className="badge-urgence">
      <svg
        className="badge-urgence__icon"
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d={EVENT_ICON_PATH} />
      </svg>
      <time dateTime={expiresOn}>{formatDaysLeft(daysLeft)}</time>
    </span>
  )
}
