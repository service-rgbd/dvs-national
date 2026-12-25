# PNIGVS — Rapport de clôture préproduction

**Date :** 24 décembre 2026  
**Périmètre :** monorepo PNIGVS uniquement  
**Hors périmètre exécuté :** déploiement public, migration production, accès Neon / données personnelles réelles, commit, push.

Sauvegarde locale des fichiers touchés : `/Users/macbookpro/Downloads/pnigvs-backup-preprod-20261224`  
État git initial : branche `main`, nombreuses modifications non commitées des lots précédents. Aucun `reset` / `clean` / `stash` / commit.

---

## 1. Synthèse

Les trois P0 (TLS PostgreSQL, résolution des permissions, auth/CSRF) ont été traités dans le code. Le contrat TypeScript compile à **0 erreur** pour DB, API et frontend. Les migrations `0011`–`0014` ont été rejouées uniquement sur des bases locales jetables. La 2FA TOTP **n’est pas opérationnelle** et n’a pas été activée.

Condition finale respectée : aucun déploiement, aucune action sur la base de production, aucun accès à des données personnelles réelles.

---

## 2. Inventaire avant intervention

- Lots précédents déjà présents : sécurité P0/périmètre, lot 3 DB (`docs/PNIGVS_LOT3_INTEGRITE_DB.md`, migrations `0011`–`0014`, préflight), lots 4–6 (`docs/PNIGVS_LOTS_4_5_6.md`), corrections vitrine.
- Tests unitaires alors en place : `scope-policy.perimeter.test.ts`, `user-scope.perimeter.test.ts`, `auth-security.lot456.test.ts`.
- Défaut TLS confirmé : `lib/db/src/index.ts` forçait `rejectUnauthorized: false` pour `neon.tech`.
- `getUserScope` choisissait encore une première affectation selon la présence d’identifiants, avec risque de fusion.
- CSRF : `Origin` contrôlée seulement si présente.
- Rate-limit login : mémoire processus uniquement.
- Frontend : 19 erreurs TypeScript relevées avant correction.

---

## 3. Problèmes confirmés, corrigés, restant ouverts

### 3.1 Corrigés

| ID | Sujet | Correction |
|----|--------|------------|
| P0-TLS | Client Neon sans validation de certificat | TLS `verify-full` (`rejectUnauthorized: true` + nom d’hôte) pour tout hôte distant. Bases locales : SSL désactivé, configuration séparée. `sslmode=no-verify` et `PNIGVS_DB_SSL_REJECT_UNAUTHORIZED=false` refusés. |
| P0-SCOPE | Première affectation / fusion de champs | `resolveAssignments` : une décision par compte, sans fusion d’affectations distinctes. Ambiguïté refusée. Orphelins et incohérences géographiques refusés. |
| P0-SQL | Refus par UUID sentinelle | Refus SQL = `false`, plus d’identifiant pouvant exister. |
| P0-CSRF | Mutation cookie sans `Origin` | Toute mutation exige `Origin` ou `Referer` autorisé. |
| P1-RL | Rate-limit login mono-instance | Échecs récents lus dans `login_events` (partagé entre instances) + compteur mémoire de secours. |
| P1-LOG | Redaction journaux trop superficielle | Chemins Pino imbriqués ; audit récursif des clés sensibles. |
| P1-TS | 19 erreurs frontend | Codegen OpenAPI + signatures (`publicPortalUrl`, `agentsAppUrl`, `queryKey` `/auth/me`). Contrats alignés sur l’API réelle (`albumPhase`, `submittedAt`, `participation`, `byDrena`). |
| P1-ZOD | `participation` / `byDrena` / `submittedAt` strippés par Zod | Ajout au contrat OpenAPI puis régénération. Les exports manuels (`school-register`, partenaires, fiche) ont été rétablis après codegen. |

### 3.2 Déjà en place, non refaits

