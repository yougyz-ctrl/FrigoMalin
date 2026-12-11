# Prompts Google Stitch : maquettes FrigoMalin

Objectif : générer les 4 écrans clés en **mobile**, puis en **web**, avec un design system commun. On en tirera ensuite des jetons de design (`src/ui/tokens.css`) et un premier composant React, sans copier le HTML de Stitch.

Envoi : un appel `generate_screen_from_text` par écran, avec le design system « FrigoMalin » du projet Stitch (`assets/1199534880882043575`). Chaque prompt = **bloc commun** + **bloc écran**.

Cadrage (sources : `PRODUCT.md`, `docs/mvp.md`) :
- « Que cuisiner ? » devient **« À consommer »** : la liste triée par urgence (M2). Les recettes sont hors périmètre (W5).
- « Impact » devient le **bilan des 30 derniers jours** : consommés à temps et jetés (M4). Pas de montant économisé (C4).

---

## Bloc commun (repris dans chaque prompt)

```text
FrigoMalin : application web installable (PWA) anti-gaspillage alimentaire, entièrement en français.
Public : foyers pressés. Camille, 34 ans (persona principale), veut savoir en un coup d'œil quoi consommer en premier et abandonne si une saisie dure plus de quelques secondes. Karim, 42 ans, parent, veut connaître son stock par emplacement (frigo, congélateur, placard). Léa, 22 ans, étudiante, ne veut plus jeter un produit encore bon.
Promesse : sans effort (scan du code-barres), anti-gaspillage malin (une DDM dépassée n'est jamais « périmée »), privée (sans compte, données sur le téléphone).
Ton : calme, rassurant, jamais culpabilisant. Phrases courtes, tutoiement.

STYLE (design system FrigoMalin) : sobre et frais. Fond #F7F8F6, cartes blanches, couleur principale vert sapin #1B6B4A (bouton principal, élément actif). Texte #1A1C1A, texte secondaire #4A5049. Police Inter. Coins arrondis 12 px, ombres très légères, beaucoup d'air. Icônes au trait Material Symbols Outlined.

STATUTS DE FRAÎCHEUR : chaque badge = icône + libellé texte, jamais la couleur seule.
- « Périmé » (DLC dépassée) : texte #B3261E sur fond #FDECEA, icône error
- « À consommer vite » (date dans 3 jours ou moins) : texte #8A4B00 sur #FFF1DC, icône schedule
- « Encore bon, à vérifier » (DDM dépassée) : texte #3D4FA3 sur #EAEDFB, icône visibility. Jamais en rouge, jamais appelé « périmé ».
- « OK » : texte #1B6B4A sur #E6F4EC, icône check_circle
- « Sans date » : texte #4A5560 sur #EEF0F2, icône remove

CONTRAINTES : contraste WCAG AA (texte ≥ 4,5:1, éléments d'interface ≥ 3:1), cibles tactiles ≥ 48 px, focus clavier visible. Chaque écran montre aussi son ÉTAT VIDE et son ÉTAT D'ERREUR, sous forme de cartes d'aperçu sous le contenu principal : icône ou illustration au trait, phrase claire, action de repli.
PHOTO D'ALIMENT : chaque aliment a une vignette carrée à gauche de son nom (coins arrondis 8 px, image recadrée pour remplir le carré). Par défaut, la photo du produit fournie par Open Food Facts ; l'utilisateur peut la remplacer par la sienne (action facultative). Texte alternatif de la photo = nom du produit. Sans photo (saisie manuelle, produit inconnu, hors ligne) : vignette de repli, fond neutre #EEF0F2, icône au trait #4A5560 selon l'emplacement (kitchen pour Frigo, ac_unit pour Congélateur, shelves pour Placard), jamais de photo générique d'un autre produit.
NE JAMAIS DESSINER : recettes, liste de courses, notifications, compte ou connexion, partage, prix ou argent économisé, lecture de la date limite par photo (OCR, W6). La photo du produit est permise ; photographier l'étiquette pour en lire la date ne l'est pas.
```

### Variante mobile (ajoutée au bloc commun)

```text
FORMAT MOBILE : largeur 360 px, aucun défilement horizontal. Navigation par barre d'onglets en bas : « À consommer », « Inventaire », bouton central rond « Ajouter » (icône barcode_scanner), « Bilan ».
```

### Variante web (ajoutée au bloc commun)

