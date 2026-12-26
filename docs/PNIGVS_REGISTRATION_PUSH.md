# PNIGVS — Inscription vérifiée et alertes PWA

## État et barrières
Le lot est préparé dans le code source local, pas dans le service public. Ne pas faire
de migration ou de déploiement automatique. Les migrations additives 0016 et 0017
prolongent le journal Drizzle ; vérifier d'abord l'état des migrations et une sauvegarde
restaurable de PostgreSQL. Pas de backfill de confirmation e-mail fictif.

## Parcours
- L'inscription utilise le formulaire existant ; le code à 6 chiffres est transmis
  par courriel puis vérifié atomiquement avec la demande. Le code n'est jamais
  sauvegardé en clair. HMAC secret, expiration 10 min, renvoi 60 s, plafond durable
  de 5 envois et 5 erreurs par adresse sur une fenêtre de 24 h ; limite IP
  supplémentaire en mémoire. En production multi-instance ajouter un quota IP partagé.
- La demande confirmée reste valable 48 h, calculées côté serveur. La maintenance
  marque les demandes expirées ; l'approbation vérifie l'échéance même si le
  processus était arrêté. Rappel à 6 h. Les comptes actifs sont préservés.
- La DVS décide après vérification administrative, le staff agit seulement avec
  le droit de revue. La création et le rattachement au référentiel, le changement
  de statut et le journal sont transactionnels. Pas d'école publique au dépôt.
- Une ancienne demande en attente sans preuve e-mail ou expirée peut être reprise
  par la même adresse, le même mot de passe et les mêmes coordonnées d'école.
  Un nouvel OTP démarre un nouveau délai. Les anciennes écoles déjà publiées
  doivent être auditées manuellement, sans suppression automatique.
- Une école sans correspondance officielle et sans localité identifiable dans la
  DREN doit être rattachée manuellement au référentiel avant approbation.

## Configuration à réaliser après autorisation
Resend : domaine d'expédition institutionnel validé (SPF/DKIM selon Resend), clé
d'envoi dédiée, adresse expéditeur. Configurer exclusivement côté API :
- PNIGVS_EMAIL_API_KEY
- PNIGVS_EMAIL_FROM
- PNIGVS_EMAIL_OTP_SECRET : secret aléatoire 32 octets minimum.
Aucun envoi réel lorsque l'expéditeur ou la clé sont absents. Ne jamais placer
les clés dans les variables VITE_ ni dans Git.

PWA : clés VAPID stables dédiées PNIGVS générées par le paquet web-push, contact
mailto: institutionnel, stockées dans Render :
- PNIGVS_VAPID_SUBJECT
- PNIGVS_VAPID_PUBLIC_KEY
- PNIGVS_VAPID_PRIVATE_KEY
L'agent s'abonne depuis la page Notifications de son espace authentifié.
L'abonnement est lié à la session ; fermeture de session et suspension arrêtent
l'envoi. Le worker ne met pas en cache les pages et données privées.
Le serveur utilise les notifications internes comme file persistante ; une livraison
par abonnement et notification, trois tentatives, lease, tag stable, nettoyage des
abonnements expirés. Payload générique. La notification ouvre une route interne
et les autorisations serveur s'appliquent. Refus d'URL push arbitraires.
Sur iOS, installer la web-app sur l'écran d'accueil et autoriser les alertes.

## Barrière avant publication
1. Compiler TypeScript et effectuer les tests unitaires.
2. Créer une base PostgreSQL *isolée*, appliquer 0000–0017 ou une copie
   anonymisée où les migrations précédentes sont vérifiées. Tester avec un seul
   destinataire de test autorisé, expéditeur de sandbox ; aucune donnée réelle.
3. Vérifier OTP invalide, 5 erreurs, renvoi, code expiré, rejeu et concurrence,
   échec transport, renouvellement, demande expirée même worker arrêté; demande
   sans création publique, DREN non habilitée, staff sans droit, révocation du
   droit pendant approbation, deux approbations concurrentes; rollback.
4. Confirmer les alertes DREN/DVS à soumission et resoumission, transmission, décision,
   inscription et rappel. Tester navigateur fermé sur iPhone et Android, clic,
   refus permission, déconnexion, remplacement session, suspension, retry et
   anti-SSRF. Attention aux limites d'hébergement/sommeil et aux délais push.
5. Préparer déploiement contrôlé migrations -> API -> client (ancien formulaire
   refusé sans code une fois l'API mise à jour), surveillance puis test réel
   autorisé. Réviser politique de rétention des défis expirés et journaux.

## Déploiement ciblé en production (26 décembre 2026)
La production possède un historique Drizzle incomplet. Ne pas lancer le migrateur
global tant que le rattrapage historique n'a pas été validé. Le lot OTP/PWA est
appliqué séparément, dans une transaction, à partir des fichiers SQL 0016 et 0017.
Le registre distinct `drizzle.pnigvs_targeted_migrations` consigne uniquement les
deux fichiers réellement exécutés et leurs SHA-256. Ne pas insérer ces entrées
dans `drizzle.__drizzle_migrations` : son mécanisme de dernière migration
ignorerait les anciennes migrations non appliquées. Au futur rattrapage, vérifier
les effets et hashes de 0016/0017 avant de réconcilier le journal standard.
Les 22 contraintes et 5 index historiques restent hors du périmètre.
