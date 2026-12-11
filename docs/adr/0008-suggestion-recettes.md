# ADR-0008 : Suggestion de recettes (« Que cuisiner »)

- **Statut** : Proposé
- **Date** : 2026-12-11
- **Décision** : à prendre par l'équipe
- **Amenderait, si l'option 2 est retenue** : `CLAUDE.md` (« Où lire avant d'écrire » : exception au « ne l'implémente pas » pour l'algorithme de cet ADR), `docs/mvp.md` §3 (W5 : « l'algorithme du domaine (ADR-0008) est conservé, non branché ; écran et base de recettes exclus »), `PRODUCT.md` (même précision dans le tableau du hors-périmètre)

## Contexte

`docs/mvp.md` §3 (W5) range les suggestions de recettes hors du MVP, parce qu'elles « demandent une base de recettes et un inventaire déjà fiable ». `CLAUDE.md` ajoute, pour tout le hors-périmètre : « Ne l'implémente pas, même s'il paraît utile ».

Le lab 5.2 de la formation a pourtant produit, en TDD, un algorithme pur : `suggestRecipes(stock, recipes, today)` dans `src/domain/recipes.ts`, couvert par `src/domain/recipes.test.ts`. Le garder tel quel enfreint la règle de `CLAUDE.md`. Cet ADR décide de son sort.

Règles fixées par les tests :

1. Une recette n'est suggérée que si elle est **réalisable** : chaque ingrédient correspond à des aliments « en-stock » de même nom (casse et accents ignorés) et de même unité, en quantité suffisante (les quantités des lots s'additionnent).
2. Un lot à **DLC dépassée** ne compte jamais, ni en quantité ni en points (règle sanitaire, `PRODUCT.md` §4). Une **DDM dépassée** reste utilisable.
3. **Score** = somme des points des ingrédients. Chaque ingrédient prend les points de son lot le plus urgent, selon `freshnessOf` : « à-consommer-vite » = 3, « ddm-dépassée » = 2, « ok » ou « sans-date » = 1. Le seuil est `SOON_THRESHOLD_DAYS`, partagé avec l'inventaire. Un aliment au **congélateur** n'est jamais « à consommer vite » (`PRODUCT.md` §4) : il rapporte 1 point.
4. **`urgentIngredients`** liste les ingrédients à 3 points, avec le libellé écrit dans la recette (et non celui du stock), dans l'ordre de la recette.
5. Tri par score décroissant ; **à égalité, ordre d'entrée conservé** (tri stable).
6. Une recette sans ingrédient est exclue.

Ce qui manque encore pour une fonctionnalité visible : la base de recettes, son stockage et l'écran.

## Options

1. **Retirer le code de `main`.** W5 reste hors périmètre, sans exception. Le code est supprimé sans être conservé.
2. **Garder le domaine seul, non branché.** `recipes.ts` et ses tests restent dans `src/domain`, sans écran ni base de recettes. Exige les amendements de l'en-tête.
3. **Retirer le code de `main` et le conserver dans un tag Git** (par exemple `lab/5.2-recettes`). Le périmètre reste strict, il n'y a rien à maintenir, et le code reste récupérable.
4. **Livrer « Que cuisiner » dans le MVP.** Base de recettes (fichier statique embarqué ou table Dexie en `version(n+1)`), écran, critère d'acceptation dans `docs/mvp.md` §2.

## Comparaison

| Critère | Méthode de mesure | 1. Retirer | 2. Domaine non branché | 3. Tag Git | 4. Livrer |
|---|---|---|---|---|---|
| Respect de `CLAUDE.md` et de W5 | Relecture des documents | Oui | Non sans amendement de `CLAUDE.md`, `docs/mvp.md` et `PRODUCT.md` | Oui | Non : W5 entre dans le périmètre |
| JS initial ajouté | `vite build` (gzip), écart avant/après | 0 | 0 : aucun fichier de `src/` ne l'importe, le module n'est pas dans le graphe de build | 0 | Code, écran et base de recettes, à mesurer |
| Réseau (M5) | Playwright : requêtes hors origine | Inchangé | Inchangé | Inchangé | Inchangé si la base est embarquée ; une API de recettes serait un nouvel appel réseau, à refuser ou à décider dans un autre ADR |
| Schéma Dexie | Diff de `src/data/db.ts` | Inchangé | Inchangé | Inchangé | `version(n+1)` si les recettes sont stockées |
| Fiabilité de l'inventaire (raison de W5) | Relecture | Non requise | Non requise | Non requise | Requise : des suggestions fausses si l'inventaire n'est pas tenu |
| Code récupérable | `git tag`, historique | Seulement dans l'historique Git | Oui, dans `main` | Oui, par le tag | Oui |
| Maintenance | Tests à garder verts | 0 | Les tests de `recipes.test.ts` | 0 | Écran, données, tests e2e, accessibilité à 360 px |

