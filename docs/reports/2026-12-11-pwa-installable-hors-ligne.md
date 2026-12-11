# Rapport : PWA installable et hors ligne

## 1. Demande et statut final

- **Demande** : rendre FrigoMalin installable et utilisable hors ligne. Périmètre : manifeste, service worker, icônes, bannière.
- **Précision de l'humain** : la « bannière » est le bandeau « hors ligne » de `docs/mvp.md` S5. Le bandeau « nouvelle version disponible » et l'invitation à installer (`beforeinstallprompt`) n'en font pas partie.
- **Statut final** : **BLOQUÉ**. Il faut une décision d'architecture avant toute délégation. Aucun spécialiste n'a été appelé.

## 2. Plan

### Sources lues

`docs/mvp.md` §1 à §3 (M5, S5, W8), ADR-0001, 0002, 0003, 0006 et 0007, `docs/architecture.md`, `package.json`, `vite.config.ts` et `index.html`.

### Constat bloquant

| Constat | Source |
|---|---|
| Aucun choix n'est fait sur la génération du service worker ni sur sa stratégie de cache. Le document indique « à trancher dans un ADR ». | `docs/architecture.md` H6 et question ouverte 2 |
| La partie consacrée au service worker renvoie à un « ADR à venir ». | ADR-0006 §Proposition, point 9 |
| `vite-plugin-pwa` n'apparaît que dans les comparaisons et les conséquences, jamais dans une section « Décision ». | ADR-0002 et ADR-0003 |
| Aucune dépendance PWA n'est installée. | `package.json` |

D'après `CLAUDE.md`, une dépendance ou une technologie n'est décidée que si `docs/mvp.md` ou un ADR « Accepté » la nomme. Faute de décision, il faut consulter l'architecte, et le feature-lead n'a pas le droit de l'appeler. Le service worker ne peut donc pas être planifié, et le critère M5 (« le manifeste et le service worker sont actifs », rechargement hors ligne) ne peut pas être atteint.

### Plan proposé à l'humain

Deux options ont été proposées :

1. arrêter en BLOQUÉ ;
2. livrer un lot partiel sans service worker : spécification des icônes et du bandeau par le designer, manifeste et bandeau par dev-typescript, tests e2e à 360 px, audit, revue de design, puis refactoring.

**Choix de l'humain : arrêter en BLOQUÉ.** Le lot partiel n'est pas lancé.

### Cadre pour la relance (à reprendre une fois l'ADR accepté)

- **Périmètre** :
  - le manifeste, avec `start_url` et `scope` à `/frigomalin/`, sans `#/` (ADR-0003) ;
  - le service worker ;
  - les icônes ;
  - le bandeau « hors ligne » (S5).
- **Hors périmètre** :
  - le bandeau « nouvelle version disponible » (S5) ;
  - l'invitation à installer ;
  - le scan hors ligne (S2) ;
  - les notifications push (W3) ;
  - l'application native (W8).
- **Principes** :
  - aucun cache d'exécution pour `*.openfoodfacts.org` (ADR-0006) ;
  - le précache reste dans le budget du forfait de Léa (ADR-0007, contrainte 6) ;
  - les chemins passent par `import.meta.env.BASE_URL` ;
  - aucune requête tierce hors de l'ADR-0006 ;
  - 360 px, WCAG AA, et un statut qui ne repose jamais sur la seule couleur.
- **Critères de fin** :
  - **M5** (`docs/mvp.md` §2) : 3 aliments sur 3 et 1 photo sur 1 affichés hors ligne, manifeste et service worker actifs, 0 requête tierce hors des deux hôtes autorisés, 0 `Referer` ;
  - **ADR-0003, critère de validation** : `response.fromServiceWorker() === true` hors ligne sur `#/inventaire` ;
  - sur chaque écran, 0 violation axe et 0 px de défilement horizontal.
- **Étapes prévues** :
  1. le designer rédige le prompt Stitch, puis la spécification des icônes et du bandeau, chacune validée par l'humain ;
  2. dev-typescript code ;
  3. tester ;
  4. security-reviewer et designer font leurs revues ;
  5. refactorer.

## 3. Design

Sans objet : aucune délégation n'a eu lieu.

## 4. Journal des relais

| # | Étape | Spécialiste | Statut | Décision |
|---|---|---|---|---|
| 1 | Validation du plan (`AskUserQuestion`) | humain | Arrêt en BLOQUÉ choisi, bannière = bandeau hors ligne S5 | Fin du workflow, rédaction du rapport |

Aucun compte rendu de spécialiste.

## 5. Fichiers modifiés

Aucun, hormis ce rapport.

## 6. Points ouverts

**Question à trancher par l'architecte**, dans un nouvel ADR « Service worker et manifeste » :

1. Outil de génération : `vite-plugin-pwa` (nouvelle dépendance) ou service worker écrit à la main.
2. Contenu du précache : coquille de l'application, et oui ou non pour le décodeur de l'ADR-0007.
3. Comportement de navigation : `navigateFallback` sur `/frigomalin/index.html`.
4. Mode d'enregistrement et de mise à jour : `autoUpdate` ou `prompt`. Ce choix prépare le bandeau « nouvelle version » de S5.
5. Exclusion explicite de `*.openfoodfacts.org` du cache d'exécution.
6. Comment le test Playwright active le service worker sous `vite preview`.

**Autres points** :

- `index.html` contient `href="/favicon.svg"` en dur. C'est hors de `src/`, donc la vérification ne le voit pas, et Vite le réécrit au build. À confirmer lors de la relance.
- À recenser dans le même ADR ou ailleurs : la décision sur le bandeau « nouvelle version disponible » (S5) et sur l'invitation à installer.

## 7. Prochaine action

Faire rédiger par l'agent `architect` l'ADR « Service worker et manifeste » (statut « Proposé »), à partir des questions de la §6. Une fois l'ADR accepté par l'équipe, relancer `claude --agent feature-lead` avec ce rapport comme cadre.
