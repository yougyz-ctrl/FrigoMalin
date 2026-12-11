# ADR-0003 : Routage sur GitHub Pages, par hash ou par historique avec repli 404.html

- **Statut** : Accepté
- **Date** : 2026-12-10
- **Décision** : routage par hash avec React Router (`createHashRouter`), décidé par l'équipe le 2026-12-10, sur proposition de l'agent architect

## Contexte

FrigoMalin est une PWA 100 % client, servie en statique par GitHub Pages sous `/frigomalin/` (base Vite), installable et utilisable hors ligne (`PRODUCT.md` §6, `docs/mvp.md` M5 et W1). Elle a 5 écrans : Accueil, Inventaire, Ajout, Fiche aliment, Bilan (`docs/architecture.md`). **GitHub Pages ne réécrit pas les URL** : pour un chemin inconnu, il ne renvoie pas `index.html` mais sert `404.html` avec le code HTTP 404. Décisions liées : ADR-0001 (IndexedDB via Dexie, `docs/adr/0001-stockage-local.md`) et ADR-0002 (React + TypeScript + Vite, `docs/adr/0002-framework-ui.md`).

## Options

1. **Routage par hash** : URL du type `/frigomalin/#/inventaire` (`createHashRouter`). Le serveur reçoit toujours `/frigomalin/`.
2. **Routage par historique avec repli 404.html** : URL du type `/frigomalin/inventaire` (`createBrowserRouter` avec `basename`). Au build, `index.html` est copié en `404.html`.
3. *Variante de 2* : **script de redirection** (style spa-github-pages). `404.html` redirige vers `/frigomalin/?/inventaire`, puis un script dans `index.html` rétablit l'URL avec `history.replaceState`.
4. *Sans routeur (écran courant en état local)* : réaliste pour 5 écrans, mais on perd le bouton ou le geste « retour » d'Android (dans la PWA installée, il fermerait l'application) et l'écran courant au rechargement. Option écartée.

## Comparaison

Les chiffres sont des **ordres de grandeur à vérifier par mesure**. Les lignes marquées **(GP)** dépendent du comportement de GitHub Pages : elles se vérifient sur le déploiement réel. `vite preview` renvoie `index.html` avec un 200 pour toute route et masque donc ce comportement.

| Critère | Méthode de mesure | 1. Hash | 2. Historique + 404.html | 3. Script de redirection |
|---|---|---|---|---|
| Limite de stockage | Sans objet en direct. Effet indirect : taille du précache du service worker | Rien de plus | `404.html` est une copie d'`index.html` (de l'ordre de 1 à 2 Ko si elle est précachée). Négligeable | Environ 1 Ko pour `404.html`. Négligeable |
| Accès direct ou rechargement d'une route profonde, **en ligne, première visite** (service worker pas encore actif) **(GP)** | Playwright : `response.status()` du document après `page.goto(...)` | 1 requête document, **200** | 1 requête document, **404** (le corps est l'application, qui s'affiche normalement) | **2 requêtes document** : 404, puis 200 sur `/?/...`. Flash et entrée d'historique à vérifier |
| Même scénario, **service worker actif** (en ligne ou hors ligne) | Playwright : `response.fromServiceWorker()` et statut, avec `context.setOffline(true)` | 200, servi par le service worker | 200, servi par le service worker (`navigateFallback`) : le 404 n'apparaît plus | 200, servi par le service worker. Le script de redirection ne s'exécute plus |
| Hors ligne, **sans service worker** | Playwright | Échec réseau, dans tous les cas (hors périmètre : M5 suppose une visite préalable) | Idem | Idem |
| Poids ajouté au bundle | `vite build` (gzip) ou `rollup-plugin-visualizer` | React Router : de l'ordre de 15 à 30 Ko min+gzip selon la version et l'API (le data router pèse plus). Alternative légère, `wouter` : environ 2 Ko | Idem | Idem, plus environ 1 Ko de script inline |
| Facilité de test | Revue de la configuration Playwright et Vitest | Vitest : `MemoryRouter`. Playwright : `goto('/frigomalin/#/inventaire')`. `vite preview` est fidèle à GitHub Pages | Vitest : `MemoryRouter`. Playwright : `vite preview` n'est **pas** fidèle (200 au lieu de 404). Il faut un test sur le site déployé ou un serveur statique qui imite GitHub Pages | Comme l'option 2, plus le test du script dans les deux sens |
| Service worker (`navigateFallback` de vite-plugin-pwa) | Revue de `vite.config.ts`, plus test hors ligne | Pas sollicité au-delà de `/frigomalin/` | Indispensable : `index.html` résolu sous la base, et `404.html` exclu de `navigateFallbackDenylist` si besoin | Indispensable, comme l'option 2 |
| Deep link au démarrage de la PWA installée | Revue du manifeste, plus test manuel Android et iOS | `start_url: "/frigomalin/"`, `scope: "/frigomalin/"`. Le fragment `#` ne compte pas pour le scope | Mêmes valeurs. Repose sur le service worker ou sur `404.html` | Idem |
| Lecture des URL et partage | Lecture de l'URL | `#/` visible. Peu gênant : pas de partage dans le MVP (W2) | URL propres | URL propres après redirection |
| Conflit avec les ancres internes | Test clavier et axe sur le lien d'évitement | Un `href="#contenu"` (lien d'évitement, WCAG 2.4.1) **entre en conflit** avec le routeur. Il faut le coder par `focus()` | Aucun | Aucun |
| SEO | — | Sans objet | Sans objet | Sans objet |

