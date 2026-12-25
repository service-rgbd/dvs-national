# PNIGVS — Lots 4, 5 et 6

**Portée :** authentification/sessions, workflows/traçabilité, documents/médias/portail public.  
**Hors périmètre :** restyle vitrine, déploiement, migration production, RLS, commit.

Les lots 1 à 3 restent la référence pour le périmètre et l’intégrité DB. Les migrations `0011`–`0014` n’ont été appliquées que sur une base locale jetable (`127.0.0.1:55434`).

---

## 1. Défauts confirmés

| ID | Lot | Sévérité | Constat | Preuve |
|----|-----|----------|---------|--------|
| D4.1 | 4 | Élevée | En production, CORS acceptait toute origine LAN privée (`10/8`, `192.168/16`, `172.16/12`) avec `credentials`. | Code `isAllowedCorsOrigin` |
| D4.2 | 4 | Moyenne | Le login révélait un compte `pending_verification` avant vérification du mot de passe. | Code `routes/auth.ts` |
| D4.3 | 4 | Moyenne | Absence de compte : pas de comparaison bcrypt, écart de temps observable. | Code login |
| D4.4 | 4 | Moyenne | `getClientIp` lisait `X-Forwarded-For` brut, contournable pour le rate-limit. | Code `auth-cookies.ts` |
| D4.5 | 4 | Moyenne | Pas de contrôle d’`Origin` sur les mutations cookie ; pas d’en-têtes de sécurité API. | Code `app.ts` |
| D5.1 | 5 | Élevée | Transitions demandes/médias : `UPDATE` sans le statut courant → double validation possible. | Code repositories |
| D5.2 | 5 | Élevée | Mise à jour métier et historique hors transaction. Aucun `db.transaction` dans l’API. | Recherche code |
| D5.3 | 5 | Moyenne | Table `audit_logs` présente, jamais alimentée. | Recherche code |
| D5.4 | 5 | Moyenne | Double signalement d’incident possible en concurrence (`incident_reported` non verrouillé). | Code médias |
| D6.1 | 6 | Élevée | Documents hors catégorie `rapport` : pas de contrôle du type réel, extension, ni contenu. | Code `createDocument` |
| D6.2 | 6 | Élevée | Images partenaires : MIME/extension déclaratifs, sans sniff du contenu. | Code partner-promotions |
| D6.3 | 6 | Moyenne | Téléchargements : nom de fichier non assaini ; médias/partenaires en `inline` sans `nosniff`. | Routes download |
| D6.4 | 6 | Moyenne | Fiche publique média : `incidentDescription` et `decisionReason` exposés. | `mapSummary` + routes publiques |
| D6.5 | 6 | Faible | Un compte connecté hors périmètre ne pouvait pas lire un média déjà publié (la route forçait le contrôle interne). | Route download média |

Déjà en place, non retouché : bcrypt coût 12, cookie `HttpOnly` + `SameSite=Lax` + `Secure` en production, sessions hashées SHA-256, expiration 7 jours, logout qui supprime la session, suspension qui purge les sessions, rate-limit login 10/15 min, erreurs 500 génériques, Zod sur les routes, documents publics filtrés serveur, téléchargement privé contrôlé par périmètre, médias non publiés refusés en anonyme.

Hypothèses non démontrées ici : CSRF réel malgré `SameSite=Lax` ; XSS via contenus éditoriaux React (pas de `dangerouslySetInnerHTML` trouvé) ; bucket R2 public mal configuré.

---

## 2. Correctifs

- CORS : origines LAN uniquement hors production.
- Login : mot de passe vérifié d’abord (hash factice si compte absent) ; message d’attente seulement après mot de passe correct.
- IP client : `req.ip` (trust proxy déjà actif).
- Mutations : `Origin` refusée si présente et hors liste CORS.
- En-têtes : `nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`.
- Documents et partenaires : signature réelle + extension + MIME.
- Transitions : `UPDATE … WHERE status = statut lu` + transaction historique + audit.
- Audit : écriture `audit_logs` sans secrets ; suspension/activation, documents, demandes, médias, partenaires.
- Public média : descriptions d’incident et motifs de décision masqués.
- Fichier publié : lecture publique même si le visiteur est connecté hors périmètre.

---

## 3. Tests

Base jetable `127.0.0.1:55434` / `pnigvs_lot456_test`, données fictives. `DATABASE_URL` distante non utilisée.

| Suite | Résultat |
|-------|----------|
| Typecheck `@workspace/api-server` | OK |
| Unitaires lots 2 + 4–6 | 42/42 |
| HTTP lots 4–6 | 20/20 |
| HTTP périmètre lot 2 rejoué | 27/27 |
| `audit_logs` : clés sensibles | 0 |
| RLS | inactif |

Lint ESLint : absent du dépôt.

Limites : Node local 20 alors que le dépôt demande `>=22` ; rate-limit mémoire non rejoué jusqu’au 429 ; 2FA non testé car absent ; concurrence testée sur `review`, pas sur toutes les actions.

---

## 4. Résiduel et décisions métier

- 2FA : colonne `two_factor_enabled` inutilisée. CDC : phase 2. Non ajouté.
- Rotation de session à chaque requête / session unique : non ajouté (changerait le parcours multi-appareils).
- Sessions multiples jusqu’à expiration ou logout/suspension.
- Rate-limit mémoire, non partagé entre instances Render.
- Inscription : « Un compte existe déjà avec cet e-mail » révèle l’existence du compte. Décision métier UX vs anti-énumération.
- Pas d’URL signée temporaire : le stockage local/R2 actuel sert le fichier via l’API après contrôle d’accès. CDN public R2, s’il est activé, contourne ce contrôle pour les clés publiées.
- Création média : fichiers disque puis lignes SQL, pas encore une transaction unique.
- Unicité SQL d’une demande active par activité : toujours applicative.
- Historique : pas d’API de modification ; un accès SQL direct resterait possible sans RLS.
- Jeton CSRF dédié non ajouté : `SameSite=Lax` + contrôle d’`Origin`.

---

## 5. Confirmations

- Pas de migration production.
- Pas de déploiement, pas de push, pas de commit.
- Pas de changement visuel / CSS.
- `DATABASE_URL` Neon/distante non utilisée.
- RLS non activé.
- Migrations `0011`–`0014` uniquement sur la base jetable locale de test.
