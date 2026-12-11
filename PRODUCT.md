# FrigoMalin

> Scanne tes courses en quelques secondes : FrigoMalin te dit chaque jour quoi consommer en priorité.

## 1. Problème

**Dans un foyer, on ne sait pas précisément ce qu'on a ni ce qui va bientôt périmer.** Les aliments disparaissent au fond du frigo ou des placards et ne réapparaissent qu'une fois périmés.

**En chiffres** :

| Constat | Chiffre | Source |
|---|---|---|
| Gaspillage alimentaire en France (partie comestible) | 3,9 millions de tonnes en 2024, soit 56 kg par habitant | [SDES, données ADEME, 2026](https://www.statistiques.developpement-durable.gouv.fr/dechets-et-gaspillage-alimentaires-en-france-en-2024-le-gaspillage-domicile-toujours-preponderant) |
| Gaspillage à la maison : **1ʳᵉ source** de gaspillage | 1,3 Mt (34 %), soit 19 kg par habitant, dont 0,5 Mt de produits encore emballés | idem |
| Part liée à l'étiquetage des dates | jusqu'à 10 % des 88 Mt de déchets alimentaires de l'UE | [EFSA, estimation de la Commission européenne](https://www.efsa.europa.eu/beFR/safe2eat/food-date-labelling) |

Pour un foyer, cela signifie du **gaspillage**, de l'**argent perdu** (produits jetés, achats en double) et une **charge mentale** (« qu'est-ce qu'il reste ? », culpabilité en vidant le frigo).

Deux causes aggravent le problème :

- **la confusion DLC / DDM** : « à consommer jusqu'au » (DLC, risque sanitaire après la date) et « à consommer de préférence avant » (DDM, généralement encore bon après) sont traités pareil, et l'on jette des produits encore consommables ;
- **les solutions existantes demandent trop d'effort** : la saisie manuelle est fastidieuse et l'on abandonne vite (*hypothèse à vérifier en entretien*) ; beaucoup d'applications imposent un compte.

## 2. Personas

Trois profils, chacun avec un objectif et une frustration différents.

**Camille, 34 ans — persona principale : « Je découvre trop tard ce qui périme. »**
En couple, elle fait les courses une fois par semaine en sortant du travail et range tout vite.
*Objectif* : savoir en un coup d'œil quoi consommer en premier.
*Frustration* : elle n'a pas le temps de tenir un inventaire ; une saisie de plus de quelques secondes, et elle abandonne.

**Karim, 42 ans — « Je ne sais jamais ce qu'il reste. »**
Parent de deux enfants, il gère un frigo, un congélateur et des placards bien remplis.
*Objectif* : connaître son stock par emplacement pour arrêter d'acheter en double.
*Frustration* : toute la famille se sert, les produits sont entamés petit à petit, et il perd le fil de ce qui reste vraiment.

**Léa, 22 ans — « Je jette par précaution, et ça me coûte cher. »**
Étudiante en colocation, budget serré, forfait mobile limité.
*Objectif* : ne plus rien jeter inutilement et voir l'argent économisé.
*Frustration* : elle ne sait pas si un produit dont la date est passée est encore bon, alors elle le jette.

Le MVP est conçu d'abord pour **Camille** ; Karim et Léa complètent les cas d'usage.

| Besoin | Camille | Karim | Léa | Réponse de FrigoMalin |
|---|:-:|:-:|:-:|---|
| Ajouter vite | ● | | | Scan du code-barres |
| Savoir quoi consommer d'abord | ● | ● | | Écran trié par urgence |
| Connaître son stock par emplacement | | ● | | Inventaire frigo / congélateur / placard |
| Suivre un produit entamé | | ● | ● | Consommation partielle |
| Ne pas jeter un produit encore bon | | | ● | Distinction DLC / DDM |
| Voir ses progrès | ● | | ● | Bilan consommés / jetés |
| Utiliser sans réseau | | | ● | Fonctionne hors ligne |

*Limite assumée* : chez Karim, une seule personne met l'appli à jour pour tout le foyer ; le partage entre membres est une piste après le MVP.

## 3. Proposition de valeur

**Pour** les foyers qui veulent moins gaspiller sans y passer du temps, **FrigoMalin est** une application mobile qui **montre chaque jour quels aliments consommer en priorité**. **Contrairement aux** applications d'inventaire classiques, l'ajout se fait **par scan du code-barres** en quelques secondes, **sans compte**, et les données **restent sur le téléphone**.

Ses trois différences : **sans effort** (un scan au lieu d'une saisie), **anti-gaspillage malin** (une DDM dépassée n'est jamais présentée comme « périmée ») et **privée** (pas de compte, données sur le téléphone).

## 4. Périmètre du MVP

1. **Ajouter un aliment** par scan (hypothèse : base ouverte Open Food Facts) ou manuellement : nom, quantité et unité, emplacement (frigo, congélateur, placard), date limite et son type (DLC ou DDM, facultative).
2. **Voir quoi consommer en priorité** : aliments triés par statut, inventaire filtrable par emplacement.
3. **Mettre à jour** : consommer en tout ou en partie, jeter, modifier, supprimer (avec confirmation).
4. **Bilan** des 30 derniers jours : aliments consommés à temps et aliments jetés.

**Statuts** : *Périmé* (DLC dépassée) · *À consommer vite* (DLC ou DDM dans 3 jours ou moins) · *DDM dépassée* (« encore consommable, à vérifier », jamais présenté comme périmé) · *OK* · *Sans date* (jamais d'alerte). Pas d'alerte « à consommer vite » au congélateur.

## 5. Hors périmètre du MVP

| Exclu | Pourquoi |
|---|---|
| Liste de courses | Ne répond pas à « quoi consommer d'abord » ; première piste après le MVP |
| Suggestions de recettes | Demandent une base de recettes et un inventaire déjà fiable |
| Notifications push | Demandent un serveur ; alertes affichées à l'ouverture |
| Compte, partage du foyer, synchronisation | Demandent un serveur ; limite assumée pour Karim |
| Lecture des dates par photo | Complexe et peu fiable |
| Statistiques avancées | Le bilan sur 30 jours suffit |
| Application native, monétisation | Une application web installable suffit |

## 6. Critères d'acceptation et exigences

- Sur téléphone, j'ajoute un aliment par scan **en moins de 30 secondes**, ou manuellement si le scan échoue (produit inconnu, caméra refusée, pas de réseau).
- L'écran d'accueil trie mes aliments selon les statuts ; une DDM dépassée n'est jamais affichée comme périmée.
- Mes données restent après rechargement, l'inventaire s'affiche **sans réseau**, et **aucune donnée personnelle ne part sur un serveur** (seule la recherche d'un code-barres interroge la base de produits).
- L'application s'installe sur l'écran d'accueil et s'utilise sur un écran de 360 px.
- **Accessible** : contrastes WCAG AA, statut jamais signalé par la seule couleur ; chaque écran a un message clair quand il est vide ou en erreur.

## 7. Risques et points à valider

- **Perte de données** si l'utilisateur efface les données du navigateur (pas de sauvegarde dans le MVP).
- **Produits introuvables** dans la base, et **date limite non lue par le scan** : la saisie manuelle doit rester rapide.
- **À valider** : les personas, par quelques entretiens ; le sens exact du « scan » avec le formateur.
