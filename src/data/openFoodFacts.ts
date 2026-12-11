/**
 * Client Open Food Facts : seul appel réseau de l'application (ADR-0006 §1, CLAUDE.md).
 * Contrat : skill openfoodfacts-api §2 (requête) et §3 (résultat).
 */

/** Abandon de la requête au-delà de 5 s (ADR-0006 §1). */
export const OFF_TIMEOUT_MS = 5000

const PRODUCT_URL = 'https://world.openfoodfacts.org/api/v2/product/'
// M5 : ces trois champs seulement ; un champ de plus demande un nouvel ADR.
const FIELDS = 'product_name,product_name_fr,image_front_small_url'
// ADR-0006 §2 : toute autre origine d'image est ignorée.
const IMAGE_PREFIX = 'https://images.openfoodfacts.org/images/products/'

export const OFF_LOOKUP_KINDS = ['trouve', 'inconnu', 'indisponible'] as const
export type OffLookupKind = (typeof OFF_LOOKUP_KINDS)[number]

/**
 * Issue d'une recherche (skill §3). `inconnu` et `indisponible` mènent tous deux
 * au formulaire manuel (M1) ; seul `trouve` porte un nom.
 */
export type OffLookupResult =
  | { kind: 'trouve'; name: string; imageUrl?: string }
  | { kind: 'inconnu' }
  | { kind: 'indisponible' }

/** Sous-ensemble de `fetch` utilisé par le client : injecté pour que les tests passent un faux. */
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>

/** Abandon de l'image au-delà de 1 Mo (ADR-0006 §2). */
export const OFF_IMAGE_MAX_BYTES = 1_000_000

export interface OpenFoodFactsClient {
  /** Ne lève jamais. Le code n'est pas validé ici : l'appelant vérifie la clé GTIN. */
  lookup(code: string): Promise<OffLookupResult>
  /**
   * Télécharge l'image de face (ADR-0006 §2). Ne lève jamais ; `undefined` si l'URL n'est pas
   * sous `images.openfoodfacts.org/images/products/`, si la réponse n'est pas une image,
   * dépasse 1 Mo, échoue ou dépasse 5 s.
   */
  fetchImage(url: string): Promise<Blob | undefined>
}

const UNAVAILABLE: OffLookupResult = { kind: 'indisponible' }
const UNKNOWN: OffLookupResult = { kind: 'inconnu' }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed === '' ? undefined : trimmed
}

/** Corps lu en 200 : trouvé si et seulement si `status === 1` et `product` existe (référence API v2). */
function toResult(body: unknown): OffLookupResult {
  if (!isRecord(body)) return UNAVAILABLE
  const product = body.product
  if (body.status !== 1 || !isRecord(product)) return UNKNOWN

  // Skill §3 : nom français d'abord, sinon nom générique ; sans nom, le produit est inconnu.
  const name = nonEmptyString(product.product_name_fr) ?? nonEmptyString(product.product_name)
  if (name === undefined) return UNKNOWN

  const image = product.image_front_small_url
  if (typeof image === 'string' && image.startsWith(IMAGE_PREFIX)) {
    return { kind: 'trouve', name, imageUrl: image }
  }
  return { kind: 'trouve', name }
}

export function createOpenFoodFactsClient(fetchFn: FetchLike): OpenFoodFactsClient {
  return {
    async lookup(code) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), OFF_TIMEOUT_MS)
      try {
        const res = await fetchFn(`${PRODUCT_URL}${encodeURIComponent(code)}?fields=${FIELDS}`, {
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          signal: controller.signal,
        })
        // Skill §3 : statut contrôlé avant le corps. Le 404 est le produit inconnu ;
        // tout autre échec HTTP (5xx, limite de débit…) rend le service indisponible.
        if (!res.ok && res.status === 404) return UNKNOWN
        if (!res.ok) return UNAVAILABLE
        const body: unknown = await res.json()
        return toResult(body)
      } catch {
        // Hors ligne (TypeError), délai dépassé (AbortError) ou JSON illisible (SyntaxError).
        return UNAVAILABLE
      } finally {
        clearTimeout(timer)
      }
    },

    async fetchImage(url) {
      if (!url.startsWith(IMAGE_PREFIX)) return undefined
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), OFF_TIMEOUT_MS)
      try {
        const res = await fetchFn(url, {
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          signal: controller.signal,
        })
        if (!res.ok) return undefined
        const type = res.headers.get('Content-Type') ?? ''
        if (!type.startsWith('image/')) return undefined
        const declared = Number(res.headers.get('Content-Length'))
        if (declared > OFF_IMAGE_MAX_BYTES) return undefined
        // Content-Length peut manquer ou mentir : la taille réelle fait foi.
        const bytes = await res.arrayBuffer()
        if (bytes.byteLength > OFF_IMAGE_MAX_BYTES) return undefined
        return new Blob([bytes], { type })
      } catch {
        return undefined
      } finally {
        clearTimeout(timer)
      }
    },
  }
}

/** Fabrique de production, appelée par `main.tsx` : le seul endroit qui lie le `fetch` du navigateur. */
export function createBrowserOpenFoodFactsClient(): OpenFoodFactsClient {
  return createOpenFoodFactsClient((url, init) => fetch(url, init))
}
