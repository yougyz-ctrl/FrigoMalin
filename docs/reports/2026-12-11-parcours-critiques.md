# Rapport : tests e2e des parcours critiques (phase 2 sur 2)

## 1. Demande et statut final

**Demande** : écrire 3 tests Playwright dans `e2e/parcours-critiques.e2e.ts` et les jouer à deux résolutions, mobile 360 × 740 et bureau 1280 × 800. Le fichier boucle sur `test.describe` et `test.use({ viewport })`, sans modifier `playwright.config.ts`. Seuls les fichiers de test pouvaient changer.

**Statut final : KO, rouge volontairement.** Les 3 parcours passaient aux deux résolutions, soit 6 tests. L'humain a ensuite décidé que l'image devait être téléchargée au scan, ce qui a amené à vérifier ce moment dans le test. Cette vérification révèle un défaut du code de production (§5, point 1) : le test « ajout par scan avec photo » est donc rouge aux deux résolutions, et les deux autres restent verts. Le tableau ci-dessous donne les résultats d'avant cette vérification.

| Vérification | Résultat | Source |
|---|---|---|
| `npm run typecheck` | vert | tester |
| `npm test` | 362/362 | tester |
| `npm run lint` | vert | tester |
| `playwright test e2e/parcours-critiques.e2e.ts --repeat-each=3` | 18/18, aucun échec au hasard | tester |
| `npm run test:e2e` | 42/42 | tester |
| `playwright test e2e/parcours-critiques.e2e.ts --reporter=html` | 6/6 en 6,5 s | relance du 11/12/2026, rapport HTML dans `playwright-report/` |

## 2. Scénarios couverts

| # | Parcours | Assertions principales | Critères |
|---|---|---|---|
| 1 | Ajout par scan, avec photo : Nutella trouvé sur Open Food Facts, rangé au Placard, DDM à J+60 | carte présente sur l'accueil ; `<img>` en `blob:`, attendue par `expect.poll` ; 1 requête API et 1 seule requête d'image ; photo toujours en `blob:` après rechargement en ligne, puis hors ligne, sans nouvelle requête d'image | M1, M5, ADR-0006 |
| 2 | Ajout manuel d'une crème fraîche en DLC à J+1, sur une base semée | carte insérée entre le yaourt (J) et la DDM dépassée ; statut « À consommer vite » ; même ordre et même statut après rechargement | M1, M2 |
| 3 | Priorisation, filtre, puis suppression, sur une base semée | ordre Périmé → À consommer vite → DDM dépassée → OK → Sans date ; la DDM dépassée n'affiche jamais « Périmé » ; le filtre Congélateur ne garde que les petits pois ; « Yaourt nature » est supprimé après confirmation et ne revient pas au rechargement | M2, M3 |

## 3. Garanties de stabilité

- **Jour figé** : `page.clock.setFixedTime(noonOf(TODAY))`, avec le fuseau `Europe/Paris`. Toutes les dates sont calculées par `addDays(TODAY, n)`. Le fichier ne contient ni `Date.now`, ni `new Date()`, ni `waitForTimeout`.
- **Données isolées** : un contexte neuf par test, la base semée par `seed()`, aucune dépendance à l'ordre des tests.
- **Réseau** : les deux hôtes Open Food Facts sont simulés par `page.route`. L'API répond avec `e2e/fixtures/produit-trouve.json` ; l'image est servie en `image/jpeg` avec `Access-Control-Allow-Origin: *`. Une requête non prévue vers ces hôtes, ou une autre méthode que `GET`, fait échouer le test. `trackForeignRequests` fait échouer tout appel vers un autre tiers.
- **Caméra** : `BarcodeDetector` et la caméra sont simulés par `installFakeCamera`, comme dans `scan.e2e.ts`.
- **Économiseur de données** : le test 1 vérifie que `navigator.connection.saveData` n'est pas à `true`, faute de quoi l'import de la photo est volontairement sauté.
- **Service worker** : `serviceWorkers: 'allow'` pour toute la boucle, nécessaire au rechargement hors ligne (comme dans `hors-ligne.e2e.ts`).
- **Sélecteurs** : rôles et noms accessibles (`getByRole`, `getByLabel`), aucune classe CSS. Une seule exception, voir le point ouvert 3.

