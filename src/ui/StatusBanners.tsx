import { useState } from 'react'
import { runUpdate, type UpdateState } from './runUpdate'
import { useAppUpdate } from './updateContext'
import './StatusBanners.css'

// Tracés Material Symbols (Apache 2.0), recopiés : aucun chargement distant.
const WIFI_OFF_PATH =
  'M24 8.98C20.93 5.9 16.69 4 12 4c-.93 0-1.84.08-2.72.22l2.18 2.18C11.63 6.4 11.81 6.4 12 6.4c3.9 0 7.4 1.6 9.9 4.2L24 8.98zM2.81 2.81 1.39 4.22l2.56 2.56C2.38 7.82 1.1 9.15 0 10.6l2 1.6c.93-1.24 2.06-2.27 3.34-3.07l2.2 2.2C6.2 12.1 5 13 4 14.2L6 15.8c1-1.17 2.3-2.03 3.76-2.45l2.3 2.3c-.02 0-.04 0-.06 0-1.72 0-3.28.67-4.44 1.76L10 19l2 2.4 2-2.4 1.17-1.4 4.6 4.6 1.41-1.41L2.81 2.81z'
const UPDATE_PATH = 'M5 18h14v2H5v-2zm4.6-2.7L5 10.7l1.4-1.4 2.1 2.1V3h2v8.4l2.1-2.1 1.4 1.4-4.4 4.6z'
const SYNC_PATH =
  'M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46A7.93 7.93 0 0 0 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74A7.93 7.93 0 0 0 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z'

function Icon({ path }: { path: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor">
      <path d={path} />
    </svg>
  )
}

export function OfflineBanner({ onManualEntry }: { onManualEntry: () => void }) {
  return (
    <output className="banner banner--offline" aria-label="Connexion">
      <Icon path={WIFI_OFF_PATH} />
      <div className="banner__body">
        <p className="banner__title">Tu es hors ligne</p>
        <p className="banner__text">
          Ton inventaire reste disponible. Le scan ne trouvera pas de produit : saisis-le à la main.
        </p>
        <button type="button" className="banner__link" onClick={onManualEntry}>
          Saisir à la main
        </button>
      </div>
    </output>
  )
}

type UpdateBannerViewProps = {
  state: UpdateState
  onUpdate: () => void
  onDismiss: () => void
}

/** Rendu seul, sans état : testable sans DOM. */
export function UpdateBannerView({ state, onUpdate, onDismiss }: UpdateBannerViewProps) {
  const updating = state === 'updating'
  const text = updating
    ? 'Mise à jour…'
    : state === 'failed'
      ? 'Impossible de mettre à jour. Tes données sont intactes.'
      : 'Mets à jour pour profiter des dernières améliorations.'
  return (
    <output className="banner banner--update" aria-label="Mise à jour">
      <Icon path={updating ? SYNC_PATH : UPDATE_PATH} />
      <div className="banner__body">
        <p className="banner__title">Nouvelle version disponible</p>
        <p className="banner__text">{text}</p>
        <div className="banner__actions">
          <button type="button" className="btn btn--primary" disabled={updating} onClick={onUpdate}>
            {state === 'failed' ? 'Réessayer' : 'Mettre à jour'}
          </button>
          <button type="button" className="btn btn--text" disabled={updating} onClick={onDismiss}>
            Plus tard
          </button>
        </div>
      </div>
    </output>
  )
}

export function UpdateBanner({ onDismiss }: { onDismiss: () => void }) {
  const { updateServiceWorker } = useAppUpdate()
  const [state, setState] = useState<UpdateState>('idle')
  return (
    <UpdateBannerView
      state={state}
      onUpdate={() => void runUpdate(updateServiceWorker, setState)}
      onDismiss={onDismiss}
    />
  )
}

type StatusBannersProps = {
  online: boolean
  onManualEntry: () => void
  /** Après « Plus tard » : l'écran déplace le focus sur son titre (spec §3.2). */
  onUpdateDismissed: () => void
}

export function StatusBanners({ online, onManualEntry, onUpdateDismissed }: StatusBannersProps) {
  const { needRefresh } = useAppUpdate()
  // Pas de persistance : remis à faux au prochain lancement.
  const [dismissed, setDismissed] = useState(false)
  const showUpdate = needRefresh && !dismissed
  return (
    // Conteneur toujours présent et vide au départ : certains lecteurs d'écran n'annoncent pas un role="status" inséré avec son contenu.
    // <output> n'accepte que du contenu de phrase : les bandeaux (blocs) ne peuvent pas y entrer.
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
    <div role="status" className="banners">
      {!online && <OfflineBanner onManualEntry={onManualEntry} />}
      {showUpdate && (
        <UpdateBanner
          onDismiss={() => {
            setDismissed(true)
            onUpdateDismissed()
          }}
        />
      )}
    </div>
  )
}
