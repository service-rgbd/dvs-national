import { useEffect } from 'react';
import { useLocation } from 'wouter';

/** Remonte en haut de page à chaque changement de route (sauf ancre sur la page courante). */
export function useScrollToTopOnNavigate() {
  const [location] = useLocation();

  useEffect(() => {
    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }
  }, []);

  useEffect(() => {
    const hash = window.location.hash;
    if (hash.length > 1) {
      requestAnimationFrame(() => {
        document.querySelector(hash)?.scrollIntoView();
      });
      return;
    }
    window.scrollTo(0, 0);
  }, [location]);
}
