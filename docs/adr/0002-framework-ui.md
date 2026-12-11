# ADR-0002 : Framework UI de la PWA

- **Statut** : Accepté
- **Date** : 2026-12-10
- **Décision** : React + TypeScript + Vite, décidé par l'équipe le 2026-12-10, sur proposition de l'agent architect
- **Amendé par** : ADR-0004 (outil de contrôle des frontières)

## Contexte

FrigoMalin est une PWA mobile, 100 % client, hors ligne et légère, parce que le forfait mobile de Léa est limité (`PRODUCT.md` §2 et §6, `docs/mvp.md` M5 et W1). Le cadre de la formation retient **React + TypeScript + Vite** (`docs/mvp.md`, « Cadre technique retenu »). Cet ADR documente ce choix face à des alternatives crédibles. Il s'appuie sur l'ADR-0001 : Dexie reste confiné à `src/data`, donc `domain` et `data` ne dépendent pas du framework UI. `src/` n'existe pas encore.

## Options

1. **React 19** : le cadre de la formation. Il a l'écosystème le plus large, mais aussi le runtime le plus lourd des options étudiées.
2. **Preact 10** : une API proche de React (hooks, JSX) et un runtime très léger. `preact/compat` permet de réutiliser une grande partie de l'écosystème React.
3. **Svelte 5** : un compilateur, avec un runtime réduit. La syntaxe des runes est récente.
4. **Vanilla TypeScript** : aucun framework. Le rendu, l'état et l'accessibilité des composants sont écrits à la main.

*Vue 3 est écarté du tableau : son poids est intermédiaire et il n'offre aucun avantage décisif sur les options 2 et 3.*

## Comparaison

Les chiffres sont des **ordres de grandeur** tirés de la documentation et des tailles publiées des paquets. Ils sont **à vérifier par mesure** sur le projet. Aucun n'a encore été mesuré ici.

| Critère | Méthode de mesure | React | Preact | Svelte 5 | Vanilla TS |
|---|---|---|---|---|---|
| Limite de stockage (effet indirect) | `navigator.storage.estimate()` après installation | Le runtime est précaché par le service worker et partage le quota de l'origine avec IndexedDB. Il occupe quelques centaines de Ko au plus, ce qui est négligeable dans tous les cas | idem | idem | idem |
| Requêtes au chargement | Playwright : compter les requêtes JS et CSS produites par `vite build` | Environ 1 JS et 1 CSS sans découpage. Le framework n'ajoute pas de requête : il est empaqueté | idem | idem | idem |
| Requêtes tierces (M5) | Playwright : requêtes hors origine, hors Open Food Facts | 0 attendue, car aucun CDN | 0 | 0 | 0 |
| Poids du runtime (Ko min+gzip) | `vite build` (gzip affiché) ou `rollup-plugin-visualizer` | Environ 55 à 60 Ko (`react` + `react-dom`) | Environ 4 à 5 Ko (hooks compris) | Quelques Ko à environ 15 Ko selon les fonctions utilisées | 0 Ko de runtime, mais plus de code applicatif |
| Tests de composants | Vitest + Testing Library + jsdom : nombre de mocks écrits à la main | `@testing-library/react`, 0 mock attendu | `@testing-library/preact`, 0 mock attendu | `@testing-library/svelte` : 0 mock, mais une configuration du plugin Svelte dans Vitest | `@testing-library/dom` : 0 mock, mais les composants sont faits maison |
| E2E et a11y | Playwright + `@axe-core/playwright` à 360 px | Indépendant du framework : identique pour toutes les options | idem | idem | idem |
| PWA avec Vite | Présence d'un module dédié dans `vite-plugin-pwa` | `virtual:pwa-register/react` | `virtual:pwa-register/preact` | `virtual:pwa-register/svelte` | `virtual:pwa-register` |
| Séparation domain/data/ui | Revue : 0 import du framework hors de `src/ui` (oxlint `no-restricted-imports`, ADR-0004) | Respectée si les hooks restent dans `ui` | idem | idem | Respectée, mais `ui` devient plus volumineux |
| Courbe d'apprentissage et aide des agents IA | Qualitatif : corpus disponible, conformité du code généré | Corpus le plus large, c'est le cadre de la formation | Proche de React, quelques écarts (`class`, événements) | Risque que les agents mélangent la syntaxe de Svelte 4 et celle de Svelte 5 | Pas de framework à apprendre, mais beaucoup de code générique à écrire et à tester |

