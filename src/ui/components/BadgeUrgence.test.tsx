import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FRESHNESS_STATUSES } from '../../domain/types'
import { BadgeUrgence } from './BadgeUrgence'
import badgeCss from './BadgeUrgence.css?raw'

// Cas tirés de docs/design/spec-tokens-et-carte-produit.md §2.4 : un test par cas.
// J = 2026-12-11, fixé dans les données (aucune horloge).
// React sérialise l'attribut `dateTime` tel quel ; les noms d'attributs HTML ne sont pas
// sensibles à la casse, d'où le drapeau i sur `datetime`.
function timeTag(date: string, label: string): RegExp {
  return new RegExp(`<time datetime="${date}">${label}</time>`, 'i')
}

describe('BadgeUrgence', () => {
  it("cas 1 : J → « Aujourd'hui », <time datetime> et classe racine", () => {
    const html = renderToStaticMarkup(
      <BadgeUrgence status="à-consommer-vite" expiresOn="2026-12-11" daysLeft={0} />,
    )
    expect(html).toContain('class="badge-urgence"')
    expect(html).toMatch(timeTag('2026-12-11', 'Aujourd&#x27;hui'))
  })

  it('cas 2 : J+1 → « Demain »', () => {
    const html = renderToStaticMarkup(
      <BadgeUrgence status="à-consommer-vite" expiresOn="2026-12-12" daysLeft={1} />,
    )
    expect(html).toMatch(timeTag('2026-12-12', 'Demain'))
  })

  it('cas 3 : J+3 → « Dans 3 jours »', () => {
    const html = renderToStaticMarkup(
      <BadgeUrgence status="à-consommer-vite" expiresOn="2026-12-14" daysLeft={3} />,
    )
    expect(html).toMatch(timeTag('2026-12-14', 'Dans 3 jours'))
  })

  it('cas 4 : icône masquée et non focalisable, ni role ni aria-label', () => {
    const html = renderToStaticMarkup(
      <BadgeUrgence status="à-consommer-vite" expiresOn="2026-12-12" daysLeft={1} />,
    )
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/)
    expect(html).toMatch(/<svg[^>]*focusable="false"/)
    expect(html).not.toContain('role=')
    expect(html).not.toContain('aria-label')
  })

  it.each(FRESHNESS_STATUSES.filter((s) => s !== 'à-consommer-vite'))(
    'cas 5 : statut « %s » → rien',
    (status) => {
      const html = renderToStaticMarkup(
        <BadgeUrgence status={status} expiresOn="2026-12-12" daysLeft={1} />,
      )
      expect(html).toBe('')
    },
  )

  it('cas 6 : DDM dépassée → rien, ni « périmé » ni « dépassé » (M2)', () => {
    const html = renderToStaticMarkup(
      <BadgeUrgence status="ddm-dépassée" expiresOn="2026-12-01" daysLeft={-10} />,
    )
    expect(html).toBe('')
    expect(html).not.toMatch(/périm|dépass/i)
    expect(html).not.toContain('expired')
  })

  it('cas 7 : sans expiresOn ou sans daysLeft → rien', () => {
    expect(renderToStaticMarkup(<BadgeUrgence status="à-consommer-vite" daysLeft={1} />)).toBe('')
    expect(
      renderToStaticMarkup(<BadgeUrgence status="à-consommer-vite" expiresOn="2026-12-12" />),
    ).toBe('')
  })

  it('cas 8 : daysLeft négatif ou non entier → rien (aucun texte inventé)', () => {
    expect(
      renderToStaticMarkup(
        <BadgeUrgence status="à-consommer-vite" expiresOn="2026-12-10" daysLeft={-1} />,
      ),
    ).toBe('')
    expect(
      renderToStaticMarkup(
        <BadgeUrgence status="à-consommer-vite" expiresOn="2026-12-12" daysLeft={1.5} />,
      ),
    ).toBe('')
  })

  // formatDaysLeft n'est pas exportée (react/only-export-components) : on la teste par le rendu.
  it('cas 9 : libellés 0 à 3 jours, sans vocabulaire culpabilisant', () => {
    const expected = ['Aujourd&#x27;hui', 'Demain', 'Dans 2 jours', 'Dans 3 jours']
    expected.forEach((label, n) => {
      const html = renderToStaticMarkup(
        <BadgeUrgence status="à-consommer-vite" expiresOn="2026-12-11" daysLeft={n} />,
      )
      expect(html).toMatch(timeTag('2026-12-11', label))
      expect(html).not.toMatch(/périm|dépass|urgent/i)
    })
  })

  // Le CSS n'est lu en ?raw que parce que vite.config.ts l'inclut dans test.css.include.
  it('cas 10 : le CSS ne contient ni couleur littérale ni jeton --status-', () => {
    const css = badgeCss.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css).toContain('.badge-urgence')
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(css).not.toMatch(/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i)
    expect(css).not.toContain('--status-')
    // Une déclaration de couleur, une fois ses var(--…) retirées, ne garde aucun mot-clé de couleur.
    const colorDecls = [
      ...css.matchAll(/(?:^|[\s;{])(?:color|background(?:-color)?|border(?:-color)?|fill|stroke)\s*:([^;]*)/g),
    ]
    expect(colorDecls.length).toBeGreaterThan(0)
    for (const [, value] of colorDecls) {
      const words = value.replace(/var\(--[\w-]+\)/g, '').trim().split(/\s+/).filter(Boolean)
      for (const word of words) expect(['solid', '1px']).toContain(word)
    }
  })
})
