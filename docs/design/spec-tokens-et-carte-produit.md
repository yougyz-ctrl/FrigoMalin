# Spécification : jetons de design et carte produit

Pour l'agent `dev-typescript`. Sources : design system Stitch « FrigoMalin » (`assets/1199534880882043575`, projet `2547203423595307700`), `prompt-stitch.md`, `src/domain/types.ts`, `docs/mvp.md` §1.

Critères de fin visés :
1. `src/ui/tokens.css` existe et c'est **le seul fichier** de `src/` qui contient une couleur littérale (`#…`, `rgb(`, `rgba(`, `hsl(`).
2. `ProductCard` et `StatusBadge` respectent la maquette, en WCAG AA, et n'utilisent que des `var(--…)`.

Vérification du point 1 (doit ne rien trouver) :

```sh
git grep --untracked -n -E -e '#[0-9a-fA-F]{3,8}\b' -e 'rgba?\(' -e 'hsla?\(' -- 'src/ui/*.css' 'src/ui/**/*.css' 'src/ui/**/*.tsx' ':!src/ui/tokens.css'
```

Conséquence : `src/ui/index.css` et `src/ui/App.css` (gabarit Vite : `--text`, `--accent`, `#aa3bff`…) sont à vider de leurs couleurs. Les noms du gabarit ne sont pas repris : ce sont des restes de Vite, pas une convention du projet. Seuls `--sans` et `--shadow` existaient avec un sens utile ; ils deviennent `--font-sans` et `--shadow-card`.

---

## 1. Jetons (`src/ui/tokens.css`)

Méthode de contraste : WCAG 2.x, luminance relative sRGB, ratio = (L1 + 0,05) / (L2 + 0,05). Valeurs calculées, arrondies au centième inférieur. Seuils : texte ≥ 4,5:1, élément d'interface et focus ≥ 3:1.

### 1.1 Couleurs de base

