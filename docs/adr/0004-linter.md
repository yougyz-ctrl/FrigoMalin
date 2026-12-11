# ADR-0004 : Linter et contrôle des frontières entre couches

- **Statut** : Accepté et validé (voir « Résultats de validation »)
- **Date** : 2026-12-10
- **Décision** : oxlint seul (option 1), décidé par l'équipe le 2026-12-10, sur proposition de l'agent architect
- **Amende** : ADR-0001 et ADR-0002 (outil de vérification des frontières)

## Contexte

Les ADR-0001 et 0002 reposent sur des frontières entre couches dont dépend leur coût de retour en arrière : `dexie` confiné à `src/data` (`docs/adr/0001-stockage-local.md` l.36 et l.70), React confiné à `src/ui` (`docs/adr/0002-framework-ui.md` l.40 et l.72). Leurs critères de validation citent une règle **ESLint** `no-restricted-imports` (0001 l.60, 0002 l.33, l.55 et l.61). Or le projet n'a pas ESLint.

État réel du dépôt :
- `package.json` l.9 : `"lint": "oxlint"`, l.24 : `oxlint ^1.94.0` (installé : 1.97.0), l.25 : `typescript ~7.0.2`, l.26 : `vite ^8.4.0`.
- `.oxlintrc.json` : configuration du gabarit create-vite. Plugins `react`, `typescript`, `oxc`, et deux règles seulement : `react/rules-of-hooks` et `react/only-export-components`. **Aucune règle de couche, aucune règle d'accessibilité, `any` non interdit.**
- `tsconfig.app.json` l.20 : `strict: true`. Le mode strict n'interdit pas un `any` **explicite**.
- `src/main.tsx` et `src/App.tsx` sont à la racine de `src/`, hors de `src/ui` (constat V2 de la revue, tranché depuis : voir « Décisions de l'équipe »). Ils importent `react` (`src/main.tsx` l.1-2, `src/App.tsx` l.1). `index.html` l.11 charge `/src/main.tsx`.
- `src/domain/dates.test.ts` l.1 importe `vitest`. Une règle « le domaine n'importe aucun paquet » doit donc exclure les tests.
- Pas de CI (aucun dossier `.github/`). Le lint ne tourne que manuellement et via l'agent `.claude/agents/dev-typescript.md` (l.41 : `npm run lint` avant de rendre, plus un grep de `any`, `@ts-ignore` et `dexie`).

Exigences à couvrir :
1. **R1** : `dexie` (et `dexie-react-hooks`) interdit hors de `src/data`.
2. **R2** : `react` et `react-dom` interdits hors de `src/ui`, avec la question de `src/main.tsx` et `src/App.tsx`.
3. **R3** : `src/domain` n'importe rien hors de `src/domain` (aucun paquet, aucun autre dossier de `src/`). Il n'utilise ni `fetch` ni API du navigateur (contrainte 4).
4. **R4** : `src/data` n'importe pas l'UI.
5. **T1** : interdiction de `any` et de `@ts-ignore`, et des assertions `as` hors `as const` (`dev-typescript.md` l.28-29).
6. **A1** : contrôles statiques d'accessibilité JSX, en complément d'axe (WCAG 2 AA, `docs/mvp.md` l.37, contrainte 7).

## Options

1. **oxlint seul** : `no-restricted-imports` configuré par dossier via `overrides`, plus les plugins intégrés `jsx-a11y` et `typescript`. Aucune dépendance ajoutée.
2. **ESLint + typescript-eslint + eslint-plugin-jsx-a11y** (plus `eslint-plugin-react-hooks` pour conserver les règles actuelles). oxlint est retiré, ou gardé en parallèle.
3. **oxlint + dependency-cruiser** : oxlint pour T1 et A1, dependency-cruiser pour R1 à R4 sur les chemins **résolus**, avec en plus la détection des cycles.
4. **Test d'architecture Vitest, sans dépendance** : un `*.test.ts` lit les fichiers de `src/` (`node:fs`), extrait les spécificateurs d'import et vérifie R1 à R4. T1 et A1 restent à oxlint.

*Écartée : oxlint avec un plugin ESLint de frontières chargé via `jsPlugins` (par exemple eslint-plugin-boundaries). Le schéma installé indique que les `jsPlugins` sont « in alpha and not subject to semver », ce qui ne convient pas à un garde-fou d'architecture.*

## Comparaison

Les durées et les nombres de paquets sont des **ordres de grandeur à vérifier par mesure**. Les cellules marquées **(Hn)** dépendent d'une hypothèse listée plus bas.

| Critère | Méthode de mesure | 1. oxlint seul | 2. ESLint + typescript-eslint | 3. oxlint + dependency-cruiser | 4. Test Vitest |
|---|---|---|---|---|---|
| R1 : `dexie` hors de `src/data` | Fichiers témoins (voir « Critère de validation ») : nombre d'erreurs attendu = obtenu | Oui, motif `regex` sur le spécificateur, par override **(H1, H2)** | Oui, `no-restricted-imports` par bloc `files` de la flat config, usage courant | Oui, règle `forbidden` de `src/` hors `src/data` vers `dexie` | Oui, par regex écrite à la main |
| R2 : React hors de `src/ui`, cas de `src/main.tsx` | Idem | Oui. `main.tsx` et `App.tsx` sont listés explicitement avec `src/ui/**`, et un override « reste de `src/` » attrape tout nouveau dossier **(H1, H2)** | Oui, même liste d'exceptions | Oui (`pathNot`), même liste d'exceptions | Oui, même liste d'exceptions |
| R3 : `src/domain` isolé | Idem, plus revue d'un import `../` dans un sous-dossier du domaine | Oui, sur le **texte** du spécificateur : tout paquet (`^[^.]`) et toute remontée (`^\.\./`) sont interdits. Fonctionne tant que `src/domain` reste à plat et sans alias de chemin | Comme l'option 1. Résolution des chemins possible avec un plugin de plus (`import/no-restricted-paths` ou boundaries) | **Le plus précis** : chemins résolus, insensible aux sous-dossiers et aux alias, détecte aussi les cycles | Comme l'option 1, mais le code de contrôle est à maintenir |
| R3 bis : pas de `fetch` ni de globales du navigateur dans le domaine | Fichier témoin | Oui, `no-restricted-globals` par override | Oui | Oui, via oxlint | Non, sauf à l'écrire |
| `new Date()` sans argument dans le domaine | Fichier témoin | **Non** : pas de `no-restricted-syntax` dans le schéma 1.97.0, et interdire la globale `Date` bloquerait `src/domain/dates.ts` l.11. Le grep et la revue restent nécessaires | Oui, `no-restricted-syntax` avec un sélecteur `NewExpression[callee.name='Date'][arguments.length=0]` | Non (comme l'option 1) | Possible par regex |
| T1 : `any`, `@ts-ignore`, assertions `as` | Fichier témoin, plus 0 erreur sur les 8 `as const` existants (`src/domain/types.ts`, `src/data/seed.ts` l.29-30) | `typescript/no-explicit-any`, `typescript/ban-ts-comment`, `typescript/consistent-type-assertions` intégrés **(H5)** | Règles de référence de typescript-eslint | Comme l'option 1 | Non |
| A1 : accessibilité JSX (contrainte 7) | Fichier témoin `.tsx` (`<img>` sans `alt`, `<div onClick>`) | Plugin `jsx-a11y` intégré : les règles listées ci-dessous figurent dans le schéma. Parité avec eslint-plugin-jsx-a11y **à vérifier (H6)** | eslint-plugin-jsx-a11y, la référence | Comme l'option 1 | Non |
| Compatibilité TypeScript 7 | `npm run lint` avec `typescript ~7.0.2` installé | Analyseur Rust propre à oxlint, qui ne passe pas par le paquet `typescript` pour les règles non typées **(H3)** | **Inconnue** : typescript-eslint s'appuie sur l'API JS de TypeScript **(H4)** | Inconnue pour dependency-cruiser **(H4)** | Aucune dépendance à TypeScript |
| Vitesse (hook ou CI) | `Measure-Command { npm run lint }`, 3 exécutions, médiane | Très rapide (outil natif) : de l'ordre de la seconde au plus sur ce dépôt, à mesurer | Plus lent : de l'ordre de quelques secondes (Node), à mesurer | oxlint plus une passe de résolution des imports, à mesurer | Dans `npm test` |
| Dépendances ajoutées | `package.json`, puis `npm ls --all \| Measure-Object -Line` avant et après | **0** | De l'ordre de 4 à 6 directes (`eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-jsx-a11y`, `eslint-plugin-react-hooks`, plus éventuellement `globals` et `eslint-plugin-react-refresh` pour la parité avec le gabarit) et leur arbre | 1 directe (`dependency-cruiser`) et son arbre | **0** |
| Effort de configuration | Nombre de fichiers et de lignes modifiés | 1 fichier (`.oxlintrc.json`, environ 90 lignes de JSON) | Nouveau `eslint.config.js`, script `lint`, retrait ou cohabitation d'oxlint, règles du gabarit à reporter | 1 fichier de configuration de plus, plus 1 script | 1 fichier de test d'environ 40 à 60 lignes, maintenu à la main |
| Effet sur le bundle et le réseau (contraintes 2 et 7) | `vite build` | 0 (outil de développement) | 0 | 0 | 0 |

### Hypothèses à vérifier

Seul le schéma de configuration installé a pu être lu (`node_modules/oxlint/configuration_schema.json`, oxlint 1.97.0). Il prouve que la configuration est **acceptée**, pas que les règles se **déclenchent** comme prévu.

- **H1** : les globs de `files` et `excludeFiles` d'un override sont résolus par rapport au dossier de `.oxlintrc.json`, sur Windows comme sous Linux. *Vérification* : fichiers témoins ci-dessous, sur un poste Windows puis dans la future CI.
- **H2** : `no-restricted-imports` d'oxlint applique `patterns[].regex` au spécificateur d'import, comme ESLint, sans lookahead (moteur regex Rust probable : les motifs proposés n'en utilisent pas). Quand un fichier relève de deux overrides, le dernier remplace les options de la règle au lieu de les fusionner. Les overrides proposés sont disjoints pour ne pas dépendre de ce point. Les `import type`, les `export … from` et les `import()` dynamiques sont-ils couverts ? *Vérification* : fichiers témoins, avec une ligne pour chaque forme.
- **H3** : `npm run lint` tourne avec TypeScript 7 installé. *Vérification* : la commande réussit aujourd'hui (l'agent `dev-typescript` la lance déjà), à constater une fois et à consigner.
- **H4** : typescript-eslint et dependency-cruiser prennent en charge TypeScript 7. *Vérification* : `npm view typescript-eslint peerDependencies` et `npm view dependency-cruiser peerDependencies`, puis un essai dans une branche jetable. Seulement si l'option 2 ou 3 est retenue.
- **H5** : `typescript/consistent-type-assertions` avec `assertionStyle: "never"` laisse passer `as const`. *Vérification* : 0 erreur sur les `as const` existants. Sinon, passer la règle à `off` et garder le grep de l'agent.
- **H6** : le plugin `jsx-a11y` d'oxlint couvre l'essentiel d'eslint-plugin-jsx-a11y pour nos écrans. *Vérification* : les fichiers témoins `.tsx` lèvent les erreurs attendues. Les contrastes, le 360 px et « jamais la seule couleur » restent du ressort d'axe et de Playwright (`docs/mvp.md` l.37), aucun linter ne les vérifie.

## Décision

Nous **proposons l'option 1, oxlint seul**. C'est l'outil déjà installé et lancé par l'agent `dev-typescript`. Cette option n'ajoute aucune dépendance, ne dépend pas de la compatibilité avec TypeScript 7, et elle couvre R1 à R4, T1 et A1 avec un seul fichier.

Ses limites sont assumées :
- R3 repose sur le **texte** du spécificateur, pas sur le chemin résolu. C'est suffisant tant que `src/domain` reste à plat et qu'aucun alias de chemin n'est défini (aucun dans `tsconfig.app.json`).
- `new Date()` sans argument n'est pas détectable : le grep de l'agent et la revue restent nécessaires.

L'option 3 est la sortie prévue si ces limites sont atteintes (voir le critère de retour en arrière). L'option 4 est la solution de repli immédiate, sans dépendance, si H1 ou H2 sont infirmées. L'option 2 est écartée : 4 à 6 dépendances et une compatibilité TypeScript 7 inconnue, pour un seul gain net (la détection de `new Date()` sans argument).

### Décisions de l'équipe (2026-12-10)

1. **`src/main.tsx` et `src/App.tsx` sont déplacés dans `src/ui`** (constat V2), avec leurs feuilles de style et `src/assets/`. `index.html` charge `/src/ui/main.tsx`. La configuration ne nomme donc plus aucun fichier en dur.
2. **`src/ui/main.tsx` est la racine de composition** : il peut importer depuis `src/data` une fabrique de dépôts (par exemple `createRepositories()`), mais **jamais l'instance `db` ni `dexie`**. La règle « `data/db` interdit dans `ui` » s'applique donc aussi à `main.tsx`, et `src/data` devra exposer cette fabrique avec les dépôts (constat R3 de la revue).
3. **`denyWarnings` est retenu** : tout avertissement fait échouer `npm run lint`.
4. **La CI est reportée** : elle sera décidée avec le déploiement sur GitHub Pages. En attendant, le contrôle repose sur `npm run lint`, lancé par l'agent `dev-typescript` avant chaque rendu.

### Configuration proposée (`.oxlintrc.json`, remplace le fichier actuel)

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc", "jsx-a11y"],
  "options": { "denyWarnings": true },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }],

    "typescript/no-explicit-any": "error",
    "typescript/ban-ts-comment": "error",
    "typescript/consistent-type-assertions": ["error", { "assertionStyle": "never" }],

    "jsx-a11y/alt-text": "error",
    "jsx-a11y/anchor-has-content": "error",
    "jsx-a11y/anchor-is-valid": "error",
    "jsx-a11y/aria-props": "error",
    "jsx-a11y/aria-proptypes": "error",
    "jsx-a11y/aria-role": "error",
    "jsx-a11y/aria-unsupported-elements": "error",
    "jsx-a11y/autocomplete-valid": "error",
    "jsx-a11y/click-events-have-key-events": "error",
    "jsx-a11y/heading-has-content": "error",
    "jsx-a11y/interactive-supports-focus": "error",
    "jsx-a11y/label-has-associated-control": "error",
    "jsx-a11y/no-aria-hidden-on-focusable": "error",
    "jsx-a11y/no-autofocus": "error",
    "jsx-a11y/no-noninteractive-tabindex": "error",
    "jsx-a11y/no-redundant-roles": "error",
    "jsx-a11y/no-static-element-interactions": "error",
    "jsx-a11y/role-has-required-aria-props": "error",
    "jsx-a11y/role-supports-aria-props": "error",
    "jsx-a11y/tabindex-no-positive": "error"
  },
  "overrides": [
    {
      "files": ["src/domain/**"],
      "excludeFiles": ["src/domain/**/*.test.ts"],
      "rules": {
        "no-restricted-imports": ["error", {
          "patterns": [
            { "regex": "^[^.]", "message": "src/domain est pur : aucun paquet (ni dexie, ni react, ni autre). Voir ADR-0004." },
            { "regex": "^\\.\\./", "message": "src/domain n'importe rien hors de src/domain. Voir ADR-0004." }
          ]
        }],
        "no-restricted-globals": ["error", "fetch", "XMLHttpRequest", "indexedDB", "localStorage", "sessionStorage", "window", "document", "navigator"]
      }
    },
    {
      "files": ["src/domain/**/*.test.ts"],
      "rules": {
        "no-restricted-imports": ["error", {
          "patterns": [
            { "regex": "^(dexie|dexie-react-hooks|react|react-dom)(/|$)", "message": "Les tests du domaine n'utilisent ni Dexie ni React. Voir ADR-0004." },
            { "regex": "^\\.\\./", "message": "Les tests du domaine n'importent rien hors de src/domain. Voir ADR-0004." }
          ]
        }]
      }
    },
    {
      "files": ["src/data/**"],
      "rules": {
        "no-restricted-imports": ["error", {
          "patterns": [
            { "regex": "^(react|react-dom)(/|$)", "message": "React reste dans src/ui ; data expose des promesses, pas des hooks (ADR-0002)." },
            { "regex": "^(\\.\\./)+ui([./]|$)", "message": "src/data ne dépend pas de l'UI (ADR-0004)." }
          ]
        }]
      }
    },
    {
      "files": ["src/ui/**"],
      "rules": {
        "no-restricted-imports": ["error", {
          "patterns": [
            { "regex": "^(dexie|dexie-react-hooks)(/|$)", "message": "Dexie reste dans src/data (ADR-0001)." },
            { "regex": "(^|/)data/db(\\.ts)?$", "message": "L'UI passe par les dépôts, jamais par l'instance db (ADR-0001)." }
          ]
        }]
      }
    },
    {
      "files": ["src/**"],
      "excludeFiles": ["src/domain/**", "src/data/**", "src/ui/**"],
      "rules": {
        "no-restricted-imports": ["error", {
          "patterns": [
            { "regex": "^(react|react-dom|dexie|dexie-react-hooks)(/|$)", "message": "Fichier hors couche : le ranger dans src/domain, src/data ou src/ui (ADR-0004)." }
          ]
        }]
      }
    }
  ]
}
```

`package.json` reste inchangé : `"lint": "oxlint"`. `options.denyWarnings` donne un code de sortie non nul dès le premier avertissement, ce qui fait échouer la vérification de l'agent. Si cette option n'est pas prise en compte, utiliser `"lint": "oxlint --deny-warnings"` : le schéma la décrit comme son équivalent en ligne de commande.

### Modifications des ADR acceptés (amendements, sans changement de décision)

- `docs/adr/0001-stockage-local.md` :
  - ajouter sous l.5 : `- **Amendé par** : ADR-0004 (outil de contrôle des frontières)` ;
  - l.60 devient : `- **Architecture** : 0 import de \`dexie\` hors de \`src/data\`, vérifié par la règle oxlint \`no-restricted-imports\` configurée par dossier (ADR-0004) ; \`npm run lint\` échoue sinon.`
