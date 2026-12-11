---
description: Conventions du code métier pur
paths:
  - "src/domain/**/*.ts"
---
# Règles du domaine

- Le statut de fraîcheur est toujours calculé, jamais ajouté à `StockItem` ni à `Movement` : il dépend du jour (`types.ts`).
- Compare les `IsoDate` comme des chaînes (`a < b`) : le format AAAA-MM-JJ trie correctement et évite tout objet `Date` hors de `dates.ts`.
- Fonctions pures : n'altère jamais un argument ; une opération (consommer, jeter) renvoie le nouvel aliment et le mouvement à enregistrer.
- Tout refus qu'un utilisateur peut provoquer depuis l'UI (quantité ≤ 0 ou supérieure au reste, aliment déjà sorti du stock) est renvoyé sans rien modifier, sous la forme d'une union discriminée (succès : aliment et mouvement ; refus : motif typé) ; `throw` est réservé aux violations d'invariant que l'UI ne doit jamais produire (date hors AAAA-MM-JJ, comme `addDays`). Le refus se teste comme un résultat (critère M3).
- L'ordre de tri dérive de `FRESHNESS_STATUSES` (son ordre fait foi) : ne réécris pas la liste des statuts en dur ailleurs.