| Propriété | Valeur | Usage |
|---|---|---|
| `--color-bg` | `#F7F8F6` | fond de page |
| `--color-surface` | `#FFFFFF` | cartes, barre d'onglets, champs |
| `--color-text` | `#1A1C1A` | texte principal, titres |
| `--color-text-muted` | `#4A5049` | texte secondaire (quantité, date, onglet inactif) |
| `--color-primary` | `#1B6B4A` | bouton principal, onglet actif, liens, bordure de bouton secondaire |
| `--color-primary-hover` | `#145A3E` | survol et appui du bouton principal |
| `--color-on-primary` | `#FFFFFF` | texte et icône sur `--color-primary` |
| `--color-primary-soft` | `#E6F4EC` | pastille de l'onglet actif, puce sélectionnée au repos |
| `--color-border` | `#767C7A` | bordure des éléments interactifs (puces, champs, bouton secondaire neutre) |
| `--color-divider` | `#E1E4E0` | séparateurs et contour décoratif des cartes (non porteur d'information) |
| `--color-focus` | `#1B6B4A` | anneau de focus |
| `--color-scrim` | `#1A1C1A` | fond du libellé « Vise le code-barres » sur le viseur |

Il n'y a **pas** de couleur « danger » : « Jeter » et « Supprimer » ne sont pas rouges (ton sans culpabilité) ; l'état d'erreur utilise `--color-text` et une icône neutre.

### 1.2 Couleurs de statut (`FreshnessStatus`)

Une paire texte/fond par valeur de `FRESHNESS_STATUSES`. L'icône du badge prend la couleur du texte.

| Statut (`types.ts`) | Libellé affiché | Icône | `--status-<clé>-fg` | `--status-<clé>-bg` |
|---|---|---|---|---|
| `périmé` | Périmé | error | `#B3261E` | `#FDECEA` |
| `à-consommer-vite` | À consommer vite | schedule | `#8A4B00` | `#FFF1DC` |
| `ddm-dépassée` | Encore bon, à vérifier | visibility | `#3D4FA3` | `#EAEDFB` |
| `ok` | OK | check_circle | `#1B6B4A` | `#E6F4EC` |
| `sans-date` | Sans date | remove | `#4A5560` | `#EEF0F2` |

Clés CSS (sans accent ni apostrophe, pour la lisibilité des sélecteurs) : `expired`, `soon`, `ddm`, `ok`, `nodate`. Exemple : `--status-ddm-fg`, `--status-ddm-bg`. La correspondance clé ↔ `FreshnessStatus` vit dans `StatusBadge` (§2.1), typée `Record<FreshnessStatus, …>`.

Règle M2 : `ddm-dépassée` n'utilise **jamais** les jetons `--status-expired-*` ni le libellé « Périmé ».

### 1.3 Contrastes calculés

Luminances relatives utilisées : `#FFFFFF` 1,000 · `#F7F8F6` 0,935 · `#1A1C1A` 0,011 · `#4A5049` 0,077 · `#1B6B4A` 0,112 · `#145A3E` 0,078 · `#767C7A` 0,197 · `#B3261E` 0,109 · `#FDECEA` 0,868 · `#8A4B00` 0,098 · `#FFF1DC` 0,893 · `#3D4FA3` 0,092 · `#EAEDFB` 0,851 · `#E6F4EC` 0,876 · `#4A5560` 0,088 · `#EEF0F2` 0,869.

**Texte (≥ 4,5:1)**

| Texte | Fond | Ratio | AA |
|---|---|---|---|
| `--color-text` | `--color-surface` | 17,14 | oui |
| `--color-text` | `--color-bg` | 16,08 | oui |
| `--color-text-muted` | `--color-surface` | 8,28 | oui |
| `--color-text-muted` | `--color-bg` | 7,77 | oui |
| `--color-primary` (lien, bouton secondaire) | `--color-surface` | 6,46 | oui |
| `--color-primary` | `--color-bg` | 6,06 | oui |
| `--color-primary` (onglet actif) | `--color-primary-soft` | 5,70 | oui |
| `--color-on-primary` | `--color-primary` | 6,46 | oui |
| `--color-on-primary` | `--color-primary-hover` | 8,19 | oui |
| `--color-on-primary` (libellé du viseur) | `--color-scrim` | 17,14 | oui |
| `--status-expired-fg` | `--status-expired-bg` | 5,77 | oui |
| `--status-soon-fg` | `--status-soon-bg` | 6,38 | oui |
| `--status-ddm-fg` | `--status-ddm-bg` | 6,34 | oui |
| `--status-ok-fg` | `--status-ok-bg` | 5,70 | oui |
| `--status-nodate-fg` | `--status-nodate-bg` | 6,66 | oui |

**Éléments d'interface et focus (≥ 3:1)**

| Élément | Fond adjacent | Ratio | AA |
|---|---|---|---|
| `--color-border` (puce, champ) | `--color-surface` | 4,25 | oui |
| `--color-border` | `--color-bg` | 3,99 | oui |
| `--color-primary` (bouton principal, puce sélectionnée) | `--color-surface` | 6,46 | oui |
| `--color-primary` | `--color-bg` | 6,06 | oui |
| `--color-focus` (anneau, décalé de 2 px) | `--color-surface` | 6,46 | oui |
| `--color-focus` | `--color-bg` | 6,06 | oui |
| icône de statut (= `-fg`) | son `-bg` | 5,70 à 6,66 | oui |
| `--color-divider`, ombre, fond de badge | — | non requis : décoratif, l'information est portée par le texte | — |

Le contour d'une carte (`--color-surface` sur `--color-bg`, 1,07:1) n'est pas exigé : la carte n'est pas un composant interactif en soi ; ses boutons ont leur propre contraste.

### 1.4 Espacements, rayons, tailles

| Propriété | Valeur | Usage |
|---|---|---|
| `--space-1` | `4px` | écart icône/libellé du badge |
| `--space-2` | `8px` | écart entre lignes de méta |
| `--space-3` | `12px` | écart entre cartes, gouttière interne |
| `--space-4` | `16px` | marge de page mobile, padding de carte |
| `--space-6` | `24px` | écart entre sections |
| `--space-8` | `32px` | marge de page web, haut des états vides |
| `--radius-sm` | `8px` | badges de statut, champs, boutons segmentés |
| `--radius-md` | `12px` | cartes, boutons (valeur du bloc STYLE) |
| `--radius-pill` | `999px` | puces de filtre, bouton « Ajouter », bouton ⋯ |
| `--badge-pad-x` | `10px` | padding horizontal du badge (maquette) |
| `--badge-gap` | `6px` | écart icône/libellé du badge (maquette) |
| `--tap-min` | `48px` | taille minimale de toute cible tactile |
| `--icon-sm` | `16px` | icône de badge |
| `--icon-md` | `24px` | icône de bouton et d'onglet |
| `--page-max` | `1120px` | largeur maximale du contenu web |

### 1.5 Typographie (police système, aucune police distante)

| Propriété | Valeur |
|---|---|
| `--font-sans` | `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` |
| `--font-size-2xs` | `0.75rem` (12 px) : badge uniquement |
| `--font-size-xs` | `0.875rem` (14 px) : méta |
| `--font-size-sm` | `0.9375rem` (15 px) : bouton |
| `--font-size-md` | `1rem` (16 px) : nom d'aliment, corps |
| `--font-size-lg` | `1.25rem` (20 px) : intertitre de groupe |
| `--font-size-xl` | `1.75rem` (28 px) : titre d'écran |
| `--font-weight-regular` | `400` |
| `--font-weight-medium` | `500` |
| `--font-weight-bold` | `600` |
| `--line-height-tight` | `1.25` |
| `--line-height-normal` | `1.45` |

Inter (Stitch) est remplacé par la police système. Les tailles sont en `rem` pour respecter le zoom du navigateur. Seul le badge descend à 12 px (`--font-size-2xs: 0.75rem`, gras 600, valeur de la maquette) ; tout autre texte fait au moins 14 px.

### 1.6 Ombres, focus, mouvement

| Propriété | Valeur |
|---|---|
| `--shadow-card` | `0 1px 2px rgba(26, 28, 26, 0.06), 0 1px 3px rgba(26, 28, 26, 0.08)` |
| `--shadow-raised` | `0 4px 12px rgba(26, 28, 26, 0.12)` (bouton « Ajouter », menu d'actions) |
| `--focus-ring-width` | `2px` |
| `--focus-ring-offset` | `2px` |
| `--duration-fast` | `150ms`, ramené à `0ms` sous `prefers-reduced-motion: reduce` |

Règle globale dans `tokens.css` : `:focus-visible { outline: var(--focus-ring-width) solid var(--color-focus); outline-offset: var(--focus-ring-offset); }`. Jamais `outline: none` sans remplacement.

`:root { color-scheme: light; }` : le design system est clair uniquement pour le MVP (voir décision à valider).

---

## 2. Composants

### 2.1 `StatusBadge`

**Fichier** : `src/ui/components/StatusBadge.tsx` (+ `StatusBadge.css`, `StatusBadge.test.tsx`).

**Props**

```ts
import type { FreshnessStatus } from '../../domain/types';
type StatusBadgeProps = { status: FreshnessStatus };
```

Le statut est **reçu**, jamais calculé ici (`.claude/rules/ui.md`).

**Table interne** : `const STATUS_DISPLAY: Record<FreshnessStatus, { label: string; cssKey: 'expired' | 'soon' | 'ddm' | 'ok' | 'nodate'; icon: () => JSX.Element }>`. Le `Record` force l'exhaustivité sur `FRESHNESS_STATUSES` sans réécrire la liste.

**Rendu**

```html
<span class="status-badge" data-status="ddm">
  <svg class="status-badge__icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">…</svg>
  <span>Encore bon, à vérifier</span>
</span>
```

- Pas de `role="status"` (ce n'est pas une région vivante) ni d'`aria-label` : le texte visible suffit.
- Icônes : chemins SVG en ligne recopiés des Material Symbols Outlined (licence Apache 2.0), `stroke`/`fill` = `currentColor`.
- CSS : `display: inline-flex; align-items: center; gap: var(--badge-gap); padding: var(--space-1) var(--badge-pad-x); border-radius: var(--radius-sm); font-size: var(--font-size-2xs); font-weight: var(--font-weight-bold); line-height: var(--line-height-tight); color: var(--status-<clé>-fg); background: var(--status-<clé>-bg)` via `[data-status="ddm"] { … }`. Hauteur rendue ≈ 26 px (non interactif : pas de seuil de 48 px). `white-space: nowrap` ; le badge passe sous le nom si la place manque (voir §2.2).

### 2.2 `ProductCard`

Sert à la fois la carte aliment de l'Inventaire et la ligne de l'écran « À consommer ».

**Fichier** : `src/ui/components/ProductCard.tsx` (+ `.css`, `.test.tsx`).

**Props**

```ts
import type { FreshnessStatus, StockItem } from '../../domain/types';

type ProductCardProps = {
  item: StockItem;                 // status === 'en-stock'
  freshness: FreshnessStatus;      // calculé par le domaine avec `today`, passé par l'écran
  variant: 'inventory' | 'to-consume';
  headingLevel?: 2 | 3;            // 3 par défaut (sous un intertitre de groupe)
  onConsume: (id: StockItem['id']) => void;
  onDiscard: (id: StockItem['id']) => void;   // inventory uniquement
  onEdit: (id: StockItem['id']) => void;      // inventory uniquement
  onDelete: (id: StockItem['id']) => void;    // inventory uniquement ; la confirmation (M3) est gérée par l'écran
  photoSrc?: string;               // ajout : URL d'image affichable ou absente (origine fixée par l'ADR à venir), voir « Vignette photo »
  daysLeft?: number;               // to-consume uniquement : daysUntil(today, item.expiresOn), calculé par l'écran, transmis à BadgeUrgence (§2.4)
};
```

Aucune fonction de la carte n'appelle `new Date()` : la date est formatée par découpage de la chaîne `IsoDate` (`'2026-12-13'` → `'13/12'`), dans une fonction pure de `src/ui/format.ts` (ou du domaine si l'équipe préfère).

**Libellés dérivés des types**

| Donnée | Rendu |
|---|---|
| `quantity` + `unit` | `4 pièces` (pluriel de `pièce` si quantité > 1), `300 g`, `1 L`, `500 ml`, `1,5 kg` (virgule décimale, `Intl.NumberFormat('fr-FR')`) |
| `location` | `Record<StorageLocation, string>` : `frigo` → Frigo, `congélateur` → Congélateur, `placard` → Placard |
| `dateKind` + `expiresOn` | `<abbr title="Date limite de consommation">DLC</abbr> <time datetime="2026-12-13">13/12</time>` ; DDM : `title="Date de durabilité minimale"` |
| sans date | aucune ligne de date ; le badge « Sans date » suffit |

**Structure (variante `inventory`)**

```html
<li class="product-card">             <!-- la liste parente est un <ul role="list"> -->
  <article aria-labelledby="item-{id}-name">
    <div class="product-card__head">
      <h3 id="item-{id}-name" class="product-card__name">Yaourt nature</h3>
      <button type="button" class="product-card__more"
              aria-expanded="false" aria-controls="item-{id}-actions"
              aria-label="Plus d'actions pour Yaourt nature">
        <svg aria-hidden="true" focusable="false">…more_horiz…</svg>
      </button>
    </div>
    <p class="product-card__meta">4 pièces · <abbr …>DLC</abbr> <time …>13/12</time></p>
    <StatusBadge status="à-consommer-vite" />
    <ul id="item-{id}-actions" class="product-card__actions" hidden>
      <li><button type="button">Consommer</button></li>
      <li><button type="button">Jeter</button></li>
      <li><button type="button">Modifier</button></li>
      <li><button type="button">Supprimer</button></li>
    </ul>
  </article>
</li>
```

- Modèle **disclosure** (bouton + `aria-expanded` + `aria-controls`), pas `role="menu"` : plus simple, sans gestion des flèches, et suffisant pour 4 actions. À l'ouverture, le focus reste sur le bouton ; `Échap` referme et garde le focus sur le bouton ; un clic hors de la carte referme.
- Les quatre actions sont des boutons pleine largeur, hauteur `var(--tap-min)`, texte `--color-text`, aucune en rouge.

**Différences de la variante `to-consume`**

- La méta ajoute l'emplacement : `<span class="product-card__location"><svg aria-hidden="true">…kitchen…</svg>Frigo</span>`.
- Le bouton ⋯ est remplacé par un bouton visible **« Consommer »** : `aria-label="Consommer Yaourt nature"` (le nom accessible commence par le libellé visible, WCAG 2.5.3), style secondaire (texte `--color-primary`, bordure 1 px `--color-primary`, fond `--color-surface`).
- Si `freshness === 'ddm-dépassée'` : aide d'une ligne sous la méta, `<p class="product-card__hint">DDM dépassée : souvent encore bon. Regarde, sens, goûte.</p>` en `--color-text-muted`.

**Mise en page et mesures (360 px de large)**

Mesures relevées sur l'écran mobile Inventaire `4cb96cee65064b3c9eaaf7535ff71491`, via le rapport et les opérations DOM de `edit_screens` (classes Tailwind de la maquette) : carte `p-4` (16 px), `rounded-xl` (12 px) ; nom 16 px gras `#1A1C1A` ; méta `text-sm` (14 px) `#4A5049`, `mt-0.5` (2 px) ; badge `text-xs font-semibold` (12 px, 600), `px-2.5 py-1` (10 × 4 px), `gap-1.5` (6 px), `rounded-lg` (8 px), hauteur ≈ 24 à 26 px ; bouton ⋯ 48 × 48 px ; liste dans `section[aria-label="Aliments dans le frigo"]`, une carte = un `article`. Stitch rend le mobile à 390 px CSS (image 780 px en ×2) : la capture exportée permet de confirmer ces valeurs à l'œil. Je n'ai pas pu l'ouvrir moi-même (`get_screen` ne renvoie qu'une URL).

Les valeurs du badge de la maquette remplacent celles du §2.1 : `font-size: var(--font-size-2xs)` (12 px), `padding: var(--space-1) var(--badge-pad-x)`, `gap: var(--badge-gap)`, `border-radius: var(--radius-sm)`. Jetons à ajouter : `--font-size-2xs: 0.75rem`, `--badge-pad-x: 10px`, `--badge-gap: 6px`. Contraste inchangé (5,70 à 6,66 ≥ 4,5).

| Élément | Valeur |
|---|---|
| Largeur de carte | 100 % du conteneur ; à 360 px : 360 − 2 × `--space-4` = 328 px |
| Padding de carte | `var(--space-4)` |
| Écart entre cartes | `var(--space-3)` |
| Fond, rayon, ombre | `var(--color-surface)`, `var(--radius-md)`, `var(--shadow-card)` ; contour 1 px `var(--color-divider)` |
| Ligne 1 | nom (`--font-size-md`, `--font-weight-bold`, `--color-text`, retour à la ligne autorisé, `overflow-wrap: anywhere`) + bouton ⋯ ou « Consommer » aligné à droite |
| Ligne 2 | méta (`--font-size-xs`, `--color-text-muted`), écart `var(--space-1)` sous le nom |
| Ligne 3 | badge, écart `var(--space-2)` au-dessus |
| Bouton ⋯ | 48 × 48 px (`--tap-min`), icône `--icon-md`, rayon `--radius-pill`, fond transparent, marge négative `calc(var(--space-3) * -1)` en haut et à droite pour garder l'alignement optique sans réduire la cible |
| Bouton « Consommer » | hauteur min. 48 px, padding horizontal `var(--space-4)`, rayon `--radius-md` |
| Hauteur de carte | ≈ 104 px (16 + 24 + 4 + 20 + 8 + 26 + 16) ; pas de hauteur fixe |

Aucun élément ne fixe une largeur en px : 0 px de défilement horizontal à 360 px, y compris avec « Encore bon, à vérifier » et un nom long.

**États**

| État | Rendu |
|---|---|
| repos | comme ci-dessus |
| focus clavier | anneau global `:focus-visible` sur chaque bouton |
| survol (pointeur fin) | bouton ⋯ : fond `var(--color-bg)` ; « Consommer » : fond `var(--color-primary-soft)` |
| actions ouvertes | `aria-expanded="true"`, liste visible sous la méta, séparée par `var(--color-divider)` |
| nom long | retour à la ligne, le bouton garde 48 × 48 px |
| sans date | pas de ligne de date, badge « Sans date » |
| congélateur | rien de spécifique : le domaine ne renvoie jamais `à-consommer-vite` au congélateur |

**Vignette photo** (ajout, voir §2.3 pour le composant)

Chaque carte affiche un `ProductPhoto` en première colonne. La source de la photo n'est pas encore un champ de `StockItem` : son type et son stockage seront fixés par l'ADR en cours. Tant qu'il n'existe pas, `ProductCard` reçoit une prop **optionnelle** `photoSrc?: string` (URL d'image affichable ou absente), que l'écran fournit ; elle ne change aucun type du domaine.

| Élément | Valeur |
|---|---|
| Grille de la carte | `grid-template-columns: var(--thumb-size-sm) 1fr auto` ; écart de colonne `var(--space-3)` |
| Vignette | colonne 1, lignes 1 à 2 (nom + méta), alignée en haut |
| Nom + méta | colonne 2 ; bouton ⋯ en colonne 3, ligne 1 |
| Badge (`inventory`) | ligne 3, `grid-column: 2 / -1` : il prend aussi la largeur du bouton ⋯ |
| Ligne 3 (`to-consume`) | `grid-column: 2 / -1`, `display: flex; flex-wrap: wrap; gap: var(--space-2); justify-content: space-between` : `StatusBadge` puis `BadgeUrgence` (§2.4) à gauche, « Consommer » à droite (`margin-inline-start: auto`), qui passe dessous si la place manque |

Calcul à 360 px : largeur intérieure 328 − 2 × 16 = 296 px ; colonne texte en `inventory` = 296 − 56 − 12 − 48 − 12 = 168 px pour le nom ; badge sur 296 − 68 = 228 px, assez pour « Encore bon, à vérifier » (≈ 185 px). En `to-consume`, le bouton « Consommer » (≈ 112 px) ne prend plus de place sur la ligne du nom : sinon, le nom n'aurait que 104 px. Hauteur minimale de carte : 16 + 56 + 16 = 88 px ; la hauteur réelle reste ≈ 104 px (ligne du badge).

**Cas de test** (Vitest + `react-dom/server` `renderToStaticMarkup`, sans nouvelle dépendance)

1. `StatusBadge` : pour chaque valeur de `FRESHNESS_STATUSES`, le HTML contient le libellé attendu, un `<svg aria-hidden="true">` et le bon `data-status`.
2. `StatusBadge status="ddm-dépassée"` : contient « Encore bon, à vérifier », ne contient pas `/périm/i` ni `data-status="expired"` (garde-fou M2).
3. `ProductCard` DLC `2026-12-13` : `<time datetime="2026-12-13">13/12</time>` et `<abbr title="Date limite de consommation">DLC</abbr>`.
4. Sans date : aucun `<time>`, badge « Sans date ».
5. Quantités : `4` + `pièce` → « 4 pièces » ; `1` + `pièce` → « 1 pièce » ; `300` + `g` → « 300 g » ; `1.5` + `kg` → « 1,5 kg ».
6. Variante `inventory` : bouton `aria-label="Plus d'actions pour Yaourt nature"`, `aria-expanded="false"`, liste d'actions `hidden` contenant les 4 libellés.
7. Variante `to-consume` : bouton « Consommer » avec `aria-label` commençant par « Consommer », emplacement « Frigo » affiché, pas de bouton ⋯.
8. Variante `to-consume` + `ddm-dépassée` : l'aide « DDM dépassée : souvent encore bon. Regarde, sens, goûte. » est présente ; absente pour les autres statuts.
9. Titre : `headingLevel` 2 ou 3 produit `<h2>` ou `<h3>` relié par `aria-labelledby`.
10. Jetons : un test lit `tokens.css` (import `?raw`) et vérifie, pour chaque paire du §1.3, ratio ≥ 4,5 (texte) ou ≥ 3 (interface), avec une fonction de contraste écrite dans le test.

**Playwright (360 × 740, `e2e/`)**

- 0 violation `@axe-core/playwright` sur Inventaire et À consommer, menu d'actions fermé puis ouvert.
- 0 px de défilement horizontal (`scrollWidth <= clientWidth`) avec un nom de 60 caractères et le statut DDM.
- Chaque `button` visible de la carte a une `boundingBox` ≥ 48 × 48 px.
- Clavier : `Tab` atteint ⋯, `Entrée` ouvre, `Échap` referme et le focus reste sur ⋯.

Cas ajoutés pour la vignette :

11. `ProductCard` avec `photoSrc` : contient un `<img>` d'`alt` égal au nom ; sans `photoSrc` : aucun `<img>`, une vignette de repli (voir §2.3, cas 2).
12. Playwright : à 360 px, avec un nom de 60 caractères, le statut DDM et une photo, 0 px de défilement horizontal et ⋯ toujours ≥ 48 × 48 px.

### 2.3 `ProductPhoto`

Vignette d'un aliment : la photo si elle existe, sinon une vignette de repli **locale** (icône SVG en ligne selon l'emplacement, aucune image distante). Sert dans `ProductCard` (56 px) et dans la carte du produit reconnu de l'écran Ajout (72 px).

Ce composant ne décide pas d'où vient la photo (photo Open Food Facts, photo de l'utilisateur, cache) : c'est l'objet de l'ADR à venir. Il affiche ce qu'on lui donne.

**Fichier** : `src/ui/components/ProductPhoto.tsx` (+ `.css`, `.test.tsx`).

**Props**

```ts
import type { StorageLocation, StockItem } from '../../domain/types';

type ProductPhotoProps = {
  /** URL d'image affichable, ou absente. Type et origine fixés par l'ADR à venir. */
  src?: string;
  name: StockItem['name'];
  location: StorageLocation;    // choisit l'icône de repli
  size?: 'sm' | 'md';           // 'sm' (56 px, cartes) par défaut ; 'md' (72 px, écran Ajout)
};
```

**Jetons ajoutés (§1)**

| Propriété | Valeur | Usage |
|---|---|---|
| `--thumb-size-sm` | `56px` | vignette des cartes Inventaire et À consommer |
| `--thumb-size-md` | `72px` | vignette du produit reconnu (Ajout) |
| `--thumb-radius` | `var(--radius-sm)` (8 px) | coins de la vignette |
| `--color-thumb-fallback-bg` | `#EEF0F2` | fond de la vignette de repli |
| `--color-thumb-fallback-fg` | `#4A5560` | icône de la vignette de repli |

Valeurs reprises de `--status-nodate-*` (déjà vérifiées), mais en jetons distincts : le repli n'est pas un statut et doit pouvoir évoluer seul.

Contrastes (luminances du §1.3) :

| Élément | Fond | Ratio | Seuil | AA |
|---|---|---|---|---|
| icône de repli `#4A5560` | `#EEF0F2` | 6,66 | 3:1 (objet graphique) | oui |
| fond de repli `#EEF0F2` | `--color-surface` | 1,14 | — | non requis : décoratif, l'icône porte le sens et le nom est écrit à côté |

**Rendu avec photo**

```html
<span class="product-photo" data-size="sm">
  <img src="…" alt="Yaourt nature" width="56" height="56" loading="lazy" decoding="async" />
</span>
```

- `object-fit: cover; object-position: center` : la photo remplit le carré sans déformation.
- `width`/`height` en attributs pour réserver la place (pas de décalage de mise en page).
- `alt` = nom du produit (décision validée).
- Un contour `1px solid var(--color-divider)` (décoratif) détache une photo sur fond blanc de la carte blanche.
- Pas de `src` écrit en dur : la valeur vient toujours de la prop (règle `src=./` de `CLAUDE.md`).

**Rendu de repli** (pas de `src`, ou image en erreur)

```html
<span class="product-photo product-photo--fallback" data-size="sm" data-location="frigo">
  <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">…kitchen…</svg>
</span>
```

- Icône au trait selon l'emplacement, `Record<StorageLocation, () => JSX.Element>` : `frigo` → kitchen, `congélateur` → ac_unit, `placard` → shelves (Material Symbols Outlined, SVG en ligne, `currentColor`). À partager avec l'icône d'emplacement de la méta `to-consume` (même table).
- Icône 24 px (`--icon-md`) en `sm`, 32 px en `md`, centrée ; fond `--color-thumb-fallback-bg`, couleur `--color-thumb-fallback-fg`, mêmes taille et rayon que la photo.
- Décorative (`aria-hidden`), sans texte alternatif : le nom est déjà le titre de la carte, et l'emplacement est dans le filtre ou la méta.
- **Erreur de chargement** (`onError` de l'`<img>` : hors ligne, URL expirée) : le composant bascule sur le repli via un état local, sans boucle ni nouvel essai. Aucune icône « image cassée », aucun message d'erreur : l'absence de photo n'est pas une erreur pour l'utilisateur.
- Jamais une photo générique d'un autre produit.

**Écran Ajout (dessin seulement, à implémenter après l'ADR)**

La carte du produit reconnu montre `ProductPhoto size="md"` et un bouton secondaire « Changer la photo » (icône photo_camera, texte `--color-primary`, fond transparent, hauteur `--tap-min`). Sans photo : « Ajouter une photo (facultatif) ». Ces boutons sont hors du parcours principal : « Ajouter au frigo » ne dépend jamais d'eux (critère M1, moins de 30 s). Leur comportement (caméra, sélection de fichier, stockage) attend l'ADR.

**Cas de test** (`renderToStaticMarkup`)

1. Avec `src` : un `<img>` avec `alt="Yaourt nature"`, `width="56"`, `height="56"`, `loading="lazy"`.
2. Sans `src` : aucun `<img>`, un `<svg aria-hidden="true">`, `data-location` égal à l'emplacement.
3. Pour chaque valeur de `STORAGE_LOCATIONS`, l'icône de repli est différente (le `Record` force l'exhaustivité).
4. `size="md"` : `data-size="md"` et `width="72"`.
5. Bascule sur erreur : non testable avec `renderToStaticMarkup` (pas d'événement). Test Playwright : une route d'image interceptée en échec (`route.abort()`) affiche la vignette de repli et aucune image cassée.
6. Jetons : la paire `--color-thumb-fallback-fg` / `--color-thumb-fallback-bg` est ajoutée au test de contraste (cas 10 du §2.2), seuil 3:1.

### 2.4 `BadgeUrgence`

**Rôle, et ce qui le distingue de `StatusBadge`.** `StatusBadge` dit **dans quelle catégorie** est l'aliment (« À consommer vite »). Il ne dit pas **quand** : sur l'écran « À consommer », trois yaourts « À consommer vite » se ressemblent, alors que l'un est à finir aujourd'hui et l'autre dans 3 jours. `BadgeUrgence` affiche ce délai en langage courant : « Aujourd'hui », « Demain », « Dans 3 jours ». Il complète la date absolue de la méta (`DLC 13/12`), qui oblige à calculer de tête.

Il ne s'affiche **que** pour le statut `à-consommer-vite`. Pour tout autre statut, il ne rend rien :

| Statut | Rendu | Pourquoi |
|---|---|---|
| `à-consommer-vite` | délai relatif | seul cas où le délai aide à choisir quoi manger d'abord |
| `périmé` | rien | « Périmé » suffit ; « Depuis 2 jours » soulignerait une faute (ton sans culpabilité) |
| `ddm-dépassée` | rien | règle M2 : pas de compte à rebours ni de « dépassé depuis » ; l'aide « Regarde, sens, goûte » (§2.2) suffit |
| `ok` | rien | pas d'urgence : un délai attirerait l'œil à tort |
| `sans-date` | rien | jamais d'alerte (`PRODUCT.md` §4) |

Congélateur : le domaine ne renvoie jamais `à-consommer-vite` au congélateur (`PRODUCT.md` §4), donc le badge n'y apparaît jamais, sans test de l'emplacement dans le composant.

**Fichier** : `src/ui/components/BadgeUrgence.tsx` (export nommé `BadgeUrgence`, importe `./BadgeUrgence.css`), `BadgeUrgence.css`, `BadgeUrgence.test.tsx`. Classe racine : `badge-urgence`.

**Props**

```ts
import type { FreshnessStatus, IsoDate } from '../../domain/types';

export type BadgeUrgenceProps = {
  status: FreshnessStatus;   // calculé par le domaine avec `today`
  expiresOn?: IsoDate;       // item.expiresOn, absent si sans date
  daysLeft?: number;         // daysUntil(today, item.expiresOn), calculé par l'écran
};
```

Le composant ne compare aucune date et n'appelle jamais `new Date()` ni `Date.now()` : il reçoit `daysLeft` et ne fait que le formater.

**Fonction du domaine manquante** (à écrire par `dev-typescript` dans `src/domain/dates.ts`, avec ses tests dans `dates.test.ts`) :

```ts
/** Nombre de jours calendaires de `today` à `date` : 0 le jour même, négatif si la date est passée. */
export function daysUntil(today: IsoDate, date: IsoDate): number;
```

Même méthode que `addDays` (UTC, aucune heure), `throw` sur une date hors AAAA-MM-JJ (violation d'invariant). La future fonction de statut pourra la réutiliser pour son seuil de 3 jours, afin qu'il n'y ait qu'une source de vérité. Cas (J = `2026-12-11`) :

1. J → J : 0.
2. J → `2026-12-12` : 1.
3. J → `2026-12-14` : 3.
4. J → `2026-12-10` : −1.
5. `2026-12-31` → `2027-01-01` : 1 (changement d'année).
6. `2028-02-28` → `2028-03-01` : 2 (année bissextile).
7. `2026-03-28` → `2026-03-30` : 2 (passage à l'heure d'été sans effet).
8. `'2026-13-01'` ou `'11/12/2026'` : lève une erreur.

**Conditions de rendu** : `status === 'à-consommer-vite'`, `expiresOn` défini, `daysLeft` entier ≥ 0. Sinon : `null`. Le cas « entier ≥ 0 » protège d'une incohérence de données sans corriger le domaine : le composant n'invente pas de texte.

**Table interne des libellés**

| `daysLeft` | Libellé visible |
|---|---|
| 0 | Aujourd'hui |
| 1 | Demain |
| n ≥ 2 | Dans n jours |

Fonction pure locale `formatDaysLeft(n: number): string`, exportée pour le test. Aucun libellé ne contient « périm », « dépassé » ni « urgent ». L'icône est unique : `event` (calendrier, Material Symbols Outlined, SVG en ligne, `fill="currentColor"`), différente de `schedule` (horloge) de `StatusBadge` pour que les deux badges ne se confondent pas.

**Rendu attendu**

```html
<span class="badge-urgence">
  <svg class="badge-urgence__icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">…event…</svg>
  <time datetime="2026-12-12">Demain</time>
</span>
```

- `<time datetime>` porte la date exacte pour les technologies d'assistance et les tests ; le texte visible reste relatif.
- Pas de `role`, pas d'`aria-label`, pas de `aria-live` : le texte visible suffit et ce n'est pas une région qui change pendant la lecture.
- Lecture d'une carte « À consommer » : « Yaourt nature, 4 pièces, Frigo, DLC 12/12, À consommer vite, Demain, Consommer ».

**CSS** (`BadgeUrgence.css`, jetons existants uniquement, aucun ajout à `tokens.css`)

```css
.badge-urgence {
  display: inline-flex;
  align-items: center;
  gap: var(--badge-gap);
  padding: var(--space-1) var(--badge-pad-x);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--font-size-2xs);
  font-weight: var(--font-weight-bold);
  line-height: var(--line-height-tight);
  white-space: nowrap;
}
.badge-urgence__icon {
  inline-size: var(--icon-sm);
  block-size: var(--icon-sm);
  flex: none;
}
```

Style volontairement **neutre** (texte foncé, fond blanc, contour gris décoratif) : il ne porte pas de couleur de statut, donc ne double pas `StatusBadge` et ne peut pas emprunter `--status-expired-*`. Le sens est porté par le texte.

Contrastes (déjà au §1.3, aucune paire nouvelle) :

| Élément | Fond | Ratio | Seuil | AA |
|---|---|---|---|---|
| texte et icône `--color-text` | `--color-surface` | 17,14 | 4,5:1 | oui |
| contour `--color-divider` | `--color-surface` | — | non requis : décoratif, le badge n'est pas interactif | — |

**Où il s'insère**

- **Écran « À consommer »**, carte `ProductCard` variante `to-consume`, ligne 3, juste après `StatusBadge` : `[À consommer vite] [Demain]          [Consommer]`. L'écran calcule `daysUntil(today, item.expiresOn)` et le passe à la carte.
- Ce branchement passe par la prop optionnelle `daysLeft?: number` de `ProductCard` (§2.2), calculée par l'écran avec `daysUntil`.
- Pas dans la variante `inventory` : l'Inventaire répond à « qu'est-ce que j'ai, et où ? », pas à « quoi d'abord ».

**Tenue à 360 px** : ligne 3 de `to-consume` = 228 px (§2.2). « À consommer vite » ≈ 132 px + écart 8 px + « Dans 3 jours » ≈ 104 px = 244 px > 228 px : le `flex-wrap` de la ligne 3 (§2.2) passe le badge d'urgence, puis « Consommer », à la ligne. Aucune largeur fixe, `white-space: nowrap` seulement à l'intérieur du badge : 0 px de défilement horizontal. Badge non interactif : pas de seuil de 48 px.

**Cas de test** (`BadgeUrgence.test.tsx`, `renderToStaticMarkup`, J = `2026-12-11` fixé dans les données, sans horloge)

1. `status="à-consommer-vite"`, `expiresOn="2026-12-11"`, `daysLeft={0}` : contient « Aujourd'hui », `<time datetime="2026-12-11">`, la classe `badge-urgence`.
2. `daysLeft={1}`, `expiresOn="2026-12-12"` : « Demain ».
3. `daysLeft={3}`, `expiresOn="2026-12-14"` : « Dans 3 jours ».
4. Icône : le HTML contient un `<svg` avec `aria-hidden="true"` et `focusable="false"` ; aucun `role=` ni `aria-label`.
5. Pour chaque valeur de `FRESHNESS_STATUSES` autre que `à-consommer-vite` (boucle sur le tableau, pas de liste écrite en dur), avec `expiresOn` et `daysLeft={1}` : le rendu est la chaîne vide.
6. Garde-fou M2 : `status="ddm-dépassée"`, `expiresOn="2026-12-01"`, `daysLeft={-10}` : chaîne vide ; en particulier, aucune occurrence de `/périm|dépass/i` ni de `expired`.
7. `status="à-consommer-vite"` sans `expiresOn`, ou sans `daysLeft` : chaîne vide.
8. `daysLeft={-1}` et `daysLeft={1.5}` avec `à-consommer-vite` : chaîne vide (donnée incohérente, aucun texte inventé).
9. `formatDaysLeft` : 0 → « Aujourd'hui », 1 → « Demain », 2 → « Dans 2 jours » ; pour 0 à 3, le libellé ne correspond jamais à `/périm|dépass|urgent/i`.
10. Le CSS du composant (import `?raw`) ne contient ni couleur littérale ni `--status-` (critère de fin 1 en tête de document, et garantie que le badge ne double pas `StatusBadge`).

**Playwright (360 × 740)** : sur « À consommer » avec un aliment DLC à J+3 de nom long, le badge « Dans 3 jours » est visible, 0 violation axe, 0 px de défilement horizontal.
