# Spécification : bandeaux PWA et icônes (M5, S5)

Destinataire : `dev-typescript`. Statut : validée par l'humain le 11/12/2026 (maquettes Stitch générées, revue visuelle humaine faite ; voir §7). Source visuelle : prompt validé le 11/12/2026 (`prompt-stitch.md`, étape 4). Aucun nouveau jeton, aucune dépendance, aucune police ni icône distante.

Décisions humaines reprises : « Hors ligne » non fermable avec le lien « Saisir à la main » ; « Nouvelle version » fermable avec les états « Mise à jour… » et échec ; bandeaux en haut, dans le flux ; icône = l'éclair de `public/favicon.svg`, blanc sur #1B6B4A.

## 1. Jetons (tous existants dans `src/ui/tokens.css`, aucun ajout)

| Usage | Jeton | Valeur |
|---|---|---|
| Fond bandeau Hors ligne | `--status-nodate-bg` | #eef0f2 |
| Icône Hors ligne | `--status-nodate-fg` | #4a5560 |
| Bordure Hors ligne | `--color-border` | #767c7a |
| Fond bandeau Mise à jour | `--color-primary-soft` | #e6f4ec |
| Bordure et icône Mise à jour, texte « Plus tard » et « Saisir à la main » | `--color-primary` | #1b6b4a |
| Titres | `--color-text` | #1a1c1a |
| Textes | `--color-text-muted` | #4a5049 |
| Bouton principal : texte | `--color-on-primary` | #ffffff |
| Survol bouton principal | `--color-primary-hover` | #145a3e |
| Focus | `--color-focus`, `--focus-ring-width`, `--focus-ring-offset` | #1b6b4a, 2px, 2px |
| Rayon | `--radius-md` | 12px |
| Cible tactile | `--tap-min` | 48px |
| Icône | `--icon-md` | 24px |
| Typographie | `--font-sans`, `--font-size-md` (titre, `--font-weight-bold`), `--font-size-xs` (texte) | police système |
| Padding | 12px 16px, écart entre bandeaux 8px : valeurs littérales dans la feuille du composant, comme les autres composants |  |

Bouton « Mettre à jour » désactivé (état D) : fond `--color-primary` conservé, `opacity` non utilisée (elle ferait chuter le contraste) ; le sens est porté par le texte « Mise à jour… » et `aria-disabled`/`disabled`. Voir §3.

## 2. Contrastes calculés (formule WCAG 2.x, luminance relative, arrondi à 2 décimales)

Luminances : blanc 1,0000 ; #F7F8F6 0,9357 ; #EEF0F2 0,8690 ; #E6F4EC 0,8758 ; #1B6B4A 0,1124 ; #1A1C1A 0,0112 ; #4A5049 0,0767 ; #4A5560 0,0880 ; #767C7A 0,1968.

| Paire | Rapport | Seuil | Verdict |
|---|---|---|---|
| Titre #1A1C1A sur #EEF0F2 | 15,01:1 | 4,5 | OK |
| Texte #4A5049 sur #EEF0F2 | 7,25:1 | 4,5 | OK |
| Icône #4A5560 sur #EEF0F2 | 6,66:1 | 3 | OK |
| Lien « Saisir à la main » #1B6B4A sur #EEF0F2 | 5,66:1 | 4,5 | OK |
| Bordure #767C7A sur page #F7F8F6 | 3,99:1 | 3 | OK |
| Bordure #767C7A sur #EEF0F2 | 3,72:1 | 3 | OK |
| Titre #1A1C1A sur #E6F4EC | 15,12:1 | 4,5 | OK |
| Texte #4A5049 sur #E6F4EC | 7,31:1 | 4,5 | OK |
| Icône et « Plus tard » #1B6B4A sur #E6F4EC | 5,70:1 | 4,5 | OK |
| Bordure #1B6B4A sur page #F7F8F6 | 6,07:1 | 3 | OK |
| « Mettre à jour » #FFFFFF sur #1B6B4A | 6,47:1 | 4,5 | OK |
| Silhouette d'icône #FFFFFF sur #1B6B4A | 6,47:1 | 3 | OK |
| Anneau de focus #1B6B4A sur #F7F8F6 / #EEF0F2 / #E6F4EC | 6,07 / 5,66 / 5,70:1 | 3 | OK |

