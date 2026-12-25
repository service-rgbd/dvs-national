/** URLs publiques de production (sans secrets). */

export const PRODUCTION_API_ORIGIN = 'https://api-dvs.voyagesdecouvertes-menaet.ci';

/** Vitrine publique — accueil, sorties, établissements (Cloudflare Pages `pnigvs-decouvrir`). */
export const PRODUCTION_PUBLIC_PORTAL_ORIGIN =
  'https://espace.voyagesdecouvertes-menaet.ci';

export const PRODUCTION_PUBLIC_PORTAL_CUSTOM_ORIGIN = PRODUCTION_PUBLIC_PORTAL_ORIGIN;

/** Connexion agents — login-agent.* (Cloudflare Pages `pnigvs-agents`, surface login). */
export const PRODUCTION_LOGIN_PORTAL_ORIGIN =
  'https://login-agent.voyagesdecouvertes-menaet.ci';

/** Application métier après authentification (Cloudflare Pages `pnigvs-dashboard`). */
export const PRODUCTION_DASHBOARD_PORTAL_ORIGIN =
  'https://dashboard.voyagesdecouvertes-menaet.ci';

/** @deprecated Ancien domaine combiné login + /app — préférer LOGIN + DASHBOARD. */
export const PRODUCTION_AGENTS_PORTAL_ORIGIN = PRODUCTION_LOGIN_PORTAL_ORIGIN;

export const PRODUCTION_AGENTS_PORTAL_CUSTOM_ORIGIN = PRODUCTION_LOGIN_PORTAL_ORIGIN;

/** Origines frontend autorisées par CORS (Render dashboard → CORS_ORIGIN). */
export const PRODUCTION_CORS_ORIGINS = [
  PRODUCTION_LOGIN_PORTAL_ORIGIN,
  PRODUCTION_DASHBOARD_PORTAL_ORIGIN,
  PRODUCTION_PUBLIC_PORTAL_ORIGIN,
  'https://pnigvs-agents.pages.dev',
  'https://pnigvs-dashboard.pages.dev',
  'https://pnigvs-decouvrir.pages.dev',
  'https://pnigvs-portail.pages.dev',
  'http://localhost:26270',
].join(',');
