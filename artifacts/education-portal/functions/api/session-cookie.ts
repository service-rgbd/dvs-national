/** Cookie de session PNIGVS — partagé entre login-agent.* et dashboard.* */
export const PNIGVS_SESSION_COOKIE_NAME = 'pnigvs_session';

/** Domaine parent (avec point) pour les sous-domaines du portail agents. */
export const PNIGVS_SHARED_SESSION_DOMAIN = '.voyagesdecouvertes-menaet.ci';

export function hostUsesSharedSession(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'voyagesdecouvertes-menaet.ci' || host.endsWith('.voyagesdecouvertes-menaet.ci');
}

/** Ajoute Domain= si l’API Render n’envoie pas encore PNIGVS_SESSION_COOKIE_DOMAIN. */
export function normalizeSessionSetCookie(cookie: string, requestHost: string): string {
  if (!hostUsesSharedSession(requestHost)) {
    return cookie;
  }
  if (!cookie.toLowerCase().includes(`${PNIGVS_SESSION_COOKIE_NAME.toLowerCase()}=`)) {
    return cookie;
  }
  if (/;\s*Domain=/i.test(cookie)) {
    return cookie;
  }
  return `${cookie}; Domain=${PNIGVS_SHARED_SESSION_DOMAIN}`;
}
