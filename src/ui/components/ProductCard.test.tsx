import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { addDays } from '../../domain/dates'
import { FRESHNESS_STATUSES, type FreshnessStatus, type StockItem } from '../../domain/types'
import { ProductCard } from './ProductCard'

// Cas de docs/design/spec-tokens-et-carte-produit.md §2.2 (3 à 9, 11), ajustés par ADR-0006 :
// la photo de la carte a alt="" car le nom est déjà le titre.
const TODAY = '2026-12-11'
const HINT = 'DDM dépassée : souvent encore bon. Regarde, sens, goûte.'

const YAOURT: StockItem = {
  id: 'abc',
  name: 'Yaourt nature',
  quantity: 4,
  unit: 'pièce',
  location: 'frigo',
  status: 'en-stock',
  addedOn: addDays(TODAY, -2),
  expiresOn: addDays(TODAY, 2),
  dateKind: 'DLC',
}

const SALADE: StockItem = {
  id: 'def',
  name: 'Salade batavia',
  quantity: 1,
  unit: 'pièce',
  location: 'frigo',
  status: 'en-stock',
  addedOn: addDays(TODAY, -1),
}

const noop = () => {}

type RenderOptions = {
  item?: StockItem
  freshness?: FreshnessStatus
  variant?: 'inventory' | 'to-consume'
  headingLevel?: 2 | 3
  photoSrc?: string
  daysLeft?: number
}

function render({
  item = YAOURT,
  freshness = 'à-consommer-vite',
  variant = 'inventory',
  headingLevel,
  photoSrc,
  daysLeft,
}: RenderOptions = {}): string {
  return renderToStaticMarkup(
    <ProductCard
      item={item}
      freshness={freshness}
      variant={variant}
      headingLevel={headingLevel}
      onConsume={noop}
      onDiscard={noop}
      onEdit={noop}
      onDelete={noop}
      photoSrc={photoSrc}
      daysLeft={daysLeft}
    />,
  )
}

