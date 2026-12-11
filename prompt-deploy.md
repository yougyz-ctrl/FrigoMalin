# Prompt : workflow de test et de publication sur GitHub Pages

Crée `.github/workflows/deploy.yml` : un workflow GitHub Actions qui teste FrigoMalin puis le publie sur GitHub Pages. Lis d'abord ces sources, sans les recopier :
- `CLAUDE.md` : commandes et tableau des interdits (chacun a sa vérification) ;
- ADR-0003 : base `/frigomalin/`, GitHub Pages ne réécrit pas les URL, routage par hash ;
- `vite.config.ts` (manifeste, `navigateFallback`) et `playwright.config.ts` (`webServer`) ;
- `docs/mvp.md` M5 et `e2e/hors-ligne.e2e.ts` : la preuve du hors-ligne existe déjà.

Ce n'est pas du code de `src/` : tu écris le workflow toi-même. **Aucune nouvelle dépendance npm.** Seules les actions officielles `actions/*` sont autorisées.

## Résultat attendu

- `https://<compte>.github.io/frigomalin/` s'affiche, s'installe et marche hors ligne.
- Rafraîchir `/frigomalin/recettes` ne donne pas de page 404 de GitHub : l'application s'affiche.
- Un test en échec bloque la publication.
- Une seule publication à la fois.

## Jobs : `build` (lint → tests → build → E2E) → `deploy`

**Déclencheurs et droits**
- `push` sur `main`, `pull_request` vers `main`, `workflow_dispatch`.
- `permissions: contents: read` au niveau du workflow. `pages: write` et `id-token: write` uniquement sur `deploy`.
- Node lu dans `.node-version`, cache npm, `npm ci`. `timeout-minutes` sur chaque job.

**Job `build`**, dans cet ordre, chaque étape bloquante :
1. `npm run lint` (échoue au moindre avertissement), puis `npm run typecheck`.
2. `npm test`.
3. Les interdits de `CLAUDE.md` qui ne passent pas par le lint : `new Date()` et `Date.now(` dans le domaine, `fetch(` hors du client Open Food Facts, caméra hors de l'adaptateur, chemins `/…` écrits en dur, et `node .claude/skills/openfoodfacts-api/scripts/audit.mjs`.
4. `npm run build`, puis copie de `dist/index.html` en `dist/404.html`.
5. `npm run test:e2e` **sur ce même `dist`** : en CI (`process.env.CI`), le `webServer` de Playwright ne reconstruit pas, il sert `dist` avec `vite preview`, et `reuseExistingServer` vaut `false`. En local, rien ne change.
6. En cas d'échec, le rapport Playwright est publié comme artefact (7 jours).
7. Hors `pull_request`, `dist` est publié avec `actions/upload-pages-artifact`.

**Job `deploy`**
- `needs: build`. Il ne s'exécute que sur `main`, jamais sur une `pull_request`.
- `environment: github-pages`, avec l'URL de la page.
- `concurrency: { group: pages, cancel-in-progress: false }` : une publication en cours n'est jamais coupée, la suivante attend.
- `actions/deploy-pages`, puis un **smoke test** avec `curl` (avec des reprises, le temps que le CDN se mette à jour) sur `https://<compte en minuscules>.github.io/frigomalin/` :
  - `/` répond 200 ;
  - le premier `assets/*.js` référencé par `index.html` répond 200 (ce test révèle un décalage de casse entre le nom du dépôt et la base) ;
  - `manifest.webmanifest` et `sw.js` répondent 200 ;
  - `/recettes` renvoie le corps de l'application (`<div id="root">`). Le statut HTTP reste 404 à la première visite : c'est le comportement documenté par l'ADR-0003. Le service worker sert ensuite un 200.

Un groupe de `concurrency` au niveau du workflow annule les exécutions périmées d'une même `pull_request`, mais jamais celles de `main`.

## Décision à consigner

Rédige `docs/adr/0010-integration-publication.md` au statut « Proposé » : pipeline, garde-fous, et copie de `404.html` comme filet. Cette copie ne change pas l'ADR-0003 : le routage reste par hash, et `404.html` rattrape seulement une URL sans `#`.

## Hors périmètre

- Commit, push, et réglage du dépôt : c'est l'équipe qui s'en charge (voir « À faire par l'équipe »).
- `npm run format:check` : le formatage global n'est pas encore fait (ADR-0009). Ajoute-le quand il le sera.
- Un routeur ou un écran Recettes.

## C'est terminé quand

- `npm run typecheck`, `npm test`, `npm run lint` et `npm run test:e2e` passent en local.
- Le YAML est valide, et chaque `if:`, chaque `needs:` et chaque `concurrency:` est relu et justifié par une exigence du « Résultat attendu ».

## À faire par l'équipe (fiabilisation)

1. Settings → Pages → Source : **GitHub Actions**. Restreindre l'environnement `github-pages` à `main`.
2. Renommer le dépôt en `frigomalin`, ou vérifier que le smoke test passe avec `FrigoMalin`.
3. Ouvrir une PR avec un test volontairement rouge : `build` échoue et `deploy` ne part pas.
4. Pousser deux commits rapprochés sur `main` : le second `deploy` attend le premier.
5. Sur un téléphone : installer, passer en mode avion, recharger.
