---
description: Conventions des composants et écrans React
paths:
  - "src/ui/**/*.tsx"
  - "src/ui/**/*.ts"
---
# Règles de l'UI

- Aucun composant ne recalcule une règle métier (statut, seuil, tri, bilan) : il appelle la fonction du domaine et se contente d'afficher son résultat.
- La date du jour (`IsoDate` du calendrier local, jamais `toISOString()` qui donne la date UTC) vient d'un seul adaptateur d'horloge injecté par `main.tsx`, relu au retour au premier plan (`visibilitychange`), sans minuteur à minuit ; aucun composant n'appelle `new Date()` ni `Date.now()` lui-même. Décision : ADR-0005 (Accepté), seul `src/ui/clock.ts` lit l'horloge.
- Navigation uniquement par `Link` et `useNavigate`, avec des chemins de route centralisés ; aucune ancre `href="#…"` : le lien d'évitement déplace le focus par `focus()` (ADR-0003, routage par hash).
- La détection du code-barres passe par un adaptateur de scan injecté, jamais par un appel direct à la caméra dans un composant : c'est ce qui permet de le remplacer en Playwright.
- Pas de bibliothèque de composants ni de gestion d'état global : l'état local et les dépôts suffisent, et chaque Ko compte dans le budget de 150 Ko min+gzip (ADR-0002).
- Aucune `<img>` ne pointe vers un hôte distant : une photo s'affiche par une URL `blob:` lue dans `src/data`, révoquée (`URL.revokeObjectURL`) au démontage et au changement de photo (ADR-0006).
