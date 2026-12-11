import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { __NOM__ } from './__NOM__'

// Cas tirés de docs/design/spec-tokens-et-carte-produit.md : un test par cas.
describe('__NOM__', () => {
  it('affiche son libellé en texte visible, sous sa classe racine', () => {
    const html = renderToStaticMarkup(<__NOM__ label="Exemple" />)
    expect(html).toContain('class="__classe__"')
    expect(html).toContain('<span>Exemple</span>')
  })
})
