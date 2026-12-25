# PNIGVS — Lot 3 : intégrité PostgreSQL et Drizzle

**Portée :** schéma, migrations, préflight. Aucune migration production.  
**RLS :** évalué, **non activé**.  
**Vitrine :** non modifiée.

---

## 1. Diagnostic

### 1.1 Journal Drizzle

Le journal local (`lib/db/drizzle/meta/_journal.json`) enchaîne `0000` → `0005`, puis `0007` → `0010`.  
Le fichier `0006_partner_promotions.sql` existe, utilise `CREATE TABLE IF NOT EXISTS`, et **n’est pas** dans le journal.

`drizzle-orm` n’applique une entrée que si `when` est **strictement supérieur** au dernier `created_at` de `drizzle.__drizzle_migrations`. Réinsérer `0006` au milieu du journal serait ignoré sur une base déjà migrée jusqu’à `0010`. D’où le catch-up `0011`, idempotent, avec un timestamp nouveau.

Les fichiers `0009_activity_submitted_at.sql` et `0010_staff_registration_review.sql` étaient déjà présents (non suivis) et déjà inscrits au journal de travail. Ils n’ont pas été réécrits.

### 1.2 Comparaison bases de test (constats réels)

| Contrôle | Base neuve (journal 0000–0010) | Base déjà migrée + `0006` hors journal + colonnes documents type push |
|----------|--------------------------------|------------------------------------------------------------------------|
| `partner_promotions` | **absente** | présente, 4 index, colonnes alignées sur le schéma |
| `documents.category` / `file_name` / `is_public` | **absentes** | présentes (simulation d’un `push` hors journal) |
| `activities.type` | `varchar(64)` | `varchar(64)` |
| FK non contraintes listées ci-dessous | oui | oui |
| Réapplication de `0006` | n/a | idempotente |

On **ne suppose pas** que `partner_promotions` manque en production : la QA partenaires indique que `0006` y a été appliquée hors journal. Le catch-up `0011` couvre les deux historiques.

### 1.3 Relations géographiques

Les FK simples existent : région, DRENA, DDENA, département, localité, établissement.  
Il n’existe **aucune** contrainte garantissant que `establishments.region_id` = `drena.region_id`, ni que la localité appartient à la même DRENA. Ces écarts sont détectés par le préflight, puis éventuellement verrouillés par `0014` (FK composites uniquement sur les liens `RESTRICT` / `NOT NULL`).

Les codes établissement restent des `varchar(6)` **non uniques**. Doublon métier connu : `000218`. Les zéros initiaux sont significatifs.

### 1.4 Références non contraintes (avant 0013)

- `user_roles` : `region_id`, `drena_id`, `ddena_id`, `establishment_id`
- `documents` : `uploaded_by`, `establishment_id`, `drena_id`
- `reports` : `region_id`, `drena_id`, `establishment_id`, `generated_by`
- auteurs / historiques : `activities.created_by`, `requests.created_by`, `request_status_history.changed_by`, `media_publications.created_by`, `media_publication_status_history.changed_by`, `audit_logs.user_id`, `partner_promotions.created_by` / `published_by`

`user_roles.granted_by` est déjà contraint (`ON DELETE SET NULL`).

### 1.5 Écart journal / schéma TypeScript

Le schéma Drizzle décrit `documents.category`, `file_name`, `is_public` et `activities.type` en `text`. Aucune migration 0000–0010 ne les crée. Une installation **uniquement** par journal ne peut pas servir l’API documents actuelle.

---

## 2. Préflight

Fichiers :

- `lib/db/sql/preflight-integrity.sql` — lecture seule
- `lib/db/sql/run-preflight.mjs` — refuse tout hôte non local

Le préflight **constate**. Il ne corrige rien. Un code établissement répété est informatif, pas une anomalie.

Exécution (base locale jetable uniquement) :

```bash
DATABASE_URL='postgresql://…@127.0.0.1:55433/…' node lib/db/sql/run-preflight.mjs
```

---

## 3. Migrations préparées

| Tag | Rôle | Réversible |
|-----|------|------------|
| `0011_partner_promotions_catchup` | Crée `partner_promotions` si absente | Down destructif si la table contient des données |
| `0012_documents_activities_catchup` | Colonnes documents + `activities.type` → `text` | Down destructif (`DROP COLUMN`) |
| `0013_referential_integrity` | FK + index de périmètre `user_roles` | Oui, `DROP CONSTRAINT` |
| `0014_geo_consistency_fks` | FK composites DRENA / localité | Oui |

`0012` s’arrête si `documents.file_name` est NULL : aucune valeur n’est inventée.  
`0013` et `0014` s’arrêtent si le préflight n’est pas vide.

**Ne pas** imposer d’unicité globale sur `establishment_code`.

### Sauvegarde et retour arrière

1. Snapshot / `pg_dump` de la base cible **avant** toute migration réelle.
2. Exécuter le préflight ; traiter les constats **hors migration**.
3. Appliquer `0011` puis `0012` puis `0013` puis `0014`, journal Drizzle.
4. En cas d’échec : restaurer le dump. Les scripts `lib/db/drizzle/rollback/*.down.sql` ne remplacent pas une sauvegarde, surtout pour `0011`/`0012`.
5. Retirer ensuite les lignes correspondantes de `drizzle.__drizzle_migrations` seulement après restauration du schéma, sinon le journal croira la migration encore appliquée.

