import type { ReactNode } from 'react';
import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'wouter';

import { PortalLoader } from '@/components/app/pro/PortalLoader';
import { agentsLoginUrl, isDashboardPortalSurface } from '@/config/agents-portal';
import { sessionAuthQueryOptions } from '@/lib/session-auth';
import { getAuthMeQueryKey, useAuthMe } from '@workspace/api-client-react';
import { appRoutes } from '@/content/routes';

type RequireAuthProps = {
  children: ReactNode;
};

function redirectToLogin(returnPath: string) {
  const returnTo = encodeURIComponent(returnPath);
  if (isDashboardPortalSurface()) {
    window.location.replace(`${agentsLoginUrl()}?returnTo=${returnTo}`);
    return;
  }
  window.location.assign(`${appRoutes.login}?returnTo=${returnTo}`);
}

export function RequireAuth({ children }: RequireAuthProps) {
  const [, navigate] = useLocation();
  const redirectStarted = useRef(false);
  const { data, isPending, isError, isFetched, fetchStatus } = useAuthMe({
    query: {
      queryKey: getAuthMeQueryKey(),
      ...sessionAuthQueryOptions,
    },
  });

  const sessionReady = isFetched && fetchStatus !== 'fetching';
  const sessionOk = sessionReady && !isError && Boolean(data?.user);

  useLayoutEffect(() => {
    if (!sessionReady || sessionOk || redirectStarted.current) {
      return;
    }
    redirectStarted.current = true;
    const returnPath = window.location.pathname + window.location.search;
    if (isDashboardPortalSurface()) {
      redirectToLogin(returnPath);
      return;
    }
    const returnTo = encodeURIComponent(returnPath);
    navigate(`${appRoutes.login}?returnTo=${returnTo}`);
  }, [sessionOk, sessionReady, navigate]);

  if (!sessionReady || !sessionOk) {
    const label =
      sessionReady && !sessionOk ? 'Redirection vers la connexion…' : 'Vérification de la session…';
    return <PortalLoader label={label} screen />;
  }

  return <>{children}</>;
}
