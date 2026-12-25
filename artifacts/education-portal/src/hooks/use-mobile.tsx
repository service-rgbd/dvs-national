import * as React from 'react';

const MOBILE_BREAKPOINT = 768;
const COMPACT_NAV_BREAKPOINT = 1024;

function useMediaQuery(query: string) {
  const [matches, setMatches] = React.useState(() =>
    typeof window === 'undefined' ? false : window.matchMedia(query).matches,
  );

  React.useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

export function useIsMobile() {
  return useMediaQuery(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
}

/** Sidebar desktop masquée — app bar + bottom nav + tiroir. */
export function useIsCompactNav() {
  return useMediaQuery(`(max-width: ${COMPACT_NAV_BREAKPOINT - 1}px)`);
}