## 4. Fichiers modifiés

- `e2e/parcours-critiques.e2e.ts` (créé)
- `e2e/support.ts` : reçoit `installFakeCamera`, `CameraScenario`, `ScanProbe` et la déclaration globale `window.__scanProbe`, venus de `scan.e2e.ts`, ainsi que `waitControlled`, venu de `hors-ligne.e2e.ts`
- `e2e/scan.e2e.ts` et `e2e/hors-ligne.e2e.ts` : importent désormais ces aides depuis `support.ts`, sans changement de leurs tests

Aucun fichier de `src/` ni `playwright.config.ts` n'a été modifié.

## 5. Points ouverts

1. **Défaut : l'image est téléchargée à l'enregistrement, pas au scan.** L'humain a décidé que la requête d'image part au scan. Le test le vérifie désormais avant le clic sur Enregistrer (`e2e/parcours-critiques.e2e.ts:137`, `expect.poll(() => off.images.length).toBe(1)`).
   - **Obtenu :** 0 requête après 5 s. Le test échoue 6 fois sur 6 avec `--repeat-each=3`, aux deux résolutions ; les 12 autres exécutions passent. typecheck et lint sont verts.
   - **Chaîne actuelle :** `src/ui/barcodeLookup.ts:60-69` ne fait que lire l'URL de l'image. `src/ui/components/AddItemForm.tsx:219` transmet cette URL au moment de l'enregistrement. `src/ui/App.tsx:117` appelle alors `startPhotoImport` (`src/ui/itemPhoto.ts:35`), qui télécharge l'image (`src/data/photos.ts:77-80`, `src/data/openFoodFacts.ts:99`).
   - **ADR-0006 (Accepté) :** il prévoit un téléchargement en arrière-plan et un stockage dans `photos` avec `itemId` pour clé, sans fixer le moment. Sa priorisation S6 et sa section Playwright parlent d'une photo « téléchargée au scan ».
   - **Conséquence :** télécharger au scan demande de garder l'image en mémoire dans le formulaire jusqu'à l'enregistrement, et de traiter le scan abandonné et le code-barres modifié après le scan. Ce changement de conception demande l'avis de l'`architect` (amendement ou nouvel ADR « Proposé »), puis une correction par `dev-typescript`. Le test doit ensuite passer sans modification.
2. **Image simulée : vérifiée à la main.** Le test sert un PNG de 1 × 1 pixel en `image/jpeg`, faute de JPEG dans `e2e/fixtures/`, et n'exerce donc pas la réduction sur une vraie photo. L'humain a vérifié à la main, le 11/12/2026, que la vraie photo du Nutella s'affiche sur la carte. Aucune fixture n'est ajoutée ; la réduction d'une vraie photo n'a pas de test automatique.
3. **Sélecteur de la vignette.** `card.locator('img')` (ligne 147) dépend de la structure du DOM, ce que `.claude/rules/tests.md` proscrit. La portée reste limitée à une carte trouvée par son rôle. Si la photo reçoit un texte alternatif stable, il faudra passer à `getByRole('img', { name: … })` (lié au point 4 du rapport `pwa-hors-ligne.md` : `alt=""` ou `alt` = nom).
4. **Suppression sous filtre.** Le test supprime « Yaourt nature » après être revenu sur « Tous », et non un aliment pendant que le filtre Congélateur est actif. La raison : le message d'une liste filtrée vide n'est pas spécifié. Ce cas reste à couvrir quand le texte sera fixé.

## 6. Prochaine action

1. Relire le déplacement des aides dans `e2e/support.ts` (relecture prise en charge par l'humain).
2. Point 1 : demander l'avis de l'`architect` sur le téléchargement au scan, puis faire corriger le code par `dev-typescript`, et relancer `e2e/parcours-critiques.e2e.ts` sans le modifier.
3. Intégrer une fois le test vert (Git reste géré par l'équipe).
