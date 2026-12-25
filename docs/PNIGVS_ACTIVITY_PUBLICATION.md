# Publication explicite des fiches d’activité

## Règle métier
Une autorisation administrative et la diffusion d’une fiche au public sont deux décisions distinctes. Les fiches historiques ne sont pas automatiquement publiques. Aucun dossier d’activité, demande, média ou document existant n’est supprimé.

## Implémentation locale
- Migration additive 0015, table activity_publications : consentement par activité, demande approuvée liée, date, acteur, historique dans audit_logs.
- GET /api/activities/public : exige activité soumise, établissement actif, demande approuvée correspondante et consentement explicite datant au moins de la décision. Réponse avec publicationPolicy = explicit-v1. Cache-Control no-store.
- GET et PATCH /api/activities/:id/publication : session authentifiée, rôle dvs_director ou dvs_staff, compte actif et périmètre non ambigu. PATCH accepte uniquement {published: boolean}. Le serveur interdit la diffusion sans validation. Une révocation de la demande rend immédiatement la fiche inéligible.
- Interface agents : bouton autoriser / retirer dans le détail. L'affichage public (accueil, registre, fiche établissement et observatoire) refuse une ancienne réponse API sans preuve du nouveau contrat. Les albums média suivent leur propre circuit de publication déjà existant.
- Ne pas modifier la décision d'autorisation ou le rôle d'un établissement pour publier une fiche.

## État de livraison
Code local uniquement. Migration non exécutée, API de production non modifiée, aucune activité publiée ou retirée en production. Contrôle statique et tests de politique/client réalisés ; tests intégrés HTTP et PostgreSQL isolés indispensables avant déploiement. Les six fiches auparavant affichées ne sont pas présumées publiables.

## Avant de déployer
1. Revoir les migrations 0011–0014 et préflight existants, vérifier les sauvegardes. Appliquer 0015 uniquement sur une base de test isolée.
2. Tester anonyme, DREN, établissement, partenaire, compte inactif, périmètre ambigu (refus), puis DVS direction/staff. Sur données fictives : brouillon, demande rejetée, approuvée non publiée, publication, retrait, double publication idempotente, révocation et nouvelle approbation, plusieurs demandes liées, suppression de la demande, audit et résultat API paginé.
3. Vérifier que les appels publics ne retournent aucune fiche non consentie, même par requête directe ou filtre. Contrôler aussi le cache Cloudflare et aucune fuite via l'ancien endpoint.
4. Actualiser le contrat OpenAPI/publicPolicy et les routes de statut si nécessaire, sans dupliquer les wrappers clients de compatibilité.
5. Après validation et accord du responsable, sauvegarder la production, appliquer la migration additive, déployer API et frontend coordonnés, faire choisir individuellement les fiches à diffuser par le staff. Ne jamais préremplir les consentements historiques. Le portail public peut temporairement ne montrer aucune fiche.