Ces valeurs sont des calculs manuels : `tokens.test.ts` doit les confirmer (≥ 4,5 texte, ≥ 3 interface) ; en cas d'écart d'arrondi, le test fait foi.

## 3. Composants

Fichier suggéré : `src/ui/StatusBanners.tsx` (+ styles dans la feuille existante, classes BEM `banner`). Pas de bibliothèque. Icônes : SVG en ligne, `aria-hidden="true"`, `focusable="false"`, `fill="currentColor"`, tracés Material Symbols `wifi_off`, `system_update_alt`, `sync` recopiés en `path` (aucun chargement externe).

### 3.1 `OfflineBanner`

Props : `{ onManualEntry: () => void }`. Rendu quand `online === false`.

```html
<section class="banner banner--offline" role="status" aria-label="Connexion">
  <svg aria-hidden="true" …wifi_off…/>
  <div class="banner__body">
    <p class="banner__title">Tu es hors ligne</p>
    <p class="banner__text">Ton inventaire reste disponible. Le scan ne trouvera pas de produit : saisis-le à la main.</p>
    <button type="button" class="banner__link">Saisir à la main</button>
  </div>
</section>
```

- Pas de bouton de fermeture. Pas de rouge, pas d'icône d'alerte.
- Texte exact : voir ci-dessus (apostrophes typographiques cohérentes avec le reste de l'app).
- `role="status"` implique `aria-live="polite"` ; pas de `focus()` automatique. Le conteneur `role="status"` doit exister dans le DOM avant que son contenu apparaisse si possible : rendre toujours un `<div role="status">` vide, et y insérer les bandeaux (sinon certains lecteurs d'écran n'annoncent pas).
- « Saisir à la main » : appelle `onManualEntry`. Dans l'App actuelle (sans routeur, formulaire en disclosure `adding`), cela ouvre le formulaire d'ajout en saisie manuelle (`setAdding(true)`) et lui donne le focus comme le bouton « Ajouter ». Hauteur min `--tap-min`.

### 3.2 `UpdateBanner`

Props : `{ onDismiss: () => void }` ; l'état de mise à jour est local. Rendu quand `useAppUpdate().needRefresh === true` et non fermé (`dismissed` en état local, remis à faux au prochain lancement : pas de persistance).

États (`type UpdateState = 'idle' | 'updating' | 'failed'`) :

| État | Contenu | Boutons |
|---|---|---|
| `idle` | Titre « Nouvelle version disponible », texte « Mets à jour pour profiter des dernières améliorations. » | « Mettre à jour » (principal), « Plus tard » (texte) |
| `updating` | Icône `sync`, texte « Mise à jour… » (titre conservé) | les deux boutons `disabled` |
| `failed` | Texte « Impossible de mettre à jour. Tes données sont intactes. » | « Réessayer » (principal), « Plus tard » |

```html
<section class="banner banner--update" role="status" aria-label="Mise à jour">
  <svg aria-hidden="true" …system_update_alt (ou sync si updating)…/>
  <div class="banner__body">
    <p class="banner__title">Nouvelle version disponible</p>
    <p class="banner__text">…</p>
    <div class="banner__actions">
      <button type="button" class="btn btn--primary">Mettre à jour</button>
      <button type="button" class="btn btn--text">Plus tard</button>
    </div>
  </div>
</section>
```

- Un seul bouton principal par état. « Plus tard » ferme le bandeau (`onDismiss`) ; il n'est pas disponible en `updating`.
- `disabled` natif en `updating` (le focus ne reste pas piégé : l'annonce « Mise à jour… » est lue via `role="status"`).
- Boutons côte à côte au-dessus de 360 px de large utile ; à 360 px, ils passent sous le texte (`flex-wrap: wrap; gap: 8px`) sans défilement horizontal. Chaque bouton : `min-height: var(--tap-min)`, `min-width: 48px`.
- Quand le bandeau disparaît (« Plus tard »), le focus va au titre `h1` de l'écran (`tabIndex -1`), pas à `body`.

## 4. Comportement

Source `useAppUpdate()` de `src/ui/updateContext.ts` (lu, non modifié) : `{ needRefresh: boolean; updateServiceWorker: () => Promise<void> }`.

- Hors ligne : hook `useOnline()` local (état initial `navigator.onLine`, abonnement aux événements `online` et `offline` de `window`, désabonnement au démontage). `navigator.onLine` seul est un signal approximatif : le bandeau dit « hors ligne » seulement quand le navigateur le signale, et le scan garde ses propres échecs (ADR-0006). Aucune requête de test réseau.
- « Mettre à jour » : `setState('updating')`, `await updateServiceWorker()` ; `catch` → `setState('failed')`. En cas de succès, l'application recharge (comportement du plugin PWA) : pas de transition vers un état « fini ».
- « Réessayer » : même chemin que « Mettre à jour ».
- Pas d'invite d'installation, pas de notifications (hors périmètre).
- Tests (`react-dom/server` + tests DOM existants, sans dépendance nouvelle) :
  1. `online=false` → bandeau « Tu es hors ligne » présent, `role="status"`, aucun bouton « Fermer », bouton « Saisir à la main » présent ;
  2. `online=true` → absent ;
  3. événements `offline` puis `online` font apparaître puis disparaître le bandeau ;
  4. `needRefresh=false` → pas de bandeau de mise à jour ;
  5. `needRefresh=true` → texte exact et deux boutons ; « Plus tard » le masque ;
  6. « Mettre à jour » appelle `updateServiceWorker` une fois, affiche « Mise à jour… » avec boutons désactivés ;
  7. rejet de `updateServiceWorker` → « Impossible de mettre à jour. Tes données sont intactes. » et bouton « Réessayer » ;
  8. les deux visibles : « Hors ligne » avant « Nouvelle version » dans l'ordre du DOM ;
  9. le clic sur « Saisir à la main » appelle `onManualEntry`.
- E2E (360 × 740) : `context.setOffline(true)` fait apparaître le bandeau ; aucun défilement horizontal (`scrollWidth <= clientWidth`) avec les deux bandeaux.

## 5. Placement dans l'App

- Un composant conteneur `StatusBanners` rendu dans `App`, **avant** `<div class="app__header">` (donc avant le `h1 « Inventaire »`), à l'intérieur de `<main class="app">`, dans le flux (pas de `position: fixed/sticky`).
- Ordre : « Hors ligne » puis « Nouvelle version », `gap: 8px`, marge basse 8px. Largeur : celle de la colonne du contenu (mobile : marge de page 16 px ; web : colonne centrée, max `--page-max`).
- Aucun bandeau ne chevauche la barre d'onglets du bas ni la barre latérale web.
- Hauteur cumulée au pire cas à 360 px : environ 190 px ; vérifier en e2e que le contenu reste visible sous les bandeaux.
- Mêmes libellés en mobile et web.

## 6. Icônes de l'application

SVG source exact (éclair de `public/favicon.svg`, un seul aplat, sans filtre ni masque, blanc sur #1B6B4A ; viewBox 0 0 512 512 ; l'éclair d'origine mesure 48 × 46 : on le redimensionne et on le centre). Version normale (coins arrondis, rayon 22 % = 113 px), éclair échelle ×6,6 (≈ 317 × 304 px, soit environ 60 % de la hauteur), translation pour centrer :

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="113" fill="#1B6B4A"/>
  <path fill="#FFFFFF" transform="translate(97.6 105.4) scale(6.6)" d="M25.946 44.938c-.664.845-2.021.375-2.021-.698V33.937a2.26 2.26 0 0 0-2.262-2.262H10.287c-.92 0-1.456-1.04-.92-1.788l7.48-10.471c1.07-1.497 0-3.578-1.842-3.578H1.237c-.92 0-1.456-1.04-.92-1.788L10.013.474c.214-.297.556-.474.92-.474h28.894c.92 0 1.456 1.04.92 1.788l-7.48 10.471c-1.07 1.498 0 3.579 1.842 3.579h11.377c.943 0 1.473 1.088.89 1.83L25.947 44.94z"/>
</svg>
```

Le centrage vient de : (512 − 48 × 6,6) / 2 = 97,6 et (512 − 46 × 6,6) / 2 = 104,2 ; on retient 105,4 pour compenser la pointe basse de l'éclair (à vérifier à l'œil, le résultat doit paraître centré).

Version maskable : même `path`, mais `<rect width="512" height="512" fill="#1B6B4A"/>` sans `rx` (plein cadre) et échelle ×5,6 (≈ 269 × 258 px, soit environ 52 % du côté), translation (121,6 ; 127,2) :

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#1B6B4A"/>
  <path fill="#FFFFFF" transform="translate(121.6 127.2) scale(5.6)" d="(même tracé)"/>
</svg>
```

Zone sûre maskable : cercle centré de diamètre 80 % du côté = 409,6 px (rayon 204,8 px, 51,2 px de marge minimale). L'éclair (269 × 258 px, demi-diagonale maximale ≈ 186 px depuis le centre) tient dans ce cercle. À vérifier sur le rendu final avec un masque circulaire.

Fichiers attendus dans `public/` (PNG, générés à partir des SVG ci-dessus par `dev-typescript`) :
- `pwa-192x192.png` : version normale, 192 × 192 ;
- `pwa-512x512.png` : version normale, 512 × 512 ;
- `maskable-512x512.png` : version maskable, 512 × 512, `purpose: "maskable"` dans le manifeste.

`public/favicon.svg` (violet, hors charte) : à remplacer par la version normale du SVG ci-dessus. Le manifeste (`theme_color` #1B6B4A, `background_color` #F7F8F6) est du ressort de `dev-typescript`. Contraste silhouette/fond : 6,47:1.

Constat : l'éclair n'évoque pas la cuisine ; une icône métier viendra plus tard (décision humaine, hors de cette tâche).

## 7. Revue Stitch

Projet Stitch `projects/2547203423595307700`, design system `assets/1199534880882043575`. Le premier appel mobile, qui avait expiré, a en réalité abouti : Stitch l'a découpé en 4 écrans (réutilisés, non régénérés). Deux écrans ont été ajoutés ensuite (web, icônes).

| Écran | Appareil | Identifiant |
|---|---|---|
| Inventaire, (A) Hors ligne seul | MOBILE | `6106963259fc4b5489230e31da013cae` |
| Inventaire, (B) Nouvelle version seule | MOBILE | `8790e794e5ef40a0b1911ed6c8f5eb78` |
| Inventaire, (C) Les deux bandeaux empilés | MOBILE | `043b85bfe2404710aac3ad4bbd793403` |
| Inventaire, (D) Mise à jour en cours et échec | MOBILE | `46db96bb31424b5fbac34560a401c1e5` |
| Inventaire, deux bandeaux (état C) | DESKTOP | `b28ea758d332478d8be92bbcff3d8a2b` |
| Icône d'application, 3 variantes (SVG) | planche | `568e22e760c64009bbfa9935c6bd68c4` |

Limite de la revue : les captures et le HTML de Stitch ne sont accessibles que par URL authentifiée, que l'agent designer ne peut pas ouvrir (pas de lecture d'image distante, pas de shell). Les maquettes n'ont donc PAS été relues visuellement par moi. Ce qui est établi : les prompts envoyés contiennent les couleurs, libellés et interdits de cette spécification, et les réponses de Stitch (écran web, icônes) les confirment textuellement (aucun bouton de fermeture sur « Hors ligne », pas de rouge, pas d'invite d'installation ni de notification, zone sûre en pointillés avec aperçus rond et carré arrondi). Ce qui reste à faire par un humain : ouvrir les 6 écrans dans Stitch et vérifier (1) l'absence de défilement horizontal à 360 px, (2) l'icône et le libellé de chaque bandeau, (3) que l'éclair de la planche est bien celui de `public/favicon.svg` et centré (le prompt n'a pas pu lui fournir le tracé exact : le tracé de §6 fait foi). Écart connu : Stitch rend ses icônes via Material Symbols distant et la police Inter ; dans le code, SVG en ligne et police système (règle « rien de distant »). La maquette fait foi pour la mise en page et les textes, la présente spécification pour les valeurs.

Aucune modification de §1 à §6 n'a été nécessaire : les décisions validées sont inchangées.
