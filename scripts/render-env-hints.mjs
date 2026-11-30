#!/usr/bin/env node
/**
 * Affiche les variables à coller dans Render (sans lire ni afficher de secrets).
 */
import { PRODUCTION_CORS_ORIGINS } from '../deploy/production-urls.mjs';

console.log('\n=== Variables Render (dashboard → Environment) ===\n');
console.log('NODE_ENV=production');
console.log('NODE_VERSION=22');
console.log('HOST=0.0.0.0');
console.log(`CORS_ORIGIN=${PRODUCTION_CORS_ORIGINS}`);
console.log('DATABASE_URL=<copier depuis votre fichier .env local / Neon — ne pas committer>');
console.log('');
console.log('# Obligatoire pour téléchargements médias / documents (Cloudflare R2) :');
console.log('R2_ACCOUNT_ID=<compte Cloudflare>');
console.log('R2_ACCESS_KEY_ID=<clé API R2>');
console.log('R2_SECRET_ACCESS_KEY=<secret>');
console.log('R2_BUCKET_NAME=<nom du bucket>');
console.log('R2_PUBLIC_BASE_URL=<URL publique optionnelle du bucket>');
console.log('PNIGVS_SESSION_COOKIE_DOMAIN=.voyagesdecouvertes-menaet.ci');

console.log('\nDomaine custom Render : api-dvs.voyagesdecouvertes-menaet.ci');
console.log('DNS Cloudflare : CNAME api-dvs → <service>.onrender.com');
console.log('\nPages (domaines custom) :');
console.log('  espace.voyagesdecouvertes-menaet.ci → pnigvs-decouvrir (vitrine / accueil)');
console.log('  login-agent.voyagesdecouvertes-menaet.ci → pnigvs-agents (connexion)');
console.log('  dashboard.voyagesdecouvertes-menaet.ci → pnigvs-dashboard (application /app)');
console.log('\nAide locale : pnpm render:env-hints\n');
