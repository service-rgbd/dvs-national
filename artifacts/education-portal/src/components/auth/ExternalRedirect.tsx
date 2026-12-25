import { useEffect } from 'react';

import { PortalLoader } from '@/components/app/pro/PortalLoader';

type ExternalRedirectProps = {
  to: string;
};

/** Redirection navigateur vers une autre origine (sous-domaines login / dashboard). */
export function ExternalRedirect({ to }: ExternalRedirectProps) {
  useEffect(() => {
    const path = window.location.pathname + window.location.search + window.location.hash;
    let target = to;
    if (to.includes('://')) {
      const origin = new URL(to).origin;
      target = `${origin}${path}`;
    } else if (path.startsWith('/')) {
      target = `${to.replace(/\/$/, '')}${path}`;
    }
    window.location.replace(target);
  }, [to]);

  return <PortalLoader label="Redirection…" screen />;
}
