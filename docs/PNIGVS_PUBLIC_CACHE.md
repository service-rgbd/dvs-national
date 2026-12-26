# PNIGVS — Cache des référentiels publics

## Périmètre
Le cache React Query existant reste la source client. Il est restauré depuis
sessionStorage au rechargement de l'onglet pour les seules données suivantes :
- DREN : 5 minutes ;
- annuaire public des écoles actives, pages sans recherche ni filtre libre : 60 secondes ;
- statistiques nationales publiques et agrégats territoriaux complets : 60 secondes.

Les clés restent celles des requêtes existantes. Aucune réponse de session,
OTP, droits, décision, dossier, notification, activité ou média n'est persistée.
Pour l'annuaire, la projection Zod omet notamment courriels, téléphones, droits
de publication et URL de médias. La fiche détaillée reste une requête directe.
Les recherches libres ne sont pas enregistrées dans le stockage persistant.

## Fraîcheur et sécurité
- Date de réception conservée, jamais renouvelée en lisant le cache.
- Expiration vérifiée avant restauration. Revalidation au retour au premier plan
  et périodiquement quand l'onglet est actif ; bouton Actualiser pour forcer la requête.
- Invalidation React Query, déconnexion (clear), erreur ou suppression de requête
  retirent la copie persistée. Un cache de l'onglet ne peut pas recevoir directement
  une invalidation d'un autre sous-domaine : le TTL borne le retard possible.
- Les écritures administratives et l'accès aux données privées restent contrôlés
  par le serveur. Aucune permission dépend de ces projections publiques.
- 16 entrées maximum, 220 kB maximum, version du format et namespace par origine/API.
  Un stockage indisponible, corrompu ou plein ne bloque pas les requêtes.
- Pas de Redis, de cache Cloudflare partagé, ou de nouveau worker. La règle de
  revalidation HTTP du service worker et le no-store systématique de l'API privée
  relèvent d'un lot durcissement distinct.

## Validation
Exécuter `node --experimental-strip-types --test artifacts/education-portal/src/lib/public-query-cache.test.ts`
puis `pnpm --filter @workspace/education-portal run typecheck`.
Recette locale avec API de test en lecture seule : 3 rechargements consécutifs
pour chacune des pages DREN, annuaire, statistiques après chargement initial.
Au total, 5 requêtes initiales et aucune supplémentaire durant les 9 rechargements
avant expiration (statistiques = agrégats nationaux, annuaire agrégé, activités).
Aucune donnée de production ou message réel n'a été utilisé.
