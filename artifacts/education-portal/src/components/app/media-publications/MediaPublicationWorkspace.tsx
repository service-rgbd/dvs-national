import { type ChangeEvent, useEffect, useState } from 'react';
import { Camera, ImageIcon, Inbox, Plus, Search, Video, X } from 'lucide-react';
import { Link, useLocation, useSearch } from 'wouter';
import type { AppDashboardResponse, MediaPublicationSummary } from '@workspace/api-client-react';

import type { MediaKindFilter, MediaPeriodFilter, MediaSortKey } from '@/lib/media-filters';

import {
  canCreateMediaPublication,
  getMediaActorConfig,
} from '@/config/media-publication-permissions';
import {
  MEDIA_STATUS_FILTERS,
  MEDIA_STATUS_LABELS,
  mediaFilterHref,
  mediaStatusBadgeClass,
} from '@/config/media-publication-status-filters';
import { appRoutes } from '@/content/routes';

type MediaScopeBannerProps = {
  profile: AppDashboardResponse['profile'];
  listedCount: number;
  statusFilterLabel?: string;
};

export function MediaScopeBanner({
  profile,
  listedCount,
  statusFilterLabel,
}: MediaScopeBannerProps) {
  const actor = getMediaActorConfig(profile);
  const canCreate = canCreateMediaPublication(profile.primaryRoleCode);

  return (
    <section
      className={`media-scope-banner media-scope-banner--${actor.kind}`}
      aria-labelledby="media-scope-heading"
    >
      <div className="media-scope-banner-main">
        <div className="media-scope-banner-icon" aria-hidden="true">
          <Camera size={22} strokeWidth={1.75} />
        </div>
        <div className="media-scope-banner-copy">
          <p className="media-scope-banner-eyebrow">{actor.eyebrow}</p>
          <h2 id="media-scope-heading">{actor.heading}</h2>
          <p className="media-scope-banner-desc">
            Périmètre <strong>{profile.scopeLabel}</strong> · {profile.primaryRoleLabel}.
            {statusFilterLabel ? (
              <>
                {' '}
                Filtre actif : <strong>{statusFilterLabel}</strong>.
              </>
            ) : (
              <> {actor.bannerDescription}</>
            )}
          </p>
        </div>
      </div>

      <ul className="media-scope-banner-stats">
        <li>
          <Inbox size={16} aria-hidden="true" />
          <div>
            <strong>{listedCount.toLocaleString('fr-FR')}</strong>
            <span>Affichés ici</span>
          </div>
        </li>
      </ul>

      {canCreate && actor.cta ? (
        <Link href={actor.cta.href} className="media-scope-banner-cta">
          {actor.cta.label}
        </Link>
      ) : actor.primaryFilter ? (
        <Link href={actor.primaryFilter.href} className="media-scope-banner-cta">
          {actor.primaryFilter.label}
        </Link>
      ) : null}
    </section>
  );
}

const MEDIA_STATUS_GROUPS = [
  {
    id: 'circuit',
    label: 'Circuit',
    statuses: ['', 'draft', 'submitted', 'under_review', 'approved'],
  },
  {
    id: 'closed',
    label: 'Clôturés',
    statuses: ['published', 'rejected', 'cancelled'],
  },
] as const;

type MediaLaneId = 'circuit' | 'closed';

function mediaLaneFromStatus(status: string): MediaLaneId {
  const match = MEDIA_STATUS_FILTERS.find((item) => item.status === status);
  return match?.group === 'closed' ? 'closed' : 'circuit';
}

