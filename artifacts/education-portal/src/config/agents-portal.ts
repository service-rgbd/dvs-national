import { appRoutes, publicRoutes } from '@/content/routes';

export type PortalSurface = 'full' | 'public' | 'discover' | 'login' | 'dashboard' | 'agents';

const rawSurface = import.meta.env.VITE_PORTAL_SURFACE as PortalSurface | undefined;

/** `full` = dev local (tout sur un même origin). `agents` = legacy login + /app sur un seul host. */
export const portalSurface: PortalSurface = rawSurface ?? 'full';

const DEFAULT_LOGIN_ORIGIN_PROD = 'https://login-agent.voyagesdecouvertes-menaet.ci';
const DEFAULT_DASHBOARD_ORIGIN_PROD = 'https://dashboard.voyagesdecouvertes-menaet.ci';
const DEFAULT_PUBLIC_ORIGIN_PROD = 'https://espace.voyagesdecouvertes-menaet.ci';

function trimOrigin(value: string | undefined): string {
  return value?.trim().replace(/\/$/, '') ?? '';
}

/** Portail public (vitrine espace.*). */
export function getPublicPortalOrigin(): string {
  const origin = trimOrigin(import.meta.env.VITE_PUBLIC_PORTAL_URL);
  if (origin) return origin;
  if (import.meta.env.PROD && (portalSurface === 'login' || portalSurface === 'dashboard')) {
    return DEFAULT_PUBLIC_ORIGIN_PROD;
  }
  return '';
}

export function publicPortalUrl(path: string = publicRoutes.home): string {
  const origin = getPublicPortalOrigin();
  if (!origin) return path;
  return path.startsWith('/') ? `${origin}${path}` : `${origin}/${path}`;
}

/** Sous-domaine connexion (login.*). */
export function getLoginPortalOrigin(): string {
  const origin = trimOrigin(import.meta.env.VITE_LOGIN_PORTAL_URL);
  if (origin) return origin;
  if (import.meta.env.PROD && portalSurface === 'public') {
    return DEFAULT_LOGIN_ORIGIN_PROD;
  }
  if (import.meta.env.PROD && portalSurface === 'discover') {
    return DEFAULT_LOGIN_ORIGIN_PROD;
  }
  if (import.meta.env.PROD && portalSurface === 'dashboard') {
    return DEFAULT_LOGIN_ORIGIN_PROD;
  }
  if (import.meta.env.PROD && portalSurface === 'login') {
    return '';
  }
  const legacy = trimOrigin(import.meta.env.VITE_AGENTS_PORTAL_URL);
  if (legacy) return legacy;
  if (import.meta.env.PROD && portalSurface === 'agents') {
    return DEFAULT_LOGIN_ORIGIN_PROD;
  }
  return '';
}

/** Sous-domaine application métier (dashboard.*). */
export function getDashboardPortalOrigin(): string {
  const origin = trimOrigin(import.meta.env.VITE_DASHBOARD_PORTAL_URL);
  if (origin) return origin;
  if (import.meta.env.PROD && (portalSurface === 'login' || portalSurface === 'discover' || portalSurface === 'public')) {
    return DEFAULT_DASHBOARD_ORIGIN_PROD;
  }
  if (import.meta.env.PROD && portalSurface === 'dashboard') {
    return '';
  }
  const legacy = trimOrigin(import.meta.env.VITE_AGENTS_PORTAL_URL);
  if (legacy && portalSurface === 'agents') return legacy;
  if (import.meta.env.PROD && portalSurface === 'agents') {
    return DEFAULT_DASHBOARD_ORIGIN_PROD;
  }
  return '';
}

/** @deprecated Utiliser getLoginPortalOrigin */
export function getAgentsPortalOrigin(): string {
  return getLoginPortalOrigin() || getDashboardPortalOrigin();
}

export function agentsLoginUrl(): string {
  if (portalSurface === 'full' || portalSurface === 'agents') {
    return appRoutes.login;
  }
  const origin = getLoginPortalOrigin();
  return origin ? `${origin}${appRoutes.login}` : appRoutes.login;
}

export function agentsRegisterUrl(): string {
  if (portalSurface === 'full' || portalSurface === 'agents' || portalSurface === 'login') {
    return appRoutes.register;
  }
  const origin = getLoginPortalOrigin();
  return origin ? `${origin}${appRoutes.register}` : appRoutes.register;
}

export function agentsAppUrl(path: string = appRoutes.app): string {
  if (portalSurface === 'full' || portalSurface === 'agents') {
    return path;
  }
  const origin = getDashboardPortalOrigin();
  if (!origin) return path;
  return path.startsWith('/') ? `${origin}${path}` : `${origin}/${path}`;
}

export function isPublicPortalSurface(): boolean {
  return portalSurface === 'public';
}

export function isDiscoverPortalSurface(): boolean {
  return portalSurface === 'discover';
}

/** Reproduit la navigation publique dans le serveur de développement complet. */
export function usesDiscoverPublicNavigation(): boolean {
  return isDiscoverPortalSurface() || (portalSurface === 'full' && import.meta.env.DEV);
}

export function isLoginPortalSurface(): boolean {
  return portalSurface === 'login';
}

export function isDashboardPortalSurface(): boolean {
  return portalSurface === 'dashboard';
}

export function isLegacyAgentsPortalSurface(): boolean {
  return portalSurface === 'agents';
}

export function exposesAgentsAccess(): boolean {
  return portalSurface === 'full' || portalSurface === 'agents';
}

export function isAgentsDestinationHref(href: string): boolean {
  const normalized = href.trim();
  if (!normalized) return false;

  for (const origin of [getLoginPortalOrigin(), getDashboardPortalOrigin(), getAgentsPortalOrigin()]) {
    if (origin && normalized.startsWith(origin)) {
      const path = normalized.slice(origin.length) || '/';
      if (isAppOrLoginPath(path)) return true;
    }
  }

  return isAppOrLoginPath(normalized);
}

function isAppOrLoginPath(path: string): boolean {
  return (
    path === appRoutes.login ||
    path.startsWith(`${appRoutes.login}/`) ||
    path.startsWith(`${appRoutes.login}?`) ||
    path === appRoutes.app ||
    path.startsWith(`${appRoutes.app}/`) ||
    path === publicRoutes.espaceAgents ||
    path.startsWith(`${publicRoutes.espaceAgents}/`) ||
    path.startsWith(`${publicRoutes.espaceAgents}?`)
  );
}

export function getInstitutionalPortalOrigin(): string {
  return trimOrigin(import.meta.env.VITE_INSTITUTIONAL_PORTAL_URL);
}
