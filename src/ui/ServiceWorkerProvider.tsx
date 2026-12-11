import type { ReactNode } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { AppUpdateContext } from './updateContext'

// Enregistre le service worker (registerType 'prompt') et expose needRefresh / updateServiceWorker.
// Rien n'est affiché ici : la bannière arrive avec l'écran S5.
export function ServiceWorkerProvider({ children }: { children: ReactNode }) {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()
  return (
    <AppUpdateContext.Provider value={{ needRefresh, updateServiceWorker: () => updateServiceWorker(true) }}>
      {children}
    </AppUpdateContext.Provider>
  )
}
