# Captures Stitch retenues

Projet Stitch `2547203423595307700`, design system `assets/1199534880882043575`. Captures PNG seulement (le HTML de Stitch n'est ni exporté ni copié dans `src/`). La référence pour le code est `docs/design/spec-tokens-et-carte-produit.md`, pas ces captures.

| Écran | Mobile (écran Stitch) | Web (écran Stitch) |
|---|---|---|
| Inventaire | `mobile/inventaire.png` (`099d374981ac4c42af96235cf78db930`) | `web/inventaire.png` (`bce2dbe804ca4ab0b1b0aad8a88e4635`) |
| Ajout | `mobile/ajout.png` (`b1767eb7d7914de3b6b723866088e345`) | `web/ajout.png` (`d6158892b6d744a18131906eb58f8d0c`) |
| À consommer | `mobile/a-consommer.png` (`385da275cb164e2b9d78cc1794570507`) | `web/a-consommer.png` (`127f4003be194583968373abbe88d2c0`) |
| Bilan | `mobile/bilan.png` (`28f5d1f755674d1683402c327f99b03f`) | `web/bilan.png` (`ecf5dab9814d480585aafcee83afc24e`) |

Écarts connus des captures (corrigés dans le code, pas dans Stitch) :
- Photos d'aliments cassées (texte alternatif visible) : Stitch ne rend pas les images générées dans la capture. Le code affiche la photo stockée localement ou la vignette de repli (ADR-0006).
- « · sans date » en double à côté du badge « Sans date » (À consommer mobile et web).
- Badge « Encore bon, à vérifier » sur 2 lignes dans la carte Moutarde (Inventaire web) ; puce « Frigo 6 » au lieu de « Frigo (6) ».
- Date au format américain (`12/13/2026`) dans Ajout web.
- Rendu mobile Stitch à 390 px : l'absence de défilement horizontal à 360 px est prouvée par Playwright (`e2e/inventaire.e2e.ts`).
