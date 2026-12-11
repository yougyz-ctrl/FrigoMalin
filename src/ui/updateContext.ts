import { createContext, useContext } from 'react'

// Ce que l'interface sait de la mise à jour : la future bannière (S5) lit ces deux valeurs.
export interface AppUpdate {
  readonly needRefresh: boolean
  readonly updateServiceWorker: () => Promise<void>
}

// Valeur par défaut (tests, hors production) : aucune mise à jour en attente.
const noUpdate: AppUpdate = { needRefresh: false, updateServiceWorker: () => Promise.resolve() }

export const AppUpdateContext = createContext<AppUpdate>(noUpdate)

export function useAppUpdate(): AppUpdate {
  return useContext(AppUpdateContext)
}
