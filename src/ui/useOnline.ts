import { useSyncExternalStore } from 'react'

/** Ce que le hook lit du navigateur : remplaçable en test (date, scanner et client OFF le sont déjà). */
export interface OnlineSource {
  readonly isOnline: () => boolean
  readonly subscribe: (listener: () => void) => () => void
}

// navigator.onLine est un signal approximatif (spec §4) : aucune requête de test réseau.
export const browserOnline: OnlineSource = {
  isOnline: () => navigator.onLine,
  subscribe: (listener) => {
    window.addEventListener('online', listener)
    window.addEventListener('offline', listener)
    return () => {
      window.removeEventListener('online', listener)
      window.removeEventListener('offline', listener)
    }
  },
}

/** `false` seulement quand le navigateur signale l'absence de connexion. */
export function useOnline(source: OnlineSource = browserOnline): boolean {
  // Rendu serveur (tests) : en ligne, aucun bandeau.
  return useSyncExternalStore(source.subscribe, source.isOnline, () => true)
}