Refus par défaut et filtre DDENA du lot 2 ; bcrypt 12 ; cookie `HttpOnly` + `SameSite=Lax` ; `Secure` en production ; sessions hashées ; logout ; suspension qui purge les sessions ; documents publics filtrés serveur ; migrations `0011`–`0014` non renumérotées ; RLS inactif.

### 3.3 Restant ouverts

| Sujet | État |
|-------|------|
| 2FA TOTP | Absente. Colonne `two_factor_enabled` inutilisée. Lot distinct proposé, non activé. |
| Changement de mot de passe self-service | Pas d’endpoint. À la création / reset admin, les sessions ne sont pas toutes invalidées faute de flux de changement. |
| Rotation de jeton à chaque requête | Non ajoutée (changerait le multi-appareils). Sessions multiples jusqu’à expiration, logout ou suspension. |
| Rate-limit inscription | Encore en mémoire processus. |
| Inscription révélant qu’un e-mail existe déjà | Décision métier UX vs anti-énumération, inchangée. |
| Rôle national + rôle DRENA simultanés | Aucune règle validée : **accès refusé** (ambiguïté). |
| Permissions SQL `permissions` / `role_permissions` | Toujours non seedées ; RBAC par code de rôle. |
| Affectations « révoquées » | La table `user_roles` n’a pas de statut de révocation : une affectation retirée disparaît de la table. Une ligne restante continue d’être prise en compte. |
| Redaction Pino | Chemins imbriqués jusqu’à deux niveaux (`*.*.password`, etc.). L’audit, lui, parcourt récursivement les objets. |
| CSRF | Toute mutation exige `Origin` ou `Referer`, y compris hors cookie. Les clients hors navigateur doivent envoyer `Origin`. |
| Cookie `Secure` | Activé seulement si `NODE_ENV=production`. En développement local, `Secure` est absent, conformément à la config actuelle. |
| Textes mentions / confidentialité / accessibilité | Pages d’attente, aucune fausse conformité. Validation DVS requise. |
| CDN R2 public | S’il est activé, contourne le contrôle API pour les clés publiées. |
| Production | Migrations `0011`–`0014` **non appliquées**. Préflight production non exécuté. TLS Neon réel non exercé. |

---

## 4. Fichiers modifiés dans ce lot

| Fichier | Justification | Impact prévisible |
|---------|---------------|-------------------|
| `lib/db/src/ssl.ts`, `lib/db/src/index.ts`, `lib/db/src/ssl.test.ts`, `lib/db/tsconfig.json` | TLS vérifié, tests | Connexion production refuse un certificat invalide. Local inchangé. |
| `artifacts/api-server/src/lib/scope-policy.ts`, `scope-sql.ts`, `repositories/user-scope.ts` | Résolution complète | Comptes ambigus ou incohérents : aucun dossier. |
| `artifacts/api-server/src/middleware/security.ts` | CSRF sans Origin | Clients hors navigateur doivent envoyer `Origin` sur les mutations. |
| `artifacts/api-server/src/routes/auth.ts`, `repositories/auth.ts`, `lib/auth-cookies.ts` | Rate-limit partagé | 10 échecs / 15 min / IP+e-mail. |
| `artifacts/api-server/src/lib/logger.ts`, `lib/audit.ts` | Secrets hors journaux | Moins de fuite en logs / audit. |
| `artifacts/api-server/src/repositories/admin-users.ts` | Révocation sessions via helper | Inchangé fonctionnellement. |
| Tests périmètre + `scope-resolution.test.ts` | Preuves | 56 tests unitaires. |
| `lib/api-spec/openapi.yaml` + codegen | Contrat = API réelle | Types `albumPhase`, `participation`, `byDrena`, `submittedAt`. |
| `lib/api-zod/src/index.ts` | Exports manuels rétablis après codegen | API retrouve les schémas hors OpenAPI. |
| `RequireAuth.tsx`, `session-auth.ts`, `agents-portal.ts` | Signatures TS | Pas de changement visuel. |
| `.env.example` | Consigne TLS | Documentation uniquement. |
| `docs/PNIGVS_CLOTURE_PREPROD.md` | Rapport de clôture | Livrable de revue. |

