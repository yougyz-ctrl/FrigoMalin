import { describe, expect, it } from 'vitest'

describe('filet anti-réseau (src/test-setup.ts)', () => {
  it('le fetch global lève « réseau interdit en test »', () => {
    // Appel par alias : le contrôle de CLAUDE.md réserve l'appel direct au client Open Food Facts.
    const globalFetch = globalThis.fetch
    expect(() => globalFetch('https://world.openfoodfacts.org/')).toThrow('réseau interdit en test')
  })
})
