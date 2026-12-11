# ADR-0007 : Détection du code-barres

- **Statut** : Accepté
- **Date** : 2026-12-11
- **Décision** : acceptée par l'équipe le 2026-12-11, avec les recommandations des points à trancher : natif seul (option 1), clé GTIN validée dans `src/domain/barcode.ts`, simulation Playwright par `addInitScript`, pas d'arrêt automatique de la caméra, critère M1 à 4/4 cas d'échec
- **Referme** : hypothèse H4 et point ouvert n° 1 de `docs/architecture.md` §3
- **Amende** : `docs/architecture.md` (H4), `docs/mvp.md` (critère M1 : 4 cas d'échec au lieu de 3), `CLAUDE.md` (une vérification de plus)

## Contexte

M1 (`docs/mvp.md` §2) promet un ajout par scan en 4 interactions au plus après la détection. Il exige aussi que chaque échec mène au formulaire manuel avec le code conservé. La détection passe par « un adaptateur de scan remplaçable » (`docs/mvp.md`, « Choix de testabilité »), injecté et jamais appelé directement par un composant (`.claude/rules/ui.md`). Restent à décider la technologie de détection, la couche de l'adaptateur et la façon de le simuler dans les tests.

Contraintes :

1. **Budget** (ADR-0002) : 150 Ko de JS initial min+gzip au maximum. React et Dexie en prennent déjà environ 85 à 90 Ko, ordre de grandeur à mesurer.
2. **M5 et vie privée** : aucune requête vers un tiers hors des `GET` Open Food Facts de l'ADR-0006. Pas de CDN, donc pas de WASM téléchargé ailleurs que depuis GitHub Pages.
3. **Couches** (ADR-0004, `.oxlintrc.json`) : un fichier hors de `src/domain`, `src/data` ou `src/ui` est signalé « Fichier hors couche » dès qu'il importe React ou Dexie. `CLAUDE.md` ne prévoit que ces trois dossiers.
4. **Testabilité** : la caméra n'est pas pilotable de façon fiable en CI. Le Chromium headless de Playwright sous Linux n'expose probablement pas `BarcodeDetector` (à vérifier).
5. **Accessibilité** (`docs/mvp.md` §1) : 0 violation axe à 360 × 740 px, un message clair pour chaque erreur.
6. **Forfait de Léa** : chaque Ko téléchargé compte, y compris dans le précache du service worker.

Compatibilité de `BarcodeDetector` en décembre 2026, à vérifier sur appareil :

- **Pris en charge** : Chrome Android, Samsung Internet et Edge Android (moteur Chromium, ML Kit sur l'appareil).
- **Non pris en charge par défaut** : Safari iOS et tous les navigateurs iOS, qui imposent WebKit. Sur Safari, l'API reste derrière un drapeau expérimental.
- **Non pris en charge** : Firefox.

## Options

1. **Natif seul.** `BarcodeDetector` avec `ean_13`, `ean_8`, `upc_a` et `upc_e`, sans bibliothèque. Si l'API manque, ou si un format manque dans `getSupportedFormats()`, le formulaire manuel s'ouvre.
2. **Natif, avec repli par une bibliothèque chargée à la demande.** Même chose, mais si l'API est absente, un `import()` dynamique charge un décodeur JS ou WASM. Candidats, tous à mesurer :
   - `@zxing/library` et `@zxing/browser` : JS pur, plusieurs dizaines de Ko gzip ;
   - `@ericblade/quagga2` : codes 1D seulement ;
   - `zxing-wasm`, ou la prothèse `barcode-detector` qui l'utilise : environ 10 Ko de JS, plus un WASM de plusieurs centaines de Ko. **Ce WASM est chargé par défaut depuis un CDN (jsDelivr), ce qui viole M5** : il faut l'héberger soi-même.
3. **Bibliothèque seule.** Une seule implémentation pour tous les navigateurs (zxing JS ou WASM), dans le bundle initial ou chargée à la demande.

## Comparaison

| Critère | Méthode de mesure | 1. Natif seul | 2. Natif + repli à la demande | 3. Bibliothèque seule |
|---|---|---|---|---|
| JS initial ajouté | `vite build` (gzip), écart avant/après | ~1 à 2 Ko de code, 0 dépendance | ~1 à 2 Ko ; le décodeur est dans un fichier séparé | Dans le bundle initial : budget de 150 Ko probablement dépassé. À la demande : comme l'option 2 |
| Octets téléchargés par Léa | Taille du fichier séparé ; présent ou non dans le précache du service worker | 0 | 0 sur Android si le fichier n'est pas précaché ; des dizaines de Ko (JS) à des centaines de Ko (WASM) sur iOS, au premier scan | Le décodeur pour tout le monde, Android compris |
| Scan sur Chrome Android | Test manuel, EAN-13 réel, appareil réel | Oui, décodage par le système | Oui (natif) | Oui, plus lent et plus gourmand en batterie (à mesurer) |
| Scan sur iOS (Safari, PWA installée) | Test manuel sur iPhone | **Non** : formulaire manuel avec saisie du code | Oui, si `getUserMedia` marche en mode installé (à vérifier ; `<video playsinline muted>` obligatoire) | Oui, même réserve |
| Scan sur Firefox Android | Test manuel | Non : formulaire manuel | Oui | Oui |
| Requêtes tierces (M5) | Playwright : requêtes hors origine | 0 | 0 si le décodeur est servi par GitHub Pages ; violation s'il vient d'un CDN | Idem |
| Testabilité Vitest | Nombre de doublures écrites à la main | Faux `BarcodeDetector` et faux `mediaDevices` injectés | Idem, plus un faux chargeur ; le vrai décodeur n'est couvert qu'en manuel | Le décodeur réel ne tourne pas dans jsdom (pas de canvas) : il faut une doublure |
| Testabilité Playwright | Scénarios sans caméra réelle | `addInitScript` remplace `BarcodeDetector` et `getUserMedia` | Deux chemins à simuler, dont le repli | Il faut une vraie image de code-barres injectée dans le flux (`--use-file-for-fake-video-capture`), fragile |
| Accessibilité | axe à 360 px, revue | Écran du viseur seul à rendre accessible | Idem, plus un état « chargement du décodeur » | Idem |
| Vie privée | Revue | Images décodées sur l'appareil | Idem | Idem |
| Dépendance à décider (`CLAUDE.md`) | `package.json` | Aucune | Une, que cet ADR doit nommer | Une |

## Proposition

1. **Option 1, natif seul.** Les écrans ne dépendent que de l'interface `Scanner`. Ajouter plus tard l'option 2 ne demanderait qu'une seconde implémentation et une ligne de `main.tsx`, sans changer les écrans.

2. **Interface et emplacement : `src/ui/scanner.ts`**, sur le modèle de `src/ui/clock.ts` (ADR-0005). Raisons :
   - l'adaptateur pilote un élément `<video>` et suit le cycle de vie d'un composant ;
   - `navigator`, `window` et `document` sont autorisés dans `src/ui` ;
   - les règles de lint actuelles suffisent.

   Ce qui est écarté :
   - **un dossier `src/adapters/`** : il contredit la structure à trois couches de `CLAUDE.md` et le message « Fichier hors couche » de `.oxlintrc.json`, et il faudrait amender l'ADR-0004 ;
   - **`src/data`** : la caméra n'est pas une source de données persistées. L'`ImageResizer` de l'ADR-0006 y vit, mais il traite un `Blob` déjà obtenu.

   Forme proposée :
   ```ts
   export type ScanOutcome =
     | { kind: 'detecte'; code: string }
     | { kind: 'non-pris-en-charge' }   // API absente ou format EAN/UPC manquant
     | { kind: 'refuse' }               // NotAllowedError
     | { kind: 'camera-indisponible' }  // NotFoundError, NotReadableError, OverconstrainedError
     | { kind: 'annule' }               // signal interrompu (sortie de l'écran)
   export type Scanner = {
     isSupported(): Promise<boolean>
     scan(video: HTMLVideoElement, signal: AbortSignal): Promise<ScanOutcome>
   }
   export function createNativeScanner(env: {
     mediaDevices: Pick<MediaDevices, 'getUserMedia'>
     detectorClass: BarcodeDetectorClass | undefined   // globalThis.BarcodeDetector, injecté
   }): Scanner
   ```
   Les types minimaux de `BarcodeDetector` sont déclarés localement, faute de types fournis par TypeScript (à vérifier avec TS 7). Le lint interdit `as` : le `.d.ts` évite d'en écrire.

3. **Ordre des opérations.** On vérifie d'abord la prise en charge (`'BarcodeDetector' in globalThis`, puis `getSupportedFormats()` contient `ean_13`). On n'ouvre la caméra (`getUserMedia({ video: { facingMode: 'environment' }, audio: false })`) qu'ensuite. Sur iOS ou Firefox, l'utilisateur ne voit donc jamais de demande d'autorisation inutile.

4. **Détection.** Une boucle sur `requestVideoFrameCallback`, sinon environ toutes les 150 ms. Un code n'est accepté que si sa clé de contrôle GTIN est valide (point à trancher n° 3), puis la boucle s'arrête.

5. **Arrêt du flux.** Toutes les pistes sont arrêtées (`track.stop()`) dans quatre cas :
   - un code est détecté ;
   - le `signal` est interrompu (démontage, retour, « Saisir à la main ») ;
   - l'application passe en arrière-plan (`visibilitychange` vers `hidden`) ;
   - une erreur survient.

   L'adaptateur supporte le double montage de `StrictMode`.

6. **Assemblage.** `main.tsx` crée `createNativeScanner({ mediaDevices: navigator.mediaDevices, detectorClass: globalThis.BarcodeDetector })` et l'injecte par une prop ou un contexte, comme l'horloge. Aucun composant n'appelle `getUserMedia` ni `BarcodeDetector`.

7. **Repli (M1).** Toute issue autre que `detecte` ouvre le formulaire manuel, et un message clair en dit la raison (exigence transverse), par exemple :
   - non pris en charge : « Le scan n'est pas disponible sur ce navigateur : saisis le code-barres ou le nom. » ;
   - refus : « Accès à la caméra refusé : saisis le code-barres ou le nom. »

   Le formulaire accepte un code saisi au clavier (`inputmode="numeric"`), qui déclenche la même recherche Open Food Facts (ADR-0006). C'est le chemin principal sur iOS.

8. **Accessibilité du viseur.**
   - Un bouton « Saisir à la main » toujours visible et atteignable au clavier.
   - Aucune limite de temps imposée (WCAG 2.2.1).
   - `<video muted playsinline>` est décoratif ; une consigne en texte l'accompagne.
   - Le code détecté est annoncé dans une région `role="status"`.
   - Une vibration éventuelle ne remplace jamais le texte.
   - L'animation du viseur est coupée sous `prefers-reduced-motion`.

9. **Tests.**
   - **Vitest** : `createNativeScanner` reçoit un faux `detectorClass` et un faux `mediaDevices`. Les écrans reçoivent un faux `Scanner`.
   - **Playwright** : `page.addInitScript` installe un faux `BarcodeDetector` (`getSupportedFormats`, `detect` qui renvoie un code fixé) et un faux `getUserMedia` (flux `canvas.captureStream()`, ou rejet `NotAllowedError`). Pour le cas « non pris en charge », il supprime `BarcodeDetector`. On teste ainsi le vrai adaptateur de production, sans code de test dans le build, comme `page.clock` (ADR-0005, D1).

## Points à trancher par l'équipe

1. **Repli iOS.** Natif seul (recommandé pour le POC) ou option 2 dès maintenant ? À décider après avoir demandé en entretien quel téléphone ont Camille, Karim et Léa, et sur quel appareil se fera la démonstration. Aucune mesure en production n'est possible : pas d'analytics (M5).
2. **Simulation en Playwright.** `addInitScript` sur les API du navigateur (recommandé, aucun code de test en production) ou adaptateur factice choisi au démarrage (`--mode e2e`, donc un build différent de la production).
3. **Validation du code.** Clé de contrôle GTIN dans `src/domain/barcode.ts` (fonction pure testée, utilisée aussi pour le code saisi à la main), ou aucune validation, en laissant Open Food Facts répondre `inconnu`.
4. **Critère M1.** Ajouter le cas « scan non pris en charge » aux cas d'échec : 4/4 au lieu de 3/3.
5. **Si l'option 2 est retenue plus tard** :
   - quelle bibliothèque (à nommer dans cet ADR, `CLAUDE.md` l'exige) ;
   - décodeur précaché par le service worker (scan hors ligne sur iOS) ou mis en cache au premier usage (aucun octet pour les utilisateurs Android) ;
   - WASM obligatoirement servi depuis `/frigomalin/`.
6. **Arrêt automatique.** Couper la caméra après N secondes sans détection, avec une proposition de saisie manuelle, ou la laisser ouverte jusqu'à une action de l'utilisateur (WCAG 2.2.1 : pas de délai imposé sans moyen de le prolonger).

## Conséquences

**Positives**
- 0 dépendance, environ 1 à 2 Ko gzip : le budget de 150 Ko (ADR-0002) est préservé.
- 0 requête réseau de plus ; les images sont décodées sur l'appareil.
- Pas de demande d'autorisation de la caméra là où le scan est impossible.
- L'adaptateur de production est testé de bout en bout sans caméra et sans code de test dans le build.
- Rangement cohérent avec `clock.ts` ; lint inchangé.

**Négatives**
- **Pas de scan sur iPhone ni sur Firefox** : la promesse « un scan au lieu d'une saisie » (`PRODUCT.md`) se réduit, sur ces appareils, à la saisie du code ou du nom. M1 reste satisfait par le repli, pas la promesse.
- Le chemin réel de détection n'est couvert que par un test manuel sur Android : Playwright simule l'API.
- Types de `BarcodeDetector` à maintenir localement.

## Critère de validation

- **Vitest, adaptateur** (faux `detectorClass` et `mediaDevices`) :
  - API absente, ou `getSupportedFormats()` sans `ean_13` : `non-pris-en-charge`, et `getUserMedia` jamais appelé ;
  - `NotAllowedError` : `refuse` ;
  - `NotFoundError` ou `NotReadableError` : `camera-indisponible` ;
  - code détecté : `detecte` avec le code ;
  - `abort()`, ou fin de la détection : chaque piste reçoit `stop()` exactement une fois.
- **Vitest, domaine** (si le point 3 est retenu) : clé GTIN valide et invalide pour EAN-13, EAN-8, UPC-A et UPC-E.
- **Playwright** (360 × 740, `addInitScript`) :
  - code connu détecté : aliment sur l'accueil, en 4 interactions au plus après la détection ;
  - non pris en charge, caméra refusée, produit inconnu, réseau coupé : formulaire manuel, code conservé quand il existe (4/4) ;
  - au départ de l'écran de scan, 0 piste active (compteur du faux `getUserMedia`) ;
  - 0 violation axe sur l'écran de scan, 0 px de défilement horizontal.
- **Poids** : écart de `vite build` (gzip) ≤ 2 Ko ; `package.json` sans nouvelle dépendance.
- **Réseau** : critère M5 inchangé (0 requête tierce hors des `GET` de l'ADR-0006).
- **Confinement** : `git grep --untracked -n -e 'getUserMedia' -e 'BarcodeDetector' -- src ':!*.test.*'` ne trouve que `src/ui/scanner.ts` et sa déclaration de types.
- **Manuel** : sur Chrome Android, un EAN-13 réel détecté en moins de 3 s ; sur Safari iOS (onglet et PWA installée), formulaire manuel direct, sans demande d'autorisation de la caméra.

## Critère de retour en arrière

- **Signal** : les entretiens montrent qu'au moins une persona est sur iPhone, ou la démonstration se fait sur iOS.
- **Sortie** : passer à l'option 2 par un nouvel ADR qui nomme la bibliothèque. On ajoute une seconde implémentation de `Scanner`, chargée par `import()` quand `isSupported()` est faux, et on modifie une ligne de `main.tsx`. Les écrans, le domaine, `src/data` et les scénarios Playwright ne changent pas, à un scénario près (chemin de repli).