Aucun restyle, aucune réorganisation du portail, aucune modification des données existantes.

---

## 5. Résultats de tests (exécutions réelles)

Environnement : Node v22.22.3, base jetable `127.0.0.1:55435`, données fictives `@example.test`. `DATABASE_URL` Neon non utilisée.

### 5.1 Unitaires

```bash
./scripts/node_modules/.bin/tsx --test \
  lib/db/src/ssl.test.ts \
  artifacts/api-server/src/lib/scope-policy.perimeter.test.ts \
  artifacts/api-server/src/repositories/user-scope.perimeter.test.ts \
  artifacts/api-server/src/lib/auth-security.lot456.test.ts \
  artifacts/api-server/src/lib/scope-resolution.test.ts
```

**Résultat : 56/56 pass, 0 fail.**  
Les 42 tests précédents restent verts, avec 3 assertions mises à jour : le chef sans rattachement et le SQL de refus n’utilisent plus l’UUID sentinelle.

### 5.2 HTTP locaux (API `127.0.0.1:5057`)

| Suite | Résultat |
|-------|----------|
| Préprod (rôles demandés, CSRF, suspendu, partenaire, double DRENA, DVS+chef) | **18/18** |
| Périmètre lot 2 rejoué (`Origin` ajoutée) | **27/27** |
| Lots 4–6 rejoués | **20/20** (dont double `review` concurrente) |
| Cookie login dev | `HttpOnly` + `SameSite=Lax` ; `Secure` absent hors production |
| Session expirée | `/api/auth/me` → 401 après `expires_at` passé en base jetable |
| Rate-limit login | 10×401 puis 429 à la 11e tentative (e-mail fictif unique) |
| Logout | session suivante → 401 |

Les suites HTTP partagent la même base jetable. Une mutation `review` d’une suite rend la suivante non rejouable sans reseed. Les résultats 27/27 et 20/20 ont été obtenus **après reseed** de `pnigvs_preprod_test`. Un enchaînement sans reseed a produit 26/27 puis 19/20, uniquement parce que la demande était déjà `under_review`.

### 5.3 TLS réel sur Postgres local jetable

| Essai | Résultat |
|-------|----------|
| Certificat non reconnu, `sslmode=verify-full` | Connexion refusée |
| Certificat de test + CA de test, hostname `localhost` | TLS actif (`pg_stat_ssl.ssl = true`) |
| URL locale sans `sslmode` | SSL désactivé, `select 1` OK |
| Préflight URL `neon.tech` fictive | Refus exit 2 |

Aucun identifiant de production n’a été utilisé. Le test « certificat valide » s’appuie sur une CA de test locale, pas sur Neon.

### 5.4 Migrations

| Scénario | Résultat |
|----------|----------|
| Base neuve `pnigvs_preprod_fresh`, journal Drizzle | 14 migrations ; `partner_promotions` présente ; `activities.type=text` ; colonnes documents présentes ; RLS `false` ; aucun index unique sur `establishment_code` |
| Mise à niveau `pnigvs_preprod_upgrade` (0000–0010 + `0006` hors journal + colonnes documents) puis `0011`–`0014` | 14 lignes de journal |
| Base de test API `pnigvs_preprod_test` | 14 migrations ; préflight local : 0 orphelin, 0 écart géographique |
| Scripts `down` destructifs | **Non exécutés** |

### 5.5 TypeScript et build

| Cible | Commande | Résultat |
|-------|----------|----------|
| Libs / DB | `pnpm run typecheck:libs` | OK |
| API | `pnpm --filter @workspace/api-server run typecheck` | **0 erreur** |
| Frontend | `pnpm --filter @workspace/education-portal run typecheck` | **0 erreur** (19 avant) |
| Build API | `pnpm --filter @workspace/api-server run build` | OK |
| Build frontend | `PORT=26270 BASE_PATH=/ pnpm --filter @workspace/education-portal run build` | OK (avertissement taille de chunk préexistant) |

Build réalisé dans le workspace de travail, sans publication.

