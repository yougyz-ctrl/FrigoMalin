# Rapport : mise en page bureau et charte graphique par rapport à Stitch

## 1. Demande et statut final

**Demande de l'humain** : rendre la charte graphique du site, dans un navigateur de bureau, conforme à ce qui a été préparé sur Google Stitch.

**Statut final : BLOQUÉ (décision d'architecture).**

La mise en page bureau est codée, et la correction de la gouttière est faite. Deux e2e restent rouges dans `e2e/parcours-critiques.e2e.ts`. Ce fichier a été écrit hors de l'équipe : il n'est pas suivi par git et est apparu pendant la session. Il exige que l'image Open Food Facts soit demandée **dès la recherche du code-barres**. L'humain a confirmé que cette règle fait foi (« au scan »).

Or l'ADR-0006 §2 (Accepté) et le code importent l'image **après « Enregistrer »**. Changer ce flux réseau demande un nouvel ADR au statut « Proposé », rédigé par `architect`. Le feature-lead ne l'appelle pas. Le lot s'arrête donc avant les étapes suivantes :

- la relance des e2e ;
- l'audit ;
- la revue du designer sur les captures ;
- le refactoring.

**Compteurs**

- 5 tâches planifiées (B1 à B5). B1 et B2 sont faites, B3 est faite mais revenue KO, B4 et B5 n'ont pas été lancées.
- 1 retour au developer : la gouttière, boucle 1 sur 2 de B2.

## 2. Plan validé par l'humain

**Références choisies par l'humain** :

- Inventaire web : écran Stitch `b28ea758d332478d8be92bbcff3d8a2b` (« Deux bandeaux ») ;
- Ajout web : écran Stitch `b18be01f53994e35910af221c096c216` (« Bureau 1280 px »).

Les deux écrans sont dans le projet `2547203423595307700`. L'humain a demandé en plus de vérifier la charte graphique.

| # | Spécialiste | Tâche | Critères |
|---|---|---|---|
| B1 | designer | Spec bureau et comparaison de la charte : `docs/design/spec-bureau.md` (validée par l'humain) | Specs validées, 360 px, WCAG AA |
| B2 | dev-typescript | Mise en page bureau et corrections de charte | Spec B1, 0 dépendance |
| B3 | tester | e2e à 1280, 1024, 768 et 360 px, captures, non-régression complète | `docs/mvp.md` §1, spec B1 §7 et §9.6 |
| B4 | security-reviewer et designer | Audit, et revue sur captures | Audit OK, design OK |
| B5 | refactorer, puis tester | Simplification, puis non-régression | Tout reste vert |

**Hors périmètre** :

- la barre latérale de navigation, les écrans « À consommer » et « Bilan » et le routeur (React Router, à décider par `architect`) ;
- le panneau de détail de l'Inventaire (lot « modifier », M3) ;
- l'aperçu réel de la photo avant l'enregistrement ;
- Inter et Material Symbols, écart accepté.

**Décisions de l'humain sur la spec** :

- D15 et D16 : on garde la typographie du code (titre 20 px, boutons 15 px en graisse 500), sans nouveau jeton ;
- scan : comportement inchangé, le viseur remplace les champs ;
- vignette D29 de 72 px : ajoutée, sur toutes les largeurs, avec le repli seul.

## 3. Design

- `docs/design/spec-bureau.md` : créée et validée par l'humain, y compris la §9 (vignette D29). Contenu :
  - 30 écarts de charte, dont 11 conformes, 13 acceptés et 6 à corriger dans le code ;
  - les points d'arrêt 768 et 1024 px ;
  - l'Inventaire en 2 colonnes ;
  - l'Ajout sur 2 colonnes à partir de 1024 px.
- `docs/design/spec-bannieres-pwa.md` : en-tête passé à « validée le 11/12/2026 ».
- Le designer n'a pas pu voir les captures Stitch. Les proportions 5/7 du formulaire sont à confirmer à l'œil par l'humain dans Stitch.

## 4. Journal des relais

**0. Relais préalables (diagnostics demandés par l'humain).**

- Photos absentes en local. tester a fait un diagnostic statique, puis réseau réel (autorisé), puis un parcours dans le vrai Chrome. **La photo s'affiche** : aucun défaut de code. La cause tient au profil local de l'humain, probablement une base v1 bloquée par un ancien onglet. Pendant ce diagnostic, une requête réelle hors du cadre autorisé a été tentée ; le système de permissions l'a refusée et elle n'a pas été rejouée.
- Écarts entre le bureau et Stitch. Le designer a conclu qu'aucune spec bureau n'avait été validée : le code n'était qu'une mise en page mobile centrée. C'est ce qui a motivé ce lot.

**1. Humain : plan validé**, avec les références b28ea758 et b18be01f et la vérification de la charte.

**2. designer, B1.** Interrompu par une erreur d'authentification, puis relancé (incident technique, non compté comme boucle).
```
Statut : BLOQUÉ (spécification à valider)
Fichiers : docs/design/spec-bureau.md (créé), docs/design/spec-bannieres-pwa.md (statut validée) ; aucun écran Stitch généré
Tests : contrastes calculés (focus 6,04:1, survol 15,1:1, bordures 4,25 et 4,46:1) ; 360 px préservé par la spec ; maquettes Stitch non vues
Points ouverts : D15, D16, D29, scan côte à côte, panneau de détail ; proportions 5/7 à confirmer
Recommandation : faire valider la spec et trancher ces points
```
Décision : spec soumise à l'humain. Il la valide, garde le code pour D15 et D16 et le scan actuel, et ajoute la vignette D29.

**3. designer, complément D29.**
```
Statut : BLOQUÉ « section D29 à valider »
Fichiers : docs/design/spec-bureau.md (décisions du 11/12, §9 vignette)
Tests : contraste de l'icône de repli 6,66:1 ; 360 px à vérifier à l'implémentation
Points ouverts : vignette sur mobile ? ; un aperçu réel changerait le flux de l'ADR-0006 ; alt ; panneau de détail ; proportions 5/7
Recommandation : valider la §9 avec le repli seul, sur toutes les largeurs
```
Décision : soumis à l'humain, qui valide toutes les largeurs et le repli seul.

**4. dev-typescript, B2.**
```
Statut : OK
Fichiers : src/ui/App.css, src/ui/components/AddItemForm.css, src/ui/components/AddItemForm.tsx, src/ui/components/AddItemForm.test.tsx, src/ui/components/LocationFilter.css, src/ui/components/ProductCard.css
Tests : typecheck · test · lint → vert, 364/364 (build vert)
Points ouverts : cas unitaire 2 limité au rendu initial ; proportions et vignette à 360 px à confirmer en e2e
Recommandation : lancer le tester (§7 et §9.6)
```
Décision : OK, passage en B3.

**5. tester, B3.**
```
Statut : KO
Fichiers : e2e/bureau.e2e.ts (nouveau, 24 cas)
Tests : typecheck vert · test 364/364 · lint vert · e2e rouge 61/66
Points ouverts : (1) gouttière de 12 px au lieu de 16 (App.css, ordre de @media), 3 tests ; (2) e2e/parcours-critiques.e2e.ts:137, écrit hors de l'équipe, exige une requête image avant l'enregistrement, contraire à l'ADR-0006, 2 tests ; cas 7 (état d'erreur) non couvert
Recommandation : corriger la gouttière ; faire trancher le moment du téléchargement de l'image
```
Décision :

- **défaut 1** : envoyé à dev-typescript (boucle 1 sur 2) ;
- **défaut 2** : question posée à l'humain, qui répond « au scan ». C'est un changement de l'ADR-0006, donc **BLOQUÉ (décision)** : arrêt.

**6. dev-typescript, correction de la gouttière (boucle 1).**
```
Statut : OK
Fichiers : src/ui/App.css
Tests : typecheck · test · lint → vert, 364/364
Points ouverts : aucun
Recommandation : relancer bureau.e2e.ts
```
Décision : correction prise en compte. Elle n'est **pas revérifiée en e2e**, car le lot est arrêté sur le BLOQUÉ.

## 5. Fichiers modifiés

**Design**

- `docs/design/spec-bureau.md` (créé)
- `docs/design/spec-bannieres-pwa.md`

**Code**

- `src/ui/App.css`
- `src/ui/components/AddItemForm.css`
- `src/ui/components/AddItemForm.tsx`
- `src/ui/components/AddItemForm.test.tsx`
- `src/ui/components/LocationFilter.css`
- `src/ui/components/ProductCard.css`

**Tests e2e**

- `e2e/bureau.e2e.ts` (créé)

**Captures pour la revue**, hors dépôt, dans `C:\Users\yaryadinata\AppData\Local\Temp\claude\s\613203177914\scratchpad\bureau\` :

- `bureau-1280-inventaire.png`
- `bureau-1280-ajout-produit-trouve.png`
- `bureau-1280-bandeaux.png`
- `mobile-360-ajout-vignette.png`

Elles ont été prises **avant** la correction de la gouttière.

## 6. Points ouverts

**Question à trancher (bloquante)**

1. **Moment du téléchargement de l'image.** L'humain veut l'image « au scan », c'est-à-dire dès la recherche du code-barres. Cela contredit l'ADR-0006 §2, qui prévoit l'import après « Enregistrer ». Il faut un nouvel ADR « Proposé » rédigé par `architect`, qui couvre :
   - la requête image ajoutée à chaque recherche, y compris pour un aliment jamais enregistré (forfait de Léa, `saveData`) ;
   - le stockage temporaire du blob avant que l'aliment existe, pour ne pas le télécharger deux fois ;
   - la purge si l'ajout est annulé ;
   - la reformulation du critère M5 (requêtes « émises au scan ») ;
   - l'aperçu réel dans la vignette D29, devenu possible.

   Une fois l'ADR accepté, plusieurs éléments changeront :
   - `src/data` et `src/ui` (import au moment de la recherche) ;
   - la spec bureau §9.2 et §9.6 cas 5 (« aucune requête avant l'enregistrement ») ;
   - les cas correspondants de `e2e/bureau.e2e.ts` et `e2e/hors-ligne.e2e.ts:281`.

2. **Origine de `e2e/parcours-critiques.e2e.ts`.** Ce fichier a été écrit hors de l'équipe. Son commentaire invoque une « décision humaine » qui n'est consignée dans aucun ADR. Il faut la tracer.

**Travail restant pour ce lot**

3. Relancer `bureau.e2e.ts` pour confirmer la gouttière de 16 px, puis la non-régression complète.
4. Lancer l'audit et la revue du designer sur des captures refaites après la correction.
5. Lancer le refactoring.

**Écarts et limites**

6. Le cas e2e 7 de la spec (état d'erreur de la liste) n'est pas couvert : impossible de le provoquer sans toucher au code de production.
7. Les proportions 5/7 du formulaire sont à confirmer à l'œil dans Stitch (écran b18be01f).
8. La barre latérale, « À consommer », « Bilan » et le routeur restent hors périmètre : ils attendent l'avis de `architect` sur React Router.
9. Le panneau de détail de l'Inventaire est renvoyé au lot « modifier » (M3).
10. `alt=""` contre `alt=nom` pour une future photo réelle d'aperçu : la question reste ouverte.

## 7. Prochaine action

1. Faire rédiger par `architect` un ADR « Téléchargement de l'image au scan » au statut « Proposé », à partir de la question du point 1.
2. Le faire accepter, ou le refuser et faire corriger `parcours-critiques.e2e.ts`.
3. Relancer `claude --agent feature-lead` avec ce rapport pour terminer le lot :
   - code du nouveau flux si l'ADR est accepté ;
   - relance des e2e ;
   - audit et revue design ;
   - refactoring.
