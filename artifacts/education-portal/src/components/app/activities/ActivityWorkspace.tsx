import { Fragment, type ChangeEvent } from 'react';
import { ArrowRight, CalendarDays, ClipboardList, MapPin, Plus, Search, X } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import type { AppDashboardResponse, ActivitySummary } from '@workspace/api-client-react';

import { appRoutes } from '@/content/routes';
import {
  activityTypeShort,
  countActivitiesByCatalog,
  groupActivitiesByType,
  type ActivityPeriodFilter,
} from '@/lib/activity-filters';

type ActivityScopeBannerProps = {
  profile: AppDashboardResponse['profile'];
  kpis: AppDashboardResponse['kpis'];
  listedCount: number;
};

export function ActivityScopeBanner({ profile, kpis, listedCount }: ActivityScopeBannerProps) {
  return (
    <section className="activity-scope-banner" aria-labelledby="activity-scope-heading">
      <div className="activity-scope-banner-main">
        <div className="activity-scope-banner-icon" aria-hidden="true">
          <CalendarDays size={22} strokeWidth={1.75} />
        </div>
        <div className="activity-scope-banner-copy">
          <p className="activity-scope-banner-eyebrow">Module activités scolaires</p>
          <h2 id="activity-scope-heading">Planifier avant d&apos;autoriser</h2>
          <p className="activity-scope-banner-desc">
            Périmètre <strong>{profile.scopeLabel}</strong> · {profile.primaryRoleLabel}. Créez une
            activité puis lancez une demande d&apos;autorisation depuis le module Demandes.
          </p>
        </div>
      </div>

      <ul className="activity-scope-banner-stats">
        <li>
          <CalendarDays size={16} aria-hidden="true" />
          <div>
            <strong>{listedCount.toLocaleString('fr-FR')}</strong>
            <span>Affichées ici</span>
          </div>
        </li>
        <li>
          <CalendarDays size={16} aria-hidden="true" />
          <div>
            <strong>{kpis.activities.toLocaleString('fr-FR')}</strong>
            <span>Total périmètre</span>
          </div>
        </li>
        <li>
          <ClipboardList size={16} aria-hidden="true" />
          <div>
            <strong>{kpis.requestsPending.toLocaleString('fr-FR')}</strong>
            <span>Demandes en attente</span>
          </div>
        </li>
      </ul>

      <Link href={appRoutes.requests} className="activity-scope-banner-cta">
        Initier une demande
        <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </section>
  );
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

type ActivityTypeNavProps = {
  activities: ActivitySummary[];
  selected: string;
  onSelect: (type: string) => void;
};

export function ActivityTypeNav({ activities, selected, onSelect }: ActivityTypeNavProps) {
  const catalog = countActivitiesByCatalog(activities);

  return (
    <nav className="activity-type-nav" aria-label="Répertoire par type">
      <p className="activity-type-kicker">Répertoire</p>
      <div className="activity-type-row">
        <button
          type="button"
          className={!selected ? 'is-active' : undefined}
          onClick={() => onSelect('')}
        >
          Tous
          <em>{activities.length}</em>
        </button>
        {catalog.map((item) => (
          <button
            key={item.type}
            type="button"
            className={selected === item.type ? 'is-active' : undefined}
            onClick={() => onSelect(selected === item.type ? '' : item.type)}
          >
            <span className="activity-type-full">{item.type}</span>
            <span className="activity-type-short">{activityTypeShort(item.type)}</span>
            <em>{item.count}</em>
          </button>
        ))}
      </div>
    </nav>
  );
}

type ActivityRefineMobileProps = {
  query: string;
  period: ActivityPeriodFilter;
  resultLabel: string;
  hasActiveFilters: boolean;
  onQueryChange: (value: string) => void;
  onPeriodChange: (value: ActivityPeriodFilter) => void;
  onReset: () => void;
};

export function ActivityRefineMobile({
  query,
  period,
  resultLabel,
  hasActiveFilters,
  onQueryChange,
  onPeriodChange,
  onReset,
}: ActivityRefineMobileProps) {
  return (
    <div className="activity-refine activity-refine--mobile">
      <label className="dash-search activity-refine-search">
        <Search size={16} aria-hidden="true" />
        <span className="sr-only">Rechercher</span>
        <input
          type="search"
          value={query}
          placeholder="Nom, lieu, établissement…"
          onChange={(event) => onQueryChange(event.target.value)}
        />
        {query ? (
          <button type="button" className="dash-search-clear" onClick={() => onQueryChange('')} aria-label="Effacer la recherche">
            <X size={14} aria-hidden="true" />
          </button>
        ) : null}
      </label>
      <label className="dash-filter activity-refine-period">
        <span className="sr-only">Période</span>
        <select
          value={period}
          onChange={(event: ChangeEvent<HTMLSelectElement>) =>
            onPeriodChange(event.target.value as ActivityPeriodFilter)
          }
        >
          <option value="all">Toutes dates</option>
          <option value="today">Aujourd’hui</option>
          <option value="week">7 jours</option>
          <option value="month">Ce mois</option>
          <option value="year">Cette année</option>
        </select>
      </label>
      <p className="dash-filter-hint activity-refine-hint">
        {resultLabel}
        {hasActiveFilters ? (
          <>
            {' · '}
            <button type="button" className="activities-filter-reset" onClick={onReset}>
              Réinitialiser
            </button>
          </>
        ) : null}
      </p>
    </div>
  );
}

type ActivitiesListProps = {
  activities: ActivitySummary[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  emptyMessage?: string;
  onCreate?: () => void;
};

export function ActivitiesList({
  activities,
  isLoading,
  isError,
  onRetry,
  emptyMessage,
  onCreate,
}: ActivitiesListProps) {
  const [, navigate] = useLocation();
  const groups = groupActivitiesByType(activities);

  function openActivity(activityId: string) {
    navigate(appRoutes.activityDetail(activityId));
  }
  if (isLoading) {
    return (
      <div className="activities-list-state" role="status">
        Chargement des activités…
      </div>
    );
  }

  if (isError) {
    return (
      <div className="activities-list-state activities-list-state--error" role="alert">
        <p>Impossible de charger les activités.</p>
        <button type="button" className="btn-secondary" onClick={onRetry}>
          Réessayer
        </button>
      </div>
    );
  }

  if (activities.length === 0) {
    return (
      <div className="activities-list-empty">
        <Plus size={28} strokeWidth={1.5} aria-hidden="true" />
        <p><strong>Aucune activité</strong></p>
        <p>{emptyMessage ?? 'Aucune activité enregistrée pour le moment.'}</p>
        {onCreate ? (
          <button type="button" className="dash-chip-btn" onClick={onCreate}>
            <Plus size={14} aria-hidden="true" />
            Nouvelle activité
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="activities-list-wrap">
      <table className="activities-table">
        <caption className="sr-only">Répertoire des activités scolaires du périmètre</caption>
        <thead>
          <tr>
            <th scope="col">Activité</th>
            <th scope="col">Établissement</th>
            <th scope="col">Lieu</th>
            <th scope="col">Date prévue</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <Fragment key={group.type}>
              <tr className="activities-group-row">
                <th scope="colgroup" colSpan={4}>
                  {group.type}
                  <span>{group.items.length}</span>
                </th>
              </tr>
              {group.items.map((activity) => (
                <tr
                  key={activity.id}
                  className="activities-table-row--clickable"
                  tabIndex={0}
                  role="link"
                  aria-label={`Ouvrir ${activity.title}`}
                  onClick={() => openActivity(activity.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      openActivity(activity.id);
                    }
                  }}
                >
                  <td>
                    <div className="activities-table-primary">
                      <strong>{activity.title}</strong>
                      {activity.description ? (
                        <p className="activities-table-desc">{activity.description}</p>
                      ) : null}
                    </div>
                  </td>
                  <td>
                    {activity.establishmentName}
                    {activity.drenaName ? (
                      <span className="activities-table-drena">{activity.drenaName}</span>
                    ) : null}
                  </td>
                  <td>
                    {activity.location ? (
                      <span className="activities-table-location">
                        <MapPin size={13} aria-hidden="true" />
                        {activity.location}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    <time dateTime={activity.scheduledAt ?? activity.createdAt}>
                      {formatDate(activity.scheduledAt ?? activity.createdAt)}
                    </time>
                  </td>
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
      <div className="activities-catalog">
        {groups.map((group) => (
          <section key={group.type} className="activities-catalog-group">
            <header className="activities-catalog-head">
              <h3>{group.type}</h3>
              <span>{group.items.length}</span>
            </header>
            <ul className="activities-cards">
              {group.items.map((activity) => (
                <li key={`card-${activity.id}`}>
                  <Link href={appRoutes.activityDetail(activity.id)} className="activities-card">
                    <header className="activities-card-head">
                      <span className="activities-card-type">{activityTypeShort(activity.type)}</span>
                      <time dateTime={activity.scheduledAt ?? activity.createdAt}>
                        {formatDate(activity.scheduledAt ?? activity.createdAt)}
                      </time>
                    </header>
                    <strong>{activity.title}</strong>
                    <p className="activities-card-meta">
                      <span>
                        {activity.establishmentName}
                        {activity.drenaName ? ` · ${activity.drenaName}` : ''}
                      </span>
                      <span>
                        <MapPin size={12} aria-hidden="true" />
                        {activity.location || 'Lieu non renseigné'}
                      </span>
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
