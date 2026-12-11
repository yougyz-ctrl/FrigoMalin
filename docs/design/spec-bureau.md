# Spécification : mise en page bureau (Inventaire, Ajout) et charte sur bureau

Destinataire : `dev-typescript`. Statut : spécification validée par l'humain le 11/12/2026, sauf la section 9 (vignette D29), à valider. Aucun nouveau jeton, aucune dépendance, aucune police ni icône distante. Le mobile à 360 px ne change pas, à une exception près : la vignette de la section 9, si l'humain confirme qu'elle s'affiche aussi sur mobile.

## Décisions de l'humain (11/12/2026)

| Point | Décision |
|---|---|
| D15 : titre de formulaire | On garde 20 px (valeur du code). Écart accepté, aucun jeton `--font-size-2xl`. |
| D16 : boutons | On garde 15 px, graisse 500 (« Ajouter » : 600). Écart accepté, aucun nouveau jeton. |
| Scan sur bureau | On garde le comportement actuel : le viseur remplace les champs, comme sur mobile. Seule la disposition change ; le critère M1 n'est pas modifié. |
| Panneau de détail de l'Inventaire | Hors périmètre. Point ouvert pour le lot « modifier » (M3). |
| D29 : vignette 72 px dans l'ajout | AJOUTÉE à ce lot. Spécifiée en section 9 (à valider). |

Références Stitch (projet `2547203423595307700`, design system `assets/1199534880882043575`) :
- Inventaire web : `b28ea758d332478d8be92bbcff3d8a2b` « Deux bandeaux » ;
- Ajout web : `b18be01f53994e35910af221c096c216` « Bureau 1280 px ».

Limite de la revue : `get_screen` ne rend que des liens de téléchargement (capture et HTML), que je ne peux ni voir ni lire. La mise en page ci-dessous découle du prompt web validé (`prompt-stitch.md`, tableau « Mise en page web »), des titres des écrans et du design system. L'humain doit confirmer visuellement les proportions des colonnes (§4) dans Stitch.

