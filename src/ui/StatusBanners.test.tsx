import { isValidElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { runUpdate, type UpdateState } from './runUpdate'
import { OfflineBanner, StatusBanners, UpdateBannerView } from './StatusBanners'
import { AppUpdateContext } from './updateContext'
import { browserOnline } from './useOnline'

// Pas de DOM simulé dans Vitest : rendu serveur pour la structure, et les gestionnaires de clic sont
// atteints dans l'arbre d'éléments. Le clic réel, « Plus tard » qui masque et le focus : e2e (T4).
const noop = () => {}

function render(online: boolean, needRefresh: boolean, update: () => Promise<void> = () => Promise.resolve()) {
  return renderToStaticMarkup(
    <AppUpdateContext.Provider value={{ needRefresh, updateServiceWorker: update }}>
      <StatusBanners online={online} onManualEntry={noop} onUpdateDismissed={noop} />
    </AppUpdateContext.Provider>,
  )
}

/** Gestionnaire onClick du bouton portant ce libellé, dans un arbre d'éléments non rendu. */
function clickHandler(node: unknown, label: string): (() => void) | undefined {
  if (!isValidElement(node)) return undefined
  const { props } = node
  if (typeof props !== 'object' || props === null) return undefined
  if (node.type === 'button' && 'children' in props && props.children === label && 'onClick' in props) {
    const handler = props.onClick
    return typeof handler === 'function' ? () => handler() : undefined
  }
  if (!('children' in props)) return undefined
  for (const child of Array.isArray(props.children) ? props.children : [props.children]) {
    const found = clickHandler(child, label)
    if (found !== undefined) return found
  }
  return undefined
}

afterEach(() => vi.unstubAllGlobals())

describe('Bandeau Hors ligne', () => {
  it('1. hors ligne : bandeau présent, role="status", sans bouton Fermer, avec « Saisir à la main »', () => {
    const html = render(false, false)
    expect(html).toContain('Tu es hors ligne')
    expect(html).toContain('<output class="banner banner--offline" aria-label="Connexion">')
    expect(html).not.toMatch(/Fermer/)
    expect(html).toMatch(/<button type="button" class="banner__link">Saisir à la main<\/button>/)
  })

  it('2. en ligne : absent, le conteneur role="status" reste vide dans le DOM', () => {
    const html = render(true, false)
    expect(html).not.toContain('Tu es hors ligne')
    expect(html).toBe('<div role="status" class="banners"></div>')
  })

  it('3. les événements offline puis online font apparaître puis disparaître le bandeau', () => {
    const target = new EventTarget()
    const nav = { onLine: true }
    vi.stubGlobal('window', target)
    vi.stubGlobal('navigator', nav)
    const seen: boolean[] = []
    const unsubscribe = browserOnline.subscribe(() => seen.push(browserOnline.isOnline()))
    nav.onLine = false
    target.dispatchEvent(new Event('offline'))
    nav.onLine = true
    target.dispatchEvent(new Event('online'))
    unsubscribe()
    target.dispatchEvent(new Event('offline'))
    expect(seen).toEqual([false, true])
    // Chaque état lu fait rendre ce que le test 1 puis le test 2 vérifient.
    expect(render(seen[0], false)).toContain('Tu es hors ligne')
    expect(render(seen[1], false)).not.toContain('Tu es hors ligne')
  })

  it('9. « Saisir à la main » appelle onManualEntry', () => {
    const onManualEntry = vi.fn()
    clickHandler(OfflineBanner({ onManualEntry }), 'Saisir à la main')?.()
    expect(onManualEntry).toHaveBeenCalledTimes(1)
  })
})

describe('Bandeau Nouvelle version', () => {
  it('4. needRefresh=false : pas de bandeau de mise à jour', () => {
    expect(render(true, false)).not.toContain('Nouvelle version')
  })

  it('5. needRefresh=true : texte exact et deux boutons ; « Plus tard » appelle onDismiss', () => {
    const html = render(true, true)
    expect(html).toContain('Nouvelle version disponible')
    expect(html).toContain('Mets à jour pour profiter des dernières améliorations.')
    expect(html).toMatch(/>Mettre à jour<\/button>/)
    expect(html).toMatch(/>Plus tard<\/button>/)
    const onDismiss = vi.fn()
    clickHandler(UpdateBannerView({ state: 'idle', onUpdate: noop, onDismiss }), 'Plus tard')?.()
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('6. « Mettre à jour » appelle updateServiceWorker une fois, puis « Mise à jour… » et boutons désactivés', async () => {
    const update = vi.fn(() => new Promise<void>(() => {}))
    const states: UpdateState[] = []
    const onUpdate = clickHandler(
      UpdateBannerView({
        state: 'idle',
        onUpdate: () => void runUpdate(update, (s) => states.push(s)),
        onDismiss: noop,
      }),
      'Mettre à jour',
    )
    onUpdate?.()
    expect(update).toHaveBeenCalledTimes(1)
    expect(states).toEqual(['updating'])
    const html = renderToStaticMarkup(<UpdateBannerView state="updating" onUpdate={noop} onDismiss={noop} />)
    expect(html).toContain('Mise à jour…')
    expect(html.match(/<button[^>]*disabled=""/g)).toHaveLength(2)
  })

  it('7. rejet de updateServiceWorker : message d’échec et bouton « Réessayer »', async () => {
    const states: UpdateState[] = []
    await runUpdate(
      () => Promise.reject(new Error('réseau')),
      (s) => states.push(s),
    )
    expect(states).toEqual(['updating', 'failed'])
    const html = renderToStaticMarkup(<UpdateBannerView state="failed" onUpdate={noop} onDismiss={noop} />)
    expect(html).toContain('Impossible de mettre à jour. Tes données sont intactes.')
    expect(html).toMatch(/>Réessayer<\/button>/)
    expect(html).not.toMatch(/>Mettre à jour<\/button>/)
  })

  it('8. les deux visibles : « Hors ligne » avant « Nouvelle version » dans le DOM', () => {
    const html = render(false, true)
    expect(html.indexOf('Tu es hors ligne')).toBeGreaterThan(-1)
    expect(html.indexOf('Tu es hors ligne')).toBeLessThan(html.indexOf('Nouvelle version disponible'))
  })
})
