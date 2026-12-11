# ADR-0009 : Formateur de code et hook de correction automatique après édition

- **Statut** : Accepté
- **Date** : 2026-12-11
- **Décision** : acceptée le 2026-12-11 (option 1, oxfmt)
- **Complète** : ADR-0004 (chaîne oxc, oxlint)

## Contexte

Le dépôt n'avait aucun formateur. Le style varie selon la couche :

- `src/domain` et `src/data` terminent leurs instructions par un point-virgule ;
- `src/ui`, `e2e/` et les fichiers de configuration n'en mettent pas.

Ailleurs, le style est déjà homogène : guillemets simples en JS, guillemets doubles dans les attributs JSX, virgule finale en multiligne, indentation de 2 espaces.

Le lab 8.1 de la formation demande un hook qui, **après chaque modification de fichier par l'agent**, lance le lint avec correction automatique puis le formatage. Un hook s'exécute quoi que pense le modèle.

## Options

1. **oxfmt** : même chaîne oxc qu'oxlint, binaire natif, options aux noms de Prettier.
2. **Prettier 3** : la référence, en JS, plus lent au démarrage.
3. **Aucun formateur** : le hook se limite à `oxlint --fix`. Cette option ne remplit pas le critère du lab, car oxlint ne corrige pas l'indentation.

## Décision

Option 1 : `oxfmt` en devDependency.

- **Aucun effet sur le produit** : rien dans le bundle, aucun appel réseau à l'exécution.
- **Indépendance vis-à-vis de TypeScript 7** : l'analyseur oxc ne dépend pas du paquet `typescript`.

### Configuration

Le fichier `.oxfmtrc.json` fixe :

- `printWidth` à 120 ;
- `semi` à false ;
- `singleQuote` à true ;
- `trailingComma` à `all` ;
- `endOfLine` à `lf` ;
- `sortPackageJson` à false.

Sont exclus :

- le Markdown et `docs/` ;
- `design/` ;
- les `fixtures/`, réponses Open Food Facts capturées, à garder telles quelles ;
- `src/data/seed.ts`, dont le catalogue est aligné à la main.

Pourquoi ces valeurs :

- **Sans point-virgule** : c'est le style de la majorité des fichiers et de la couche la plus souvent modifiée (`ui`).
- **Largeur de 120** : à 80 ou 100, il faudrait replier plus de 250 lignes existantes.
- **Fins de ligne LF** : le dépôt est déjà en LF, et oxfmt ne prend pas en charge `auto`.

Les scripts `npm run format` et `npm run format:check` sont ajoutés.

### Le hook

Le hook est déclaré dans `.claude/settings.json` :

- **Événement** : `PostToolUse`.
- **Matcher** : `Write|Edit|MultiEdit|NotebookEdit`.
- **Timeout** : 30 s.
- **Script** : `.claude/hooks/lint-format.cjs`.

Le script lit `tool_input.file_path` sur stdin. Il ne traite que `.ts`, `.tsx`, `.js`, `.mjs`, `.cjs` et `.json` dans le dépôt, hors `node_modules`. Il enchaîne deux étapes :

1. `oxlint --fix`, avec les corrections sûres seulement ;
2. `oxfmt`, en dernier.

Selon le résultat :

- **Erreur de lint restante** : le hook sort en code 2, et Claude reçoit le diagnostic pour corriger.
- **Fichier modifié par le hook** : Claude en est averti, pour qu'il relise le fichier avant un nouvel Edit.

La commande `node "${CLAUDE_PROJECT_DIR}/…"` a la même syntaxe sous bash (Linux, macOS, Git Bash) et sous PowerShell. Claude Code n'a pas de commande propre à chaque système, contrairement au format `bash`/`powershell` du lab. Le script cherche lui-même un Node 20 ou plus : le Node courant, sinon `fnm exec --using=22`. oxlint et oxfmt chargent des modules natifs N-API qui l'exigent.

## Conséquences

- **Positives**
  - Le style devient uniforme sans revue.
  - Le lint est corrigé au plus tôt, dans le même tour que l'édition.
  - L'outil est natif, de l'ordre de quelques centaines de millisecondes par fichier.
- **Négatives**
  - **Un outil en 0.x** (0.82.0 au 2026-12-11), plus jeune que Prettier.
  - **Un diff massif unique.** Le premier passage modifie 72 fichiers. Tant qu'il n'a pas eu lieu, le hook reformate chaque fichier au fil des éditions, et le style se mêle au fond dans les diffs.
  - **Un Edit suivant qui peut échouer.** Un fichier reformaté juste après un Write peut faire échouer l'Edit suivant de l'agent ; le hook le lui signale.

## Mise en œuvre restante (équipe)

1. Commiter le travail en cours.
2. Lancer `npm run format` dans un commit dédié.
3. Référencer ce commit dans `.git-blame-ignore-revs`.
4. Décider si `npm run format:check` rejoint les vérifications obligatoires de `CLAUDE.md`.

## Critères de validation

- `npm run format:check` passe après le passage initial.
- `typecheck`, `test`, `lint` et `test:e2e` restent verts.
- Un fichier mal indenté écrit par l'agent ressort corrigé sans demande.
- `src/data/seed.ts` n'est jamais modifié par le formateur.

## Retour en arrière

Si oxfmt produit un formatage erroné reproductible, passer à Prettier 3 avec les mêmes options, dans un fichier `.prettierrc.json`. Le coût se limite à une dépendance remplacée, sans reformatage notable, car le style produit est compatible.