describe('ProductCard', () => {
  it('DLC à J+2 (2026-12-13) → <time> 13/12 et <abbr> développée', () => {
    const html = render()
    expect(html).toContain('<time dateTime="2026-12-13">13/12</time>')
    expect(html).toContain('<abbr title="Date limite de consommation">DLC</abbr>')
  })

  it('DDM → abréviation développée en « Date de durabilité minimale »', () => {
    const item: StockItem = { ...YAOURT, expiresOn: addDays(TODAY, -10), dateKind: 'DDM' }
    const html = render({ item, freshness: 'ddm-dépassée' })
    expect(html).toContain('<abbr title="Date de durabilité minimale">DDM</abbr>')
  })

  it('sans date → aucune <time>, badge « Sans date »', () => {
    const html = render({ item: SALADE, freshness: 'sans-date' })
    expect(html).not.toContain('<time')
    expect(html).not.toContain('<abbr')
    expect(html).toContain('Sans date')
  })

  // Non-régression : les maquettes Stitch répètent « · sans date » dans la méta en plus du badge ;
  // le badge suffit, la méta ne doit ni le répéter ni laisser un « · » orphelin.
  it.each(['inventory', 'to-consume'] as const)('variante %s : « sans date » n’apparaît qu’une fois', (variant) => {
    const html = render({ item: SALADE, freshness: 'sans-date', variant })
    const text = html.replace(/<[^>]*>/g, '')
    expect(text.match(/sans date/gi)).toHaveLength(1)

    const meta = /<p class="product-card__meta">([\s\S]*?)<\/p>/.exec(html)?.[1]
    expect(meta).toBeDefined()
    const metaText = (meta ?? '').replace(/<[^>]*>/g, '').trim()
    expect(metaText).not.toMatch(/sans date/i)
    expect(metaText).not.toMatch(/·$/)
  })

  it.each([
    [4, 'pièce', '4 pièces'],
    [1, 'pièce', '1 pièce'],
    [300, 'g', '300 g'],
    [1.5, 'kg', '1,5 kg'],
  ] as const)('quantité %s + %s → « %s »', (quantity, unit, expected) => {
    const html = render({ item: { ...SALADE, quantity, unit }, freshness: 'sans-date' })
    expect(html).toContain(`<p class="product-card__meta">${expected}</p>`)
  })

  it('reçoit le statut sans le recalculer : DDM dépassée affichée « Encore bon », jamais « Périmé » (M2)', () => {
    const item: StockItem = { ...YAOURT, expiresOn: addDays(TODAY, -10), dateKind: 'DDM' }
    const html = render({ item, freshness: 'ddm-dépassée' })
    expect(html).toContain('Encore bon, à vérifier')
    expect(html).not.toMatch(/périm/i)
  })

  describe('variante inventory', () => {
    it('bouton ⋯ fermé, relié à la liste des 4 actions masquée', () => {
      const html = render()
      expect(html).toMatch(
        /<button type="button" class="product-card__more" aria-expanded="false" aria-controls="item-abc-actions" aria-label="Plus d&#x27;actions pour Yaourt nature">/,
      )
      expect(html).toMatch(/<ul id="item-abc-actions" class="product-card__actions" hidden="">/)
      const actions = html.slice(html.indexOf('<ul id="item-abc-actions"'))
      for (const label of ['Consommer', 'Jeter', 'Modifier', 'Supprimer']) {
        expect(actions).toContain(`<button type="button">${label}</button>`)
      }
    })

    it('pas de role="menu" (modèle disclosure) ni d\'emplacement dans la méta', () => {
      const html = render()
      expect(html).not.toContain('role="menu"')
      expect(html).not.toContain('product-card__location')
    })
  })

  describe('variante to-consume', () => {
    it('bouton « Consommer » visible, emplacement « Frigo », pas de bouton ⋯', () => {
      const html = render({ variant: 'to-consume' })
      expect(html).toMatch(/<button[^>]*aria-label="Consommer Yaourt nature"[^>]*>Consommer<\/button>/)
      expect(html).toMatch(/class="product-card__location"><svg[^>]*aria-hidden="true"/)
      expect(html).toContain('Frigo</span>')
      expect(html).not.toContain('Plus d&#x27;actions')
      expect(html).not.toContain('aria-expanded')
    })

    it('« Consommer » est sur la ligne du badge', () => {
      const html = render({ variant: 'to-consume' })
      expect(html).toMatch(
        /<div class="product-card__status"><span class="status-badge"[\s\S]*?<\/span><\/span><button[^>]*>Consommer<\/button><\/div>/,
      )
    })

    it('DDM dépassée → aide « Regarde, sens, goûte » présente', () => {
      const item: StockItem = { ...YAOURT, expiresOn: addDays(TODAY, -10), dateKind: 'DDM' }
      expect(render({ item, variant: 'to-consume', freshness: 'ddm-dépassée' })).toContain(HINT)
    })

    it.each(FRESHNESS_STATUSES.filter((s) => s !== 'ddm-dépassée'))('statut « %s » → pas d’aide DDM', (freshness) => {
      expect(render({ variant: 'to-consume', freshness })).not.toContain(HINT)
    })

    it('variante inventory : pas d’aide DDM, même DDM dépassée', () => {
      expect(render({ freshness: 'ddm-dépassée' })).not.toContain(HINT)
    })
  })

  // Branchement de BadgeUrgence (spec §2.4) : daysLeft est calculé par l'écran, ici fixé dans les données.
  describe('BadgeUrgence', () => {
    it('to-consume + à-consommer-vite + daysLeft=1 → « Demain » juste après le StatusBadge', () => {
      const item: StockItem = { ...YAOURT, expiresOn: addDays(TODAY, 1) }
      const html = render({ item, variant: 'to-consume', daysLeft: 1 })
      expect(html).toMatch(
        /À consommer vite<\/span><\/span><span class="badge-urgence">[\s\S]*?<time datetime="2026-12-12">Demain<\/time><\/span><button/i,
      )
    })

    it('variante inventory avec daysLeft → pas de badge d’urgence', () => {
      expect(render({ daysLeft: 1 })).not.toContain('badge-urgence')
    })

    it('to-consume + ddm-dépassée avec daysLeft → pas de badge d’urgence (M2)', () => {
      const item: StockItem = { ...YAOURT, expiresOn: addDays(TODAY, -10), dateKind: 'DDM' }
      const html = render({ item, variant: 'to-consume', freshness: 'ddm-dépassée', daysLeft: -10 })
      expect(html).not.toContain('badge-urgence')
      expect(html).not.toMatch(/périm|dépassé depuis/i)
    })

    it('to-consume sans daysLeft → pas de badge d’urgence', () => {
      expect(render({ variant: 'to-consume' })).not.toContain('badge-urgence')
    })
  })

  it.each([2, 3] as const)('headingLevel %s → <h%s> relié par aria-labelledby', (level) => {
    const html = render({ headingLevel: level })
    expect(html).toContain(
      '<article class="product-card__body" data-variant="inventory" aria-labelledby="item-abc-name">',
    )
    expect(html).toContain(`<h${level} id="item-abc-name" class="product-card__name">Yaourt nature</h${level}>`)
  })

  it('titre <h3> par défaut', () => {
    expect(render()).toContain('<h3 id="item-abc-name"')
  })

  it('avec photoSrc → <img alt=""> (le nom est déjà le titre, ADR-0006)', () => {
    const html = render({ photoSrc: 'blob:http://localhost/1234' })
    expect(html).toMatch(/<img[^>]*src="blob:http:\/\/localhost\/1234"[^>]*alt=""/)
    expect(html).not.toContain('product-photo--fallback')
  })

  it('sans photoSrc → aucune <img>, vignette de repli masquée', () => {
    const html = render()
    expect(html).not.toContain('<img')
    expect(html).toMatch(
      /class="product-photo product-photo--fallback"[^>]*data-location="frigo"><svg[^>]*aria-hidden="true"/,
    )
  })
})