---

## 6. Vérifications de périmètre et parcours

Profils exercés sur API réelle + base fictive : DVS director, DVS staff, DRENA A/B, DDENA A1, chefs école A/B, partenaire, compte suspendu, double DRENA, DVS+chef, DRENA sans rattachement.

- Lectures, listes, détails, téléchargements, compteurs dashboard, exports/rapports, inscriptions admin.
- Documents publics accessibles ; fichiers privés refusés en anonyme et hors périmètre.
- CSRF : mutation cookie sans `Origin` → 403 ; `Origin` autorisée → transition OK.
- Inscription : `GET /api/drena` répond ; le frontend recharge (`refetch`) et pointe vers le login existant.
- Navigation / footer : URLs canoniques inchangées. Sous-menus avec libellés différents vers la même URL restent un choix éditorial, pas une 404.
- Statistiques publiques : `byDrena` + `updatedAt` désormais conservés par le contrat.
- Mentions légales : textes d’attente, pas de déclaration de conformité.

---

## 7. Décisions métier en attente

1. **Rôle national + rôle DRENA** : refusé tant que la DVS n’a pas validé une règle.  
2. **Rôle national + chef d’établissement** : règle déjà testée conservée — le chef reste borné à son école. Les routes `requireRole(dvs_*)` restent accessibles si le rôle national est présent ; le périmètre de données reste scolaire. À confirmer par la DVS.  
3. **Double DRENA / double établissement** : refus.  
4. **2FA** : lot distinct (enrôlement, vérification, récupération, révocation), optionnel, sans obligation globale.  
5. **Message d’inscription « e-mail déjà utilisé »**.  
6. **Textes institutionnels** mentions, confidentialité, accessibilité.  
7. **Unicité du code établissement** : toujours non unique ; codes à 6 caractères conservés.  
8. **RLS** : non activé.

---

## 8. Procédure préproduction, sauvegarde, rollback

1. Ne pas utiliser `drizzle-kit push-force`.  
2. Snapshot / `pg_dump` de la base cible **avant** toute migration réelle (hors de ce lot).  
3. Préflight lecture seule sur copie ou fenêtre autorisée ; traiter orphelins et écarts géographiques **hors migration**.  
4. Appliquer le journal `0011` puis `0012` puis `0013` puis `0014`.  
5. En cas d’échec : restaurer le dump. Les scripts `lib/db/drizzle/rollback/*.down.sql` ne remplacent pas une sauvegarde.  
6. Vérifier TLS : `DATABASE_URL` distant sans `sslmode=no-verify` ; certificat et hostname valides.  
7. Rejouer login, CSRF, documents publics, périmètres DRENA/école.  
8. Rollback applicatif : restaurer la sauvegarde locale des fichiers ou le commit précédent, **sans** `git reset --hard` improvisé.  
9. RLS toujours désactivé.

---

## 9. Lot 2FA proposé (non implémenté)

Parcours : enrôlement TOTP optionnel, vérification au login, codes de récupération hashés, révocation admin, secret chiffré au repos. Impacts à valider : stockage, perte d’appareil, comptes existants. **Ne pas rendre la 2FA obligatoire** sans décision DVS. Aucune 2FA n’est annoncée opérationnelle.

---

## 10. Preuves pour revue indépendante

- Sauvegarde fichiers : `/Users/macbookpro/Downloads/pnigvs-backup-preprod-20261224`
- Tests unitaires rejoués : 56/56
- HTTP rejoués après seed local : 18/18, 27/27, 20/20
- Typecheck DB/API/frontend : 0 erreur
- Builds API et frontend : OK
- TLS rejoué sur Postgres local jetable : certificat invalide refusé ; CA de test acceptée ; URL locale sans SSL toujours fonctionnelle
- Bases : `pnigvs_preprod_fresh`, `pnigvs_preprod_upgrade`, `pnigvs_preprod_test` sur `127.0.0.1:55435`
- Aucun secret, token ou donnée personnelle réelle n’est reproduit ici
