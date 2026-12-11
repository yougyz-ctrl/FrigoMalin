// Source unique de la date du jour dans l'UI (ADR-0005 : A2 + B2 + C2). Seul fichier de src/ui
// qui lit l'horloge : les écrans lisent J par useToday() et le passent au domaine.
import { createContext, createElement, useContext, useSyncExternalStore, type ReactNode } from 'react'
import type { IsoDate } from '../domain/types'

/** Adaptateur d'horloge, injecté par main.tsx et remplaçable dans les tests. */
export type Clock = { today(): IsoDate }

/** Seuls les champs du calendrier local : l'adaptateur ne peut pas lire la date UTC par erreur. */
type LocalCalendar = Pick<Date, 'getFullYear' | 'getMonth' | 'getDate'>

const pad2 = (n: number) => String(n).padStart(2, '0')

/**
 * Date du calendrier LOCAL. Jamais toISOString() : vers 0 h 30 à Paris, la date UTC est la veille,
 * et une DLC à J serait encore affichée « À consommer vite » au lieu de « Périmé » (ADR-0005, fait 2).
 */
export function createLocalClock(now: () => LocalCalendar = () => new Date()): Clock {
  return {
    today() {
      const date = now()
      return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
    },
  }
}

/**
 * Abonnement au retour au premier plan (B2) : une PWA installée peut rester des jours en
 * arrière-plan, et son retour vaut ouverture (docs/mvp.md W3). Pas de minuteur à minuit (décision 1).
 */
export function subscribeToForeground(target: EventTarget) {
  return (onChange: () => void) => {
    target.addEventListener('visibilitychange', onChange)
    return () => target.removeEventListener('visibilitychange', onChange)
  }
}

/** null hors fournisseur : useToday() le signale au lieu d'inventer une date. */
export const TodayContext = createContext<IsoDate | null>(null)

type TodayProviderProps = { clock: Clock; children?: ReactNode }

/** Diffuse J (C2) et le relit à chaque visibilitychange. */
export function TodayProvider({ clock, children }: TodayProviderProps) {
  // Une chaîne est comparée par valeur : seul un changement de jour provoque un nouveau rendu.
  const today = useSyncExternalStore(subscribeToDocument, clock.today, clock.today)
  return createElement(TodayContext.Provider, { value: today }, children)
}

// `document` n'est lu qu'à l'abonnement, donc jamais pendant un rendu serveur (tests Vitest).
function subscribeToDocument(onChange: () => void) {
  return subscribeToForeground(document)(onChange)
}

export function useToday(): IsoDate {
  const today = useContext(TodayContext)
  if (today === null) throw new Error('useToday() doit être appelé sous <TodayProvider>.')
  return today
}
