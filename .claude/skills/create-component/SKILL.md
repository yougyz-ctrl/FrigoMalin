---
name: create-component
description: Crée un composant React de FrigoMalin dans src/ui/components/ (Nom.tsx, Nom.css, Nom.test.tsx) à partir de gabarits, n'utilise que les jetons de design de tokens.css et vérifie par script qu'aucun fichier ne manque et qu'aucune couleur n'est écrite en dur. À utiliser dès qu'on demande d'ajouter, créer ou générer un composant, un badge, un bouton, une carte, une puce ou tout autre élément d'interface réutilisable, même si le skill n'est pas nommé (ex. « ajoute un composant BadgeUrgence »).
---

# Créer un composant UI

1. **Nommer et situer.** Nom en PascalCase (`BadgeUrgence`), classe CSS racine en kebab-case (`badge-urgence`), dossier `src/ui/components/`. Vérifie que le composant n'existe pas déjà. Lis `docs/design/spec-tokens-et-carte-produit.md` (spécification de référence) et `src/ui/tokens.css` (jetons disponibles), et réutilise les types de `src/domain/types.ts`.
2. **Utiliser les gabarits** de `.claude/skills/create-component/templates/` : copie `composant.tsx.tpl`, `composant.css.tpl` et `composant.test.tsx.tpl` vers `Nom.tsx`, `Nom.css` et `Nom.test.tsx`, en remplaçant `__NOM__` (PascalCase), `__classe__` (kebab-case) et `__DESCRIPTION__` (une phrase : ce que le composant affiche). Garde leur structure : import du CSS du composant, export nommé, test par `renderToStaticMarkup`.
3. **Adapter sans enfreindre les règles** (`.claude/rules/ui.md`) :
   - le composant affiche un résultat du domaine, il ne recalcule aucune règle métier ;
   - un état ne se signale jamais par la seule couleur : texte visible, icône `aria-hidden="true"` ;
   - CSS : uniquement `var(--…)`. Si un jeton manque, n'invente pas de couleur : demande-le à l'agent `designer`, qui l'ajoute à la spécification puis à `tokens.css` ;
   - un test par cas de la spécification (et le cas M2 si le composant touche un statut).
4. **Lancer la vérification** et corriger jusqu'à succès (code de sortie 0) :
   ```
   node .claude/skills/create-component/scripts/check.mjs Nom
   ```
   Elle contrôle : les trois fichiers présents, la structure des gabarits, aucun `__NOM__` restant, aucune couleur en dur (hex, `rgb()`, `hsl()`, couleur nommée). Sur ce poste, Node passe par fnm (voir `CLAUDE.local.md`).
5. **Lancer `npm run typecheck`, `npm test` et `npm run lint`** et corriger jusqu'à ce que les trois passent, puis relancer l'étape 4.
