# ADR-0001 : Stockage local, IndexedDB via Dexie ou localStorage

- **Statut** : Accepté
- **Date** : 2026-12-10
- **Décision** : IndexedDB via Dexie, décidé par l'équipe le 2026-12-10, sur proposition de l'agent architect
- **Amendé par** : ADR-0004 (outil de contrôle des frontières)

## Contexte

FrigoMalin est 100 % client, sans backend (`docs/mvp.md`, W1). L'inventaire, les mouvements (consommé, jeté) qui alimentent le bilan à 30 jours, puis éventuellement le cache Open Food Facts (S2), doivent persister sur le téléphone et s'afficher hors ligne (`PRODUCT.md` §6, `docs/mvp.md` M5). `docs/mvp.md` (« Cadre technique retenu ») cite déjà « IndexedDB via Dexie ». Cet ADR met ce choix à l'épreuve et le formalise. `src/` n'existe pas encore : aucune contrainte de code existant.

## Options

Le stockage est comparé **avec et sans bibliothèque** :

1. **IndexedDB avec bibliothèque (Dexie)** : surcouche à IndexedDB, avec schéma versionné, index et requêtes par plage.
2. **IndexedDB sans bibliothèque (API native)** : mêmes capacités de stockage et d'index, sans dépendance. Il faut écrire soi-même les versions de schéma (`onupgradeneeded`), les transactions et les requêtes (`IDBKeyRange`). `idb` (environ 1 à 2 Ko) n'ajoute que des promesses à cette API.
3. **localStorage (API native, sans bibliothèque)** : stockage clé/valeur synchrone. Il ne stocke que des chaînes, donc l'inventaire serait sérialisé en JSON. Une bibliothèque comme localForage ne change rien au problème : elle utilise IndexedDB en dessous.

## Comparaison

Les chiffres sont des ordres de grandeur issus de la documentation des navigateurs et des paquets. Ils sont **à vérifier par mesure** sur le projet.

| Critère | Méthode de mesure | IndexedDB avec Dexie | IndexedDB sans bibliothèque | localStorage |
|---|---|---|---|---|
| Quota | Appeler `navigator.storage.estimate()` sur Chrome Android et iOS Safari | Une fraction importante du disque, de l'ordre de centaines de Mo à plusieurs Go selon le navigateur | Identique (même stockage) | Environ 5 Mo par origine, en chaînes |
| Dépassement du quota | Test qui remplit la base jusqu'à l'erreur | `QuotaExceededError` asynchrone, transaction annulée, données existantes intactes | Identique, mais la gestion d'erreur est à écrire soi-même | `QuotaExceededError` synchrone à l'écriture. Comme on réécrit tout le JSON, l'écriture est perdue |
| Éviction sur iOS Safari | Test manuel : 7 jours sans visite, onglet Safari puis PWA installée | Données effacées après 7 jours sans interaction en navigation Safari (ITP). Une PWA installée y échappe. `navigator.storage.persist()` est pris en charge | Identique | **Même règle** : localStorage n'offre aucune protection supplémentaire |
| Requêtes réseau induites | Playwright, en comptant les requêtes (critère M5) | 0, car Dexie est empaqueté dans le bundle et non chargé depuis un CDN | 0 | 0 |
| Requêtes indexées (par date limite, par emplacement, mouvements sur 30 jours) | Revue du code, puis temps d'une requête sur 500 aliments et 2 000 mouvements | Index natifs : `where('location')`, plage sur la date | Index natifs aussi, via `IDBIndex` et `IDBKeyRange`, avec plus de code (curseurs, callbacks) | Aucun index. Il faut tout relire et désérialiser, puis filtrer en mémoire. Chaque écriture réécrit tout, de façon synchrone, sur le thread principal |
| Poids ajouté au bundle (Ko min+gzip) | `vite build` (taille gzip affichée) ou `rollup-plugin-visualizer` | Environ 25 à 30 Ko pour Dexie 4 | 0 Ko (`idb` : environ 1 à 2 Ko) | 0 Ko |
| Facilité de test (Vitest) | Nombre de mocks écrits à la main | `fake-indexeddb/auto` (déjà prévu dans `docs/mvp.md`) : 1 import, 0 mock écrit à la main | Identique : `fake-indexeddb/auto`, 0 mock, mais plus de code à couvrir par les tests | Fourni par jsdom : 0 dépendance, 0 mock |
| Évolution du schéma | Revue du code | Montées de version déclaratives (`db.version(n).stores(...)`) | Migrations écrites à la main dans `onupgradeneeded` | Migrations du JSON entièrement manuelles |

