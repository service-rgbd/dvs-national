import { FormEvent, useState } from 'react';
import { useLocation } from 'wouter';
import { Search, X } from 'lucide-react';

import type { AppModule } from '@/config/app-modules';
import { appRoutes } from '@/content/routes';

type AppGlobalSearchProps = {
  modules: AppModule[];
};

export function AppGlobalSearch({ modules }: AppGlobalSearchProps) {
  const [, setLocation] = useLocation();
  const [query, setQuery] = useState('');
  const [noMatch, setNoMatch] = useState(false);
  const canSearchEstablishments = modules.some((module) => module.id === 'establishments');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const needle = normalize(trimmed);
    if (['aide','assistance','centre d’aide','centre d\'aide'].includes(needle)) {
      setNoMatch(false);
      setQuery('');
      setLocation(appRoutes.help);
      return;
    }
    if (['notification','notifications'].includes(needle)) {
      setNoMatch(false);
      setQuery('');
      setLocation(appRoutes.notifications);
      return;
    }
    const moduleMatch = modules.find((module) => {
      const haystack = normalize(`${module.label} ${module.shortLabel ?? ''} ${module.description}`);
      return haystack.includes(needle);
    });

    if (moduleMatch) {
      setNoMatch(false);
      setQuery('');
      setLocation(moduleMatch.href);
      return;
    }

    if (canSearchEstablishments) {
      setNoMatch(false);
      setQuery('');
      setLocation(`${appRoutes.establishments}?search=${encodeURIComponent(trimmed)}`);
      return;
    }

    setNoMatch(true);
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
        onChange={(event) => { setQuery(event.target.value); setNoMatch(false); }}
        placeholder={
          canSearchEstablishments
            ? 'Rechercher une école, un module…'
            : 'Rechercher un module…'
        }
        autoComplete="off"
        aria-describedby={noMatch ? 'pnigvs-global-search-status' : undefined}
      />
      {query && <button className="pnigvs-search-clear" type="button" aria-label="Effacer la recherche" onClick={() => { setQuery(''); setNoMatch(false); }}><X size={16} aria-hidden="true" /></button>}
      <button className="pnigvs-search-submit" type="submit">Rechercher</button>
      {noMatch && <span className="pnigvs-search-status" id="pnigvs-global-search-status" role="status">Aucun module accessible ne correspond.</span>}
    </form>
  );
}