- `docs/adr/0002-framework-ui.md` :
  - ajouter sous l.5 la même ligne « Amendé par » ;
  - l.33, colonne « Méthode de mesure » : `Revue : 0 import du framework hors de \`src/ui\` (oxlint \`no-restricted-imports\`, ADR-0004)` ;
  - l.55 : remplacer « La règle ESLint ci-dessous l'interdit. » par « La règle oxlint de l'ADR-0004 l'interdit. » ;
  - l.61 devient : `- **Architecture** : 0 import de \`react\` ou \`react-dom\` hors de \`src/ui\` (point d'entrée \`src/ui/main.tsx\` compris), vérifié par la règle oxlint \`no-restricted-imports\` (ADR-0004).`

## Conséquences

**Positives**
- Les frontières dont dépendent les retours en arrière des ADR-0001 et 0002 deviennent bloquantes à chaque `npm run lint`, donc à chaque rendu de l'agent `dev-typescript`.
- Aucune dépendance ajoutée, aucun effet sur le bundle ni sur le réseau, aucune dépendance à la compatibilité avec TypeScript 7.
- `any`, `@ts-ignore` et les assertions de contournement sont interdits par l'outil et non plus seulement par la consigne de l'agent.
- Des erreurs d'accessibilité JSX courantes (absence d'`alt`, clic sans clavier, `label` orphelin) sont arrêtées avant l'audit axe.
- Tout nouveau dossier de `src/` hors des trois couches ne peut pas importer React ou Dexie sans décision explicite.

