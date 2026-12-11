# Rapport : PWA installable et hors ligne (M5, S5), avec la photo de l'aliment (S6)

## 1. Demande et statut final

**Demande** : faire de FrigoMalin une PWA installable et utilisable hors ligne (Must M5 et Should S5 de `docs/mvp.md`). Le périmètre comprend :

- le manifeste ;
- le service worker (précache, `navigateFallback`, aucun cache d'exécution vers un tiers) ;
- les icônes 192, 512 et maskable ;
- les bandeaux S5 « hors ligne » et « nouvelle version disponible ».

La seule dépendance autorisée par l'humain est `vite-plugin-pwa` (ADR-0002 et ADR-0003).

**Extension décidée par l'humain en cours de route** : le critère M5 exige une photo stockée et affichée hors ligne, qui n'existait pas. La première passe s'est donc arrêtée en BLOQUÉ. L'humain a alors choisi la voie (a), un lot S6 minimal : import de la photo Open Food Facts, stockage, affichage (ADR-0006). La photo de l'utilisateur et la mention de licence n'en font pas partie.

**Statut final : OK.** Le critère de fin est atteint :

- e2e : 36/36, dont M5 en entier ;
- typecheck, test (344/344) et lint : verts ;
- audit `security-reviewer` : OK ;
- revue du designer : OK.

Le refactoring est fait et la non-régression est verte.

> Ce rapport remplace la première version (BLOQUÉ sur la photo) et `docs/reports/2026-12-11-pwa-installable-hors-ligne.md` (première demande arrêtée faute de décision sur `vite-plugin-pwa`).

**Compteurs**

- **11 tâches** : 6 pour la PWA (T1 à T6) et 5 pour S6 (S6-1 à S6-5), toutes réalisées.
- **2 retours au developer**, chacun sur une tâche différente et en boucle 1 sur 2 :
  - le précache (T2 et T3) ;
  - la photo d'un autre produit associée à l'aliment (S6-2).

## 2. Plan validé par l'humain

### Décisions de l'humain pour la PWA

| Sujet | Décision |
|---|---|
| Mise à jour du service worker | **Par le bandeau** (`registerType: 'prompt'`) |
| Précache, contenu | `index.html`, JS, CSS, `favicon.svg`, manifeste, icône 192 px |
| Précache, exclusions | Icônes 512 et maskable, source maps, tout futur décodeur de scan (ADR-0007) |
| Cache d'exécution | Aucun `runtimeCaching` (ADR-0006, point 9) |

### Tâches de la PWA

| # | Spécialiste | Tâche | Critères |
|---|---|---|---|
| T1 | designer | Prompt Stitch (validé), maquettes, spécification `docs/design/spec-bannieres-pwa.md` (validée) | §1 : 360 px, WCAG AA, statut jamais porté par la seule couleur |
| T2 | dev-typescript | Socle PWA : plugin, manifeste, service worker, enregistrement | ADR-0002, ADR-0003, ADR-0006 point 9, ADR-0007 |
| T3 | dev-typescript | Icônes PNG et bandeaux, selon la spécification | Spécification T1, S5 |
| T4 | tester | e2e M5, contrôle du précache par HTTP, bandeaux à 360 px | M5 §2, §1 |
| T5 | security-reviewer et designer | Audit, revue de conformité | Audit OK, design OK |
| T6 | refactorer, puis tester | Simplification, puis non-régression | Tout reste vert |

### Décisions de l'humain pour S6

- voie (a) ;
- recommandations de l'ADR-0006 : stockage en `ArrayBuffer`, `version(2)`, pas de nouvel essai au retour du réseau, pas d'import quand `saveData` est vrai ;
- mention CC BY-SA reportée.

### Tâches de S6

| # | Spécialiste | Tâche | Critères |
|---|---|---|---|
| S6-1 | dev-typescript | `src/data` : téléchargement de l'image, `ImageResizer`, table `photos` en `version(2)`, `PhotoRepository` | ADR-0006 points 1 à 5 et 8 ; principe 3 de `CLAUDE.md` |
| S6-2 | dev-typescript | `src/ui` : branchement au scan, `useItemPhoto`, affichage dans `ProductPhoto` (déjà spécifié) | ADR-0006 point 7 ; M1 inchangé |
| S6-3 | tester | Relance de M5 et de la suite complète | M5 §2 |
| S6-4 | security-reviewer et designer | Audit et revue (fusionnés avec T5) | Audit OK, design OK |
| S6-5 | refactorer, puis tester | Simplification, puis non-régression (fusionnés avec T6) | Tout reste vert |

### Ajustements d'ordre, sans changement de périmètre

- Les fichiers d'icônes sont passés de T2 à T3, après la spécification.
- Le précache est contrôlé par un e2e, parce que l'accès à `dist/` est refusé aux agents (décision humaine).
- T5 et T6 ont été lancés une seule fois, sur les deux lots réunis.

## 3. Design

- **Prompt validé** : `prompt-stitch.md`, section « Étape 4 », le 11/12/2026. Choix retenus :
  - « Hors ligne » ne se ferme pas et propose « Saisir à la main » ;
  - « Nouvelle version » se ferme et a des états « Mise à jour… » et échec ;
  - les bandeaux sont en haut, dans le flux ;
  - l'éclair est recoloré en blanc sur #1B6B4A.
- **Spécification validée** : `docs/design/spec-bannieres-pwa.md`, validée par l'humain après sa revue visuelle des écrans. Le designer n'a pas pu voir les images.
- **Photo** : `docs/design/spec-tokens-et-carte-produit.md`, déjà validée, sans nouvelle étape de design.
- **Écrans Stitch** : projet `2547203423595307700`, design system `assets/1199534880882043575`.

  | Écran | Identifiant |
  |---|---|
  | Mobile A, hors ligne | `6106963259fc4b5489230e31da013cae` |
  | Mobile B, nouvelle version | `8790e794e5ef40a0b1911ed6c8f5eb78` |
  | Mobile C, les deux | `043b85bfe2404710aac3ad4bbd793403` |
  | Mobile D, mise à jour et échec | `46db96bb31424b5fbac34560a401c1e5` |
  | Web C | `b28ea758d332478d8be92bbcff3d8a2b` |
  | Planche d'icônes | `568e22e760c64009bbfa9935c6bd68c4` |

## 4. Journal des relais

**1. Humain : validation du plan PWA.** Mise à jour par le bandeau, précache validé, plan « valider et lancer ».

**2. designer, T1a (prompt).**
```
Statut : BLOQUÉ (prompt à valider)
Fichiers : prompt-stitch.md (section « Étape 4 ») ; aucun écran Stitch généré
Tests : non lancés ; contrastes estimés ≥ 4,5:1 (texte) et ≥ 3:1 (UI) ; 360 px prévu
Points ouverts : non-fermeture du bandeau hors ligne ; position ; favicon violet hors charte ; contrastes exacts à confirmer
Recommandation : faire valider le prompt par l'humain
```
Décision : BLOQUÉ attendu. Le prompt est soumis à l'humain.

**3. Humain : prompt validé**, éclair recoloré conservé.

**4. dev-typescript, T2 (socle PWA).**
```
Statut : BLOQUÉ (partiel) — code vert, précache non vérifiable (accès à dist/ refusé, non contourné)
Fichiers : vite.config.ts, tsconfig.app.json, src/ui/main.tsx, package.json, package-lock.json, src/ui/updateContext.ts, src/ui/ServiceWorkerProvider.tsx
Tests : typecheck · test · lint → vert, 295/295 ; build vert ; vite-plugin-pwa@^2.0.0 seule dépendance directe
Points ouverts : précache à 8 entrées non identifiées ; couleurs du manifeste recopiées ; +320 paquets dans le lock
Recommandation : vérifier le précache, puis T3, puis tester
```
Décision : il demandait que le lead lise `dist/` : refusé, car ce serait contourner un refus d'accès. La question est posée à l'humain.

**5. Humain : vérification du précache par un e2e HTTP.**

**6. designer, T1b.**
```
Statut : BLOQUÉ « spécification à valider » (génération Stitch expirée, aucun écran)
Fichiers : prompt-stitch.md (validé), docs/design/spec-bannieres-pwa.md
Tests : contrastes calculés, tous conformes ; 360 px non vérifié sur maquette
Points ouverts : spec à valider ; génération à refaire
Recommandation : valider la spec, ou relancer la génération
```
Décision : spécification soumise à l'humain, qui demande de régénérer d'abord.

**7. designer, T1b bis.** Nouvel essai technique, non compté comme boucle.
```
Statut : BLOQUÉ « spécification à valider »
Fichiers : docs/design/spec-bannieres-pwa.md ; 6 écrans Stitch (voir §3)
Tests : contraste calculé OK ; 360 px et rendu non vérifiés visuellement (écrans inaccessibles à l'agent)
Points ouverts : revue visuelle humaine ; spec à valider
Recommandation : l'humain valide dans Stitch, puis dev-typescript
```
Décision : soumis à l'humain.

**8. Humain : spécification validée** après la revue des écrans.

**9. dev-typescript, T3 (icônes et bandeaux).**
```
Statut : OK
Fichiers : public/pwa-192x192.png, public/pwa-512x512.png, public/maskable-512x512.png, public/favicon.svg, scripts/generate-icons.mjs, src/ui/useOnline.ts, src/ui/runUpdate.ts, src/ui/StatusBanners.tsx, src/ui/StatusBanners.css, src/ui/StatusBanners.test.tsx, src/ui/tokens.test.ts, src/ui/App.tsx
Tests : typecheck · test · lint → vert, 314/314 ; build vert, 12 entrées de précache
Points ouverts : pas de DOM en Vitest ; <output> dans div role="status" (lint) ; icônes générées par Chromium de Playwright
Recommandation : lancer T4
```
Décision : OK, passage en T4.

**10. tester, T4.**
```
Statut : KO
Fichiers : e2e/hors-ligne.e2e.ts
Tests : typecheck vert · test 314/314 · lint vert · e2e rouge 30/33
Points ouverts : défaut 1 précache (512 et maskable présents) ; défaut 2 photo S6 non implémentée
Recommandation : corriger le précache ; décider pour la photo
```
Décision : le défaut 1 est envoyé à dev-typescript (boucle 1 sur 2). Le défaut 2 est hors périmètre et relève d'une décision humaine.

**11. dev-typescript, correction du précache (boucle 1).**
```
Statut : OK (sous réserve de l'e2e)
Fichiers : vite.config.ts
Tests : typecheck · test · lint → vert, 314/314
Points ouverts : 8 entrées au lieu de 7 attendues
Recommandation : relancer le tester
```
Décision : relance des mêmes tests.

**12. tester, relance.** Le bloc de 5 lignes était absent du premier rendu ; je l'ai redemandé une fois.
```
Statut : KO
Fichiers : e2e/hors-ligne.e2e.ts
Tests : typecheck vert · test 314/314 · lint vert · e2e rouge 31/33
Points ouverts : précache corrigé (doublon de manifeste sans téléchargement en plus) ; 2 tests photo rouges (S6 absent)
Recommandation : implémenter S6 ou amender M5
```
Décision : défaut 1 corrigé. Arrêt en BLOQUÉ (décision) sur la photo, et premier rapport écrit.

**13. Humain : voie (a), lot S6 minimal**, recommandations de l'ADR-0006, licence reportée.

**14. dev-typescript, S6-1 (data).**
```
Statut : OK
Fichiers : src/data/photos.ts, src/data/photos.test.ts, src/data/imageResizer.ts, src/data/openFoodFacts.ts, src/data/db.ts, src/data/stockRepository.ts, src/ui/components/AddItemForm.test.tsx
Tests : typecheck · test · lint → vert, 333/333 ; audit OFF ✓
Points ouverts : aucune transaction de sortie du stock dans src/data, purgePhoto exportée en attente ; canvas non testable en Vitest
Recommandation : S6-2
```
Décision : OK. L'absence de transaction de sortie du stock devient un point ouvert.

**15. dev-typescript, S6-2 (ui).**
```
Statut : OK
Fichiers : src/data/repositories.ts, src/data/repositories.test.ts, src/ui/main.tsx, src/ui/App.tsx, src/ui/barcodeLookup.ts, src/ui/components/AddItemForm.tsx, src/ui/itemPhoto.ts, src/ui/itemPhoto.test.ts, src/ui/useItemPhoto.ts, src/ui/networkInformation.d.ts
Tests : typecheck · test · lint → vert, 341/341 ; build 111 Ko gzip ; audit OFF ✓
Points ouverts : rendu img non couvert en Vitest ; imageUrl conservée si le code est modifié
Recommandation : lancer le tester
```
Décision : OK. Le cas de l'`imageUrl` conservée est confié au tester.

**16. tester, S6-3.**
```
Statut : KO
Fichiers : e2e/hors-ligne.e2e.ts (3 cas ajoutés), e2e/scan.e2e.ts (mock de l'hôte image)
Tests : typecheck vert · test 341/341 · lint vert · e2e rouge 35/36
Points ouverts : la photo d'un autre produit est associée si le code-barres est modifié après la recherche (hors-ligne.e2e.ts:281)
Recommandation : corriger AddItemForm.tsx
```
Décision : le défaut est envoyé à dev-typescript (boucle 1 sur 2 de S6-2), sans solution imposée.

**17. dev-typescript, correction (boucle 1).**
```
Statut : OK
Fichiers : src/ui/barcodeLookup.ts, src/ui/components/AddItemForm.tsx, src/ui/itemPhoto.test.ts
Tests : typecheck · test · lint → vert, 344/344
Points ouverts : le nom prérempli reste si seul le code change (choix produit)
Recommandation : relancer le tester
```
Décision : relance. Les vérifications des interdits, que le developer n'avait pas lancées, sont confiées au tester.

**18. tester, relance.**
```
Statut : OK
Fichiers : aucun
Tests : typecheck · test · lint · e2e → vert, 344/344, vert, 36/36 ; interdits tous respectés, audit OFF ✓
Points ouverts : aucun
Recommandation : passer à l'audit
```
Décision : tout est vert. L'audit et la revue du designer sont lancés en parallèle.

**19. designer, revue de conformité (lecture seule).**
```
Statut : OK
Fichiers : lus uniquement (StatusBanners, App, useOnline, runUpdate, useItemPhoto, tokens.css, ProductCard, ProductPhoto, vite.config.ts, icônes, specs)
Tests : contrastes recalculés conformes (6,47 / 7,31 / 3,72) ; 360 px conforme par lecture du CSS ; maskable dans la zone sûre (160 px pour 204,8 px)
Points ouverts : alt="" contre alt=nom (spec §2.3) ; focus après « Saisir à la main » ; régions status imbriquées (NVDA) ; « Plus tard » désactivé sans style ; revue humaine des maquettes
Recommandation : valider ; trancher l'alt ; confirmer le focus
```
Décision : OK, sans écart bloquant. Les points mineurs vont en §6. La revue humaine des maquettes a déjà eu lieu (relais 8).

**20. security-reviewer, audit (lecture seule).**
```
Statut : OK
Fichiers : aucun (lecture seule) ; périmètre PWA + S6 complet
Tests : vérifications de CLAUDE.md refaites → conformes
Points ouverts : 3 constats bas (redirections suivies par fetch ; 1 Mo vérifié après la lecture complète ; ADR service worker manquant) ; npm audit non lancé
Recommandation : npm audit ; traiter les constats bas au besoin ; ADR service worker par architect
```
Décision : OK. Les constats bas vont au rapport, pas dans la boucle de correction.

**21. refactorer.**
```
Statut : OK
Fichiers : src/data/imageResizer.ts, src/ui/StatusBanners.tsx
Tests : avant : vert, 344/344, vert ; après : vert, 344/344, vert, e2e 36/36
Points ouverts : aucun
Recommandation : relire le diff
```
Décision : du code a changé, donc dernière passe de tester.

**22. tester, non-régression finale.**
```
Statut : OK
Fichiers : aucun
Tests : typecheck vert · test vert 344/344 · lint vert · e2e vert 36/36 ; interdits tous respectés ; audit OFF ✓
Points ouverts : aucun
Recommandation : rien d'autre côté tests
```
Décision : feature OK.

## 5. Fichiers modifiés

**Design**

- `prompt-stitch.md`
- `docs/design/spec-bannieres-pwa.md` (créé)

**Configuration**

- `vite.config.ts`
- `tsconfig.app.json`
- `package.json`
- `package-lock.json`

**Assets**

- `public/favicon.svg`
- `public/pwa-192x192.png` (créé)
- `public/pwa-512x512.png` (créé)
- `public/maskable-512x512.png` (créé)
- `scripts/generate-icons.mjs` (créé)

**`src/ui`**

- `main.tsx`
- `App.tsx`
- `tokens.test.ts`
- `ServiceWorkerProvider.tsx` (créé)
- `updateContext.ts` (créé)
- `useOnline.ts` (créé)
- `runUpdate.ts` (créé)
- `StatusBanners.tsx` (créé)
- `StatusBanners.css` (créé)
- `StatusBanners.test.tsx` (créé)
- `barcodeLookup.ts`
- `components/AddItemForm.tsx`
- `components/AddItemForm.test.tsx`
- `itemPhoto.ts` (créé)
- `itemPhoto.test.ts` (créé)
- `useItemPhoto.ts` (créé)
- `networkInformation.d.ts` (créé)

**`src/data`**

- `photos.ts` (créé)
- `photos.test.ts` (créé)
- `imageResizer.ts` (créé)
- `openFoodFacts.ts`
- `db.ts` (`version(2)`)
- `stockRepository.ts`
- `repositories.ts`
- `repositories.test.ts`

**Tests e2e**

- `e2e/hors-ligne.e2e.ts` (créé)
- `e2e/scan.e2e.ts`

## 6. Points ouverts

**Constats d'audit de gravité basse**

1. `src/data/openFoodFacts.ts:104-108` (et l.80) : `fetch` suit les redirections. Une redirection depuis `images.openfoodfacts.org` ne serait pas contrôlée. Piste : `redirect: 'error'`, ou un contrôle de `res.url`.
2. `src/data/openFoodFacts.ts:115` : sans `Content-Length` fiable, la limite de 1 Mo n'est vérifiée qu'après la lecture complète. Piste : lecture par flux, avec abandon au-delà de la limite.
3. Il n'existe toujours pas d'ADR « Service worker » (ADR-0006 §9, `docs/architecture.md` H6). La configuration actuelle n'est tracée que par ce rapport. Piste : un ADR au statut « Proposé », rédigé par `architect`.

**Écarts de design restants (mineurs)**

4. `alt=""` pour la photo, comme le prévoit l'ADR-0006 §7, alors que la spec carte produit §2.3 et son cas 11 prévoient `alt = nom`. **C'est à l'humain de trancher.** La recommandation du designer est d'aligner la spec sur l'ADR ; le designer mettra ensuite la spec à jour.
5. Le focus du formulaire après « Saisir à la main » (`src/ui/App.tsx:167`) est à confirmer, ou à couvrir par un test.
6. Deux régions `status` imbriquées : axe ne relève aucune violation, mais il faut vérifier une fois avec NVDA que l'annonce n'est pas doublée.
7. « Plus tard » désactivé pendant la mise à jour n'a pas de style qui le distingue.
8. `useItemPhoto` révoque l'ancienne URL `blob:` avant que la nouvelle soit prête, d'où un repli bref possible. Cas peu probable.

**Questions et travail restant**

9. La mention de licence CC BY-SA des images Open Food Facts est **due**. Elle a été reportée par l'humain et reste une dette de conformité.
10. La transaction de sortie du stock (consommé, jeté) n'existe pas dans `src/data`. `purgePhoto` est prête, mais personne ne l'appelle encore. Il faudra la brancher quand la sortie sera écrite.
11. Si l'utilisateur change seulement le code-barres après une recherche, le nom prérempli du premier produit reste dans le champ. C'est un choix produit.
12. Le précache contient un doublon de `manifest.webmanifest`, de même révision, donc sans téléchargement supplémentaire. Sa suppression est facultative.
13. `npm audit` n'a pas été lancé sur les quelque 320 paquets `workbox-*`. `package-lock.json` est à relire avant le commit.
14. `scripts/generate-icons.mjs` est un nouvel outil hors de `src/`. Son emplacement est à confirmer par l'équipe.
15. L'icône reste l'éclair de Vite recoloré. Une icône métier viendra plus tard (décision humaine).
16. L'e2e de mise à jour simule la nouvelle version par `sw.js?version=suivante`. Les états « Mise à jour… » et échec ne sont couverts qu'en Vitest.
17. `theme_color` et `background_color` sont recopiés de `tokens.css`. Un test de non-dérive est facultatif.

## 7. Prochaine action

1. Relire le diff, en particulier `package-lock.json`, puis lancer `npm audit`, avant de commiter (Git reste géré par l'équipe).
2. Trancher l'`alt` de la photo (point 4).
3. Planifier les points de conformité suivants :
   - la mention CC BY-SA (point 9) ;
   - l'ADR « Service worker » par `architect` (point 3) ;
   - les deux durcissements bas d'`openFoodFacts.ts` (points 1 et 2).
