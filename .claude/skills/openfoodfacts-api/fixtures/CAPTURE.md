# Réponses réelles d'Open Food Facts

Capturées le 2026-12-11 avec la requête exacte de l'ADR-0006 et aucun en-tête ajouté :

```sh
curl -s "https://world.openfoodfacts.org/api/v2/product/{code}?fields=product_name,product_name_fr,image_front_small_url"
```

| Fichier | Code demandé | HTTP | `status` | Ce que le cas montre |
|---|---|---|---|---|
| `produit-trouve.json` | `3017620422003` | 200 | 1 | Cas nominal : nom français et image de face |
| `produit-sans-nom-fr.json` | `4006381333931` | 200 | 1 | `product_name_fr` absent : repli sur `product_name` |
| `produit-inconnu.json` | `3760000000017` | **404** | 0 | Le corps reste un JSON lisible ; pas de `product` |
| `code-invalide.json` | `0000000000000` | **200** | 0 | HTTP 200 mais pas de `product`, et `code` normalisé en `00000000` |

Les corps sont copiés tels quels, octet pour octet. Pour une doublure, sers le corps avec le statut HTTP du tableau, sans le modifier. Pour recapturer, relance la commande ci-dessus à la main : un test ne le fait jamais.