**Négatives**
- R3 et R4 portent sur le texte des imports. Un alias de chemin (`@/domain`) ou des sous-dossiers dans `src/domain` imposeraient de revoir les motifs.
- `new Date()` sans argument et les `import()` dynamiques (selon H2) échappent au lint : le grep de l'agent (`dev-typescript.md` l.41) et la revue restent nécessaires.
- Une partie de la configuration (motifs `regex`, sémantique des overrides) repose sur des hypothèses à confirmer une fois, puis à chaque montée de version majeure d'oxlint.
- `denyWarnings` rend bloquant l'avertissement `react/only-export-components` (retenu par l'équipe).
- Sans CI, le contrôle dépend de la discipline locale et de l'agent. La CI est reportée au déploiement sur GitHub Pages (décision distincte).

## Critère de validation

1. **Fichiers témoins** : créés temporairement, ni commités ni conservés. Après `npm run lint`, le nombre d'erreurs obtenu est égal au nombre attendu :
   - `src/domain/__temoin.ts` : `import Dexie from 'dexie'`, `import type { Table } from 'dexie'`, `import { useState } from 'react'`, `import { FrigoMalinDb } from '../data/db'`, `export * from '../data/seed'`, `const x: any = 1`, `// @ts-ignore`, `fetch('x')`, `const y = 1 as number`. **9 erreurs attendues.** Ajouter un `await import('dexie')` pour constater la couverture des imports dynamiques (H2), sans en faire un critère.
   - `src/data/__temoin.ts` : `import { useState } from 'react'`, `import App from '../ui/App'`. **2 erreurs.**
   - `src/ui/__temoin.tsx` : `import Dexie from 'dexie'`, `import { FrigoMalinDb } from '../data/db'`, `<img src="a.png" />`, `<div onClick={f}>x</div>`. **Au moins 4 erreurs** (le `div` peut en lever deux).
   - `src/lib/__temoin.ts` : `import { useState } from 'react'`. **1 erreur.**
   - Contrôle négatif : `src/ui/main.tsx`, `src/ui/App.tsx`, `src/domain/dates.test.ts`, `src/data/db.test.ts` et les `as const` existants donnent **0 erreur** sur le code actuel.
