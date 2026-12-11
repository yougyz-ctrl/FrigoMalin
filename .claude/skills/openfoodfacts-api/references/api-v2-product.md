# API v2 : lecture d'un produit par code-barres

Le seul endpoint qu'utilise FrigoMalin. Tout ce qui suit a été observé sur les réponses de `../fixtures/` ; ce qui n'y figure pas n'est pas garanti.

## Requête

`GET https://world.openfoodfacts.org/api/v2/product/{code}?fields=product_name,product_name_fr,image_front_small_url`

- `{code}` : les chiffres du code-barres tels que détectés. Ne le complète pas et ne le tronque pas : le serveur normalise lui-même, et la réponse renvoie le `code` retenu (observé : `0000000000000` est renvoyé en `00000000`). *Non vérifié* : la liste exacte des formats acceptés (EAN-13, EAN-8 et UPC-A sont supposés).
- `fields=` est **obligatoire** : sans lui, la réponse pèse plusieurs dizaines de Ko (forfait de Léa) ; avec lui, de 70 à 270 octets.
- Ni clé d'API, ni authentification, ni cookie. CORS ouvert.

## Réponse

```ts
// Forme observée (fixtures). Tout champ de `product` peut manquer.
type OffProductResponse = {
  code: string;
  status: 0 | 1;
  status_verbose: string; // "product found" | "product not found" | "no code or invalid code"
  product?: {
    product_name?: string;
    product_name_fr?: string;
    image_front_small_url?: string; // https://images.openfoodfacts.org/images/products/…/front_xx.N.200.jpg
  };
};
```

| Situation | HTTP | `status` | `product` |
|---|---|---|---|
| Produit trouvé | 200 | 1 | présent, champs éventuellement absents |
| Produit inconnu | 404 | 0 | absent |
| Code invalide | 200 | 0 | absent |

**Règle de lecture** : on lit le JSON même en 404. Le produit est trouvé **si et seulement si** `status === 1` et `product` existe. `res.ok` ne suffit pas, puisqu'un code invalide répond 200.

## Image de face

`image_front_small_url` désigne un JPEG d'environ 200 px de haut, servi avec `Access-Control-Allow-Origin: *` (vérifié dans l'ADR-0006). Son téléchargement, ses limites et son stockage sont décrits dans l'ADR-0006 §2 à §5.

## Ce qu'on ne fait pas

- **`User-Agent` personnalisé** : la documentation d'Open Food Facts le demanderait (*non vérifié* dans les captures), mais le navigateur ne laisse pas un `fetch` le modifier. Ne cherche pas à le contourner, et n'ajoute jamais de contact (M5).
- **Autres endpoints** (recherche, `api/v0`, `api/v3`, écriture, Nutri-Score, quantité) : hors périmètre. Un champ de plus dans `fields=` demande un nouvel ADR, parce que le critère M5 n'autorise que ces trois champs.
- **Limite de débit** : Open Food Facts limiterait les lectures de produits par minute (*non vérifié* : ni le seuil ni la réponse en cas de dépassement n'ont été observés ; un 429 serait traité comme `indisponible`). Un scan émet une seule requête ; ne relance jamais automatiquement (ADR-0006, point 3 tranché).