## Décision

Nous retenons **React + TypeScript + Vite**, conformément au cadre de la formation, avec deux garde-fous :

- **Import de React limité à `src/ui`** : `domain` et `data` n'importent jamais React. `data` expose des promesses ou des abonnements, jamais des hooks (voir ADR-0001, question 2).
- **Poids du runtime mesuré et budgété** dès le premier `vite build`.

Ce choix maximise la productivité de l'équipe et l'aide des agents, avec un outillage de test standard. Son seul défaut net, le poids, reste mesurable et réversible à faible coût vers Preact (voir le critère de retour en arrière). Svelte et vanilla TS demanderaient de réécrire toute l'UI si on changeait d'avis, sans gain décisif pour un MVP de 5 écrans. Démarrer directement avec Preact a été écarté : on garde React pour coller au cadre, avec `preact/compat` comme sortie si le budget est dépassé.

## Conséquences

**Positives**
- Écosystème, documentation et code généré par les agents abondants et fiables.
- Testing Library, Vitest, Playwright, axe et `vite-plugin-pwa` sont tous pris en charge sans adaptation.
- Une sortie peu coûteuse existe vers Preact via `preact/compat`.

**Négatives**
- Environ 55 à 60 Ko min+gzip de runtime, soit le plus lourd des options étudiées. Il s'ajoute aux 25 à 30 Ko de Dexie (ADR-0001) au premier chargement de Léa.
- Il est tentant d'ajouter des bibliothèques React (UI, état global) qui alourdissent le bundle : chaque ajout devra être justifié au regard du budget.
- Il est aussi tentant d'importer des hooks dans `data`, ce qui couplerait `data` au framework. La règle oxlint de l'ADR-0004 l'interdit.

## Critère de validation

- **Poids** : la part de `react` + `react-dom` dans `vite build` (gzip) est relevée et consignée dans cet ADR. Le JS initial total reste sous le budget de 150 Ko min+gzip.
- **Requêtes** (Playwright, critère M5) : 0 requête tierce hors Open Food Facts. Le nombre de fichiers JS et CSS chargés à froid est consigné.
- **Architecture** : 0 import de `react` ou `react-dom` hors de `src/ui` (point d'entrée `src/ui/main.tsx` compris), vérifié par la règle oxlint `no-restricted-imports` (ADR-0004).
- **Accessibilité** : 0 violation `@axe-core/playwright` à 360 × 740 px sur chaque écran (`docs/mvp.md`, exigences transverses).

## Critère de retour en arrière

**Signal mesurable** : le JS initial dépasse le budget de 150 Ko min+gzip, et la part de React y suffit à faire la différence.

**Sortie peu coûteuse** : déclarer dans `vite.config.ts` l'alias de `react`, `react-dom` et `react/jsx-runtime` vers `preact/compat` et `preact/jsx-runtime`. On gagne environ 50 Ko. La majeure partie de `src/ui` est conservée. Il reste à vérifier les tests de composants et les bibliothèques React non compatibles.

**Coût d'une sortie complète** (vers Svelte ou vanilla TS) : réécrire `src/ui` et ses tests de composants.

**Dans tous les cas, on conserve** `src/domain`, `src/data` et leurs tests Vitest, ainsi que les scénarios Playwright s'ils ciblent les rôles et les libellés plutôt que la structure du DOM. Ce coût reste faible **seulement si** React est resté confiné à `src/ui`.

## Budget de poids

Fixé par l'équipe le 2026-12-10 : **150 Ko de JS initial min+gzip au maximum**, mesuré avec `vite build`. Ce budget est commun aux ADR-0001, 0002 et 0003. Ordre de grandeur des dépendances, à confirmer par mesure : environ 60 Ko pour React, 25 à 30 Ko pour Dexie et 15 à 30 Ko pour React Router, soit environ 100 à 120 Ko. Il reste donc de l'ordre de 30 à 50 Ko pour le code de l'application.
