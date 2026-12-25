import { FormEvent, useState } from 'react';
import { useLocation } from 'wouter';
import { Search } from 'lucide-react';

import type { AppModule } from '@/config/app-modules';
import { appRoutes } from '@/content/routes';

type AppGlobalSearchProps = {
  modules: AppModule[];
};

export function AppGlobalSearch({ modules }: AppGlobalSearchProps) {
  const [, setLocation] = useLocation();
  const [query, setQuery] = useState('');
  const canSearchEstablishments = modules.some((module) => module.id === 'establishments');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    const needle = trimmed.toLowerCase();
    const moduleMatch = modules.find((module) => {
      const haystack = `${module.label} ${module.shortLabel ?? ''} ${module.description}`.toLowerCase();
      return haystack.includes(needle);
    });

    if (moduleMatch) {
      setLocation(moduleMatch.href);
      return;
    }

    if (canSearchEstablishments) {
      setLocation(`${appRoutes.establishments}?search=${encodeURIComponent(trimmed)}`);
      return;
    }

    setLocation(appRoutes.requests);
  }

  return (
    <form className="app-pro-search" role="search" onSubmit={handleSubmit}>
      <Search size={16} aria-hidden="true" />
      <label className="visually-hidden" htmlFor="gov-global-search">
        Recherche dans l’espace agents
      </label>
      <input
        id="gov-global-search"
        type="search"
        name="q"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={
          canSearchEstablishments
            ? 'Rechercher un établissement, un module…'
            : 'Rechercher un module…'
        }
        autoComplete="off"
      />
      <button type="submit">Rechercher</button>
    </form>
  );
}