```text
FORMAT WEB : bureau 1280 px, contenu centré, largeur maximale 1120 px. Navigation dans une barre latérale gauche : logo « FrigoMalin », « À consommer », « Inventaire », « Bilan », bouton principal « Ajouter un aliment ». Utilise la largeur (colonnes, panneau de détail) sans changer le contenu ni les libellés de la version mobile.
```

---

## Étape 1 : mobile

### 1. Inventaire

```text
ÉCRAN « Inventaire » (onglet Inventaire actif).
En-tête « Inventaire », sous-titre « 12 aliments ».
Puces de filtre : Tout · Frigo (sélectionnée, « 6 ») · Congélateur · Placard.
Liste de cartes aliment. Chaque carte montre la vignette photo (56 px, à gauche), le nom, la quantité et l'unité, la date limite avec son type (« DLC 12/12 » ou « DDM 02/12 »), un badge de statut et un bouton « Plus d'actions » (⋯) : Consommer, Jeter, Modifier, Supprimer.
Données : Poulet émincé, 300 g, DLC 10/12, Périmé · Yaourt nature, 4 pièces, DLC 13/12, À consommer vite · Moutarde, 1 pièce, DDM 02/12, Encore bon, à vérifier · Lait demi-écrémé, 1 L, DLC 20/12, OK · Beurre, 250 g, DLC 28/12, OK · Œufs, 6 pièces, Sans date.
Photos : vraie photo produit pour tous, sauf Œufs (saisis à la main) qui montre la vignette de repli du frigo (icône kitchen sur fond #EEF0F2).
ÉTAT VIDE (filtre Placard) : « Rien dans le placard pour l'instant. », « Scanne un produit pour l'ajouter. », bouton « Ajouter un aliment ».
ÉTAT D'ERREUR : « Impossible de lire ton inventaire. », « Tes données sont toujours sur ce téléphone. Recharge la page. », bouton « Recharger ».
```

### 2. Ajout / scan

```text
ÉCRAN « Ajouter un aliment » (plein écran, bouton retour en haut à gauche).
Partie haute : viseur caméra avec un cadre de visée et le texte « Vise le code-barres ». Lien « Saisir à la main » sous le viseur.
Partie basse (produit reconnu) : carte « Yaourt nature, Danone, 4 × 125 g » avec la photo du produit (vignette 72 px à gauche, texte alternatif « Yaourt nature ») et le code « 3033490004743 ». Dans cette carte, un bouton secondaire discret « Changer la photo » (icône photo_camera, hauteur 48 px, style texte vert) : action facultative, hors du parcours principal, jamais obligatoire pour ajouter. Formulaire court, 4 interactions au plus : quantité avec stepper (4) et unité (« pièce ») ; emplacement en 3 boutons segmentés (Frigo sélectionné · Congélateur · Placard) ; date limite (champ date « 13/12/2026 ») ; type de date en 2 boutons segmentés « DLC, à consommer jusqu'au » / « DDM, de préférence avant », avec une aide d'une ligne « Date facultative ». Bouton principal pleine largeur « Ajouter au frigo ».
ÉTATS D'ERREUR (3 petites cartes d'aperçu, chacune ouvre le formulaire manuel en conservant le code) :
- « Produit inconnu » : « Ce code n'est pas dans la base. Complète le nom, on garde le code. », bouton « Saisir à la main »
- « Caméra refusée » : « Autorise la caméra dans ton navigateur, ou saisis l'aliment. », bouton « Saisir à la main »
- « Hors ligne » : « Pas de réseau : la recherche du produit est impossible. », bouton « Saisir à la main »
Les 3 cartes d'erreur sont neutres (fond blanc, icône et texte #1A1C1A ou #4A5049), jamais en rouge.
ÉTAT « SANS PHOTO » (carte d'aperçu) : formulaire manuel, la carte produit montre la vignette de repli (icône kitchen sur fond #EEF0F2, emplacement Frigo) et le bouton « Ajouter une photo » (facultatif).
```

### 3. À consommer (accueil, à la place de « Que cuisiner ? »)