## Décision

Nous retenons le **routage par hash** (option 1) avec **React Router** (`createHashRouter`). Les chemins de route sont centralisés dans `src/ui`, et la navigation passe uniquement par l'API du routeur (`Link`, `useNavigate`).

C'est la seule option qui renvoie un 200 dès la première visite sans dépendre du comportement de GitHub Pages pour `404.html`. Les tests sur `vite preview` restent fidèles à la production, et il n'y a aucune étape de build à ajouter. L'option 2 ne présente un avantage que pour la lisibilité des URL. Elle laisse un 404 sur le document à la première visite et impose un test sur le site déployé. L'option 3 ajoute une requête et un script fragile, sans gain par rapport à l'option 2 une fois le service worker actif.

React Router est préféré à `wouter` pour son écosystème et sa documentation, malgré un poids plus élevé. `wouter` reste l'option de repli si le budget de poids est dépassé (voir le critère de retour en arrière).

## Conséquences

**Positives**
- Statut 200 sur toutes les routes, que le service worker soit actif ou non, et pas d'étape de copie `404.html`.
- `navigateFallback` et le manifeste restent simples, avec un seul point d'entrée : `/frigomalin/`.
- Les tests sont identiques en local (`vite preview`) et en production. Vitest utilise `MemoryRouter`, et `domain` et `data` ignorent le routeur.
- React Router est le routeur le plus documenté de l'écosystème React, ce qui facilite l'aide des agents.

**Négatives**
- URL avec `#/`, moins lisibles.
- Le lien d'évitement et toute ancre interne doivent être codés par gestion du focus, pas par `href="#..."`.
- Un passage ultérieur à l'historique casserait les URL `#/` déjà enregistrées (favoris). Un script de compatibilité serait alors nécessaire.
- React Router ajoute de l'ordre de 15 à 30 Ko min+gzip, contre environ 2 Ko pour `wouter`. Ce poids s'ajoute à React (ADR-0002) et à Dexie (ADR-0001).

## Critère de validation

Test Playwright exécuté **sur le site GitHub Pages déployé** :
- `page.goto('/frigomalin/#/inventaire')` puis `page.reload()`, en ligne, à la première visite : document en **200**, écran Inventaire affiché.
- Après l'activation du service worker, `context.setOffline(true)` puis `page.reload()` sur `#/inventaire` : document servi par le service worker (`response.fromServiceWorker() === true`), écran Inventaire affiché avec les aliments enregistrés (critère M5).
- Le bouton « retour » ramène à l'écran précédent sans quitter l'application.
- Lien d'évitement : 0 violation axe, et le focus arrive sur le contenu principal sans changer de route.
- La part de React Router dans `vite build` (gzip) est relevée et consignée dans cet ADR.

## Critère de retour en arrière

**Vers l'historique (option 2)**, si :
- un besoin d'URL propres ou partageables apparaît (par exemple si W2 est levé) ;
- ou un conflit de hash est reproductible, par exemple une bibliothèque tierce ou un composant d'accessibilité qui exige des ancres `#`, que la gestion du focus ne permet pas de contourner.

**Ce qui change** :
- création du routeur : `createHashRouter` devient `createBrowserRouter` avec `basename: import.meta.env.BASE_URL` ;
- copie `index.html` vers `404.html` au build ;
- vérification de `navigateFallback` ;
- `start_url` du manifeste à revoir si elle contient `#/` ;
- script de compatibilité qui convertit `#/...` en chemin (`history.replaceState`) ;
- tests Playwright à rejouer sur le site déployé.

**Vers `wouter`**, si la part de React Router mesurée dans `vite build` fait dépasser le budget de 150 Ko min+gzip. Il faut alors réécrire la déclaration des routes et les imports de `Link` et des hooks de navigation dans `src/ui`.

**Ce qui reste intact** : `domain`, `data` et le contenu des écrans. Les liens restent intacts aussi, **à condition** que la navigation passe uniquement par `Link` et `useNavigate`, avec des chemins centralisés.

**Coût estimé** : faible, quelques fichiers de `src/ui` et de la configuration.

## Budget de poids

Fixé par l'équipe le 2026-12-10 : **150 Ko de JS initial min+gzip au maximum**, mesuré avec `vite build`. Ce budget est commun aux ADR-0001, 0002 et 0003. La part de React Router s'ajoute à celles de React et de Dexie.
