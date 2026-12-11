# ADR-0005 : Source de la date du jour dans l'UI

- **Statut** : Accepté
- **Date** : 2026-12-10
- **Décision** : A2 + B2 + C2 + D1, décidé par l'équipe le 2026-12-11, sur proposition de l'agent architect
- **Referme** : point ouvert n° 4 de `docs/architecture.md` §3 (hypothèse H5)

## Contexte

Le domaine reçoit la date du jour en paramètre (`today: IsoDate`, principe 1 du `CLAUDE.md`, « Choix de testabilité » de `docs/mvp.md`). Reste à décider **qui produit cette date dans `src/ui`, et quand elle est relue**. L'hypothèse H5 de `docs/architecture.md` la suppose « lue une seule fois à la frontière » ; le point ouvert n° 4 demande : adaptateur d'horloge explicite, ou simple `new Date()` dans `ui` ?

Trois faits rendent la question non triviale :

1. **La PWA reste ouverte longtemps.** Installée, elle peut rester en arrière-plan plusieurs jours. Une date lue une seule fois au démarrage devient fausse après minuit : une DLC à J reste affichée « À consommer vite » le lendemain au lieu de « Périmé ». La DLC porte un risque sanitaire (`src/domain/types.ts`) ; le bilan à 30 jours (M4) se décale aussi. Les alertes s'affichent « à l'ouverture » (`docs/mvp.md` W3, `PRODUCT.md` §5) : pour une PWA installée, le retour au premier plan est une ouverture.
2. **La date doit être celle du calendrier local.** `new Date().toISOString().slice(0, 10)` donne la date UTC : vers 0 h 30 à Paris, c'est la veille. L'UTC de `addDays` (`src/domain/dates.ts`) convient à l'arithmétique, pas à la lecture du jour.
3. **Les tests E2E doivent fixer J** pour vérifier les statuts (M2) sans dépendre de la date réelle.

`src/ui/main.tsx` n'injecte encore aucune date : aucun code existant n'est à reprendre.

## Options

Trois axes indépendants.

**A. Production de la date**
- A1. `new Date()` lu directement dans les composants qui en ont besoin.
- A2. **Un adaptateur d'horloge** (`{ today(): IsoDate }`) créé dans `main.tsx` et injecté, sur le modèle de l'adaptateur de scan.

**B. Rafraîchissement**
- B1. Lecture unique au démarrage.
- B2. Relecture au retour au premier plan (`visibilitychange`).
- B3. B2, plus un minuteur programmé jusqu'au prochain minuit local (écran laissé ouvert et visible).

**C. Diffusion dans l'arbre React**
- C1. Props transmises d'écran en écran.
- C2. Un contexte React (`TodayContext`) alimenté par l'adaptateur.

**D. Date figée en E2E**
- D1. `page.clock` de Playwright (`setFixedTime` / `install`).
- D2. Adaptateur simulé, sélectionné au démarrage.

## Comparaison

| Critère | Méthode de mesure | Options |
|---|---|---|
| Justesse après minuit | Playwright : `page.clock`, avancer au-delà de minuit, vérifier le statut d'une DLC à J | B1 échoue ; B2 juste dès le retour au premier plan ; B3 juste aussi écran ouvert |
| Date locale et non UTC | Vitest sur l'adaptateur, fuseau `Europe/Paris`, heure 00 h 30 | A2 la garantit à un seul endroit ; A1 la répète dans chaque composant |
| Points de lecture de l'horloge | `git grep -n -e 'new Date()' -e 'Date.now(' -- src/ui` | A2 : 1 fichier ; A1 : autant que de composants |
| Coût en code | Revue | B2 : un écouteur ; B3 : + un minuteur réarmé ; C2 : un contexte et un hook |
| Testabilité E2E | Revue de `playwright.config.ts` et des scénarios | D1 : aucun code applicatif, fige aussi `setTimeout` (B3 testable) ; D2 : code de sélection dans le build de production |
| Poids | `vite build` (gzip) | Négligeable pour toutes les options, aucune dépendance |

## Proposition

- **A2** : un seul adaptateur d'horloge, créé dans `main.tsx`, qui renvoie la date du **calendrier local** au format `IsoDate`.
- **B2 au minimum**, B3 à trancher (point 1 ci-dessous).
- **C2** : un contexte React évite de faire transiter `today` par chaque écran ; les composants le lisent par un hook et le passent au domaine.
- **D1** : `page.clock` fige l'horloge sans code de test dans le build de production ; D2 reste possible si un besoin d'injection apparaît.

## Décision

Nous retenons la proposition, avec les deux points tranchés ainsi :

1. **Pas de minuteur à minuit (B2 seul)** : l'application se consulte à l'ouverture ; la relecture au retour au premier plan suffit et évite un minuteur à réarmer. B3 reste possible si un écran laissé ouvert après minuit pose problème.
2. **Date figée en E2E par `page.clock` (D1)** : aucun code de test dans le build de production.

## Conséquences

**Positives**
- Une seule source de vérité pour J dans l'UI ; la règle « aucun composant ne lit l'horloge » devient vérifiable par `git grep`.
- Les statuts restent justes quand la PWA revient au premier plan le lendemain.
- Le piège UTC/local est réglé à un seul endroit, testé.

**Négatives**
- Un contexte et un écouteur de plus dans `src/ui`.
- Avec B3, un minuteur à réarmer chaque jour et à nettoyer au démontage.

## Critère de validation

- Vitest : l'adaptateur renvoie la date locale à 00 h 30 en `Europe/Paris` (pas la veille).
- Playwright : J fixé, une DLC à J affichée « À consommer vite » ; horloge avancée à J+1 puis retour au premier plan, affichée « Périmé ».
- `git grep -n -e 'new Date()' -e 'Date.now(' -- src/ui` ne trouve que l'adaptateur d'horloge.

## Critère de retour en arrière

**Signal** : le contexte ou le minuteur provoquent des rendus inutiles mesurables, ou compliquent les tests de composants.
**Sortie** : revenir à des props (C1) ou retirer le minuteur (B2 seul). Le domaine et ses tests ne changent pas : ils reçoivent toujours `today` en paramètre.
