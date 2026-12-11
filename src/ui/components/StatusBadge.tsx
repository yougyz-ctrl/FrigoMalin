import type { FreshnessStatus } from '../../domain/types'
import './StatusBadge.css'

type StatusBadgeProps = { status: FreshnessStatus }

type StatusDisplay = {
  label: string
  /** Clé CSS des jetons --status-<clé>-fg / -bg (tokens.css §1.2). */
  cssKey: 'expired' | 'soon' | 'ddm' | 'ok' | 'nodate'
  /** Tracé SVG 24 × 24 (Material Icons Outlined, Apache 2.0). */
  iconPath: string
}

// Record : l'exhaustivité sur FRESHNESS_STATUSES est vérifiée par le compilateur.
// Règle M2 : une DDM dépassée n'est jamais « Périmé » (ni libellé ni jetons expired).
const STATUS_DISPLAY: Record<FreshnessStatus, StatusDisplay> = {
  'périmé': {
    label: 'Périmé',
    cssKey: 'expired',
    // error
    iconPath:
      'M11 15h2v2h-2zm0-8h2v6h-2zm.99-5C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8z',
  },
  'à-consommer-vite': {
    label: 'À consommer vite',
    cssKey: 'soon',
    // schedule
    iconPath:
      'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
  },
  'ddm-dépassée': {
    label: 'Encore bon, à vérifier',
    cssKey: 'ddm',
    // visibility
    iconPath:
      'M12 6c3.79 0 7.17 2.13 8.82 5.5C19.17 14.87 15.79 17 12 17s-7.17-2.13-8.82-5.5C4.83 8.13 8.21 6 12 6m0-2C7 4 2.73 7.11 1 11.5 2.73 15.89 7 19 12 19s9.27-3.11 11-7.5C21.27 7.11 17 4 12 4zm0 5c1.38 0 2.5 1.12 2.5 2.5S13.38 14 12 14s-2.5-1.12-2.5-2.5S10.62 9 12 9m0-2c-2.48 0-4.5 2.02-4.5 4.5S9.52 16 12 16s4.5-2.02 4.5-4.5S14.48 7 12 7z',
  },
  ok: {
    label: 'OK',
    cssKey: 'ok',
    // check_circle
    iconPath:
      'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm4.59-12.42L10 14.17l-2.59-2.58L6 13l4 4 8-8z',
  },
  'sans-date': {
    label: 'Sans date',
    cssKey: 'nodate',
    // remove
    iconPath: 'M19 13H5v-2h14v2z',
  },
}

/** Affiche un statut de fraîcheur déjà calculé par le domaine : icône + libellé, jamais la couleur seule. */
export function StatusBadge({ status }: StatusBadgeProps) {
  const { label, cssKey, iconPath } = STATUS_DISPLAY[status]
  return (
    <span className="status-badge" data-status={cssKey}>
      <svg
        className="status-badge__icon"
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d={iconPath} />
      </svg>
      <span>{label}</span>
    </span>
  )
}
