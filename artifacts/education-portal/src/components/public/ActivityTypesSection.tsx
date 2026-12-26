import { memo, useId, useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';

import {
  ACTIVITY_RUBRIC_HINTS,
  ACTIVITY_RUBRIC_PHOTOS,
  ACTIVITY_RUBRICS,
  type ActivityRubric,
} from '@/config/activity-rubrics';
import { publicRoutes } from '@/content/routes';

import { Link } from 'wouter';

/** Deux rangées de trois. Les deux dernières rubriques restent hors de cette vitrine. */
const SHOWCASE_RUBRICS = ACTIVITY_RUBRICS.slice(0, 6);

const publicHints: Partial<Record<ActivityRubric, string>> = {
  'Nature et Science': 'Sciences et environnement',
  'Histoire et Culture': 'Patrimoine et mémoire',
  'Économie et métiers': 'Métiers et savoir-faire',
  'Art et Créativité': 'Pratiques artistiques',
  'Sport et Loisirs': 'Sport et bien-être',
  "Parc d'attraction et centre aéré": 'Sorties ludiques encadrées',
};

const activities = SHOWCASE_RUBRICS.map((title) => ({
  title,
  text: publicHints[title] ?? ACTIVITY_RUBRIC_HINTS[title],
  href: `${publicRoutes.activites}?rubrique=${encodeURIComponent(title)}`,
  image: ACTIVITY_RUBRIC_PHOTOS[title],
  search: `${title} ${ACTIVITY_RUBRIC_HINTS[title]}`.toLocaleLowerCase('fr'),
})) satisfies {
  title: ActivityRubric;
  text: string;
  href: string;
  image: { src: string; alt: string };
  search: string;
}[];

function normalize(value: string) {
  return value
    .toLocaleLowerCase('fr')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

export const ActivityTypesSection = memo(function ActivityTypesSection() {
  const searchId = useId();
  const statusId = useId();
  const listId = useId();
  const [query, setQuery] = useState('');

  const needle = normalize(query.trim());
  const visibleCount = activities.filter((item) => !needle || normalize(item.search).includes(needle)).length;

  const onSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
  };

  return (
    <section className="activity-types-section" id="types-activites" aria-labelledby="types-activites-title">
      <div className="container">
        <header className="activity-rubrics-head">
          <p className="eyebrow">Découvrir</p>
          <div className="activity-rubrics-head__row">
            <h2 id="types-activites-title">Activités scolaires</h2>
            <form className="activity-rubrics-search" role="search" onSubmit={onSearch}>
              <label htmlFor={searchId} className="visually-hidden">
                Rechercher une rubrique
              </label>
              <Search size={18} aria-hidden="true" />
              <input
                id={searchId}
                type="search"
                value={query}
                placeholder="Rechercher une rubrique…"
                aria-controls={listId}
                aria-describedby={statusId}
                onChange={(event) => setQuery(event.target.value)}
                autoComplete="off"
              />
            </form>
          </div>
        </header>
        <p id={statusId} className={visibleCount === 0 ? 'ps-note' : 'ps-sr'} role="status">
          {visibleCount === 0
            ? 'Aucune rubrique ne correspond à votre recherche.'
            : `${visibleCount} rubrique${visibleCount > 1 ? 's' : ''} affichée${visibleCount > 1 ? 's' : ''}.`}
        </p>
        <ul className="home-feed-grid activity-rubrics-grid" id={listId}>
          {activities.map((item) => {
            const visible = !needle || normalize(item.search).includes(needle);
            return (
              <li key={item.title} hidden={!visible}>
                <Link
                  href={item.href}
                  className="home-feed-card home-feed-card--media portal-hover"
                >
                  <img
                    className="home-feed-card__cover"
                    src={item.image.src}
                    alt={item.image.alt}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="home-feed-card__body">
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
});