`drizzle-kit migrate` enveloppe les migrations en attente dans **une** transaction : un échec de `0014` annule aussi `0011`–`0013` de ce lot.

---

## 4. RLS et compte à privilèges minimaux

**Non activé** en production, sur Neon, ni sur les bases de test de ce lot.

Raisons :

- Le client applicatif utilise un pool `pg` (`max: 10`) **sans** `SET LOCAL` de contexte d’autorisation.
- Aucun `set_config` / `current_setting` n’existe dans l’API.
- Les parcours publics (documents `is_public`, galerie, promotions, inscription) et internes partagent le même rôle de connexion.
- En pool, un `SET` de session fuiterait d’une requête à l’autre. Il faudrait `SET LOCAL` dans une transaction par requête, y compris pour l’anonyme.
- Le propriétaire des tables contourne RLS sauf `FORCE ROW LEVEL SECURITY`.

Prérequis avant toute activation ultérieure :

1. Rôle `pnigvs_migrator` (DDL) distinct de `pnigvs_app` (`NOSUPERUSER`, `NOBYPASSRLS`, DML seulement).
2. Contexte transactionnel documenté pour chaque parcours public/interne.
3. Politiques séparées lecture publique / périmètre interne, deny by default.
4. Jeu de tests HTTP de non-fuite **avec** RLS, sur base jetable uniquement.

Compte minimal proposé (à créer plus tard, hors production tant que non validé) :

```sql
CREATE ROLE pnigvs_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
GRANT CONNECT ON DATABASE … TO pnigvs_app;
GRANT USAGE ON SCHEMA public TO pnigvs_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pnigvs_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO pnigvs_app;
-- pas de CREATE, DROP, TRUNCATE, ni BYPASSRLS
```

---

## 5. Décisions métier à ne pas inventer

1. Reprise des `documents.file_name` NULL si la colonne est ajoutée sur une base déjà peuplée.
2. Sort des lignes orphelines (`user_roles`, documents, historiques) : rattacher, archiver, ou laisser bloquer `0013`.
3. Écarts géographiques établissement / DRENA / localité : correction manuelle avant `0014`.
4. Unicité éventuelle du code établissement **par DRENA** : non décidée ; le doublon `000218` interdit l’unicité globale.
5. Conservation `ON DELETE SET NULL` des départements / DDENA : `0014` ne pose pas de FK composite sur ces colonnes.
6. Activation RLS : lot ultérieur, après validation du contexte poolé.

---

## 6. Tests réalisés (bases locales jetables)

Cluster : `127.0.0.1:55433`, données fictives uniquement. `DATABASE_URL` distante non utilisée.

| Scénario | Résultat |
|----------|----------|
| Journal 0000–0010 sur base neuve | `partner_promotions` absente ; colonnes documents `category`/`file_name`/`is_public` absentes ; `activities.type` = `varchar(64)` |
| Base déjà migrée + `0006` hors journal | table présente ; réapplication de `0006` idempotente |
| Installation complète 0000–0014 | 14 migrations ; `partner_promotions` présente ; colonnes documents présentes ; `activities.type` = `text` ; 63 FK ; aucun index unique sur `establishment_code` ; RLS inactif |
| Mise à niveau base déjà migrée (avec `0006` + colonnes documents) | 0011–0014 appliquées ; même schéma final |
| Mise à niveau base journal 0010 sans `0006` | 0011 crée la table ; 0012 ajoute les colonnes (table documents vide) |
| Préflight base fictive incohérente | orphelins `user_roles.establishment_id` = 1, `documents.uploaded_by` = 1 ; écart région/DRENA = 1 ; code `000218` répété 2 fois, longueur 6 conservée |
| `0012` avec documents existants sans `file_name` | échec, rollback, 10 migrations inchangées, aucune valeur inventée |
| `0013` avec orphelin | échec `LOT3 0013: 1 user_roles.establishment_id orphelins` ; ligne conservée ; FK non créée |
| `0014` avec établissement région ≠ DRENA | échec ; ligne conservée ; FK composite non créée |
| Doublon `000218` après 0014 | accepté (2 lignes) |
| Down 0014 puis 0013 | FK revenues à 37 ; établissements conservés |
| Préflight URL `neon.tech` | refusé (exit 2) |
| Typecheck `@workspace/db` | OK |

## 7. Vérifications avant déploiement

1. Préflight production en lecture seule (hors de ce lot).
2. Confirmer présence ou absence réelle de `partner_promotions` et des colonnes documents.
3. Sauvegarde restaurable.
4. Appliquer le journal, jamais `drizzle-kit push-force`.
5. Rejouer le préflight : zéro orphelin, zéro écart géographique bloquant.
6. Contrôler qu’aucun index unique n’a été créé sur `establishment_code`.
7. Vérifier login, inscription, documents publics, activités, promotions.
8. RLS toujours désactivé.
9. `DATABASE_URL` de production inchangée pendant les essais locaux.

---

## 8. Lots suivants (constats seulement)

- Lot 4 (auth/sessions) : le pool sans contexte de session bloque RLS.
- Lot 6 (documents) : colonnes hors journal ; FK `uploaded_by` / établissement ajoutées ici, workflows non retouchés.
