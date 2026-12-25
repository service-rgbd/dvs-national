import { PublicRubricMark } from '@/components/public/PublicRubricMark';
import '@/styles/institutional-public.css';
import { useCallback, useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  Loader2,
  MapPin,
  Search,
  School,
  ShieldCheck,
} from 'lucide-react';

import { PortalLink } from '@/components/portal/PortalLink';
import { PublicPage } from '@/components/portal/PublicPage';
import { ActionButton } from '@/components/public/ActionButton';
import { PageHero } from '@/components/public/PageHero';
import { activityTypes } from '@/config/roles';
import { publicPageContent } from '@/content/pages';
import { publicRoutes } from '@/content/routes';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import {
  useListAuthorizedPublicActivities,
  type ActivitySummary,
} from '@workspace/api-client-react';

type PublicActivity = ActivitySummary & { drenaName?: string | null };

const SKELETON_COUNT = 6;

function formatDate(value: string | Date | null | undefined): string {
  if (!value) return 'Date à confirmer';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date à confirmer';
  return date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function matchesLocalSearch(activity: PublicActivity, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    activity.title,
    activity.type,
    activity.establishmentName,
    activity.location,
    activity.description,
    activity.drenaName,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}

function ActiviteCardSkeleton() {
  return (
    <article className="activite-card activite-card--skeleton" aria-hidden="true">
      <div className="activite-card__accent" />
      <div className="activite-card__body">
        <div className="activite-card__skeleton-line activite-card__skeleton-line--short" />
        <div className="activite-card__skeleton-line activite-card__skeleton-line--title" />
        <div className="activite-card__skeleton-line" />
        <div className="activite-card__skeleton-line activite-card__skeleton-line--muted" />
      </div>
    </article>
  );
}

type ActiviteCardProps = {
  activity: PublicActivity;
  testId?: string;
};

function ActiviteCard({ activity, testId }: ActiviteCardProps) {
  const description =
    activity.description && activity.description.length > 220
      ? `${activity.description.slice(0, 217).trim()}…`
      : activity.description;

  return (
    <article className="activite-card" data-testid={testId}>
      <div className="activite-card__accent" aria-hidden="true" />
      <div className="activite-card__body">
        <header className="activite-card__head">
          <span className="activite-card__type">{activity.type}</span>
          {activity.scheduledAt ? (
            <time className="activite-card__date" dateTime={activity.scheduledAt}>
              <CalendarDays size={15} aria-hidden="true" />
              {formatDate(activity.scheduledAt)}
            </time>
          ) : (
            <span className="activite-card__date activite-card__date--missing">
              <CalendarDays size={15} aria-hidden="true" />
              Date non renseignée
            </span>
          )}
        </header>
        <h3 className="activite-card__title">{activity.title}</h3>
        {description ? <p className="activite-card__desc">{description}</p> : null}
        <dl className="activite-card__meta">
          <div>
            <dt>
              <School size={14} aria-hidden="true" /> Établissement
            </dt>
            <dd>
              <PortalLink href={publicRoutes.establishmentDetail(activity.establishmentId)}>
                {activity.establishmentName}
              </PortalLink>
            </dd>
          </div>
          {activity.drenaName ? (
            <div>
              <dt>
                <ShieldCheck size={14} aria-hidden="true" /> DREN
              </dt>
              <dd>{activity.drenaName}</dd>
            </div>
          ) : null}
          {activity.location ? (
            <div>
              <dt>
                <MapPin size={14} aria-hidden="true" /> Lieu
              </dt>
              <dd>{activity.location}</dd>
            </div>
          ) : null}
        </dl>
      </div>
    </article>
  );
}

export default function ActivitesPubliquesPage() {
  const content = publicPageContent.activites;
  const [activityType, setActivityType] = useState(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return params.get('rubrique')?.trim() ?? '';
  });
  const [searchDraft, setSearchDraft] = useState('');
  const debouncedSearch = useDebouncedValue(searchDraft);

  const { data, isLoading, isError, refetch, isFetching } = useListAuthorizedPublicActivities({
    page: 1,
    pageSize: 48,
    activityType: activityType || undefined,
  });

  const apiActivities = (data?.data ?? []) as PublicActivity[];
  const filtersActive = Boolean(activityType || debouncedSearch.trim());
  const showSkeleton = isLoading || (isFetching && apiActivities.length === 0);

  const visibleActivities = useMemo(
    () => apiActivities.filter((item) => matchesLocalSearch(item, debouncedSearch)),
    [apiActivities, debouncedSearch],
  );

  const hasResults = !showSkeleton && !isError && visibleActivities.length > 0;

  const resetFilters = useCallback(() => {
    setActivityType('');
    setSearchDraft('');
  }, []);

  const resultsCountNode =
    data && !isLoading ? (
      <p className="activites-results-count" aria-live="polite">
        {filtersActive && debouncedSearch.trim()
          ? `${visibleActivities.length.toLocaleString('fr-FR')} résultat${
              visibleActivities.length > 1 ? 's' : ''
            }`
          : `${data.pagination.total.toLocaleString('fr-FR')} activité${
              data.pagination.total > 1 ? 's' : ''
            } publiée${data.pagination.total > 1 ? 's' : ''}`}
      </p>
    ) : null;

  return (
    <PublicPage
      title={content.title}
      description={content.description}
      seoDescription={content.seoDescription}
      variant="editorial"
      breadcrumbs={[
        { label: 'Accueil', href: publicRoutes.home },
        { label: content.title },
      ]}
    >
      <div className="ps-page activites-page pnigvs-editorial">
        <PageHero
          titleId="activites-hero-title"
          titleIcon={<PublicRubricMark kind="activities"/>}
          eyebrow="Vie scolaire · Côte d'Ivoire"
          title="Activités scolaires autorisées"
          description={content.intro}
        />

        <div className="activites-editorial-band" role="note">
          <div className="container activites-editorial-band__inner">
            <ShieldCheck size={22} aria-hidden="true" />
            <p>
              Seules les activités validées par la DVS et rendues publiques sont affichées.
            </p>
          </div>
        </div>

        <nav className="activites-related-links" aria-label="Navigation vie scolaire">
          <PortalLink
            href={publicRoutes.galerieSorties}
            className="activites-related-link"
          >
            Galerie des sorties
          </PortalLink>
          <PortalLink
            href={publicRoutes.etablissements}
            className="activites-related-link"
          >
            Annuaire des établissements
          </PortalLink>
          <PortalLink href={publicRoutes.statistiques} className="activites-related-link">
            Observatoire de la vie scolaire
          </PortalLink>
        </nav>

        <section className="ps-section activites-page-section" aria-labelledby="activites-filters-heading">
          <div className="activites-register-heading">
            <h2 id="activites-filters-heading">Activités publiées</h2>
            {filtersActive && (
              <button type="button" className="activites-reset" onClick={resetFilters}>Effacer les filtres</button>
            )}
          </div>
          <div className="activites-toolbar">
            <div className="activites-toolbar-search">
              <label htmlFor="activites-search-input">Rechercher</label>
              <form className="activites-search-field" role="search" onSubmit={(event) => event.preventDefault()}>
                <Search size={19} aria-hidden="true" />
                <input
                  id="activites-search-input"
                  type="search"
                  value={searchDraft}
                  onChange={(event) => setSearchDraft(event.target.value)}
                  placeholder="Titre, établissement ou lieu"
                  data-testid="input-activites-search"
                />
              </form>
            </div>
            <div className="activites-toolbar-type">
              <label htmlFor="activites-type">Type d’activité</label>
              <div className="activites-select-field">
                <select id="activites-type" value={activityType} onChange={(event) => setActivityType(event.target.value)}>
                  <option value="">Toutes les catégories</option>
                  {activityType && !activityTypes.some((type) => type === activityType) && <option value={activityType}>{activityType}</option>}
                  {activityTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
                <ChevronDown size={18} aria-hidden="true" />
              </div>
            </div>
          </div>
          <div className="activites-results-summary">
            {resultsCountNode}
            {data && apiActivities.length < data.pagination.total && (
              <p className="activites-search-hint">Recherche limitée aux {apiActivities.length} fiches chargées.</p>
            )}
          </div>
          {showSkeleton ? (
            <div className="activites-grid" aria-busy="true" aria-label="Chargement des activités">
              {Array.from({ length: SKELETON_COUNT }, (_, index) => (
                <ActiviteCardSkeleton key={index} />
              ))}
              <p className="activites-list-status public-inline-status" role="status">
                <Loader2 className="animate-spin" size={18} aria-hidden="true" />
                Chargement du registre des activités…
              </p>
            </div>
          ) : null}

          {isError ? (
            <div className="galerie-state galerie-state--panel activites-state" role="alert">
              <p>Le registre des activités est indisponible pour le moment.</p>
              <button type="button" className="outline-btn portal-hover" onClick={() => refetch()}>
                Réessayer
              </button>
            </div>
          ) : null}

          {!showSkeleton && !isError && !hasResults ? (
            <div className="galerie-state galerie-state--panel galerie-state--empty activites-state">
              <CalendarDays size={22} aria-hidden="true" />
              <p>
                {filtersActive
                  ? 'Aucune activité ne correspond à vos critères.'
                  : 'Aucune activité publiée pour le moment.'}
              </p>
              {filtersActive ? (
                <button type="button" className="outline-btn portal-hover" onClick={resetFilters}>
                  Effacer les filtres
                </button>
              ) : (
                <ActionButton href={publicRoutes.vieScolaire} variant="secondary">
                  Découvrir la vie scolaire
                </ActionButton>
              )}
            </div>
          ) : null}

          {hasResults ? (
            <ul className="activites-grid">
              {visibleActivities.map((activity, index) => (
                <li key={activity.id}>
                  <ActiviteCard activity={activity} testId={`card-activite-${index}`} />
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>
    </PublicPage>
  );
}
