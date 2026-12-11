# Rôle
Agent `dev-typescript`. Tu complètes l'outillage du projet FrigoMalin. Tu ne touches pas au code métier de `src/domain` ni de `src/data`.

# Prompt (le défi, complété)
Crée le projet FrigoMalin dans le dossier courant avec **`npm create vite@latest`**, et le modèle **`react-ts`** (React + TypeScript).
Ajoute **Vitest et fake-indexeddb, Playwright avec @axe-core/playwright, et le linter retenu par l'ADR-0004**, et les scripts npm : **`dev`, `build`, `preview`, `typecheck`, `lint`, `test`, `test:watch`, `test:e2e`**.
Configure Vite pour GitHub Pages : **`base: '/frigomalin/'`**.
Mets à jour `.gitignore` et `.vscode/settings.json` pour exclure **`dist/`, `coverage/`, `playwright-report/`, `test-results/`, et `node_modules/` pour la recherche** de **Git, de la recherche VS Code et de la lecture par l'agent**.
Utilise uniquement des commandes **non interactives (`--yes`, `--no-interactive`), en me montrant la liste complète des commandes avant toute exécution**.

# État actuel : ne recrée rien
Le projet Vite existe déjà : `package.json`, `vite.config.ts` avec `base: '/frigomalin/'`, `strict: true`, Vitest, fake-indexeddb, `dexie` et oxlint.
**N'exécute pas `npm create vite`.** Vérifie chaque point du prompt et ne complète que ce qui manque.

# Déroulé en deux temps
1. **Plan, sans rien exécuter.** Rends la liste exacte des commandes (avec leurs options non interactives) et des fichiers que tu vas créer ou modifier, puis arrête-toi. J'en valide la liste.
2. **Exécution**, une fois la liste validée.

# Détail attendu
- **Dépendances :** `@playwright/test` et `@axe-core/playwright` sont couverts par `docs/mvp.md`, qui prévoit Playwright à 360 px et axe en WCAG 2 AA. Le linter reste oxlint (ADR-0004, accepté) : aucun paquet de lint à ajouter. Aucune autre dépendance.
- **Déplacement vers `src/ui` (ADR-0004, décision 1) :** déplace `src/main.tsx`, `src/App.tsx`, `src/App.css`, `src/index.css` et `src/assets/` dans `src/ui/`. Mets à jour `index.html` pour qu'il charge `/src/ui/main.tsx`. Les imports relatifs doivent continuer à fonctionner.
- **Linter (ADR-0004) :**
  - remplace `.oxlintrc.json` par la configuration de la section « Configuration proposée » de `docs/adr/0004-linter.md` ;
  - corrige les erreurs que la configuration lève sur le code de démo, sans désactiver de règle ;
  - crée les fichiers témoins décrits dans « Critère de validation », lance `npm run lint`, relève les erreurs obtenues et compare-les aux erreurs attendues, puis **supprime les fichiers témoins** ;
  - mesure la durée de `npm run lint` (médiane de 3 exécutions) ;
  - rends ces résultats dans ta sortie : je les consignerai dans l'ADR.
- **Navigateurs Playwright :** installe uniquement Chromium (`npx playwright install chromium`). Ajoute un `playwright.config.ts` minimal : viewport 360 × 740, `webServer` sur `npm run preview`, et `baseURL` qui contient `/frigomalin/`. Pas de test e2e à écrire à cette étape.
- **Scripts npm :**
  - `typecheck` = `tsc -b` ;
  - `test` = `vitest run` ;
  - `test:watch` = `vitest` ;
  - `test:e2e` = `playwright test`.
- **`.gitignore` :** ajoute `coverage/`, `playwright-report/`, `test-results/` et `playwright/.cache/`. `node_modules` et `dist` y sont déjà.
- **`.vscode/settings.json`** : choisis le réglage selon le dossier.
  - `search.exclude` : `node_modules`, `dist`, `coverage`, `playwright-report`, `test-results`. Les dossiers restent visibles dans l'explorateur, mais sortent des recherches.
  - `files.exclude` : seulement `playwright/.cache`. On garde `dist` visible pour inspecter le build.
- **Côté Claude Code** (équivalent de `.copilotignore`) : dans `.claude/settings.json`, ajoute `permissions.deny` avec `Read(./dist/**)`, `Read(./coverage/**)`, `Read(./playwright-report/**)` et `Read(./test-results/**)`, pour que l'agent ne puise pas dans les fichiers générés. Garde ce qui existe déjà dans ce fichier.

# Vérifications avant de rendre
- `npm run typecheck`, `npm run build`, `npm test` et `npm run lint` réussissent.
- `npx playwright test --list` s'exécute sans erreur (0 test attendu).
- Le `dist/index.html` généré référence `/frigomalin/assets/…`.
- Aucune commande n'est restée bloquée en attente d'une saisie au clavier.

# Sortie
La liste des commandes exécutées, les fichiers modifiés, le résultat de chaque vérification, et en 3 lignes au plus ce qui reste à décider.
