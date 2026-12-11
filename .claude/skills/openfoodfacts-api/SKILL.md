---
name: openfoodfacts-api
description: Contrat de l'API Open Food Facts pour FrigoMalin (GET produit v2 par code-barres, statuts 0 et 1, 404, image de face) avec de vraies réponses capturées à réutiliser comme doublures de test. À utiliser dès qu'on touche au scan, à la recherche d'un produit par code-barres, au client Open Food Facts de src/data, à la fiche produit préremplie après scan, ou à un test qui simule Open Food Facts (faux fetch Vitest, page.route Playwright), même si l'API n'est pas nommée.
---

# Open Food Facts dans FrigoMalin

L'ADR-0006 fait foi : relis sa section « Proposition » avant de modifier le client. Ce skill y ajoute la forme réelle des réponses et la façon de les simuler.

## 1. Pars des réponses réelles, jamais de ta mémoire

- Forme, statuts et pièges : `references/api-v2-product.md`.
- Corps capturés et statut HTTP de chacun : `fixtures/` (voir `fixtures/CAPTURE.md`).

N'utilise aucun champ absent de ces fichiers. S'il te manque un cas, dis-le au lieu de l'inventer.

## 2. Requête autorisée (ADR-0006 §1)

```ts
fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}?fields=product_name,product_name_fr,image_front_small_url`, {
  credentials: 'omit',
  referrerPolicy: 'no-referrer',
  signal, // AbortController, abandon après 5 s
});
```

Aucun autre paramètre ni en-tête. `fetch(` n'apparaît que dans ce client, dans `src/data` (contrôle de `CLAUDE.md`). Le client reçoit `fetch` par injection, pour que les tests lui en passent un faux.

## 3. Résultat : un type fermé, jamais une exception qui remonte à l'écran

Le client renvoie une union discriminée :
- `trouve` : avec `name` (`product_name_fr`, sinon `product_name`, chaîne vide écartée) et `imageUrl` facultative. Si aucun nom n'est disponible, renvoie `inconnu`.
- `inconnu` : `status === 0`, avec un HTTP 404 (produit inconnu) ou 200 (code invalide).
- `indisponible` : réseau coupé, délai dépassé, HTTP 5xx ou JSON illisible.

Contrôle `res.ok` **avant** de lire le corps, dans cet ordre :
1. `!res.ok && res.status === 404` : `inconnu`, puisque le corps est un JSON valide avec `status: 0`.
2. `!res.ok`, autre statut : `indisponible`, sans lire le corps.
3. `res.ok` : lis le JSON. Le produit est trouvé si et seulement si `status === 1 && product`, sinon `inconnu` (code invalide en 200).

Côté écran (M1), `inconnu` et `indisponible` ouvrent tous les deux le formulaire manuel, avec le code-barres conservé. Aucun cas ne laisse l'écran planter ou tourner indéfiniment.

`imageUrl` n'est retenue que si elle commence par `https://images.openfoodfacts.org/images/products/`. Son téléchargement suit l'ADR-0006 §2 à §5, et l'ajout de l'aliment ne l'attend jamais.

## 4. Les tests n'appellent jamais le réseau

- **Filet Vitest** : un fichier `src/test-setup.ts`, déclaré dans `test.setupFiles` de `vite.config.ts`, remplace `globalThis.fetch` par une fonction qui lève une erreur (« réseau interdit en test »). Un appel oublié échoue donc au lieu de partir sur Internet.
- **Vitest** : passe au client un faux `fetch` qui renvoie `new Response(JSON.stringify(fixture), { status })`, avec le statut du tableau de `CAPTURE.md`. Copie les fixtures dans `src/data/fixtures/` : un test n'importe rien depuis `.claude/`. Couvre au minimum les 4 fixtures, plus le délai dépassé et le rejet réseau (`TypeError`).
- **Playwright** : dans `e2e/`, `page.route('**/*.openfoodfacts.org/**', …)` sert les fixtures copiées dans `e2e/fixtures/`. Toute requête non prévue vers ces hôtes est abandonnée (`route.abort()`), et le test vérifie qu'aucune requête réelle n'est partie.
- Un test qui a besoin du vrai réseau est faux, même « juste pour vérifier ».

## 5. Audit obligatoire avant de rendre

Lance, depuis la racine du dépôt, en plus de `typecheck`, `test` et `lint` :

```sh
node .claude/skills/openfoodfacts-api/scripts/audit.mjs
```

Ne rends rien tant qu'il ne sort pas en `✓`. Chaque règle a sa vérification :

| Règle | Ce que l'audit exige |
|---|---|
| Client unique | `fetch(` dans un seul fichier non test de `src/data`, et nulle part ailleurs dans `src` |
| HTTPS | aucune URL `http://` dans `src` ; URL d'API et préfixe d'image en `https://` dans le client |
| Délai maximal | `AbortController` ou `AbortSignal.timeout`, 5000 ms, et un test du délai dépassé |
| `res.ok` | `.ok` contrôlé, 404 distingué, et un test d'une réponse 5xx |
| Produit inconnu | condition `status === 1`, et tests sur `produit-inconnu`, `code-invalide` et `produit-sans-nom-fr` |
| Hors ligne | un test Vitest de `fetch` qui rejette une `TypeError`, et un test Playwright avec `setOffline(true)` ou `route.abort()` |
| Aucun `innerHTML` | ni `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `dangerouslySetInnerHTML`, `document.write` dans `src` : le nom vient d'un tiers, React l'affiche en texte |
| Jamais le réseau | `test.setupFiles` bloque `fetch`, et les tests construisent des `new Response(…)` |
| Exemples réels | `src/data/fixtures/` et `e2e/fixtures/` identiques à l'octet près aux fixtures du skill |

L'audit est statique : il prouve que les garde-fous sont présents, et les tests prouvent qu'ils fonctionnent. Une règle qui gêne ne se contourne pas : signale-la.

## 6. Hors périmètre

S2 (cache des produits scannés), un champ de plus dans `fields=`, les autres endpoints, la relance automatique et le `User-Agent` personnalisé. Pour chacun : nouvel ADR, ou rien.