```text
ÉCRAN « À consommer » (accueil, onglet actif). Il répond à « quoi consommer en premier ? », sans recettes.
En-tête « À consommer », sous-titre « Jeudi 11 décembre ».
Résumé en 2 pastilles : « 1 périmé », « 2 à consommer vite ».
Liste triée par urgence, regroupée sous des intertitres : Périmé → À consommer vite → Encore bon, à vérifier → OK → Sans date, puis par date croissante.
Chaque ligne : vignette photo (56 px, à gauche ; Riz sans photo = vignette de repli du placard, icône shelves sur #EEF0F2), nom, quantité, emplacement (icône + texte : Frigo, Placard…), date et type, badge de statut, bouton rapide « Consommer ».
Données : Poulet émincé (Périmé, DLC hier) · Yaourt nature (À consommer vite, DLC dans 2 jours) · Salade (À consommer vite, DLC demain) · Moutarde (Encore bon, à vérifier, DDM dépassée de 9 jours) · Lait (OK) · Riz (Sans date).
Sous la ligne de la moutarde, une aide d'une ligne : « DDM dépassée : souvent encore bon. Regarde, sens, goûte. »
ÉTAT VIDE : « Rien d'urgent aujourd'hui. », « Tout est OK dans ton stock. », bouton secondaire « Voir l'inventaire ».
ÉTAT D'ERREUR : « Impossible de calculer tes priorités. », bouton « Réessayer ».
```

### 4. Bilan (« Impact »)

```text
ÉCRAN « Bilan » (onglet Bilan actif).
En-tête « Bilan », sous-titre « 30 derniers jours ».
Deux grandes cartes chiffrées côte à côte : « 18 consommés à temps » (icône check_circle, vert) et « 3 jetés » (icône delete, neutre, sans culpabiliser). Le chiffre est toujours accompagné de son libellé.
Phrase d'encouragement : « 86 % de tes aliments ont été consommés à temps. »
Liste « Derniers mouvements » : Yaourt nature, consommé, 9/12 · Pain de mie, jeté, 7/12 · Moutarde, consommée après DDM (« Encore bon »), 5/12.
ÉTAT VIDE : « Pas encore de bilan. », « Consomme ou jette un aliment pour voir ton bilan ici. », bouton secondaire « Voir l'inventaire ».
ÉTAT D'ERREUR : « Impossible de calculer le bilan. », bouton « Réessayer ».
```

---

## Étape 2 : web

Mêmes 4 écrans, avec le **bloc commun + variante web**, `deviceType: DESKTOP`, même contenu et mêmes libellés. Seule la mise en page change.

Méthode retenue pour garantir la même charte : chaque écran web est produit par `generate_variants` **à partir de l'écran mobile relu et corrigé** (`deviceType: DESKTOP`, `aspects: [LAYOUT]`, `creativeRange: REFINE`, 1 variante). Le prompt de variante reprend la variante web, la mise en page du tableau ci-dessous, et rappelle les valeurs réellement utilisées sur mobile (badges : couleurs du bloc STATUTS, rayon 8 px, texte 12 px semi-gras ; cartes : blanc, rayon 12 px, padding 16 px, nom 16 px gras, méta 14 px).

Écrans Stitch (projet `2547203423595307700`) :

