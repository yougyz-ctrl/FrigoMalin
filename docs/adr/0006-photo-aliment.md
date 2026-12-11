# ADR-0006 : Photo de l'aliment (Open Food Facts ou appareil), stockée localement

- **Statut** : Accepté
- **Date** : 2026-12-11
- **Décision** : acceptée par l'équipe le 2026-12-11, avec les recommandations des points à trancher : S6 (Should), stockage en `ArrayBuffer`, pas de nouvelle tentative au retour du réseau, `version(2)`, mention CC BY-SA dans « À propos »
- **Amende** : `docs/mvp.md` (nouvelle ligne S6, critère M5), `CLAUDE.md` (interdit réseau), ADR-0001 (schéma Dexie `version(2)`)

## Contexte

L'équipe a décidé que chaque aliment affiche une photo : par défaut la photo de face fournie par Open Food Facts au scan, remplaçable par une photo de l'utilisateur (appareil ou galerie) ; sans photo (saisie manuelle, produit inconnu, hors ligne), une vignette de repli locale (SVG en ligne). Reste le comment, sous cinq contraintes :

1. **M5** (`docs/mvp.md` §2) : « la seule requête vers un tiers est un `GET` Open Food Facts contenant uniquement le code-barres » ; inventaire affiché hors ligne.
2. **M1** : ≤ 4 interactions après détection ; tout échec mène au formulaire manuel.
3. **Vie privée et forfait de Léa** (`PRODUCT.md` §2, §6) : aucune donnée personnelle ne part ; chaque Ko réseau compte.
4. **`CLAUDE.md`** : `fetch(` n'apparaît que dans le client Open Food Facts de `src/data` ; domaine pur.
5. **ADR-0001 / ADR-0002** : Dexie confiné à `src/data`, schéma versionné ; budget de 150 Ko de JS initial min+gzip.

Fait vérifié le 2026-12-11 : `curl -sI` sur une URL `image_front_small_url` réelle (`images.openfoodfacts.org/images/products/301/762/042/2003/front_en.879.200.jpg`) renvoie `200`, `Content-Type: image/jpeg`, `Content-Length: 10584` et `Access-Control-Allow-Origin: *`. Un `fetch` CORS depuis le navigateur est donc possible.

## Options

**A. Origine et affichage de la photo Open Food Facts**
- A1. `<img src>` pointant vers `images.openfoodfacts.org`, à chaque affichage.
- A2. A1 plus un cache d'exécution du service worker.
- A3. **Téléchargement unique par le client Open Food Facts (`src/data`), à l'ajout, puis stockage local et affichage par URL `blob:`.**

**B. Stockage**
- B1. Champ Blob dans `items`.
- B2. **Table `photos` indexée par `itemId`** (`version(2)`).
- B3. Cache du service worker.

**C. Photo de l'utilisateur**
- C1. **`<input type="file" accept="image/*">` sans `capture`.**
- C2. `getUserMedia` et viseur maison.
- C3. Bibliothèque de capture ou de compression.

## Comparaison

| Critère | Méthode de mesure | A1 | A2 | A3 |
|---|---|---|---|---|
| Requêtes tierces à l'affichage | Playwright : requêtes hors origine pendant l'affichage de l'inventaire | 1 par carte et par ouverture | 0 si en cache | 0 |
| Hors ligne | Playwright `setOffline(true)` : photo visible | Non | Oui, si déjà vue | Oui |
| Contrôle `git grep 'fetch('` | Revue | Échappe au contrôle (balise dans `ui`) | Échappe au contrôle | Couvert |
| Quota | `navigator.storage.estimate()` | 0 | Réponses opaques : forte surestimation sous Chrome (~7 Mo par réponse) | ~25 Ko par aliment |
| Testabilité Vitest | Doublures écrites à la main | Non testable | Non testable | `fake-indexeddb` et faux `ImageResizer` |

B2 plutôt que B1 : la liste ne charge pas les images, et `StockItem` reste sans Blob. C1 plutôt que C2/C3 : 0 Ko, aucune autorisation, sélecteur natif accessible proposant galerie et appareil photo (`capture` masquerait la galerie sur Android).

## Proposition

1. **Requête produit** : `GET https://world.openfoodfacts.org/api/v2/product/{code}?fields=product_name,product_name_fr,image_front_small_url`, avec `referrerPolicy: 'no-referrer'`, `credentials: 'omit'` et un délai de 5 s (`AbortController`). `fields=` ramène la réponse à ~1 Ko.
2. **Image** : si `image_front_small_url` est une URL `https://images.openfoodfacts.org/images/products/…`, le même client (`src/data`) la télécharge en arrière-plan, avec les mêmes options ; abandon au-delà de 1 Mo ou si le `Content-Type` n'est pas `image/*`. Toute autre URL est ignorée. L'ajout de l'aliment n'attend jamais l'image.
3. **Réduction** : un adaptateur injectable `ImageResizer` (`src/data`, sans dépendance : `createImageBitmap(blob, { imageOrientation: 'from-image' })` puis canvas) réduit l'image à 240 px au plus sur le côté long, en JPEG qualité 0,7 ; au-delà de 60 Ko, nouvel essai en 0,5, sinon abandon. Le réencodage retire l'EXIF (GPS). L'original n'est jamais conservé.
4. **Stockage** : nouvelle table Dexie `photos` (`version(2)`, `photos: 'itemId'`), enregistrements `{ itemId, source: 'open-food-facts' | 'utilisateur', type, bytes: ArrayBuffer }`. Pas de fonction `upgrade` (aucune donnée transformée). Écriture dans une transaction distincte de l'aliment (une `QuotaExceededError` n'annule jamais l'ajout) ; purge dans la transaction de sortie du stock (consommé, jeté) et de suppression.
5. **Priorité** : un import Open Food Facts n'écrase jamais une photo `utilisateur`.
6. **Photo de l'utilisateur** : `<input type="file" accept="image/*">` sans `capture`, sur la fiche aliment ou en option du formulaire, hors des 4 interactions de M1. Même réduction, stockage local uniquement.
7. **Affichage** : `ui` lit la photo par le dépôt (hook `useItemPhoto(itemId)`) et crée une URL `blob:`, révoquée au démontage et au changement de photo. `<img alt="">` à dimensions fixes, car le nom est déjà dans la carte ; sans photo, SVG en ligne `aria-hidden="true"`. La photo ne signale jamais un statut.
8. **Domaine inchangé** : `src/domain/types.ts` ne connaît pas la photo. `PhotoSource`, `PhotoRepository` et `ImageResizer` vivent dans `src/data/photos.ts`.
9. **Service worker** (ADR à venir) : aucun cache d'exécution pour `*.openfoodfacts.org`.

