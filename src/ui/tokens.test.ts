import { describe, expect, it } from 'vitest'
import tokensCss from './tokens.css?raw'

// Contrastes WCAG 2.x des paires de la spec (docs/design/spec-tokens-et-carte-produit.md §1.3).
// Calcul écrit ici pour ne dépendre d'aucune bibliothèque.

const TEXT_MIN = 4.5
const UI_MIN = 3

function readColorTokens(css: string): Map<string, string> {
  const tokens = new Map<string, string>()
  for (const match of css.matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    tokens.set(match[1], match[2])
  }
  return tokens
}

function channel(hex: string, offset: number): number {
  const c = parseInt(hex.slice(offset, offset + 2), 16) / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function luminance(hex: string): number {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5)
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const tokens = readColorTokens(tokensCss)

function color(name: string): string {
  const value = tokens.get(name)
  if (value === undefined) throw new Error(`Jeton ${name} absent de tokens.css`)
  return value
}

const TEXT_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['--color-text', '--color-surface'],
  ['--color-text', '--color-bg'],
  ['--color-text-muted', '--color-surface'],
  ['--color-text-muted', '--color-bg'],
  ['--color-primary', '--color-surface'],
  ['--color-primary', '--color-bg'],
  ['--color-primary', '--color-primary-soft'],
  ['--color-on-primary', '--color-primary'],
  ['--color-on-primary', '--color-primary-hover'],
  ['--color-on-primary', '--color-scrim'],
  ['--status-expired-fg', '--status-expired-bg'],
  ['--status-soon-fg', '--status-soon-bg'],
  ['--status-ddm-fg', '--status-ddm-bg'],
  ['--status-ok-fg', '--status-ok-bg'],
  ['--status-nodate-fg', '--status-nodate-bg'],
  // Bandeaux PWA (docs/design/spec-bannieres-pwa.md §2).
  ['--color-text', '--status-nodate-bg'],
  ['--color-text-muted', '--status-nodate-bg'],
  ['--color-primary', '--status-nodate-bg'],
  ['--color-text', '--color-primary-soft'],
  ['--color-text-muted', '--color-primary-soft'],
]

const UI_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['--color-border', '--color-surface'],
  ['--color-border', '--color-bg'],
  ['--color-primary', '--color-surface'],
  ['--color-primary', '--color-bg'],
  ['--color-focus', '--color-surface'],
  ['--color-focus', '--color-bg'],
  // Icône de la vignette de repli : objet graphique (spec §2.3, cas 6).
  ['--color-thumb-fallback-fg', '--color-thumb-fallback-bg'],
  // Bandeaux PWA (spec §2) : icône et bordures.
  ['--status-nodate-fg', '--status-nodate-bg'],
  ['--color-border', '--status-nodate-bg'],
  ['--color-primary', '--color-primary-soft'],
  ['--color-focus', '--status-nodate-bg'],
  ['--color-focus', '--color-primary-soft'],
]

describe('tokens.css : contrastes WCAG AA', () => {
  it('calcule le ratio de référence noir sur blanc (21:1)', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5)
  })

  it.each(TEXT_PAIRS)('texte %s sur %s ≥ 4,5:1', (fg, bg) => {
    expect(contrast(color(fg), color(bg))).toBeGreaterThanOrEqual(TEXT_MIN)
  })

  it.each(UI_PAIRS)('élément d’interface %s sur %s ≥ 3:1', (fg, bg) => {
    expect(contrast(color(fg), color(bg))).toBeGreaterThanOrEqual(UI_MIN)
  })
})
