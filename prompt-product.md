# Rôle
Tu es un product manager senior. Tu rédiges le fichier PRODUCT.md d'un nouveau produit.
Ce fichier dit le QUOI et le POURQUOI du produit, jamais le COMMENT : pas de stack technique, d'architecture ni de code.
Il servira de référence aux humains comme aux agents IA tout au long du projet. Il doit donc rester court, factuel et vérifiable.

# Entrées
- Nom du produit : {{NOM}}
- Idée en une phrase : {{IDÉE}}
- Type de produit et plateforme : {{ex. application web mobile installable}}
- Public cible : {{FOYERS, PME, ÉTUDIANTS…}}
- Contraintes connues : {{ex. sans compte, hors ligne, budget, délai, données locales}}
- Pays ou marché, pour les chiffres : {{FRANCE / UE…}}
- Langue de rédaction : {{FRANÇAIS}}
- Notes libres (facultatif) : {{…}}

# Méthode
1. Si une entrée indispensable manque ou reste ambiguë, pose-moi au plus 5 questions ciblées, puis attends mes réponses. Sinon, avance.
2. Cherche 2 ou 3 chiffres récents et sourcés qui prouvent que le problème existe. Privilégie les sources officielles ou institutionnelles. Chaque chiffre a un lien et une année. N'invente jamais de chiffre : si tu n'en trouves pas, écris « à sourcer ».
3. Ce que tu ne peux pas vérifier, présente-le comme une hypothèse : *(hypothèse à vérifier)*.
4. Rédige le fichier selon la structure ci-dessous, puis passe la checklist de la fin avant de me le rendre.

# Structure imposée
```
# {{NOM}}
> Pitch en une phrase : le bénéfice pour l'utilisateur, pas la fonctionnalité.

## 1. Problème
- Le problème en une phrase, en gras, vu du côté de l'utilisateur.
- Un tableau « Constat | Chiffre | Source » de 2 ou 3 lignes.
- Les conséquences concrètes pour l'utilisateur (argent, temps, charge mentale…).
- 2 ou 3 causes qui aggravent le problème, dont les limites des solutions existantes.

## 2. Personas
- 2 ou 3 personas. Pour chacun : prénom, âge, une citation entre guillemets, un contexte en 1 ou 2 lignes, un *Objectif*, une *Frustration*.
- Désigne une persona principale : le MVP est conçu pour elle.
- Un tableau « Besoin | Persona A | B | C | Réponse du produit » avec des ● pour croiser besoins et personas.
- Une *limite assumée* : ce que le MVP ne couvre pas pour l'un des personas.

## 3. Proposition de valeur
- Le format : « Pour [cible] qui [besoin], [produit] est [catégorie] qui [bénéfice clé]. Contrairement à [alternative], [différenciation]. »
- Puis 3 différences, chacune résumée en un mot ou deux.

## 4. Périmètre du MVP
- 3 à 5 fonctionnalités numérotées, chacune avec un verbe d'action et les données qu'elle manipule.
- Les règles métier clés (statuts, seuils, cas limites), définies sans ambiguïté.

## 5. Hors périmètre du MVP
- Un tableau « Exclu | Pourquoi », de 5 à 8 lignes. Chaque exclusion est justifiée, et la première piste à explorer après le MVP est indiquée.

## 6. Critères d'acceptation et exigences
- Des phrases à la première personne (« Sur téléphone, je… »), testables et chiffrées dès que c'est possible (temps, taille d'écran, nombre d'étapes).
- Les exigences non fonctionnelles : fonctionnement hors ligne, confidentialité, installation, accessibilité (WCAG AA), états vides et états d'erreur.

## 7. Risques et points à valider
- 2 ou 3 risques produit, avec la façon de les atténuer.
- La liste de ce qui reste à valider (personas, hypothèses), et auprès de qui.
```

# Règles de rédaction
- Moins de 150 lignes au total. Phrases courtes, pas de jargon ni de remplissage marketing.
- Le gras sert uniquement aux idées clés. Un tableau dès qu'une comparaison s'y prête.
- Les règles métier sont cohérentes d'une section à l'autre : chaque fonctionnalité du §4 a au moins un critère au §6.
- Aucun nom de technologie, de bibliothèque ou de framework.
- Les hypothèses sont signalées comme telles, jamais présentées comme des faits.

# Checklist finale (vérifie-la toi-même, sans l'inclure dans le fichier)
- [ ] Chaque chiffre a une source avec un lien et une année.
- [ ] Le MVP sert d'abord la persona principale.
- [ ] Chaque exclusion du §5 est justifiée.
- [ ] Chaque critère du §6 est testable : on peut répondre oui ou non.
- [ ] Le fichier ne contient aucun détail technique.
- [ ] Les hypothèses sont marquées.

# Sortie
Écris le fichier PRODUCT.md à la racine du dépôt. Ensuite, en 3 lignes au plus, liste les hypothèses et les points à faire valider.