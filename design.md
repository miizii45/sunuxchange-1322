# SunuXchange — Design System

Plateforme P2P d'échange de Franc CFA (XOF/XAF) avec Escrow. UI en français, responsive (mobile first).

## Direction visuelle
- **Inspiration** : landing éditoriale premium (mode/e-commerce) — fond blanc, grands titres bold en MAJUSCULES, beaucoup d'espace, cartes nettes, sections alternées texte/visuel, bandeaux témoignages, section équipe/chiffres.
- **Landing publique** : éditoriale, aérée, premium.
- **Dashboard / app connectée** : fintech propre, dense mais lisible, même palette.

## Couleurs
Accent **vert** sur fond **blanc**. Encre quasi-noire.

```
--background      : #FFFFFF  blanc pur
--foreground      : #0A0F0D  encre presque noire (vert très sombre)
--primary (vert)  : #0F9D58  -> on utilise #11A45C  vert confiance
--primary-deep    : #0B7A43  vert foncé (hover, texte sur clair)
--primary-soft    : #E7F7EE  vert très clair (fonds de section, badges)
--muted           : #F4F6F5  gris vert très clair
--muted-foreground: #5B6661  gris vert moyen
--border          : #E5E9E7
--card            : #FFFFFF
--destructive     : #DC2626  rouge (litiges/erreurs)
--warning         : #D97706  ambre (en attente)
--success         : #11A45C  vert (validé/libéré)
```

Statuts (badges) :
- En attente / pending → ambre
- Vérifié / validé / actif / libéré → vert
- Rejeté / annulé / erreur → rouge
- Bloqué / en analyse → gris/bleu ardoise

## Typographie
- **Display / titres** : `Plus Jakarta Sans` (ou Poppins fallback), weights 700/800, MAJUSCULES sur les hero/sections, letter-spacing serré (-0.02em).
- **Corps** : `Plus Jakarta Sans` 400/500, line-height généreux (1.6).
- Hiérarchie : H1 clamp(2.5rem, 6vw, 5rem) bold uppercase ; H2 ~2.25rem ; body 1rem/1.0625rem.

## Layout
- Container max-w-7xl, padding latéral généreux (px-6 / md:px-10).
- Sections landing : pleine largeur, alternance texte/visuel, beaucoup de whitespace vertical (py-24+).
- Dashboard : sidebar gauche (desktop) + topbar, contenu en cartes.
- Cartes : rounded-2xl, border subtile, ombre douce au hover, pas de bordures criardes.
- Boutons : pleins verts (primary), pill/rounded-full pour CTA landing, rounded-lg pour app.

## Composants
- Badge de statut coloré (pill).
- Carte annonce (devise vendue → recherchée, taux, limites, pays, vendeur + note).
- Stepper KYC (4 étapes).
- Timeline transaction Escrow (états).
- Chat bulles (envoyé vert / reçu gris).
- Tables admin denses.
- Stat cards (chiffre clé + label + delta).

## Motion
- Landing : reveals au scroll (Framer Motion), staggered.
- App : transitions discrètes, skeletons sur chargement.

## Ton & langue
- Tout en français, vocabulaire fintech rassurant : « En toute sécurité », « Escrow / tiers de confiance », « vérifié », « sans risque ».
- Accents corrects partout (sécurité, vérifié, dépôt, libéré…).
