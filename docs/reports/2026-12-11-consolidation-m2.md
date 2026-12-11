# Rapport : consolidation du critère M2 (2026-12-11)

## 1. Demande et statut final

**Demande** : consolider le critère M2. Une DDM dépassée ne doit jamais s'afficher « Périmé ». Vérifier que tous les cas M2 de `docs/mvp.md` §2 sont couverts par des tests, corriger si besoin, faire auditer, puis simplifier. Mode pas à pas.

**Statut final : OK**

## 2. Plan

| # | Tâche | Spécialiste | Critère | ADR |
|---|---|---|---|---|
| 1 | Vérifier la couverture des 10 cas M2 et de la règle « 0 DDM Périmé » (domaine, UI, e2e), regrouper les 10 cas dans le bloc M2 de `src/domain/freshness.test.ts` | tester | M2 : 10/10 cas conformes, 0 DDM affichée « Périmé » | ADR-0005 (date injectée) |
| 2 | Corriger un défaut éventuel (conditionnel) | dev-typescript | défaut décrit par tester | — |
| 3 | Audit du périmètre modifié | security-reviewer | interdits de `CLAUDE.md` | — |
| 4 | Simplifier `src/domain/freshness.ts` | refactorer | comportement inchangé, tests verts | ADR-0005 |

UI non modifiée : pas d'étape de design ni de revue du designer.

## 3. Design

Sans objet.

## 4. Journal des relais

**Relais 1 : tester, consolidation M2.** Validé par l'humain (« Lancer le relais »).
```
Statut : KO
Fichiers : src/domain/freshness.test.ts
Tests : typecheck vert · test vert 295/295 · lint rouge (1 avertissement hors M2 : .claude/hooks/feature-lead-write-guard.cjs:9:12, no-unused-vars sur `e`)
Points ouverts : 2 cas congélateur (DLC J−1, DDM J−1) déplacés dans le bloc M2 ; 10/10 cas couverts ; couverture UI (StatusBadge, ProductCard, BadgeUrgence) et e2e (inventaire.e2e.ts) suffisante ; aucun défaut de production
Recommandation : corriger le catch (e) du hook, relancer le lint ; e2e facultatif
```
Décision : KO dû au lint, hors `src/`, dans le hook du feature-lead. La décision de périmètre revient à l'humain. **Humain : déléguer à dev-typescript.**

**Relais 2 : dev-typescript, remplacer `catch (e)` par `catch` dans le hook.** Validé par l'humain.
```
Statut : OK
Fichiers : .claude/hooks/feature-lead-write-guard.cjs
Tests : typecheck · test · lint → vert, 295/295
Points ouverts : comportement du hook non vérifié à la main
Recommandation : relancer tester
```
Décision : contre-vérification par tester.

**Relais 3 : tester, contre-vérification.** Validé par l'humain.
```
Statut : OK
Fichiers : aucun
Tests : typecheck vert · test vert 295/295 · lint vert ; grep new Date()/Date.now( dans src/domain : rien
Points ouverts : aucun
Recommandation : passer à l'étape suivante
```
Décision : passer à l'audit, sans revue du designer (`src/ui/` inchangé).

**Relais 4 : security-reviewer, audit de `freshness.test.ts` et du hook.** Validé par l'humain.
```
Statut : OK
Fichiers : aucun (lecture seule)
Tests : non lancés (lecture seule) ; vérifications de CLAUDE.md refaites par Grep, conformes ; 10/10 cas M2 présents
Points ouverts : constat bas (hook non fail-closed sur entrée null / erreur stdin) ; node introuvable → fail-open non vérifié ; liens symboliques non résolus ; transmission d'agent_id au hook non confirmée
Recommandation : accepter ; durcir le hook (constat bas) ; vérifier à la main le refus d'écriture hors docs/reports/
```
Décision : audit OK ; le constat bas va au rapport, pas dans la boucle.

**Relais 5 : refactorer, `src/domain/freshness.ts`.** Périmètre choisi par l'humain (« Refactorer freshness.ts »).
```
Statut : OK
Fichiers : aucun (déjà simple)
Tests : typecheck · test · lint → vert avant, 295/295 ; grep date : rien
Points ouverts : aucun (doublon mineur `type Sortable` laissé volontairement)
Recommandation : passer à l'étape suivante
```
Décision : aucun code modifié, donc pas de passe de non-régression. Fonctionnalité OK.

## 5. Fichiers modifiés

- `src/domain/freshness.test.ts` (tester)
- `.claude/hooks/feature-lead-write-guard.cjs` (dev-typescript, `catch (e)` → `catch`)

## 6. Points ouverts

- **Audit, gravité basse** : `.claude/hooks/feature-lead-write-guard.cjs:14`. Une entrée JSON `null` ou une erreur sur stdin fait sortir le hook en 1, et l'écriture passe (fail-open). Correction proposée : envelopper tout le traitement dans un `try/catch` qui sort en 2, rejeter une entrée qui n'est pas un objet, et ajouter des gestionnaires `uncaughtException` et `stdin error` qui sortent en 2.
- **Hook, non vérifié** : comportement si `node` est introuvable (fail-open possible, fnm hors PATH), liens symboliques sous `docs/reports/`, et transmission d'`agent_id` au hook de l'agent principal. Faire un test manuel de refus d'écriture hors de `docs/reports/`.
- **e2e non lancé** dans cette passe (`npm run test:e2e`). La couverture e2e de M2 existe dans `e2e/inventaire.e2e.ts`.
- **Hors tâche, à arbitrer** : `src/domain/recipes.ts`, `recipes.test.ts` et `docs/adr/0008-suggestion-recettes.md` sont modifiés sans être commités, alors que les suggestions de recettes sont « Won't » (W5 de `docs/mvp.md` §3). Ils n'ont pas été touchés.

## 7. Prochaine action recommandée

Relire et commiter `freshness.test.ts` et le correctif du hook. Lancer `npm run test:e2e` pour avoir la preuve complète de M2 à l'affichage. Décider s'il faut durcir le hook (constat bas). Arbitrer le statut des travaux sur les recettes au regard de W5.
