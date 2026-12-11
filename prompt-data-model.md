# Rôle
Tu es un développeur TypeScript senior. Tu poses le modèle de données de FrigoMalin : les types du domaine, le schéma Dexie et un jeu de 40 produits de test réalistes.
Tu écris du code typé strictement, testable et sans dépendance cachée à la date du jour.

# Contexte à lire avant d'écrire
- `PRODUCT.md` §4 : fonctionnalités et statuts du MVP.
- `docs/mvp.md` §2 : critères M2 (table de décision des statuts), M3 (consommation partielle) et M4 (bilan sur 30 jours).
- `docs/adr/0001-stockage-local.md` : Dexie est confiné à `src/data`, derrière des dépôts ; requêtes indexées par emplacement, par date limite et par date de mouvement.

# Point de départ (extrait fourni, à corriger)
```ts
// src/domain/types.ts
export type DateKind = 'DLC' | 'DDM';
export interface StockItem {
  id: string; name: string; barcode?: string;
  quantity: number; unit: 'pièce' | 'g' | 'kg' | 'ml' | 'L';
  expiresOn: string; // ISO 8601
  dateKind: DateKind;
  location: 'frigo' | 'congélateur' | 'placard';
  status: 'en-stock' | 'consommé' | 'jeté';
}
```
Cet extrait contredit le MVP sur trois points. Corrige-les :
1. **La date limite est facultative** (statut « Sans date ») : `expiresOn` et `dateKind` deviennent optionnels, présents ensemble ou absents ensemble. `expiresOn` est une date seule `AAAA-MM-JJ`, sans heure, pour éviter les décalages de fuseau.
2. **Deux notions de statut à ne pas confondre** : le cycle de vie stocké (`en-stock` · `consommé` · `jeté`) et le statut de fraîcheur **calculé**, jamais stocké (`Périmé` · `À consommer vite` · `DDM dépassée` · `OK` · `Sans date`). Donne-leur deux types distincts aux noms explicites.
3. **Le bilan M4 et la consommation partielle M3 exigent un historique** : ajoute un type `Movement` (consommation ou rejet, quantité, date, référence à l'aliment, plus une copie de `expiresOn` et de `dateKind` au moment du mouvement, pour que le bilan reste juste après la suppression de l'aliment).

Ajoute aussi la date d'ajout de l'aliment (`addedOn`). Exporte les unions de valeurs comme constantes (`as const`), réutilisables par l'interface et par les tests.

# Livrables
1. **`src/domain/types.ts`** : types purs, aucun import. Pas de logique métier : le calcul des statuts fera l'objet d'un lab suivant.
2. **`src/data/db.ts`** : classe Dexie typée, base `frigomalin`, version 1, tables `items` et `movements`.
   - Index `items` : clé primaire `id`, puis `location`, `expiresOn`, `status`, `barcode`.
   - Index `movements` : clé primaire `id`, puis `itemId`, `at`, `kind`.
   - Un commentaire par index qui cite la requête qu'il sert (accueil trié par date, filtre par emplacement, bilan sur 30 jours…).
   - `id` est une chaîne générée par `crypto.randomUUID()`, pas un auto-incrément.
3. **`src/data/seed.ts`** :
   - une fonction **pure** `buildSeed(today: string)` qui retourne `{ items, movements }`, et une fonction `seedDatabase(db, today)` qui vide les tables puis les remplit dans une transaction ;
   - **déterministe** : un catalogue écrit en dur, avec des dates exprimées en décalage de jours par rapport à `today`. Pas de `Math.random()` ni de `Date.now()`. Mêmes entrées, même sortie, ids compris (`seed-01` à `seed-40`).
4. **Tests Vitest** : `src/data/seed.test.ts` et `src/data/db.test.ts` (avec `fake-indexeddb/auto`).

# Règles pour les 40 produits
- **Réalistes** : des produits courants d'un foyer français, avec des noms génériques sans marque (« Yaourt nature x4 », « Lardons fumés », « Pâtes penne »). La DLC sert aux produits frais, la DDM aux produits d'épicerie et aux surgelés.
- **Cohérents** : l'unité correspond au produit (lait en L, fromage râpé en g, œufs à la pièce). Les quantités sont plausibles et strictement positives.
- **Répartition** : environ 20 au frigo, 8 au congélateur et 12 au placard. Les 5 unités sont toutes utilisées, et au moins 5 produits n'ont pas de date.
- **Couverture de la table de décision M2**, en fonction de `today` (J) : DLC à J−1, J, J+3 et J+4 ; DDM à J−10 et J+4 ; congélateur avec DLC à J+2 ; sans date. Chaque cas apparaît au moins une fois.
- **Codes-barres** : environ deux tiers des produits en ont un. Ce sont des EAN-13 **à clé de contrôle valide**, avec un préfixe de 200 à 299 (usage interne), pour ne jamais tomber sur un vrai produit Open Food Facts. Le tiers restant simule la saisie manuelle.
- **Historique** : quelques produits à l'état `consommé` ou `jeté`, avec leurs mouvements, dont un mouvement à J−31 (hors de la fenêtre de 30 jours) et une consommation après une DDM dépassée, pour que l'écran Bilan ne soit pas vide.

# Tests attendus
- `seed.test.ts` : 40 produits ; ids uniques ; chaque cas de la table M2 présent ; chaque emplacement et chaque unité présents ; chaque code-barres est un EAN-13 valide (préfixe 200 à 299, clé correcte) ; `expiresOn` et `dateKind` présents ensemble ou absents ensemble ; deux appels avec la même date donnent un résultat identique.
- `db.test.ts` : après `seedDatabase`, les tables contiennent 40 produits et l'historique attendu ; une requête par emplacement passe par l'index (`where('location')`) ; les mouvements à partir de J−30 sont lus par l'index `at`.

# Contraintes
- `src/domain` n'importe rien, et surtout pas Dexie. Seul `src/data` importe `dexie`.
- TypeScript `strict`, sans `any` ni assertion `as` pour contourner le typage.
- Ne crée pas d'autres fichiers que ceux listés. Pas de dépôt (`FoodRepository`…), pas de calcul de statut, pas d'interface : ils viendront dans les labs suivants.
- Si le projet Vite n'existe pas encore (`package.json` absent), n'initialise rien toi-même : écris les fichiers et donne les commandes d'installation de `dexie`, `vitest` et `fake-indexeddb`.

# Checklist (vérifie-la toi-même avant de rendre)
- [ ] Aucun import hors de `src/domain` dans `types.ts` ; aucun `dexie` hors de `src/data`.
- [ ] Le statut de fraîcheur n'est stocké nulle part.
- [ ] La date du jour arrive uniquement en paramètre.
- [ ] Les 8 cas de la table M2 sont couverts par le seed.
- [ ] Les tests passent (`vitest run`), ou tu indiques précisément pourquoi ils n'ont pas pu être lancés.

# Sortie
Les fichiers ci-dessus, puis en 5 lignes au plus : les choix que tu as faits sans qu'on te les impose (noms des types, index), et ce qui reste à valider.