## Proposition

**Option 2, à condition que l'équipe accepte les amendements de l'en-tête.** Le code est pur, testé, sans effet sur le bundle, le réseau ou le schéma, et il prépare la piste post-MVP.

**Si l'équipe ne veut pas d'exception à la règle du hors-périmètre : option 3.** C'est la plus propre pour le périmètre. Elle affaiblit l'argument « prépare la piste post-MVP », mais le code reste récupérable.

L'option 4 est à refuser pour le MVP : elle suppose un inventaire fiable, un budget de poids à mesurer et un nouvel écran à tester.

## Points à trancher par l'équipe

1. Option 2 (avec amendements) ou option 3 (tag Git).
2. Échéance du critère de retour en arrière : revue à la fin du MVP ?
3. Si le code est gardé :
   - conversion d'unités (g ↔ kg, ml ↔ L) : aujourd'hui, seules les unités identiques se comparent ;
   - ligatures : la normalisation NFD ne décompose pas « œ », donc « oeufs » ne correspond pas à « œufs » ;
   - lot urgent très petit : un ingrédient prend les 3 points de son lot le plus urgent, même si ce lot ne couvre qu'une infime partie de la quantité demandée.
4. Si l'option 4 est envisagée plus tard : `Recipe` et `Ingredient`, déclarés dans `recipes.ts`, devront rejoindre `src/domain/types.ts`.

## Budget de poids

Sans effet pour les options 1, 2 et 3 : rien dans `src/ui` ni `src/data` n'importe `recipes.ts`, donc le budget de 150 Ko de JS initial (ADR-0002) est inchangé. L'option 4 demanderait une mesure de `vite build`, base de recettes comprise.

## Conséquences

**Positives (option 2)**
- Aucune dépendance, aucun appel réseau, aucun changement de schéma.
- Règle métier documentée par des tests, réutilisable le jour où W5 entre dans le périmètre.

**Négatives (option 2)**
- Une exception à la règle « on n'implémente pas le hors-périmètre », à inscrire dans trois documents.
- Du code non branché dans `src/domain`, qu'il faut maintenir.
- Le seuil d'urgence est couplé à `SOON_THRESHOLD_DAYS` : le changer modifie aussi les scores.

## Critère de validation

- `npm test` : les tests de `src/domain/recipes.test.ts` passent, dont l'égalité de score à ordre stable et le congélateur à 1 point.
- `npm run lint` : `recipes.ts` n'importe que depuis `src/domain`.
- `git grep --untracked -n -F -e 'new Date()' -e 'Date.now(' -- src/domain ':!*.test.ts'` ne trouve rien.
- Option 2 : `git grep --untracked -n -e 'domain/recipes' -e '/recipes' -- src ':!src/domain'` ne trouve rien (le code n'est pas branché).
- Option 2 : `CLAUDE.md`, `docs/mvp.md` (W5) et `PRODUCT.md` portent l'amendement.
- Option 3 : le tag existe (`git tag -l 'lab/5.2-recettes'`) et `src/domain/recipes*` n'existe plus dans `main`.

## Critère de retour en arrière

- **Signal** : à la revue de fin du MVP, W5 n'entre pas dans le périmètre de la version suivante.
- **Sortie** :
  - supprimer `src/domain/recipes.ts` et son test, aucun autre fichier n'en dépend (vérifié par la commande `git grep` ci-dessus) ;
  - annuler les amendements de `CLAUDE.md`, `docs/mvp.md` et `PRODUCT.md` ;
  - si besoin, conserver le code dans un tag Git, comme dans l'option 3.
