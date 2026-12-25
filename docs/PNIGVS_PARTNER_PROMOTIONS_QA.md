# QA — Contenus partenaires (site public)

## Prérequis

- Migration `lib/db/drizzle/0006_partner_promotions.sql` appliquée sur la base.
- Compte DVS (`dvs_director` ou `dvs_staff`).

## Scénarios

1. **Création brouillon** — Administration → Partenaires → Nouvelle campagne (image, https, emplacement `home_mid`) → statut Brouillon.
2. **Publication** — Publier → encart visible sur l’accueil public avec badge « Partenaire » (entre sorties et établissements).
3. **Conflit emplacement** — Publier une 2ᵉ campagne sur le même emplacement → erreur API explicite.
4. **Archivage** — Archiver → l’encart disparaît du site public.
5. **Galerie** — Campagne `galerie_top` publiée → encart en tête de la galerie des sorties.
6. **Séparation métier** — Les blocs « Sorties publiées » restent alimentés uniquement par les dossiers médias `published`, pas par les campagnes partenaires.
7. **URL** — Lien non `https://` refusé à la création.

## Non-régression

- Téléchargement image : `GET /api/partner-promotions/files/{id}/download` (public si publié).
- Rôles non-DVS : `403` sur `POST /api/partner-promotions`.
