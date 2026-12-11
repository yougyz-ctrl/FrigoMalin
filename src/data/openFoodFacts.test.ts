import { afterEach, describe, expect, it, vi } from 'vitest';
// Corps servis tels quels, à l'octet près (skill openfoodfacts-api, fixtures/CAPTURE.md).
import produitTrouve from './fixtures/produit-trouve.json?raw';
import produitSansNomFr from './fixtures/produit-sans-nom-fr.json?raw';
import produitInconnu from './fixtures/produit-inconnu.json?raw';
import codeInvalide from './fixtures/code-invalide.json?raw';
import {
  OFF_TIMEOUT_MS,
  createOpenFoodFactsClient,
  type FetchLike,
  type OffLookupResult,
} from './openFoodFacts';

interface Call {
  url: string;
  init: RequestInit;
}

/** Faux fetch : enregistre chaque appel et sert la réponse fournie. */
function fakeFetch(respond: (call: Call) => Promise<Response>): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetch: FetchLike = (url, init) => {
    const call = { url, init };
    calls.push(call);
    return respond(call);
  };
  return { fetch, calls };
}

const serve = (body: string, status: number) =>
  fakeFetch(() => Promise.resolve(new Response(body, { status })));

afterEach(() => {
  vi.useRealTimers();
});

describe('client Open Food Facts : fixtures réelles (CAPTURE.md)', () => {
  it.each<[string, string, string, number, OffLookupResult]>([
    [
      'produit-trouve.json, HTTP 200 → trouve, nom français et image',
      '3017620422003',
      produitTrouve,
      200,
      {
        kind: 'trouve',
        name: 'Nutella',
        imageUrl:
          'https://images.openfoodfacts.org/images/products/301/762/042/2003/front_en.879.200.jpg',
      },
    ],
    [
      'produit-sans-nom-fr.json, HTTP 200 → trouve, repli sur product_name',
      '4006381333931',
      produitSansNomFr,
      200,
      {
        kind: 'trouve',
        name: 'Pommes Würzsalz',
        imageUrl:
          'https://images.openfoodfacts.org/images/products/400/638/133/3931/front_en.5.200.jpg',
      },
    ],
    ['produit-inconnu.json, HTTP 404 → inconnu', '3760000000017', produitInconnu, 404, { kind: 'inconnu' }],
    ['code-invalide.json, HTTP 200 et status 0 → inconnu', '0000000000000', codeInvalide, 200, { kind: 'inconnu' }],
  ])('%s', async (_label, code, body, status, expected) => {
    const { fetch } = serve(body, status);
    await expect(createOpenFoodFactsClient(fetch).lookup(code)).resolves.toEqual(expected);
  });
});

describe('client Open Food Facts : produit sans nom exploitable', () => {
  it('status 1 mais noms absents ou vides → inconnu', async () => {
    const body = JSON.stringify({ code: '1', status: 1, product: { product_name: '', product_name_fr: '  ' } });
    const { fetch } = serve(body, 200);
    await expect(createOpenFoodFactsClient(fetch).lookup('1')).resolves.toEqual({ kind: 'inconnu' });
  });

  it('status 1 sans product → inconnu', async () => {
    const { fetch } = serve(JSON.stringify({ code: '1', status: 1 }), 200);
    await expect(createOpenFoodFactsClient(fetch).lookup('1')).resolves.toEqual({ kind: 'inconnu' });
  });
});

describe('client Open Food Facts : image de face (ADR-0006 §2)', () => {
  it('image_front_small_url hors de images.openfoodfacts.org → ignorée, produit trouvé sans image', async () => {
    const body = JSON.stringify({
      code: '3017620422003',
      status: 1,
      product: { product_name_fr: 'Nutella', image_front_small_url: 'https://evil.example/images/products/front.jpg' },
    });
    const { fetch } = serve(body, 200);
    const result = await createOpenFoodFactsClient(fetch).lookup('3017620422003');
    expect(result).toEqual({ kind: 'trouve', name: 'Nutella' });
    expect(result).not.toHaveProperty('imageUrl');
  });

  it('image sur un sous-domaine trompeur (images.openfoodfacts.org.evil) → ignorée', async () => {
    const body = JSON.stringify({
      code: '1',
      status: 1,
      product: {
        product_name: 'X',
        image_front_small_url: 'https://images.openfoodfacts.org.evil.example/images/products/a.jpg',
      },
    });
    const { fetch } = serve(body, 200);
    await expect(createOpenFoodFactsClient(fetch).lookup('1')).resolves.toEqual({ kind: 'trouve', name: 'X' });
  });
});

