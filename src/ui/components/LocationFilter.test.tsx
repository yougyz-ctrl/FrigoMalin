import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { STORAGE_LOCATIONS, type StorageLocation } from '../../domain/types'
import { LOCATION_DISPLAY } from '../locations'
import { LocationFilter } from './LocationFilter'

// Puces de filtre de l'Inventaire (M2 : « inventaire filtrable par emplacement »), jetons de la
// spec §1 (--radius-pill, --color-border, --color-primary-soft). État porté par aria-pressed.
const noop = () => {}

function render(value: StorageLocation | undefined): string {
  return renderToStaticMarkup(<LocationFilter value={value} onChange={noop} />)
}

/** Libellés visibles des boutons, dans l'ordre du DOM. */
function labels(html: string): string[] {
  return [...html.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)].map(([, inner]) =>
    (inner ?? '').replace(/<[^>]*>/g, ''),
  )
}

describe('LocationFilter', () => {
  it('groupe nommé, sous sa classe racine', () => {
    expect(render(undefined)).toMatch(/^<fieldset class="location-filter" aria-label="Filtrer par emplacement">/)
  })

  it('Tous puis les emplacements dans l’ordre de STORAGE_LOCATIONS, libellés de LOCATION_DISPLAY', () => {
    expect(labels(render(undefined))).toEqual([
      'Tous',
      ...STORAGE_LOCATIONS.map((location) => LOCATION_DISPLAY[location].label),
    ])
  })

  it('aucun filtre → seul « Tous » est pressé', () => {
    const html = render(undefined)
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
    expect(html).toMatch(
      /<button type="button" class="location-filter__chip" aria-pressed="true">[\s\S]*?Tous<\/button>/,
    )
  })

  it.each(STORAGE_LOCATIONS)('filtre « %s » → seule sa puce est pressée', (location) => {
    const html = render(location)
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
    const pressed = /<button[^>]*aria-pressed="true"[^>]*>([\s\S]*?)<\/button>/.exec(html)?.[1] ?? ''
    expect(pressed.replace(/<[^>]*>/g, '')).toBe(LOCATION_DISPLAY[location].label)
  })

  it('la puce pressée porte une coche décorative : l’état ne repose pas sur la seule couleur', () => {
    const html = render('frigo')
    expect(html.match(/<svg/g)).toHaveLength(1)
    expect(html).toMatch(/aria-pressed="true"><svg[^>]*aria-hidden="true"/)
  })
})
