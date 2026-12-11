import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Scanner } from '../scanner'
import { ScanViewfinder } from './ScanViewfinder'

// Viseur de scan (ADR-0007 §8). Rendu initial seulement : pas de DOM simulé dans Vitest ;
// le scan, l'abandon par AbortController et le focus sont couverts par l'e2e du lot 5.
// Faux Scanner : il ne doit jamais être appelé par le rendu serveur (aucun effet n'y tourne).
const scanner: Scanner = {
  isSupported: () => Promise.reject(new Error('non appelé au rendu')),
  scan: () => Promise.reject(new Error('non appelé au rendu')),
}
const noop = () => {}
const render = () => renderToStaticMarkup(<ScanViewfinder scanner={scanner} onOutcome={noop} onManual={noop} />)

describe('ScanViewfinder', () => {
  it('groupe nommé, sous sa classe racine', () => {
    const html = render()
    expect(html).toContain('class="scan-viewfinder"')
    // fieldset : rôle group implicite.
    expect(html).toMatch(/^<fieldset class="scan-viewfinder" aria-label="Scan du code-barres">/)
  })

  it('vidéo muette, en ligne (iOS) et décorative', () => {
    const html = render()
    const video = /<video[^>]*>/.exec(html)?.[0] ?? ''
    expect(video).toMatch(/muted=""/)
    expect(video).toMatch(/playsinline=""/i)
    expect(video).toContain('aria-hidden="true"')
  })

  it('consigne en texte, sans limite de temps', () => {
    const html = render()
    expect(html).toContain('Vise le code-barres de l’emballage')
    expect(html).not.toMatch(/seconde/)
  })

  it('« Saisir à la main » toujours présent, bouton non envoyant', () => {
    expect(render()).toMatch(/<button type="button"[^>]*>Saisir à la main<\/button>/)
  })
})