## Décision

Nous retenons **IndexedDB via Dexie**, placé exclusivement dans `src/data`, derrière des interfaces de dépôt (par exemple `FoodRepository`, `MovementRepository`, noms à confirmer). `domain` et `ui` n'importent pas Dexie.

localStorage ne règle pas le problème d'éviction sur iOS. Il ne fournit aucun index pour le tri par date, le filtre par emplacement ou le bilan à 30 jours. Il bloque aussi le thread principal à chaque écriture. Son seul avantage réel, un poids nul, ne compense pas ces manques dès que l'historique des mouvements grossit. `idb` reste l'option de repli (voir le critère de retour en arrière).

## Conséquences

**Positives**
- Les requêtes sont indexées par emplacement, par date limite et par date de mouvement, sans tout recharger.
- Les écritures sont transactionnelles et asynchrones : une erreur de quota ne corrompt pas les données existantes.
- Le schéma est versionné, ce qui prépare l'arrivée du cache Open Food Facts (S2) et de l'export JSON (C1).
- Les tests sont déjà outillés : `fake-indexeddb` est prévu dans `docs/mvp.md`.

**Négatives**
- **Les données restent sur un seul appareil.** Il n'y a ni sauvegarde, ni synchronisation, ni partage entre les membres du foyer : changer ou perdre son téléphone, c'est perdre son inventaire et son historique. C'est le prix du choix « sans compte, sans serveur » (W1, W2), et la limite assumée pour Karim.
- Le bundle prend environ 25 à 30 Ko min+gzip, ce qui pèse sur le forfait de Léa (à mesurer).
- L'API est asynchrone partout dans `data`, avec un peu plus de code que `JSON.parse`.
- Le risque d'éviction et d'effacement par l'utilisateur subsiste (`PRODUCT.md` §7). Il est atténué par S4 (`persist()`) et C1 (export), pas supprimé.
- `useLiveQuery` (`dexie-react-hooks`) ferait entrer Dexie dans `ui`. Ce hook est à exclure, ou à envelopper dans `data`.

## Critère de validation

- **Vitest** (`fake-indexeddb`) : ajout, consommation partielle et mouvements donnent les compteurs attendus pour M3 et M4. Une requête « par emplacement » et une requête « mouvements à partir de J−30 » passent par un index, sans parcours complet.
- **Playwright** (critère M5) : 3 aliments sur 3 restent affichés après un rechargement hors ligne, et aucune requête tierce n'est émise en dehors d'Open Food Facts.
- **Mesure** : la part de Dexie dans `vite build` (gzip) est relevée et consignée dans cet ADR.
- **Architecture** : 0 import de `dexie` hors de `src/data`, vérifié par la règle oxlint `no-restricted-imports` configurée par dossier (ADR-0004) ; `npm run lint` échoue sinon.

## Critère de retour en arrière

**Signaux mesurables** :
- le JS initial dépasse le budget de 150 Ko min+gzip (voir « Budget de poids ») et la part de Dexie suffit à faire la différence ;
- ou un défaut bloquant de Dexie se reproduit sur iOS Safari ou Chrome Android cibles.

**Retour proposé** : passer à `idb` ou à IndexedDB brut. Le format de stockage sous-jacent ne change pas : les bases existantes restent lisibles si les noms de stores et d'index sont conservés.

**Coût** : réécrire uniquement les implémentations des dépôts dans `src/data`. Les interfaces de dépôt, `domain` et `ui` restent intacts, et les tests Vitest des dépôts sont réutilisables tels quels. Ce coût reste faible **seulement si** la frontière « Dexie confiné à `src/data` » a été respectée.

## Budget de poids

Fixé par l'équipe le 2026-12-10 : **150 Ko de JS initial min+gzip au maximum**, mesuré avec `vite build`. Ce budget est commun aux ADR-0001, 0002 et 0003. Le retour en arrière vers `idb` est déclenché si ce plafond est dépassé et que la part de Dexie suffit à faire la différence.

## Questions ouvertes

1. **Réactivité** : acceptons-nous une liste rafraîchie après chaque écriture (dépôts seuls, `ui` découplée) ? Ou voulons-nous `liveQuery` de Dexie, encapsulée dans `src/data` ?
