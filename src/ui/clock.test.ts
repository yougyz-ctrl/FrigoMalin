import { createElement, useContext } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { IsoDate } from '../domain/types'
import { createLocalClock, subscribeToForeground, TodayContext, TodayProvider, type Clock } from './clock'

// Critère de validation de l'ADR-0005 : la date est celle du calendrier LOCAL, relue au retour
// au premier plan (visibilitychange), sans minuteur.
const TODAY = '2026-12-11'

describe('createLocalClock', () => {
  it('lit le jour du calendrier local (getFullYear/getMonth/getDate), sans passer par l’UTC', () => {
    // Champs locaux du 11/12 ; aucune méthode UTC ni toISOString : le type l'interdit à l'adaptateur.
    const clock = createLocalClock(() => ({ getFullYear: () => 2026, getMonth: () => 11, getDate: () => 11 }))
    expect(clock.today()).toBe(TODAY)
  })

  // Fuseau Europe/Paris fixé par vite.config.ts (test.env.TZ).
  it('00 h 30 à Paris (23 h 30 UTC la veille) → le jour même, pas la veille', () => {
    const instant = new Date('2026-12-10T23:30:00Z')
    // Garde-fou : si le fuseau n'a pas été pris en compte, le test échoue au lieu de passer à tort.
    expect(instant.getHours()).toBe(0)
    expect(instant.toISOString().slice(0, 10)).toBe('2026-12-10')

    expect(createLocalClock(() => instant).today()).toBe(TODAY)
  })

  it('complète mois et jour sur deux chiffres', () => {
    const clock = createLocalClock(() => ({ getFullYear: () => 2027, getMonth: () => 0, getDate: () => 5 }))
    expect(clock.today()).toBe('2027-01-05')
  })

  it('relit la source à chaque appel (pas de date mémorisée au démarrage)', () => {
    let day = 11
    const clock = createLocalClock(() => ({ getFullYear: () => 2026, getMonth: () => 11, getDate: () => day }))
    expect(clock.today()).toBe(TODAY)
    day = 12
    expect(clock.today()).toBe('2026-12-12')
  })
})

describe('subscribeToForeground', () => {
  it('prévient à chaque visibilitychange, et plus après désabonnement', () => {
    const target = new EventTarget()
    let calls = 0
    const unsubscribe = subscribeToForeground(target)(() => {
      calls += 1
    })

    target.dispatchEvent(new Event('visibilitychange'))
    expect(calls).toBe(1)

    unsubscribe()
    target.dispatchEvent(new Event('visibilitychange'))
    expect(calls).toBe(1)
  })
})

describe('TodayProvider', () => {
  function ShowToday() {
    return createElement('span', null, useContext(TodayContext))
  }

  it('diffuse la date de l’adaptateur injecté', () => {
    const clock: Clock = { today: (): IsoDate => TODAY }
    const html = renderToStaticMarkup(createElement(TodayProvider, { clock }, createElement(ShowToday)))
    expect(html).toBe(`<span>${TODAY}</span>`)
  })
})
