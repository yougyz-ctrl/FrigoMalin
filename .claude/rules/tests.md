---
description: Conventions d'écriture des tests Vitest et Playwright
paths:
  - "src/**/*.test.ts"
  - "e2e/**/*.e2e.ts"
---
# Règles des tests

- Déclare J une seule fois (`const TODAY = 'AAAA-MM-JJ'`) et calcule chaque date du cas avec `addDays(TODAY, n)` de `src/domain/dates.ts`, jamais en dur : le cas « DLC à J+3 » se lit alors comme dans `docs/mvp.md` §2.
- Un cas de la table de décision = un `it` (ou une ligne de `it.each`) dont l'intitulé, en français, reprend le libellé du cas (« DLC à J+3 → À consommer vite »).
- Playwright : simule Open Food Facts avec `page.route` et passe par l'adaptateur de scan remplaçable, jamais par la caméra ni le vrai réseau (`docs/mvp.md`, « Choix de testabilité »).
- Playwright : cible les rôles et les libellés (`getByRole`, `getByLabel`), jamais les classes CSS ni la structure du DOM, pour que les scénarios survivent à un changement de framework UI (ADR-0002, retour en arrière).
- Playwright : navigue en relatif sous la base, avec le hash du routeur (`page.goto('./#/inventaire')`) ; un chemin commençant par `/` sort de `/frigomalin/` (ADR-0003).
