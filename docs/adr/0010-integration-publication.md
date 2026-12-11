# ADR-0010 : Intégration et publication continues sur GitHub Pages

- **Statut** : Proposé
- **Date** : 2026-12-11
- **Complète** : ADR-0003 (routage, base `/frigomalin/`)

## Contexte

`docs/mvp.md` fixe un hébergement statique sur GitHub Pages. Jusqu'ici, aucune vérification ne précédait une mise en ligne. Les exigences sont les suivantes : le site s'affiche, s'installe et marche hors ligne ; une URL profonde sans `#` ne tombe pas sur la page 404 de GitHub ; un test en échec bloque la publication ; une seule publication à la fois.

## Décision

Un workflow GitHub Actions (`.github/workflows/deploy.yml`) avec deux jobs :

1. **`build`** : `npm ci`, lint, typecheck, Vitest, interdits de `CLAUDE.md`, audit Open Food Facts, `vite build`, copie de `index.html` en `404.html`, puis Playwright sur ce même `dist`. Toute étape en échec arrête le job.
2. **`deploy`** : il dépend de `build`, ne tourne que sur `main`, publie avec `actions/deploy-pages` dans le groupe de concurrence `pages` (`cancel-in-progress: false`), puis lance un smoke test `curl` sur le site publié.

Les garde-fous :
- Droits minimaux : `contents: read` partout ; `pages: write` et `id-token: write` sur `deploy` seulement.
- Uniquement les actions officielles `actions/*`, et aucune dépendance npm ajoutée.
- En CI, Playwright sert `dist` sans le reconstruire : l'artefact testé est l'artefact publié.

**`404.html` sert de filet, pas de routage.** Le routage reste par hash (ADR-0003). La copie de `404.html` sert seulement l'application à une URL sans `#` (lien tapé ou partagé). À la première visite, le statut HTTP reste 404 ; une fois le service worker actif, c'est `navigateFallback` qui sert la page, avec un 200.

## Conséquences

- **Positives** : aucune mise en ligne sans tests verts ; aucune publication concurrente ; la casse de la base et la présence du manifeste et du service worker sont vérifiées sur le vrai site.
- **Négatives** : le job dure plus longtemps, à cause de l'installation de Chromium. Les actions sont épinglées par version majeure et non par SHA, ce qui reste à durcir. `format:check` est absent tant que le formatage global (ADR-0009) n'est pas fait.

## Critère de validation

- Une PR avec un test rouge : `build` échoue et `deploy` ne s'exécute pas.
- Deux pushs rapprochés sur `main` : le second `deploy` attend la fin du premier.
- Le smoke test passe, et sur téléphone l'application s'installe puis se recharge en mode avion.