## Points à trancher par l'équipe

1. Priorité **S6 (Should)** — la limite de 5 Must est atteinte et M1 à M5 restent valables sans photo — ou ajout à un Must existant.
2. Stockage en `ArrayBuffer` (recommandé : plus sûr sur anciens Safari et sous `fake-indexeddb`) ou en `Blob` natif.
3. Pas de nouvelle tentative d'import au retour du réseau (recommandé).
4. Respect de `navigator.connection.saveData` (forfait de Léa) en n'important pas l'image.
5. `version(2)`, ou modification directe de la version 1, le schéma n'étant pas encore publié.
6. Emplacement de la mention CC BY-SA des images Open Food Facts (par exemple « À propos »).
7. Taille de la vignette dans la carte (hypothèse : 56 à 64 px) et SVG de repli : à fixer par le designer.

## Conséquences

**Positives**
- 0 requête tierce à l'affichage ; photos visibles hors ligne.
- Contrôle réseau inchangé : `fetch(` reste dans le seul client Open Food Facts.
- 0 dépendance, ~1 à 2 Ko de code ; `fields=` réduit la réponse produit de plusieurs dizaines de Ko à ~1 Ko.
- Les photos de l'utilisateur ne quittent pas l'appareil et sont débarrassées de l'EXIF.

**Négatives**
- Une seconde requête tierce par scan (5 à 25 Ko) : le critère M5 doit être reformulé.
- Un même produit scanné deux fois stocke deux photos, jusqu'à S2 (la photo Open Food Facts passera alors dans le cache produit indexé par code-barres, `version(3)`).
- Licence CC BY-SA des images Open Food Facts : mention de la source due.
- Ni jsdom ni Node n'ont de canvas : le redimensionnement réel n'est couvert que par Playwright.

## Critère de validation

- **Vitest** (`fake-indexeddb`, faux `ImageResizer`, faux `fetch`) : import réussi puis photo lue ; 404, délai dépassé, mauvais domaine ou `Content-Type` invalide → aucune photo, aliment intact ; l'import n'écrase pas une photo `utilisateur` ; sortie du stock ou suppression → 0 photo restante ; quota dépassé sur la photo → aliment enregistré.
- **Playwright** : critère M5 reformulé (ci-dessous) ; critère M1 inchangé (≤ 4 interactions, photo non touchée).
- **Poids** : écart de `vite build` (gzip) ≤ 3 Ko.
- `git grep --untracked -n -F -e 'fetch(' -- src` ne trouve que le client Open Food Facts.

Rédaction proposée du critère M5 pour `docs/mvp.md` :

> **Étant donné** l'application de production déjà visitée et 3 aliments enregistrés, dont 1 ajouté par scan avec photo (Open Food Facts et `images.openfoodfacts.org` simulés par `page.route`, image servie avec `Access-Control-Allow-Origin: *`), **quand** je la recharge hors ligne (`context.setOffline(true)`) puis rejoue un parcours complet en ligne, **alors** les 3 aliments et la photo s'affichent hors ligne (image en `blob:`), le manifeste et le service worker sont actifs, et les seules requêtes vers un tiers sont des `GET` Open Food Facts : au plus une vers `world.openfoodfacts.org/api/v2/product/{code}` (paramètre `fields` seul) et au plus une vers `images.openfoodfacts.org/images/products/…`, émises au scan, sans en-tête `Referer` ni cookie ; **et quand** l'image répond 404, **alors** l'aliment est ajouté avec la vignette de repli. — Seuils : 3/3 aliments et 1/1 photo hors ligne ; 0 requête tierce hors des deux hôtes ; ≤ 2 requêtes tierces par scan, 0 à l'affichage ; 0 `Referer`.

Ligne proposée pour la priorisation : `| S6 | Photo de l'aliment : photo de face Open Food Facts téléchargée au scan et stockée localement, remplaçable par une photo de l'appareil ou de la galerie ; vignette de repli locale sans photo | Should | Camille, Karim | Reconnaissance d'un coup d'œil ; facultative, hors des 4 interactions de M1 (ADR-0006) |`

## Critère de retour en arrière

- **Signal 1** : CORS retiré sur `images.openfoodfacts.org`. **Sortie** : abandonner la photo Open Food Facts ; garder la photo de l'utilisateur et la vignette de repli. Schéma et `ui` inchangés : la source `open-food-facts` n'est simplement plus écrite.
- **Signal 2** : stockage mesuré > 5 Mo pour 100 aliments, ou plainte sur le forfait. **Sortie** : passer à `image_front_thumb_url`, ou désactiver l'import quand `saveData` est vrai.
- **Coût** : limité à `src/data` si la frontière est respectée.
