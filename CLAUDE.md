# FrigoMalin : instructions pour Claude Code

PWA anti-gaspillage 100 % client, sans backend. Le quoi : `PRODUCT.md`. Le périmètre et les critères : `docs/mvp.md`. Les décisions : `docs/adr/`.

## Commandes
- Après chaque modification de code, lance toi-même `npm run typecheck`, `npm test` et `npm run lint`. Ne rends rien tant que les trois ne passent pas. Le lint échoue au moindre avertissement.
- `npm run test:e2e` construit l'application, puis la sert sous `/frigomalin/` en 360 × 740. Pour développer : `npm run dev` et `npm run test:watch`.
- Toute commande est non interactive (`--yes`, `--no-interactive`) : aucune ne doit attendre une saisie au clavier.

## Structure
- `src/domain/` : types et règles métier purs ; l'arithmétique de dates est dans `dates.ts`.
- `src/data/` : la base Dexie (`db.ts`), les dépôts et le jeu de test (`seed.ts`).
- `src/ui/` : React ; `main.tsx` assemble l'application et injecte les dépendances.
- Tests Vitest à côté du code (`*.test.ts`) ; tests Playwright dans `e2e/` (`*.e2e.ts`).
- `.claude/agents/` : `architect` (avis, lecture seule), `dev-typescript` (le developer : code de `src/`), `tester` (tests seulement), `refactorer` (simplifie sans changer le comportement), `security-reviewer` (audit, lecture seule) et `designer` (maquettes Stitch, spécification des jetons et des composants ; n'écrit pas dans `src/`). `feature-lead` orchestre designer, dev-typescript, tester, security-reviewer et refactorer, et n'écrit que dans `docs/reports/` ; il se lance en agent principal (`claude --agent feature-lead`). Tous terminent par le même compte rendu de 5 lignes (Statut, Fichiers, Tests, Points ouverts, Recommandation).

## Interdits propres au projet
Chaque interdit a sa vérification ; une vérification qui échoue bloque le rendu.

| Interdit | Vérification |
|---|---|
| `dexie` hors de `src/data`, `react` hors de `src/ui`, et tout import hors de `src/domain` depuis le domaine | `npm run lint` |
| `any`, `@ts-ignore`, et toute assertion `as` autre que `as const` | `npm run lint` |
| `new Date()` sans argument ou `Date.now()` dans le domaine (le lint ne le voit pas) | `git grep --untracked -n -F -e 'new Date()' -e 'Date.now(' -- src/domain ':!*.test.ts'` ne trouve rien |
| Un appel réseau autre que les `GET` Open Food Facts de l'ADR-0006 (produit par code-barres, image de face sur `images.openfoodfacts.org`) : ni CDN, ni police distante, ni analytics, ni `<img>` distante | `git grep --untracked -n -F -e 'fetch(' -- src` ne trouve que le client Open Food Facts de `src/data` |
| Un chemin d'asset écrit en dur sous la forme `/…` (la base est `/frigomalin/`) : passe par `import.meta.env.BASE_URL` | `git grep --untracked -n -e 'href=./' -e 'src=./' -- src` ne trouve rien |
| Une DDM dépassée affichée « Périmé » | le test Vitest du critère M2 |
| Un accès à la caméra ou à `BarcodeDetector` hors de l'adaptateur de scan (ADR-0007) | `git grep --untracked -n -e 'getUserMedia' -e 'BarcodeDetector' -- src ':!*.test.*'` ne trouve que `src/ui/scanner.ts` et sa déclaration de types |
| Un client Open Food Facts qui ne passe pas l'audit | `node .claude/skills/openfoodfacts-api/scripts/audit.mjs` sort en `✓` |

## Où lire avant d'écrire (ne recopie pas, lis la source)
- Règles métier (statuts, seuils, congélateur) : `PRODUCT.md` §4. Leurs cas de test, qui font foi : `docs/mvp.md` §2.
- Ce qui est hors périmètre : `docs/mvp.md` §3. Ne l'implémente pas, même s'il paraît utile.
- Choix techniques : `docs/adr/`. Lis l'ADR de la couche que tu modifies avant d'y toucher.
- Modèle de données : `src/domain/types.ts`. Réutilise ses types, n'en crée pas de parallèles.

## Principes non négociables, et comment les vérifier
1. **Date injectée** : toute fonction du domaine qui dépend du jour reçoit `today: IsoDate` (`AAAA-MM-JJ`). Preuve : son test fixe J, sans horloge simulée.
2. **Une règle, un test** : chaque règle métier a un test Vitest tiré des cas de `docs/mvp.md` §2. En `data`, chaque test a sa base `fake-indexeddb` au nom unique. Preuve : `npm test` vert, cas M2 à M4 présents.
3. **Schéma Dexie stable** : une fois publié, toute modification passe par `version(n+1)` avec une migration. Preuve : le diff ne touche à aucune version existante.
4. **Accessible et mobile** : chaque écran respecte les exigences transverses de `docs/mvp.md` §1. Preuve : `npm run test:e2e`, avec les seuils de cette section.

## Façon de travailler
- Avant toute nouvelle dépendance, technologie ou appel réseau, consulte l'agent `architect`. Une dépendance n'est décidée que si `docs/mvp.md` ou un ADR « Accepté » la nomme.
- Délègue l'écriture du code de `src/` à l'agent `dev-typescript`. Commente le pourquoi (règle métier, ADR), pas le quoi.
- Ne change pas une décision d'un ADR accepté : une nouvelle décision fait l'objet d'un nouvel ADR au statut « Proposé ».
- Ne commite pas et ne pousse pas : Git est géré par l'équipe. Réponds en français, de façon concise.
