import type { QueryClient } from '@tanstack/react-query';

import { agentsLoginUrl } from '@/config/agents-portal';
import { appRoutes } from '@/content/routes';

/** Vide le cache local et renvoie strictement vers le sous-domaine de connexion. */
export function redirectToLoginAfterLogout(queryClient: QueryClient): void {
  queryClient.clear();
  window.location.replace(agentsLoginUrl());
}

/** Seuls les chemins métier sont acceptés après connexion. */
export function safeAppReturnTo(search: string): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const value = params.get('returnTo');
  if (value && value.startsWith('/app')) {
    return value;
  }
  return appRoutes.app;
}
