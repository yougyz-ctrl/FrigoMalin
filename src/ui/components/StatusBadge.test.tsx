import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FRESHNESS_STATUSES, type FreshnessStatus } from '../../domain/types'
import { StatusBadge } from './StatusBadge'

// Cas de la spec (docs/design/spec-tokens-et-carte-produit.md §2.2, cas 1 et 2).
const EXPECTED: Record<FreshnessStatus, { label: string; cssKey: string }> = {
  'périmé': { label: 'Périmé', cssKey: 'expired' },
  'à-consommer-vite': { label: 'À consommer vite', cssKey: 'soon' },
  'ddm-dépassée': { label: 'Encore bon, à vérifier', cssKey: 'ddm' },
  ok: { label: 'OK', cssKey: 'ok' },
  'sans-date': { label: 'Sans date', cssKey: 'nodate' },
}

describe('StatusBadge', () => {
  it.each(FRESHNESS_STATUSES)('statut « %s » → libellé, icône masquée et data-status', (status) => {
    const html = renderToStaticMarkup(<StatusBadge status={status} />)
    const { label, cssKey } = EXPECTED[status]
    expect(html).toContain(`<span>${label}</span>`)
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/)
    expect(html).toContain(`data-status="${cssKey}"`)
  })

  it('DDM dépassée → « Encore bon, à vérifier », jamais « Périmé » (M2)', () => {
    const html = renderToStaticMarkup(<StatusBadge status="ddm-dépassée" />)
    expect(html).toContain('Encore bon, à vérifier')
    expect(html).not.toMatch(/périm/i)
    expect(html).not.toContain('data-status="expired"')
  })

  it("n'expose ni role ni aria-label : le texte visible suffit", () => {
    const html = renderToStaticMarkup(<StatusBadge status="ok" />)
    expect(html).not.toContain('role=')
    expect(html).not.toContain('aria-label')
  })
})