Hors périmètre de cette spec : barre latérale, écrans À consommer et Bilan (routeur, décision de l'architecte), panneau de détail de l'Inventaire (dépend du lot « modifier », M3).

## 1. Revue de charte : Stitch contre le code

Classes : C = à corriger dans le code, A = accepté, D = à décider par l'humain. Les hex Stitch viennent du design system (`manifestJson`) et du texte `designMd`, qui ne concordent pas toujours.

| # | Jeton / propriété | Stitch | Code | Fichier:ligne | Classe |
|---|---|---|---|---|---|
| 1 | Fond de page | `background` #f9faf8 (mais `designMd` et `neutral` : #f7f8f6) | #f7f8f6 | tokens.css:11 | A : Stitch se contredit, le code suit le texte du design system |
| 2 | Texte | `on-surface` #191c1b (`designMd` : #1a1c1a) | #1a1c1a | tokens.css:13 | A |
| 3 | Texte secondaire | `on-surface-variant` #3f4943 (`designMd` : #4a5049) | #4a5049 (7,7:1 sur le fond) | tokens.css:14 | A |
| 4 | Couleur principale | `primary` #005235 ; `primary-container` et graine #1b6b4a ; `designMd` : « vert sapin #1B6B4A en couleur principale » | #1b6b4a (blanc dessus 6,46:1) | tokens.css:15 | A |
| 5 | Survol principal, `--color-focus` | pas d'équivalent | #145a3e, #1b6b4a (6,04:1 sur le fond) | tokens.css:16, 21 | A |
| 6 | Fond doux | `secondary-container` #c8e7d3 ; fond du statut OK #e6f4ec | #e6f4ec | tokens.css:18 | A : identique au fond du badge OK |
| 7 | Bordure de champ | `outline` #6f7a72 (4,46:1) | #767c7a (4,25:1) | tokens.css:19 | A : les deux dépassent 3:1 |
| 8 | Séparateur | `outline-variant` #bfc9c0 ; `designMd` : contour vignette #E1E4E0 | #e1e4e0 | tokens.css:20 | A : décoratif |
| 9 | Rouge d'erreur | `error` #ba1a1a | jamais utilisé pour les erreurs | AddItemForm.css:81-89 | A : règle « erreurs neutres » |
| 10 | Couleurs de statut (5 paires) | table `designMd` | identiques, 5 sur 5 | tokens.css:25-34 | A : conforme |
| 11 | Rayons | DEFAULT 8, md 12, full 9999 (sm 4 et lg 16 non utilisés) | sm 8, md 12, pill 999 | tokens.css:47-49 | A |
| 12 | Espacements | xs 4, sm 8, md 16, lg 24, xl 32 ; gutter et margin 16 | 4, 8, 16, 24, 32 et 12 en plus | tokens.css:41-46 | A |
| 13 | Police | Inter | police système | tokens.css:61 | A : écart déjà accepté |
| 14 | Titre d'écran | headline-lg 28/36, 600 | 28 px, interligne 1,25 (35 px), 600 | index.css:25-29, tokens.css:67 | A |
| 15 | Titre de formulaire et de dialogue | headline-md 22/28 sur bureau, headline-sm 18/24 | 20 px, 600 | tokens.css:66, AddItemForm.css:36-40, App.css:90-94 | A (décidé le 11/12/2026) : on garde 20 px |
| 16 | Boutons | label-lg 14/600 | 15 px, graisse 500 (« Ajouter » : 600) | tokens.css:64, AddItemForm.css:114-115, ProductCard.css:121-122, StatusBanners.css:78-80 | A (décidé le 11/12/2026) : on garde 15 px/500 |
| 17 | Corps, nom, méta, badge, libellé | body-lg 16/24 ; nom 16 gras ; méta 14 ; badge 12/600 ; label 14/600 | 16 px/1,45 ; nom 16/600 ; méta 14 ; badge 12/600 ; label 14/600 | index.css:8-14, ProductCard.css:33-40, 67-76, StatusBadge.css:7-8 | A |
| 18 | Largeur de contenu | 1120 px maximum (prompt web) | `max-width` 1120 px sur `.app`, bordures incluses : contenu de 1056 px (mesuré : x 112 à 1168 à 1280) | App.css:2, tokens.css:55 | C |
| 19 | Largeur du formulaire d'ajout | colonnes lisibles | un seul champ de 1022 px de large, boutons étirés | App.css:70-72, AddItemForm.css:2-10, 108 | C |
| 20 | Grille de l'Inventaire | grille de cartes sur 2 colonnes | 1 colonne, cartes de 1056 px | App.css:17-23 | C |
| 21 | Gouttière | `gutter` 16 px | 12 px | App.css:19 | C à partir de 768 px ; A sur mobile |
| 22 | Marges de page | `margin` 16 px (mobile) | 16 px ; 32 px à partir de 768 px | App.css:4, 9 | A |
| 23 | Ombres | « très légères » | `--shadow-card` ; `--shadow-raised` pour « Ajouter » et le dialogue | tokens.css:75-76 | A |
| 24 | Survol des puces de filtre | pas de survol dessiné | aucun | LocationFilter.css:14-43 | C : sur bureau, le pointeur ne reçoit aucun retour |
| 25 | Survol de « ⋯ » et des actions de carte | non dessiné | fond `--color-bg` sur blanc, 1,07:1 : imperceptible | ProductCard.css:152-156 | C |
| 26 | Survol des boutons texte de bandeau, états désactivés | non dessiné | soulignement ; seulement `cursor` | StatusBanners.css:83-90, 100-103, AddItemForm.css:137-143 | A : le sens passe par le texte |
| 27 | Anneau de focus | non spécifié | 2 px #1b6b4a, décalage 2 px, global | tokens.css:77-78, 89-92 | A : conforme |
| 28 | Vignette 56 px, repli par emplacement | 56 px, 8 px de rayon, contour #E1E4E0 | identique | ProductPhoto.css:7-20 | A |
| 29 | Vignette 72 px dans l'écran d'ajout | présente dans Stitch | taille `md` existe, mais le formulaire n'affiche aucune vignette | AddItemForm.tsx (aucun `ProductPhoto`) | Décidé le 11/12/2026 : ajoutée à ce lot, voir §9 |
| 30 | Icônes | Material Symbols | SVG en ligne | App.tsx:46 | A : écart déjà accepté |

## 2. Points d'arrêt, largeur et marges

Requêtes `@media (min-width: …)` en pixels littéraux (une variable CSS ne s'utilise pas dans une requête, comme `App.css:7`).

| Plage | Page | Grille Inventaire | Formulaire d'ajout |
|---|---|---|---|
| moins de 768 px (360 px de référence) | inchangée : marge 16 px (`--space-4`) | 1 colonne, écart 12 px | inchangé |
| 768 px à 1023 px | marge 32 px (`--space-8`), inchangée | 2 colonnes, écart 16 px | 1 colonne, largeur bornée (§4) |
| 1024 px et plus | marge 32 px ; contenu centré, 1120 px maximum | 2 colonnes, écart 16 px | 2 colonnes (§4) |

Largeur de contenu (correction C18) : `.app { max-width: calc(var(--page-max) + 2 * var(--space-8)); }` à partir de 768 px, pour que le contenu fasse 1120 px. À 1280 px : marge extérieure 48 px, puis 32 px de rembourrage, contenu de x 80 à 1200. À 1024 px : contenu fluide de 960 px. Sous 768 px, `max-width` est sans effet (la fenêtre est plus étroite). `--page-max` ne change pas.

## 3. Inventaire bureau

Ordre du DOM inchangé : bandeaux, en-tête, formulaire d'ajout (s'il est ouvert), filtre, liste. Le formulaire reste un panneau déroulant sous l'en-tête (pas de routeur) : il pousse la liste vers le bas.

- **Bandeaux** (réf. « Deux bandeaux ») : dans la colonne de contenu, pleine largeur, empilés avec l'écart de 8 px existant, au-dessus de l'en-tête, dans le flux, ni `fixed` ni `sticky`. Aucun changement de `StatusBanners.css`. Le texte long reste lisible grâce à `overflow-wrap: anywhere` ; les actions restent sous le texte.
- **En-tête** : inchangé (`.app__header`, titre à gauche, « Ajouter » à droite, `justify-content: space-between`).
- **Filtre** : inchangé (4 puces sur une ligne, `LocationFilter.css`). Ajouter le survol (C24, §5).
- **Grille** : à partir de 768 px, `.inventory__list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }`. `minmax(0, 1fr)` empêche un nom long d'élargir la page. Le flux reste en ligne (jamais `grid-auto-flow: column`, jamais maçonnerie) : l'ordre visuel, l'ordre de lecture et l'ordre de tabulation restent l'ordre d'urgence du domaine (gauche puis droite, ligne par ligne). Les cartes d'une même ligne ont la même hauteur (comportement natif de la grille).
- **Carte** : inchangée (`ProductCard.css`). À 2 colonnes, une carte fait environ 520 px de large : vignette 56 px, nom, « ⋯ », méta et badge y tiennent sans changement.
- **Messages vide et erreur** : inchangés, centrés dans la colonne de contenu (`.inventory__message`). Ils ne s'étendent pas sur la grille (ce ne sont pas des éléments de liste).
- **Panneau de détail** (prompt web) : non dessiné, voir l'en-tête.

## 4. Ajout bureau (d'après b18be01f)

Le formulaire est le composant `AddItemForm` ; la feuille `AddItemForm.css` porte les changements. Il faut deux regroupements dans `AddItemForm.tsx` (balises `<div>` sans rôle ni nom, sans changer l'ordre des éléments) :

- `add-item-form__scan-zone` : le bouton « Scanner » (s'il est affiché) et le champ « Code-barres » avec « Rechercher » ;
- `add-item-form__details` : « Nom », « Quantité » et « Unité », « Emplacement », « Date limite », « Type de date », le message d'échec d'enregistrement, puis les actions.

L'en-tête (`add-item-form__header`) et l'`<output>` de statut ne bougent pas. L'ordre du DOM (en-tête, zone de scan, détails) est l'ordre de lecture et de focus actuel.

| Plage | Mise en page du formulaire |
|---|---|
| moins de 768 px | inchangée |
| 768 px à 1023 px | 1 colonne, `max-width: 40rem` (comme `confirm-dialog`, `28rem`, qui borne déjà une largeur en rem), aligné à gauche |
| 1024 px et plus | `grid-template-columns: minmax(0, 5fr) minmax(0, 7fr)`, `column-gap: var(--space-6)` ; l'en-tête occupe les deux colonnes (`grid-column: 1 / -1`) ; zone de scan à gauche, détails à droite. Formulaire sur toute la largeur de contenu, rembourrage `--space-6` |

Pendant un scan (`scanning` : le viseur `ScanViewfinder` remplace les champs, comportement actuel) : le formulaire reste à 1 colonne et `max-width: 40rem`, quelle que soit la largeur. Dans Stitch, le viseur est à gauche et le formulaire reste visible à droite ; ce n'est pas le comportement actuel. Décision de l'humain (11/12/2026) : on garde ce comportement, car garder les champs affichés pendant le scan changerait le parcours M1 (échecs vers le formulaire manuel). Posez `data-scanning="true"` sur le `<form>` pour que le CSS reste sélecteur d'attribut, sans classe supplémentaire.

Boutons d'action (C19) : à partir de 768 px, `.add-item-form__actions { justify-content: flex-start; }` et `.add-item-form__submit, .add-item-form__cancel { flex: 0 0 auto; min-width: 10rem; }`, au lieu de moitiés étirées. Ordre inchangé : Enregistrer puis Annuler.

Place par rapport à la liste : le formulaire se déplie au-dessus du filtre et de la grille, comme aujourd'hui. Il n'y a pas de colonne « liste | formulaire » (la liste n'est pas utile pendant la saisie, et une colonne fixe ferait 3 zones à 1024 px). À l'enregistrement ou à « Annuler », le formulaire se referme et le focus revient sur « Ajouter » (`closeForm`, inchangé).

Échecs M1 : les trois cas (produit inconnu, caméra refusée, hors ligne) mènent déjà au formulaire manuel ; la mise en page n'y change rien.

## 5. Corrections de charte retenues

Aucun nouveau jeton : tout vient de `tokens.css`.

| # | Correction | Fichier | Contraste |
|---|---|---|---|
| C18 | `.app` : largeur de contenu 1120 px (§2) | App.css | n/a |
| C19, C20, C21 | formulaire borné, boutons à largeur de contenu, grille 2 colonnes, écart `--space-4` à partir de 768 px (§3, §4) | App.css, AddItemForm.css | n/a |
| C24 | Survol des puces non sélectionnées : `.location-filter__chip:hover { background: var(--color-primary-soft); }` dans `@media (hover: hover) and (pointer: fine)`, la puce sélectionnée gardant son fond | LocationFilter.css | `--color-text` sur `--color-primary-soft` : 15,1:1 |
| C25 | Survol de « ⋯ » et des actions de la carte : `background: var(--color-primary-soft)` à la place de `--color-bg` | ProductCard.css:152-156 | `--color-text` sur `--color-primary-soft` : 15,1:1 ; la carte reste identifiable aussi au focus (anneau) |

Contrastes calculés (formule WCAG 2.x) : #1a1c1a (L 0,011) sur #e6f4ec (L 0,876) = 15,1:1 ; #1b6b4a sur #f7f8f6 (anneau de focus) = 6,04:1 ; #767c7a sur #ffffff = 4,25:1 ; #6f7a72 sur #ffffff = 4,46:1 ; #005235 sur #ffffff = 9,30:1. Les 5 paires de statut sont vérifiées par `tokens.test.ts` et ne changent pas.

## 6. Accessibilité

- WCAG AA : aucune couleur nouvelle ; le survol n'est jamais le seul indice (il double l'anneau de focus et le texte).
- Ordre de lecture, de focus et de tabulation : celui du DOM, inchangé. Les deux `<div>` de §4 n'ont ni rôle ni nom. Aucun `order` CSS, aucun `grid-row` explicite qui réordonne les éléments. Les colonnes de la grille suivent l'ordre d'urgence.
- Cibles d'au moins 48 px (`--tap-min`) : inchangées ; le « Rechercher » et « Scanner » gardent leur hauteur.
- Aucun défilement horizontal : `minmax(0, …)` partout, `overflow-wrap: anywhere` conservé. À 768 px (juste au-dessus du seuil) et à 1024 px, deux cartes ou deux colonnes de formulaire ne dépassent pas.
- Statut jamais porté par la couleur seule : `StatusBadge` inchangé (icône, libellé). Une DDM dépassée reste « Encore bon, à vérifier », jamais rouge.
- Zoom 200 % à 1280 px : la page passe sous 768 px et revient à 1 colonne, sans perte de contenu.
- Focus visible : l'anneau global ne change pas ; ne jamais ajouter `outline: none`.

## 7. Cas e2e à 1280 × 800 (Playwright, `e2e/`)

À ajouter à `parcours-critiques.e2e.ts` ou dans un fichier `bureau.e2e.ts`, avec `test.use({ viewport: { width: 1280, height: 800 } })` ; les aides sont dans `e2e/support.ts` (`seed`, `cards`, `expectNoAxeViolations`, `expectNoHorizontalScroll`, `expectTapTargets`).

1. Inventaire avec 4 aliments : 2 colonnes (les boîtes des deux premières cartes ont la même ordonnée, la troisième est dessous) ; le contenu fait 1120 px (±1) et est centré ; ordre de lecture = ordre d'urgence (`cards(page)` : noms attendus dans l'ordre).
2. Aucun défilement horizontal (`expectNoHorizontalScroll`), et aucune violation axe (`expectNoAxeViolations`), liste et formulaire ouverts.
3. Ouvrir « Ajouter » : le formulaire est en 2 colonnes (le champ « Code-barres » est à gauche du champ « Nom »), le titre « Ajouter un aliment » occupe toute la largeur ; l'ordre de Tab suit : Scanner (si présent), Code-barres, Rechercher, Nom, Quantité, Unité, Emplacement, Date limite, Type de date, Enregistrer, Annuler.
4. Pendant un scan simulé (`installFakeCamera`) : le formulaire fait au plus 40 rem (640 px), à 1 colonne.
5. Cibles : « Ajouter », puces, « Rechercher », « Enregistrer », « Annuler », « ⋯ » mesurent au moins 48 px (`expectTapTargets`).
6. Bandeaux « Hors ligne » et « Nouvelle version » : empilés au-dessus du titre, de la largeur de contenu, texte non coupé.
7. États vide et erreur : le message est centré dans la colonne de contenu, non étiré en grille.
8. Même cas que 1 à 360 × 740 : 1 colonne, aucun défilement horizontal (non-régression du mobile).
9. Survol (`page.hover` sur une puce non sélectionnée) : fond `--color-primary-soft` ; la puce garde son libellé lisible.

Un test unitaire n'est pas utile pour les corrections de CSS ; seul `tokens.test.ts` reste inchangé (aucun jeton ajouté).

## 9. Vignette d'aperçu dans le formulaire d'Ajout (D29) : À VALIDER

### 9.1 Où elle apparaît

Sur bureau (768 px et plus) ; et aussi sur mobile si l'humain le confirme. La maquette mobile validée la prévoit déjà (`spec-tokens-et-carte-produit.md` §2.3 : `ProductPhoto` « sert dans `ProductCard` (56 px) et dans la carte du produit reconnu de l'écran Ajout (72 px) », taille `md`). Recommandation : un seul rendu pour toutes les largeurs, sinon le composant aurait une branche de plus à tester. Sous 768 px, c'est le seul changement visible du mobile : à confirmer. Elle ne s'affiche pas pendant le scan (`data-scanning="true"` : les champs sont remplacés par le viseur).

### 9.2 Source de l'aperçu : repli local uniquement

Constat dans le code : `AddItemForm` garde seulement l'URL Open Food Facts (`found`, `lookupImageUrl`) et la transmet à `onSubmit(item, imageUrl)`. `App.handleAdd` enregistre l'aliment, puis `startPhotoImport` télécharge l'image en arrière-plan (ADR-0006 §2). Au moment de la saisie, aucune photo n'existe donc en base, ni en `blob:`.

Solution conforme retenue : `ProductPhoto size="md"` SANS `src`, donc la vignette de repli (icône SVG en ligne selon l'emplacement), avec `location` égal à la valeur courante du champ « Emplacement » (l'icône change quand on change d'emplacement). Aucune requête réseau, aucune `<img>`, donc la règle « aucune `<img>` distante » est respectée.

Ce qu'il ne faut PAS faire : passer l'URL Open Food Facts (`images.openfoodfacts.org`) en `src`. Ce serait une `<img>` distante, interdite par `.claude/rules/ui.md` et l'ADR-0006.

Décision humaine requise, si on veut la vraie photo en aperçu avant l'enregistrement : il faudrait télécharger l'image dès la recherche du code-barres (en `blob:`, via `src/data`), au lieu de l'attendre après « Enregistrer ». Cela change le flux réseau de l'ADR-0006 (§2 : import en arrière-plan, après l'ajout, sans bloquer) : un second `GET` par recherche, une image téléchargée même si l'aliment n'est jamais enregistré (forfait de Léa, `saveData`, point ouvert 4 de l'ADR), un blob à stocker puis à réutiliser pour éviter le double téléchargement. C'est un nouvel ADR au statut « Proposé », avec l'avis de l'agent `architect`. Cette spec ne le propose pas. Tant qu'il n'est pas décidé, l'aperçu est le repli.

### 9.3 Taille et place

- Taille : `--thumb-size-md` (72 px), rayon `--thumb-radius` (8 px). Icône de 32 px, déjà gérée par `ProductPhoto`.
- Place : à gauche du champ « Nom », sur la même ligne, en haut de `add-item-form__details` (conteneur `flex`, `align-items: flex-start`, `gap: var(--space-4)`, le champ « Nom » en `flex: 1 1 0; min-width: 0`). La vignette est décorative et `aria-hidden` : l'ordre de lecture et de tabulation reste celui du DOM, sans `order` CSS. Dans le DOM, la vignette précède le champ « Nom ».
- 1024 px et plus : dans la colonne de droite (7fr, environ 640 px), le champ « Nom » fait environ 552 px.
- 768 px à 1023 px : dans la colonne unique de 40 rem (640 px), le champ « Nom » fait environ 552 px ; la vignette est alignée à gauche.
- 360 px (si confirmée sur mobile) : contenu d'environ 328 px, moins le rembourrage du formulaire ; la vignette de 72 px et l'écart de 16 px laissent le champ « Nom » avec environ 200 px : à vérifier par `expectNoHorizontalScroll`. Si le champ devient trop étroit, la vignette passe au-dessus du champ (`flex-wrap`), sans changer le DOM.

### 9.4 Jetons à réutiliser (aucun nouveau jeton)

`--thumb-size-md`, `--thumb-radius`, `--color-thumb-fallback-bg` (#EEF0F2), `--color-thumb-fallback-fg` (#4A5560), `--space-4`. Contraste de l'icône sur le fond : 6,66:1 (seuil 3:1 pour un objet graphique, déjà vérifié dans `spec-tokens-et-carte-produit.md` §2.3 et par `tokens.test.ts`). Le fond de la vignette (#EEF0F2) sur le fond du formulaire blanc fait 1,14:1 : décoratif, non requis, car l'icône porte le sens et un contour `--color-divider` (déjà dans `ProductPhoto.css`) la détache.

### 9.5 Texte alternatif

La vignette est le repli : `aria-hidden="true"` sur le SVG, aucun texte alternatif lu. Pour la prop obligatoire `alt` de `ProductPhoto`, passer `""` (ADR-0006 §7 : le nom est déjà écrit à côté, ici dans le champ « Nom » voisin). Le commentaire de `ProductPhoto.tsx` (« le nom du produit quand la photo est seule à l'identifier (écran Ajout) ») vise une vraie photo sans nom écrit à côté, ce qui n'est pas le cas ici. Recommandation : `alt=""` dans le formulaire. Point encore ouvert pour une future vraie photo d'aperçu : `alt=""` (ADR) ou `alt=nom`. L'humain ou l'architecte tranche au moment de l'ADR de la §9.2.

### 9.6 Cas de test

Unitaire (`AddItemForm.test.tsx`, `renderToStaticMarkup`) :

1. Le formulaire contient une vignette `data-size="md"` avec `data-location` égal à l'emplacement par défaut, un `<svg aria-hidden="true">` et aucun `<img>`.
2. Après un produit trouvé avec une URL d'image : toujours aucun `<img>` (l'URL n'est pas affichée).

E2E à 1280 × 800, puis à 360 × 740 si la vignette est confirmée sur mobile :

3. Ouvrir « Ajouter » : une vignette de 72 × 72 px (±1) est à gauche du champ « Nom », même ligne ; elle n'est pas dans l'ordre de tabulation (Tab saute de « Rechercher » à « Nom »).
4. Changer « Emplacement » de Frigo à Congélateur : le `data-location` de la vignette passe à `congélateur`.
5. Recherche d'un code-barres connu (réponse Open Food Facts simulée) : aucune requête vers `images.openfoodfacts.org` avant l'enregistrement ; aucune `<img>` dans le formulaire. L'import part après « Enregistrer », comme aujourd'hui (non-régression de l'ADR-0006).
6. Pendant un scan simulé : la vignette est absente (viseur à la place des champs).
7. `expectNoAxeViolations` et `expectNoHorizontalScroll` avec le formulaire ouvert et la vignette ; « Enregistrer » à moins de 4 interactions (M1 inchangé).

## 8. Écarts restants par rapport à Stitch

| Écart | Raison |
|---|---|
| Barre latérale, À consommer, Bilan, panneau de détail | Hors périmètre (routeur, lot « modifier ») |
| Viseur et formulaire côte à côte pendant le scan (§4) | Décidé le 11/12/2026 : comportement actuel conservé (M1 inchangé) |
| Titre de formulaire à 20 px (headline-md 22) | Écart accepté le 11/12/2026 (D15) |
| Boutons à 15 px/500 (label-lg 14/600) | Écart accepté le 11/12/2026 (D16) |
| Vignette 72 px dans l'ajout | Ajoutée (D29), §9. Écart restant : pas d'aperçu de la vraie photo Open Food Facts avant l'enregistrement (§9.2) |
| Bouton « Changer la photo » de la maquette mobile | Hors de ce lot (ADR-0006 §6 : option, hors M1) |
| Police système et SVG en ligne | Écarts déjà acceptés |
| Fond #f7f8f6 et vert #1b6b4a | Stitch se contredit ; le code suit le texte du design system (A1, A4) |
| Formulaire déplié sous l'en-tête, non page séparée | Pas de routeur ; la page d'ajout Stitch est une maquette d'écran, pas un parcours |