describe('client Open Food Facts : indisponible, sans jamais lever', () => {
  it('HTTP 503 → indisponible, sans lire le corps', async () => {
    const response = new Response('{"status":1,"product":{"product_name":"X"}}', { status: 503 });
    const { fetch } = fakeFetch(() => Promise.resolve(response));
    await expect(createOpenFoodFactsClient(fetch).lookup('3017620422003')).resolves.toEqual({
      kind: 'indisponible',
    });
    expect(response.bodyUsed).toBe(false);
  });

  it('JSON illisible en HTTP 200 → indisponible', async () => {
    const { fetch } = serve('<html>maintenance</html>', 200);
    await expect(createOpenFoodFactsClient(fetch).lookup('3017620422003')).resolves.toEqual({
      kind: 'indisponible',
    });
  });

  it('JSON valide mais pas un objet → indisponible', async () => {
    const { fetch } = serve('[1,2]', 200);
    await expect(createOpenFoodFactsClient(fetch).lookup('3017620422003')).resolves.toEqual({
      kind: 'indisponible',
    });
  });

  it('hors ligne : fetch rejette une TypeError → indisponible', async () => {
    const { fetch } = fakeFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(createOpenFoodFactsClient(fetch).lookup('3017620422003')).resolves.toEqual({
      kind: 'indisponible',
    });
  });

  it('fetch qui lève de façon synchrone → indisponible', async () => {
    const fetch: FetchLike = () => {
      throw new Error('boom');
    };
    await expect(createOpenFoodFactsClient(fetch).lookup('3017620422003')).resolves.toEqual({
      kind: 'indisponible',
    });
  });

  it('délai dépassé : abandon à 5 s par AbortController → indisponible', async () => {
    vi.useFakeTimers();
    // Le faux fetch ne répond jamais : seul l'abandon du signal le fait rejeter (AbortError).
    const { fetch, calls } = fakeFetch(
      ({ init }) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            reject(new DOMException('The operation was aborted.', 'AbortError'));
          });
        }),
    );
    const pending = createOpenFoodFactsClient(fetch).lookup('3017620422003');

    await vi.advanceTimersByTimeAsync(OFF_TIMEOUT_MS - 1);
    expect(calls[0]?.init.signal?.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(calls[0]?.init.signal?.aborted).toBe(true);
    await expect(pending).resolves.toEqual({ kind: 'indisponible' });
  });

  it('le délai vaut 5000 ms (ADR-0006 §1)', () => {
    expect(OFF_TIMEOUT_MS).toBe(5000);
  });

  it('réponse reçue → le minuteur du délai est libéré', async () => {
    vi.useFakeTimers();
    const { fetch } = serve(produitTrouve, 200);
    await createOpenFoodFactsClient(fetch).lookup('3017620422003');
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('client Open Food Facts : requête autorisée (ADR-0006 §1, M5)', () => {
  it('une seule requête GET, URL https avec le seul paramètre fields=', async () => {
    const { fetch, calls } = serve(produitTrouve, 200);
    await createOpenFoodFactsClient(fetch).lookup('3017620422003');

    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? '');
    expect(url.origin).toBe('https://world.openfoodfacts.org');
    expect(url.pathname).toBe('/api/v2/product/3017620422003');
    expect([...url.searchParams.keys()]).toEqual(['fields']);
    expect(url.searchParams.get('fields')).toBe('product_name,product_name_fr,image_front_small_url');
  });

  it('credentials omit, referrerPolicy no-referrer, signal, et aucun en-tête ni méthode', async () => {
    const { fetch, calls } = serve(produitTrouve, 200);
    await createOpenFoodFactsClient(fetch).lookup('3017620422003');

    const init = calls[0]?.init;
    expect(init?.credentials).toBe('omit');
    expect(init?.referrerPolicy).toBe('no-referrer');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(Object.keys(init ?? {}).sort()).toEqual(['credentials', 'referrerPolicy', 'signal']);
  });

  it('le code est encodé par encodeURIComponent, sans validation par le client', async () => {
    const { fetch, calls } = serve(produitInconnu, 404);
    await expect(createOpenFoodFactsClient(fetch).lookup('12/34?x=1')).resolves.toEqual({ kind: 'inconnu' });
    expect(calls[0]?.url).toBe(
      'https://world.openfoodfacts.org/api/v2/product/12%2F34%3Fx%3D1?fields=product_name,product_name_fr,image_front_small_url',
    );
  });
});
