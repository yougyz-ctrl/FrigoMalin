# FrigoMalin — Périmètre du POC (MoSCoW)

> Source : [PRODUCT.md](../PRODUCT.md). Ce document traduit le périmètre produit en un périmètre de POC priorisé et testable. Règle : **5 Must au maximum**, chacun vérifié par **un critère mesurable**.

## Cadre technique retenu

| Sujet | Choix |
|---|---|
| Application | React + TypeScript (Vite), PWA installable, utilisable hors ligne |
| Données | 100 % côté client, IndexedDB via Dexie ; aucun backend |
| Hébergement | Statique, GitHub Pages |
| Architecture `src/` | `domain` (règles métier pures) · `data` (Dexie, client Open Food Facts) · `ui` (composants React, écrans) |
| Tests | Vitest pour `domain` et `data` (avec `fake-indexeddb`) ; Playwright pour les parcours bout en bout, viewport mobile 360 px |

**Choix de testabilité** : la date du jour est injectée dans le domaine pour tester les seuils sans dépendre de la date réelle. En Playwright, Open Food Facts est simulé avec `page.route` et la détection du code-barres passe par un adaptateur de scan remplaçable (la caméra n'est pas pilotable de façon fiable en CI).

## 1. Tableau MoSCoW

| # | Fonctionnalité | Priorité | Persona | Justification |
|---|---|---|---|---|
| M1 | Ajouter un aliment par scan du code-barres (Open Food Facts) avec repli manuel : nom, quantité + unité, emplacement, date limite et type DLC/DDM facultatifs | **Must** | Camille | Cœur de la promesse « sans effort » ; le repli manuel couvre produit inconnu, caméra refusée, pas de réseau |
| M2 | Voir quoi consommer en priorité : statut calculé (Périmé · À consommer vite · DDM dépassée · OK · Sans date), accueil trié par urgence, inventaire filtrable par emplacement | **Must** | Camille, Karim, Léa | Répond au problème principal ; la règle DDM porte la différenciation « anti-gaspillage malin » |
| M3 | Mettre à jour le stock : consommer en tout ou en partie, jeter, modifier, supprimer avec confirmation | **Must** | Karim, Léa | Sans mise à jour, l'inventaire devient faux et l'appli est abandonnée |
| M4 | Bilan des 30 derniers jours : consommés à temps / jetés | **Must** | Camille, Léa | Boucle de motivation, inscrite au périmètre MVP |
| M5 | Socle local-first : données persistées dans IndexedDB, PWA installable, utilisable hors ligne, aucune donnée personnelle envoyée | **Must** | Camille, Karim, Léa | Promesse « privée, sans compte » et contrainte d'architecture |
| S1 | Aide contextuelle DLC vs DDM | Should | Léa | Lève la confusion ; le statut seul suffit pour le POC |
| S2 | Cache local des produits déjà scannés (re-scan sans réseau) | Should | Léa, Camille | Économise le forfait, accélère les achats récurrents |
| S3 | Saisie accélérée : dernier emplacement mémorisé, unité par défaut | Should | Camille | Aide à tenir les 30 s, non bloquant |
| S4 | Demande de stockage persistant (`navigator.storage.persist()`) | Should | Tous | Réduit le risque de perte de données à coût quasi nul |
| S5 | Bandeaux « hors ligne » et « nouvelle version disponible » | Should | Léa | Explique pourquoi le scan ne trouve rien sans réseau |
| S6 | Photo de l'aliment : photo de face Open Food Facts téléchargée au scan et stockée localement, remplaçable par une photo de l'appareil ou de la galerie ; vignette de repli locale sans photo | Should | Camille, Karim | Reconnaissance d'un coup d'œil ; facultative, hors des 4 interactions de M1 (ADR-0006) |
| C1 | Export / import JSON de l'inventaire | Could | Tous | Contourne l'absence de sauvegarde |
| C2 | Annuler (undo) une consommation ou un rejet | Could | Karim | Confort ; la modification (M3) couvre l'erreur |
| C3 | Scan en rafale au retour des courses | Could | Camille | Après validation du scan unitaire |
| C4 | Estimation de l'argent économisé | Could | Léa | Demande un prix, absent d'Open Food Facts |
| C5 | Recherche texte dans l'inventaire | Could | Karim | Utile au-delà de quelques dizaines d'aliments |

**Exigences transverses (Definition of Done de chaque Must)** — ce ne sont pas des fonctionnalités, elles s'appliquent à tous les écrans : affichage sur 360 px, contrastes WCAG AA, statut jamais signalé par la seule couleur, message clair pour chaque écran vide ou en erreur. Critère mesurable : sur chaque écran à 360 × 740 px, **0 violation** `@axe-core/playwright` (WCAG 2 AA) et **0 px** de défilement horizontal (Playwright).

## 2. Critères de réussite des « Must »

Convention : *J* désigne la date du jour injectée dans le domaine.

| Must | Critère mesurable (Étant donné / Quand / Alors) | Seuil | Outil |
|---|---|---|---|
| M1 — Ajouter | **Étant donné** un code-barres connu d'Open Food Facts (réponse simulée), **quand** j'enchaîne détection, choix de l'emplacement, saisie de la date et validation, **alors** l'aliment apparaît sur l'accueil ; **et étant donné** un code inconnu, la caméra refusée, le scan non pris en charge par le navigateur (ADR-0007) ou le réseau coupé, **alors** le formulaire manuel s'ouvre avec le code conservé quand il existe. | ≤ 30 s et ≤ 4 interactions après détection ; 4/4 cas d'échec mènent au formulaire manuel | Playwright |
| M2 — Prioriser | **Étant donné** la table de décision des statuts (DLC à J−1, J, J+3, J+4 ; DDM à J−10, J+4 ; congélateur avec DLC à J+2, à J−1 ; congélateur avec DDM à J−1 ; sans date), **quand** le statut est calculé puis la liste triée, **alors** chaque cas obtient son statut attendu (Périmé, À consommer vite, À consommer vite, OK, DDM dépassée, OK, OK, Périmé, DDM dépassée, Sans date), une DDM dépassée n'est jamais « Périmé », le congélateur ne supprime que l'alerte « À consommer vite », et l'ordre est Périmé → À consommer vite → DDM dépassée → OK → Sans date, puis date croissante. | 10/10 cas conformes, 0 DDM affichée « Périmé » | Vitest |
| M3 — Mettre à jour | **Étant donné** un aliment de quantité 4, **quand** j'en consomme 1, puis tente d'en consommer 5, puis consomme les 3 restants, **alors** la quantité passe à 3, la deuxième opération est refusée, et l'aliment sort de l'inventaire avec un mouvement « consommé » enregistré. | Quantité exacte à chaque étape, jamais < 0, 1 mouvement final | Vitest |
| M4 — Bilan | **Étant donné** 2 aliments consommés à J−5 et J−29 (dont un après DDM dépassée), 1 jeté à J−10 et 1 jeté à J−31, **quand** le bilan est calculé, **alors** il indique 2 consommés à temps et 1 jeté. | Compteurs exacts : 2 / 1 | Vitest |
| M5 — Local-first | **Étant donné** l'application de production déjà visitée et 3 aliments enregistrés, dont 1 ajouté par scan avec photo (Open Food Facts et `images.openfoodfacts.org` simulés par `page.route`, image servie avec `Access-Control-Allow-Origin: *`), **quand** je la recharge hors ligne (`context.setOffline(true)`) puis rejoue un parcours complet en ligne, **alors** les 3 aliments et la photo s'affichent hors ligne (image en `blob:`), le manifeste et le service worker sont actifs, et les seules requêtes vers un tiers sont des `GET` Open Food Facts (ADR-0006) : au plus une vers `world.openfoodfacts.org/api/v2/product/{code}` (paramètre `fields` seul) et au plus une vers `images.openfoodfacts.org/images/products/…`, émises au scan, sans en-tête `Referer` ni cookie ; **et quand** l'image répond 404, **alors** l'aliment est ajouté avec la vignette de repli. | 3/3 aliments et 1/1 photo hors ligne ; 0 requête tierce hors des deux hôtes ; ≤ 2 requêtes tierces par scan, 0 à l'affichage ; 0 `Referer` | Playwright |

## 3. Won't (hors POC)

| # | Exclu | Raison |
|---|---|---|
| W1 | Backend (API ASP.NET Core ou proxy vers Open Food Facts) | Contrainte 100 % client et hébergement statique ; Open Food Facts accepte les appels directs du navigateur (CORS) |
| W2 | Partage familial (inventaire commun au foyer), compte, synchronisation entre appareils | Demandent un backend (authentification, stockage central, résolution des conflits), exclu par la contrainte 100 % client (W1) ; limite assumée pour Karim : une seule personne tient l'inventaire du foyer |
| W3 | Notifications push | Demandent un serveur d'envoi ; les alertes s'affichent à l'ouverture |
| W4 | Liste de courses | Ne répond pas à « quoi consommer d'abord » ; première piste après le MVP |
| W5 | Suggestions de recettes | Demandent une base de recettes et un inventaire déjà fiable |
| W6 | Lecture des dates limites par photo (OCR) | Complexe et peu fiable sur mobile |
| W7 | Statistiques avancées | Le bilan sur 30 jours suffit à valider l'usage |
| W8 | Application native (stores) et monétisation | La PWA installable suffit pour valider le produit |

## 4. Points à valider

- **Ordre de tri** (M2) : « Périmé » avant « À consommer vite » ; à confirmer en entretien avec Camille.
- **« Consommé à temps »** (M4) : une consommation après une DDM dépassée compte comme à temps.
- **Sens du « scan »** : code-barres uniquement (pas de lecture de date), à confirmer avec le formateur.