| Écran | Mobile | Web |
|---|---|---|
| Inventaire | `4cb96cee65064b3c9eaaf7535ff71491` (capture `5538a263bb794619978c6785a3ddc124` : sans vignettes, badges hors charte, puces qui débordent). Candidats à revoir, apparus en retard : `099d374981ac4c42af96235cf78db930` « (Variante) », issu de `ac12a205…` (relance 2, capture `5a4c53618aec4d0699e054794c6401ef`) ; `c432c0183a544163b08c7b21d2fa27e0` « (Variante affinée) » (relance 1, capture `7a159b4a2a314cc988691add6f879305`) | `b497170f2e7e4af78a4cc3b6a0204b37` (capture `b429dfd16ba442bca62ce7c8dd11fc33`). Candidat à revoir, apparu en retard : `bce2dbe804ca4ab0b1b0aad8a88e4635` « (Bureau - Variante affinée) » (capture `0472aefa51fa4a95991bb925dcfbfda6`) |
| Ajout / scan | `b1767eb7d7914de3b6b723866088e345` (retenu ; capture `125c3d16159442ebb0c2d79ca0b14c16`) | `b18be01f53994e35910af221c096c216` (relance 2, renvoyé par l'appel ; capture `bf96dc8bc7c24138bd6365bdf6a51285`), à relire. Apparus en retard : `8cf3f0012c8743dbb713e0c068d05260` (capture `6dad2660c0d1471db8cc772cb4aa27b0`), `d6158892b6d744a18131906eb58f8d0c` (capture `0b473bddafb54ba28f93b1a9563eef3c`) |
| À consommer | `ac12a205e62947e1bd577830683ccd07` (retenu, revu visuellement : conforme ; capture `e779d427a0c04a36ad45e7217bf1489a`). Écartés : `f704360b2f77490590849880d31f051a` (capture `ab59bd3cda374d74b9978291ca95025c`), `385da275cb164e2b9d78cc1794570507` « (Variante affinée) » apparu en retard (capture `654f45727c2f48a99f68638518774f1a`), non relu | `5faf99d7ee01490dab9ed46a36ebbfbb` « (Bureau 1280 px) » (relance 2, appel expiré puis apparu ; capture `36cb69515e0c4604b92866d0ecec07cd`), à relire. Apparus en retard : `127f4003be194583968373abbe88d2c0` (capture `d90a3ebaccbe413eabfb425b852263b4`), `adb1bb1eae0d486c8fd825d770fede70` (capture `01b739b7e4bb4333bdf3cafe60c660f3`) |
| Bilan | `28f5d1f755674d1683402c327f99b03f` | `ecf5dab9814d480585aafcee83afc24e` |

Relance du 11/12/2026 (5 appels `generate_variants`, REFINE, 1 variante, prompts autonomes avec les hex du bloc STATUTS, vignettes 56 px et repli par emplacement, erreurs sans rouge, puces tenant dans 360 px) : les 5 ont expiré, aucun identifiant renvoyé, rien de nouveau dans `list_screens` ni `get_project` juste après. Pas de seconde tentative. Ces appels ont fini par aboutir : leurs écrans sont apparus plus tard sur le canevas (voir tableau).

Relance 2 du 11/12/2026 (3 appels `generate_variants`, 1 variante, prompts courts) : Ajout web renvoyé (`b18be01f…`) ; À consommer web et Inventaire mobile expirés, puis apparus juste après dans `list_screens` (`5faf99d7…`, `099d3749…`). Pas de seconde tentative.

Écrans écartés, conservés et non supprimés : `2f53d6602fe646c987deaa9c2bf9b8f9` (Inventaire antérieur), `fdc9f4884d8744a9b3ca4a4b5ca8ca45` (Bilan avant correction), `6c0406df591f4c93b23b53443d30d21f` (Ajout avant correction, remplacé par sa variante).

Limites constatées de l'API Stitch (MCP) le 11/12/2026 :
- `edit_screens` rend un rapport et des opérations DOM, mais l'HTML stocké de l'écran ne change pas : chaque appel suivant repart de l'HTML d'origine. Seul `generate_variants` crée un écran persistant.
- Les variantes ne sont pas posées sur le canevas tout de suite : `list_screens` ne les liste pas, seul `get_screen` avec leur identifiant les retrouve. Une variante dont l'appel expire est introuvable sur le moment, mais peut apparaître plus tard sur le canevas (cas de `ac12a205…` et `b1767eb7…`) : relancer `list_screens` plus tard avant toute nouvelle génération.

Mise en page web :

| Écran | Mise en page web |
|---|---|
| Inventaire | Filtres en haut, tableau ou grille de cartes sur 2 colonnes, panneau de détail à droite pour l'aliment sélectionné |
| Ajout / scan | Deux colonnes : viseur caméra (ou zone « Saisir le code ») à gauche, formulaire à droite |
| À consommer | Groupes de statut en colonnes ou en sections larges, résumé en tête |
| Bilan | Les deux cartes chiffrées et la phrase en haut, derniers mouvements en tableau |

---

## Étape 3 : du design au code (sans copier le HTML)

1. Lire le design system et les écrans avec `get_project` et `get_screen`, sans télécharger le HTML.
2. Reporter les valeurs dans `src/ui/tokens.css`, sous forme de propriétés CSS personnalisées : couleurs, statuts, espacements, rayons, typographie. La police est la police système, car toute police distante est interdite.
3. Vérifier le contraste des paires texte/fond par un test Vitest (≥ 4,5:1).
4. Premier composant : `StatusBadge`, qui reçoit un `FreshnessStatus` (`src/domain/types.ts`) et affiche une icône SVG en ligne + un libellé. Il est testé avec `react-dom/server`, sans nouvelle dépendance.