2. Le résultat est consigné dans cet ADR, avec la version d'oxlint et le système d'exploitation (Windows au minimum).
3. **Vitesse** : médiane de 3 `Measure-Command { npm run lint }`, consignée ici.
4. Les amendements aux ADR-0001 et 0002 sont appliqués (fait le 2026-12-10).

## Critère de retour en arrière

**Signaux mesurables** :
- un fichier témoin ne lève pas l'erreur attendue sur la version installée (H1 ou H2 infirmée) ;
- ou l'équipe introduit des alias de chemin ou des sous-dossiers dans `src/domain`, et R3 produit des faux positifs ou des faux négatifs reproductibles ;
- ou un défaut d'accessibilité statique, détectable par eslint-plugin-jsx-a11y mais pas par oxlint, est reproduit (H6).

**Retours proposés** :
- H1 ou H2 infirmée : **option 4** (test Vitest, 0 dépendance) pour R1 à R4, en gardant oxlint pour T1 et A1. Coût : un fichier de test.
- Alias ou sous-dossiers : **option 3** (dependency-cruiser, chemins résolus). Coût : une dépendance et un fichier de configuration, après vérification de H4.
- Écart jsx-a11y : réévaluer l'option 2 pour `src/ui` seulement, après vérification de H4.

**Ce qui reste intact** : le code de `src/`, les tests Vitest et Playwright. Seule la configuration de l'outillage change.

