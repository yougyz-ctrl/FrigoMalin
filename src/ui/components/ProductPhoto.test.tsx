import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { STORAGE_LOCATIONS } from '../../domain/types'
import { ProductPhoto } from './ProductPhoto'

// Cas de docs/design/spec-tokens-et-carte-produit.md §2.3, ajustés par ADR-0006 (alt explicite).
// Le cas 5 (bascule sur erreur de chargement) demande un événement : il relève de Playwright.
const BLOB_URL = 'blob:http://localhost/1234'

describe('ProductPhoto', () => {
  it('avec src : une <img> de 56 px, chargement différé, alt reçu', () => {
    const html = renderToStaticMarkup(
      <ProductPhoto src={BLOB_URL} alt="Yaourt nature" location="frigo" />,
    )
    expect(html).toMatch(/<img[^>]*alt="Yaourt nature"/)
    expect(html).toContain(`src="${BLOB_URL}"`)
    expect(html).toContain('width="56"')
    expect(html).toContain('height="56"')
    expect(html).toContain('loading="lazy"')
    expect(html).toContain('data-size="sm"')
    expect(html).not.toContain('product-photo--fallback')
  })

  it('alt vide quand le nom est déjà écrit à côté (ADR-0006)', () => {
    const html = renderToStaticMarkup(<ProductPhoto src={BLOB_URL} alt="" location="frigo" />)
    expect(html).toMatch(/<img[^>]*alt=""/)
  })

  it('sans src : aucune <img>, une icône masquée et data-location', () => {
    const html = renderToStaticMarkup(<ProductPhoto alt="" location="placard" />)
    expect(html).not.toContain('<img')
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/)
    expect(html).toContain('data-location="placard"')
    expect(html).toContain('product-photo--fallback')
  })

  it('une icône de repli différente pour chaque emplacement', () => {
    const icons = STORAGE_LOCATIONS.map((location) =>
      renderToStaticMarkup(<ProductPhoto alt="" location={location} />).match(/<path d="([^"]+)"/)?.[1],
    )
    expect(icons.every((d) => d !== undefined)).toBe(true)
    expect(new Set(icons).size).toBe(STORAGE_LOCATIONS.length)
  })

  it('size="md" : data-size="md" et 72 px', () => {
    const html = renderToStaticMarkup(
      <ProductPhoto src={BLOB_URL} alt="Yaourt nature" location="frigo" size="md" />,
    )
    expect(html).toContain('data-size="md"')
    expect(html).toContain('width="72"')
    expect(html).toContain('height="72"')
  })
})
