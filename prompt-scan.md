# Prompt : scan du code-barres et fiche produit préremplie (M1)

Implémente l'ajout d'un aliment par scan, avec repli sur la saisie manuelle. Charge d'abord le skill `openfoodfacts-api`, puis lis ces sources sans les recopier :
- ADR-0007, détection du code-barres ;
- ADR-0006 §1, requête Open Food Facts ;
- `docs/mvp.md` : critère M1 (4/4 cas d'échec) et exigences transverses §1 ;
- `.claude/rules/ui.md` ;
- le formulaire d'ajout existant, `src/ui/components/AddItemForm.tsx` (lab 5.1). Réutilise-le, ne le duplique pas.

Délègue le code de `src/` à l'agent `dev-typescript`, lot par lot, et vérifie chaque lot avant de passer au suivant. **Aucune nouvelle dépendance.**

## Hors périmètre de ce prompt

- Le téléchargement et le stockage de la photo (S6, ADR-0006 §2 à §5) : le client renvoie `imageUrl`, mais personne ne la télécharge encore.
- Le cache des produits scannés (S2).
- Le scan en rafale (C3).
- Tout repli par une bibliothèque de détection.

## Lots

**Lot 0 : filet anti-réseau et fixtures**
- `src/test-setup.ts` remplace `globalThis.fetch` par une fonction qui lève une erreur (« réseau interdit en test »). Déclare-le dans `test.setupFiles` de `vite.config.ts`.
- Copie les 4 fixtures du skill, à l'octet près, dans `src/data/fixtures/` et dans `e2e/fixtures/`.
- Preuve : `npm test` reste vert.

**Lot 1 : domaine, `src/domain/barcode.ts`**
- Fonction pure qui valide la clé de contrôle GTIN : EAN-13, EAN-8, UPC-A et UPC-E (l'UPC-E se vérifie après expansion en UPC-A). Elle rejette tout ce qui n'est pas uniquement des chiffres de la bonne longueur.
- Tests : un code valide et un code invalide par format, dont `3017620422003`, plus une chaîne vide et une chaîne avec une lettre.

**Lot 2 : client Open Food Facts, `src/data/openFoodFacts.ts`**
- Conforme aux §2 et §3 du skill : `fetch` injecté, délai de 5 s, `res.ok` contrôlé avant le corps, union `trouve` / `inconnu` / `indisponible`.
- Le client ne lève jamais d'exception.
- Tests avec un faux `fetch` qui renvoie des `new Response(...)` :
  - les 4 fixtures, chacune avec son statut HTTP réel ;
  - une réponse 503 ;
  - un JSON illisible ;
  - une `TypeError` (hors ligne) ;
  - un délai dépassé ;
  - une `image_front_small_url` hors du domaine `images.openfoodfacts.org`, qui doit être ignorée.
- Vérifie aussi que l'URL ne contient que `fields=`, et que `credentials` et `referrerPolicy` sont passés.

**Lot 3 : adaptateur de scan, `src/ui/scanner.ts`**
- Interface `Scanner` et `createNativeScanner` (ADR-0007 §2 à §5).
- Types minimaux de `BarcodeDetector` dans un `.d.ts` local, sans aucune assertion `as`.
- Le code n'est accepté que si sa clé GTIN est valide (lot 1).
- Le flux s'arrête en cas de détection, d'`abort` ou de passage en arrière-plan, et aussi en cas d'erreur. Le double montage de `StrictMode` doit être supporté.
- Tests (ADR-0007, critère de validation) :
  - non pris en charge, et `getUserMedia` jamais appelé ;
  - `NotAllowedError` ;
  - `NotFoundError` ;
  - code détecté ;
  - code dont la clé est invalide : ignoré, la détection continue ;
  - `stop()` appelé exactement une fois sur chaque piste.
- `main.tsx` crée l'adaptateur et l'injecte, comme l'horloge.

**Lot 4 : écran de scan et fiche préremplie**
- Bouton « Scanner » sur l'écran d'ajout. Il ouvre le viseur : `<video muted playsinline>`, une consigne en texte, et le bouton « Saisir à la main » toujours visible. Aucun délai n'est imposé.
- Code détecté, puis client Open Food Facts :
  - `trouve` : `AddItemForm` s'ouvre prérempli avec le nom et `barcode`, sans écran intermédiaire. L'utilisateur choisit l'emplacement, saisit la date et valide, en 4 interactions au plus après la détection.
  - `inconnu` ou `indisponible` : le formulaire manuel s'ouvre avec le code conservé, et un message clair dans une région `role="status"`.
- Autre issue du scan (non pris en charge, refusé, caméra indisponible) : formulaire manuel avec le message de l'ADR-0007 §7.
- Le formulaire manuel propose un champ code-barres (`inputmode="numeric"`) et un bouton « Rechercher ». Un code saisi et valide déclenche la même recherche et le même préremplissage que le scan. C'est le chemin principal sur iOS, sur Firefox, sur un PC sans caméra, et le seul testable sans caméra.
- Le nom vient d'un tiers : il est affiché en texte React uniquement, jamais en HTML.
- Utilise le skill `create-component` pour tout nouveau composant, et uniquement les jetons de `tokens.css`.

**Lot 5 : Playwright, `e2e/scan.e2e.ts`**
- À 360 × 740, `page.addInitScript` installe un faux `BarcodeDetector` et un faux `getUserMedia` (ADR-0007 §9).
- `page.route('**/*.openfoodfacts.org/**')` sert les fixtures de `e2e/fixtures/`. Toute requête non prévue vers ces domaines est abandonnée.
- Scénarios :
  1. Produit trouvé : l'aliment apparaît sur l'accueil en 4 interactions au plus après la détection.
  2. Les 4 cas d'échec mènent au formulaire manuel : produit inconnu, caméra refusée, `BarcodeDetector` absent, réseau coupé (`setOffline(true)`).
  3. 0 piste caméra active après avoir quitté l'écran.
  4. 0 violation axe et 0 px de défilement horizontal.

## C'est terminé quand

- `npm run typecheck`, `npm test`, `npm run lint` et `npm run test:e2e` passent.
- `node .claude/skills/openfoodfacts-api/scripts/audit.mjs` sort en `✓`.
- Les vérifications de `CLAUDE.md` passent : `fetch(`, `getUserMedia` et `BarcodeDetector` confinés, aucun chemin `/…` écrit en dur.
- Aucun test n'appelle le réseau : le filet du lot 0 le garantit, et l'audit le vérifie.
- **Vérification manuelle sans caméra** (par l'humain, sur Chrome PC, `npm run dev`) : c'est la seule qui interroge le vrai Open Food Facts.
  - Taper `3017620422003`, puis « Rechercher » : la fiche est préremplie avec « Nutella ».
  - Taper `4006381333931` : « Pommes Würzsalz », par repli sur le nom non français.
  - Taper `3760000000017` : message « produit inconnu », et formulaire manuel avec le code conservé.
  - DevTools, onglet Network, réglage « Offline », puis `3017620422003` : formulaire manuel avec le code conservé, sans plantage.
  - Taper `3017620422004` (mauvaise clé) : refusé avant toute requête.
- **Vérification manuelle avec caméra** (plus tard, par l'humain, sur Chrome Android) : un produit réel est scanné, et son nom préremplit la fiche. `getUserMedia` exige HTTPS : teste sur le build déployé, pas sur `npm run dev --host` en HTTP. Sur Safari iOS, le formulaire manuel s'ouvre directement, sans demande d'autorisation de la caméra.

Rends un résumé par lot : fichiers créés, tests ajoutés et résultats des commandes. Signale tout écart avec les ADR plutôt que de le contourner.