## Résultats de validation

Relevés le 2026-12-10 par l'agent `dev-typescript`, avec oxlint 1.97.0 sous Windows 11 Pro (10.0.26300), configuration appliquée dans le dépôt. Les fichiers témoins ont été supprimés après la mesure.

| Fichier témoin | Attendu | Obtenu | Détail |
|---|---|---|---|
| `src/domain/__temoin.ts` | 9 | 9, plus 1 | 5 imports interdits (`dexie`, `import type` de `dexie`, `react`, `../data/db`, `export * from '../data/seed'`), `ban-ts-comment`, `no-explicit-any`, `no-restricted-globals` (`fetch`), `consistent-type-assertions`. L'erreur supplémentaire vient de l'`import('dexie')` dynamique, qui est donc lui aussi détecté. |
| `src/data/__temoin.ts` | 2 | 2 | `react`, `../ui/App` |
| `src/ui/__temoin.tsx` | au moins 4 | 5 | `dexie`, `../data/db`, `alt-text`, et 2 erreurs sur le `div` (`click-events-have-key-events`, `no-static-element-interactions`) |
| `src/lib/__temoin.ts` | 1 | 1 | `react` dans un fichier hors couche |
| Contrôle négatif | 0 | 0 | `src/ui/main.tsx`, `src/ui/App.tsx`, `dates.test.ts`, `db.test.ts`, `as const` existants |

- **H1 confirmée** : sous Windows, les globs des overrides se résolvent depuis la racine du dépôt.
- **H2 confirmée** : les `import type`, les `export … from` et les `import()` dynamiques sont détectés. Le message personnalisé s'affiche dans le champ `help:` de la sortie.
- **H3 confirmée** : `npm run lint` tourne avec TypeScript 7 installé.
- **H5 confirmée** : aucune erreur sur les `as const` existants.
- **H6 partielle** : `alt-text` et les règles de clic au clavier se déclenchent. La parité complète avec eslint-plugin-jsx-a11y n'est pas mesurée.
- **`denyWarnings` pris en compte** : un fichier qui ne lève qu'un avertissement `only-export-components` fait sortir `npm run lint` avec le code 1.
- **Durée de `npm run lint`** : 278, 266 et 265 ms, médiane **266 ms**, démarrage de npm et de fnm compris.

## Budget de poids

Sans effet : toutes les options sont des outils de développement (`devDependencies`), absents du bundle. Le budget de 150 Ko de JS initial min+gzip (ADR-0001, 0002 et 0003) n'est pas concerné.
