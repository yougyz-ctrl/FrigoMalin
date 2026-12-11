# FrigoMalin

> Scanne tes courses en quelques secondes : FrigoMalin te dit chaque jour quoi consommer en priorité.

Application web progressive (PWA) anti-gaspillage, **100 % côté client** : pas de compte, pas de backend, les données restent sur le téléphone (IndexedDB). Sa règle clé : une **DDM dépassée n'est jamais présentée comme « périmée »**, contrairement à une DLC.

Projet fil rouge d'une formation au développement assisté par IA (Claude Code).

## État d'avancement

| Fonctionnalité | État |
|---|---|
| Inventaire trié par urgence (Périmé → À consommer vite → DDM dépassée → OK → Sans date), statut calculé selon la date du jour | ✅ |
| Filtre par emplacement (frigo, congélateur, placard) | ✅ |
| Ajout manuel d'un aliment (nom, quantité, unité, emplacement, date limite et type DLC/DDM facultatifs) | ✅ |
| Suppression avec confirmation | ✅ |
| Ajout par scan du code-barres (Open Food Facts) | 🚧 en cours |
| Consommer, jeter, modifier | ⏳ à venir |
| Bilan des 30 derniers jours | ⏳ à venir |
| Installation PWA et usage hors ligne | ⏳ à venir |

Le périmètre complet et ses critères de réussite sont dans [docs/mvp.md](docs/mvp.md).

## Démarrer

Prérequis : **Node 22** (voir [.node-version](.node-version)).

```bash
npm ci
npm run dev
```

L'application est servie sous **http://localhost:5173/frigomalin/** : le chemin `/frigomalin/` correspond à la base de publication sur GitHub Pages.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Vérification des types puis build de production dans `dist/` |
| `npm run preview` | Sert le build de production |
| `npm run typecheck` | Vérification TypeScript |
| `npm run lint` | oxlint ; échoue au moindre avertissement |
| `npm test` | Tests unitaires Vitest (domaine, données avec `fake-indexeddb`, composants) |
| `npm run test:watch` | Vitest en mode surveillance |
| `npm run test:e2e` | Tests Playwright sur le build, à 360 × 740 px : parcours, accessibilité axe (WCAG 2 AA), absence de défilement horizontal |

Avant toute contribution, `typecheck`, `test` et `lint` doivent passer.

## Stack

React 19 · TypeScript · Vite · Dexie (IndexedDB) · Vitest · Playwright · oxlint. Hébergement statique sur GitHub Pages.

## Architecture

```
src/
├── domain/   règles métier pures (statuts, tri, création d'un aliment) ; la date du jour est injectée
├── data/     base Dexie et dépôts ; seule couche qui connaît IndexedDB
└── ui/       React : écrans, composants, jetons de design ; main.tsx assemble et injecte les dépendances
e2e/          tests Playwright (*.e2e.ts)
docs/         périmètre (mvp.md), architecture, décisions (adr/), spécifications de design
```

Les frontières entre couches sont vérifiées par le lint : pas de `dexie` hors de `src/data`, pas de `react` hors de `src/ui`, et un domaine qui n'importe rien d'extérieur.

Principes du projet :
- **Date injectée** : le domaine ne lit jamais l'horloge, il reçoit `today` (`AAAA-MM-JJ`). Dans l'UI, seul `src/ui/clock.ts` lit la date ([ADR-0005](docs/adr/0005-horloge.md)).
- **Une règle, un test** : chaque règle métier a son test, tiré des cas de [docs/mvp.md](docs/mvp.md) §2.
- **Aucune donnée personnelle envoyée** : le seul appel réseau autorisé est la recherche d'un produit par code-barres sur Open Food Facts ([ADR-0006](docs/adr/0006-photo-aliment.md)).
- **Accessible et mobile** : 360 px, contrastes WCAG AA, statut jamais signalé par la seule couleur.

## Documentation

- [PRODUCT.md](PRODUCT.md) : problème, personas, proposition de valeur.
- [docs/mvp.md](docs/mvp.md) : périmètre priorisé (MoSCoW) et critères mesurables.
- [docs/architecture.md](docs/architecture.md) : vue d'architecture.
- [docs/adr/](docs/adr/) : décisions d'architecture (stockage, framework, routage, linter, horloge, photo, détection du code-barres).
- [docs/design/](docs/design/) : jetons de design et spécification des composants.
- [design/stitch/](design/stitch/) : captures des maquettes Google Stitch (4 écrans, mobile et web). La référence pour le code reste la spécification de `docs/design/`.

## Développement avec Claude Code

Le dépôt embarque la configuration utilisée pendant la formation :
- [CLAUDE.md](CLAUDE.md) : instructions du projet (commandes, interdits et leurs vérifications, façon de travailler).
- [.claude/agents/](.claude/agents/) : `architect` (avis, lecture seule), `dev-typescript` (code de `src/`) et `designer` (maquettes, spécifications).
- [.claude/rules/](.claude/rules/) : règles par couche (domaine, UI, tests).
- [.claude/skills/](.claude/skills/) : `create-component` (gabarit de composant) et `openfoodfacts-api` (contrat de l'API et réponses réelles pour les tests).

Les fonctionnalités sont livrées par petits lots : un plan validé, puis un lot par commit, tests d'abord.