export function MediaStatusNav() {
  const [location, navigate] = useLocation();
  const search = useSearch();
  const activeStatus = new URLSearchParams(search).get('status') ?? '';
  const [lane, setLane] = useState<MediaLaneId>(() => mediaLaneFromStatus(activeStatus));

  useEffect(() => {
    setLane(mediaLaneFromStatus(activeStatus));
  }, [activeStatus, location]);

  function selectLane(next: MediaLaneId) {
    setLane(next);
    if (mediaLaneFromStatus(activeStatus) === next) return;
    navigate(next === 'circuit' ? appRoutes.mediaPublications : mediaFilterHref('published'));
  }

  return (
    <nav className="request-status-nav media-status-nav-pro" aria-label="Filtrer les publications média">
      <div className="request-lane-switch" role="tablist" aria-label="Type de file média">
        {MEDIA_STATUS_GROUPS.map((group) => (
          <button
            key={group.id}
            type="button"
            role="tab"
            aria-selected={lane === group.id}
            className={lane === group.id ? 'is-active' : undefined}
            onClick={() => selectLane(group.id)}
          >
            {group.label}
          </button>
        ))}
      </div>
      {MEDIA_STATUS_GROUPS.map((group) => (
        <div
          key={group.id}
          className={`request-status-group media-status-group--${group.id}${lane === group.id ? ' is-open' : ''}`}
        >
          <p className="request-status-group-label">{group.label}</p>
          <div className="dash-status-row">
            {group.statuses.map((status) => {
              const href = status
                ? mediaFilterHref(status as (typeof MEDIA_STATUS_FILTERS)[number]['status'])
                : appRoutes.mediaPublications;
              const item = MEDIA_STATUS_FILTERS.find((entry) => entry.status === status);
              const label = item?.label ?? 'Tous';
              const shortLabel = item?.shortLabel ?? 'Tous';
              const active = status ? activeStatus === status : !activeStatus;
              return (
                <Link
                  key={status || 'all'}
                  href={href}
                  className={`${active ? 'dash-status-chip is-active' : 'dash-status-chip'}${status ? '' : ' media-chip--all'}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <span className="request-lane-label">{label}</span>
                  <span className="request-lane-short">{shortLabel}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

type MediaRefineMobileProps = {
  query: string;
  kind: MediaKindFilter;
  period: MediaPeriodFilter;
  sort: MediaSortKey;
  resultLabel: string;
  hasActiveFilters: boolean;
  onQueryChange: (value: string) => void;
  onKindChange: (value: MediaKindFilter) => void;
  onPeriodChange: (value: MediaPeriodFilter) => void;
  onSortChange: (value: MediaSortKey) => void;
  onReset: () => void;
};

export function MediaRefineMobile({
  query,
  kind,
  period,
  sort,
  resultLabel,
  hasActiveFilters,
  onQueryChange,
  onKindChange,
  onPeriodChange,
  onSortChange,
  onReset,
}: MediaRefineMobileProps) {
  return (
    <div className="media-refine media-refine--mobile">
      <label className="dash-search media-refine-search">
        <Search size={16} aria-hidden="true" />
        <span className="sr-only">Rechercher</span>
        <input
          type="search"
          value={query}
          placeholder="Titre, sortie, établissement…"
          onChange={(event) => onQueryChange(event.target.value)}
        />
        {query ? (
          <button type="button" className="dash-search-clear" onClick={() => onQueryChange('')} aria-label="Effacer la recherche">
            <X size={14} aria-hidden="true" />
          </button>
        ) : null}
      </label>

      <div className="media-kind-row" role="group" aria-label="Type de média">
        {(
          [
            { value: 'all', label: 'Tous' },
            { value: 'photo', label: 'Photos' },
            { value: 'video', label: 'Vidéos' },
          ] as const
        ).map((option) => (
          <button
            key={option.value}
            type="button"
            className={kind === option.value ? 'is-active' : undefined}
            onClick={() => onKindChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="media-refine-selects">
        <label className="dash-filter">
          <span className="sr-only">Période</span>
          <select
            value={period}
            onChange={(event: ChangeEvent<HTMLSelectElement>) =>
              onPeriodChange(event.target.value as MediaPeriodFilter)
            }
          >
            <option value="all">Toutes dates</option>
            <option value="today">Aujourd’hui</option>
            <option value="week">7 jours</option>
            <option value="month">Ce mois</option>
            <option value="year">Cette année</option>
          </select>
        </label>
        <label className="dash-filter">
          <span className="sr-only">Tri</span>
          <select
            value={sort}
            onChange={(event: ChangeEvent<HTMLSelectElement>) => onSortChange(event.target.value as MediaSortKey)}
          >
            <option value="date-desc">Plus récentes</option>
            <option value="date-asc">Plus anciennes</option>
            <option value="name-asc">Nom A → Z</option>
            <option value="name-desc">Nom Z → A</option>
          </select>
        </label>
      </div>

      <p className="dash-filter-hint media-refine-hint">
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

function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

type MediaPublicationsListProps = {
  publications: MediaPublicationSummary[];
  isLoading: boolean;
  isError: boolean;
  statusFilterLabel?: string;
  canCreate: boolean;
  onRetry: () => void;
  onCreate?: () => void;
  emptyMessage?: string;
};

export function MediaPublicationsList({
  publications,
  isLoading,
  isError,
  statusFilterLabel,
  canCreate,
  onRetry,
  onCreate,
  emptyMessage,
}: MediaPublicationsListProps) {
  if (isLoading) {
    return (
      <div className="media-list-state" role="status">
        Chargement des publications…
      </div>
    );
  }

  if (isError) {
    return (
      <div className="media-list-state media-list-state--error" role="alert">
        <p>Impossible de charger les publications.</p>
        <button type="button" className="btn-secondary" onClick={onRetry}>
          Réessayer
        </button>
      </div>
    );
  }

  if (publications.length === 0) {
    return (
      <div className="media-list-empty">
        <Camera size={28} strokeWidth={1.5} aria-hidden="true" />
        <p>
          <strong>
            Aucune publication
            {statusFilterLabel ? ` (${statusFilterLabel.toLowerCase()})` : ''}
          </strong>
        </p>
        <p>
          {emptyMessage ??
            (canCreate
              ? 'Déposez les photos d’une sortie déjà autorisée.'
              : 'Aucun dossier média dans ce périmètre.')}
        </p>
        {onCreate ? (
          <button type="button" className="dash-chip-btn" onClick={onCreate}>
            <Plus size={14} aria-hidden="true" />
            Nouveau dossier
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <ul className="media-card-grid">
      {publications.map((item) => (
        <li key={item.id}>
          <Link href={appRoutes.mediaPublicationDetail(item.id)} className="media-card">
            <span className="media-card-cover">
              {item.coverDownloadUrl && item.coverMediaType === 'photo' ? (
                <img src={item.coverDownloadUrl} alt="" />
              ) : (
                <span className="media-card-fallback" aria-hidden="true">
                  {item.coverMediaType === 'video' ? <Video size={22} /> : <ImageIcon size={22} />}
                </span>
              )}
              <span className={mediaStatusBadgeClass(item.status)}>
                {MEDIA_STATUS_LABELS[item.status]}
              </span>
            </span>
            <span className="media-card-body">
              <strong>{item.title}</strong>
              <span>
                {item.establishmentName} · {item.activityTitle}
              </span>
              <span className="media-card-meta">
                {item.fileCount} fichier{item.fileCount > 1 ? 's' : ''} · {formatDate(item.updatedAt)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
