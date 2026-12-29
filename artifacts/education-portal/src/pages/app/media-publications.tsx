import { MobileModuleSelect } from '@/components/app/layout/MobileModuleSelect';
import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import {
  BadgeCheck,
  Ban,
  CalendarDays,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FilePen,
  Globe,
  Image as ImageIcon,
  Images,
  LayoutGrid,
  MoreHorizontal,
  Plus,
  ScanSearch,
  Search,
  Send,
  Sunrise,
  Video,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { Link, useLocation, useSearch } from 'wouter';
import type { MediaPublicationSummary } from '@workspace/api-client-react';

import { MediaPublicationComposeDialog } from '@/components/app/media-publications/MediaPublicationComposeDialog';
import { AppPage } from '@/components/app/AppPage';
import { pageCountOf, pageSlice } from '@/components/app/ListPager';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import { appRoutes } from '@/content/routes';
import { canCreateMediaPublication } from '@/config/media-publication-permissions';
import {
  MEDIA_STATUS_LABELS,
  mediaStatusBadgeClass,
} from '@/config/media-publication-status-filters';
import { getRequestActorKind } from '@/config/request-permissions';
import { canRegisterActivityOnPortal } from '@/config/simplified-outings';
import { filterAndSortMediaPublications } from '@/lib/media-filters';
import { liveQueryHookOptions } from '@/lib/query-sync';
import { useGetAppDashboard, useListMediaPublications } from '@workspace/api-client-react';
import '@/styles/media-publications.css';
import '@/styles/activities.css';

const PAGE_SIZE = 4;

type MediaBoardFilter =
  | 'all'
  | 'before'
  | 'after'
  | 'published'
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'cancelled';

const PRIMARY_FILTERS = ['all', 'before', 'after', 'published'] as const;

const FILTERS: { id: MediaBoardFilter; label: string; icon: LucideIcon }[] = [
  { id: 'all', label: 'Tous les médias', icon: LayoutGrid },
  { id: 'before', label: 'Avant', icon: Sunrise },
  { id: 'after', label: 'Sortie', icon: Camera },
  { id: 'published', label: 'Publiés', icon: Globe },
  { id: 'draft', label: 'Brouillons', icon: FilePen },
  { id: 'submitted', label: 'Soumis', icon: Send },
  { id: 'under_review', label: 'En analyse', icon: ScanSearch },
  { id: 'approved', label: 'Validés', icon: BadgeCheck },
  { id: 'rejected', label: 'Rejetés', icon: XCircle },
  { id: 'cancelled', label: 'Annulés', icon: Ban },
];

const MORE_FILTERS = FILTERS.filter(
  (item) => !PRIMARY_FILTERS.includes(item.id as (typeof PRIMARY_FILTERS)[number]),
);

const STATUS_FILTERS = new Set<MediaBoardFilter>([
  'published',
  'draft',
  'submitted',
  'under_review',
  'approved',
  'rejected',
  'cancelled',
]);

type OpenMenu =
  | { kind: 'more'; top: number; left: number; width: number }
  | { kind: 'row'; publicationId: string; top: number; left: number; width: number };

function formatShortDate(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function albumPhaseOf(item: MediaPublicationSummary): 'before' | 'after' | null {
  const phase = (item as MediaPublicationSummary & { albumPhase?: string | null }).albumPhase;
  if (phase === 'before' || phase === 'after') return phase;
  return null;
}

function pageWindow(current: number, count: number): number[] {
  const width = Math.min(3, count);
  let start = Math.max(1, current - 1);
  const end = Math.min(count, start + width - 1);
  start = Math.max(1, end - width + 1);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function sameMenu(current: OpenMenu | null, next: OpenMenu): boolean {
  if (!current || current.kind !== next.kind) return false;
  if (current.kind === 'row' && next.kind === 'row') return current.publicationId === next.publicationId;
  return true;
}

function placeMenu(
  button: HTMLElement,
  width: number,
  estimatedHeight: number,
): { top: number; left: number; width: number } {
  const rect = button.getBoundingClientRect();
  const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
  let top = rect.bottom + 6;
  if (top + estimatedHeight > window.innerHeight - 8) {
    top = Math.max(8, rect.top - estimatedHeight - 6);
  }
  return { top, left, width };
}

function filterFromSearch(search: string): MediaBoardFilter {
  const params = new URLSearchParams(search);
  const phase = params.get('phase');
  if (phase === 'before' || phase === 'after') return phase;
  const status = params.get('status');
  if (status && FILTERS.some((item) => item.id === status)) return status as MediaBoardFilter;
  return 'all';
}

function hrefForFilter(filter: MediaBoardFilter): string {
  if (filter === 'all') return appRoutes.mediaPublications;
  if (filter === 'before' || filter === 'after') return `${appRoutes.mediaPublications}?phase=${filter}`;
  return `${appRoutes.mediaPublications}?status=${filter}`;
}

function MediaMark({ item }: { item: MediaPublicationSummary }) {
  const [failed, setFailed] = useState(false);
  const phase = albumPhaseOf(item);
  const phaseLabel = phase === 'before' ? 'Avant' : 'Sortie';
  const files = `${item.fileCount.toLocaleString('fr-FR')} fichier${item.fileCount > 1 ? 's' : ''}`;
  const cover = item.coverDownloadUrl;
  const showPhoto = Boolean(cover) && item.coverMediaType === 'photo' && !failed;
  return (
    <div className="act-board-activity">
      {showPhoto && cover ? (
        <img className="act-board-thumb" src={cover} alt="" onError={() => setFailed(true)} />
      ) : (
        <span className="act-board-activity-icon" aria-hidden="true">
          {item.coverMediaType === 'video' ? (
            <Video size={18} strokeWidth={1.75} />
          ) : (
            <ImageIcon size={18} strokeWidth={1.75} />
          )}
        </span>
      )}
      <div className="act-board-activity-copy">
        <strong>{item.title}</strong>
        <p>{[item.activityTitle, phaseLabel, files].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  );
}

export default function AppMediaPublicationsPage() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const [composeOpen, setComposeOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const filter = useMemo(() => filterFromSearch(search), [search]);
  const activityFromUrl = useMemo(() => new URLSearchParams(search).get('activity') ?? '', [search]);

  const { data: dashboardData } = useGetAppDashboard(liveQueryHookOptions());
  const { data, isLoading, isError, refetch } = useListMediaPublications(
    { page: 1, pageSize: 100 },
    liveQueryHookOptions(),
  );

  const profile = dashboardData?.profile;
  const schoolDesk = profile ? getRequestActorKind(profile.primaryRoleCode) === 'establishment' : false;
  const canCreate = Boolean(
    profile &&
      canCreateMediaPublication(profile.primaryRoleCode) &&
      canRegisterActivityOnPortal(profile.portalActivityAuthorized, [profile.primaryRoleCode]),
  );

  useEffect(() => {
    if (canCreate && activityFromUrl) setComposeOpen(true);
  }, [canCreate, activityFromUrl]);

  const publications = data?.data ?? [];
  const todayLabel = formatShortDate(new Date().toISOString()) ?? '';

  const visible = useMemo(() => {
    const source = publications.filter((item) => {
      if (filter === 'all') return true;
      if (filter === 'before') return albumPhaseOf(item) === 'before';
      if (filter === 'after') return albumPhaseOf(item) !== 'before';
      if (!STATUS_FILTERS.has(filter)) return true;
      return item.status === filter;
    });
    return filterAndSortMediaPublications(source, {
      query,
      status: '',
      kind: 'all',
      period: 'all',
      sort: 'date-desc',
    });
  }, [publications, filter, query]);

  useEffect(() => {
    setPage(1);
  }, [filter, query]);

  useEffect(() => {
    if (!menu) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element)) {
        setMenu(null);
        return;
      }
      if (target.closest('[data-act-menu], [data-act-menu-trigger]')) return;
      setMenu(null);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenu(null);
    }
    function close() {
      setMenu(null);
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [menu]);

  const pageCount = pageCountOf(visible.length, PAGE_SIZE);
  const safePage = Math.min(page, pageCount);
  const paged = pageSlice(visible, safePage, PAGE_SIZE);
  const rangeStart = visible.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, visible.length);
  const pages = pageWindow(safePage, pageCount);
  const moreActive = MORE_FILTERS.some((item) => item.id === filter);
  const activeMore = MORE_FILTERS.find((item) => item.id === filter);
  const MoreIcon = activeMore?.icon ?? ChevronDown;

  function toggleMenu(event: MouseEvent<HTMLButtonElement>, next: OpenMenu) {
    event.stopPropagation();
    setMenu((current) => (sameMenu(current, next) ? null : next));
  }

  const emptyMessage = (() => {
    if (query.trim() && publications.length > 0) return 'Aucun dossier ne correspond à cette recherche.';
    if (filter === 'before') return 'Aucune photo avant la sortie.';
    if (filter === 'after') return 'Aucune photo après la sortie.';
    if (publications.length === 0) {
      if (canCreate) return schoolDesk ? 'Aucune photo pour le moment.' : 'Aucun dossier média.';
      return schoolDesk ? 'Aucune photo dans ce périmètre.' : 'Aucun dossier média dans ce périmètre.';
    }
    return schoolDesk ? 'Aucune photo dans cette rubrique.' : 'Aucun dossier dans cette rubrique.';
  })();

  const subtitle = schoolDesk
    ? profile?.drenaName
      ? `Déposez les photos avant et après la sortie. DREN : ${profile.drenaName}.`
      : 'Déposez les photos avant et après la sortie, puis suivez leur publication.'
    : 'Relisez les dossiers photo et vidéo avant leur publication.';

  const createLabel = schoolDesk ? 'Déposer dans les dossiers' : 'Nouveau dossier';

  return (
    <AppPage hideHeading title="Médias" className="ref-page ref-page--media">
      <AppProPageShell>
        {canCreate ? (
          <MediaPublicationComposeDialog
            open={composeOpen}
            onOpenChange={setComposeOpen}
            initialActivityId={activityFromUrl}
          />
        ) : null}

        <div className="act-board">
          <header className="act-board-head">
            <div className="act-board-title">
              <span className="act-board-mark" aria-hidden="true">
                <Images size={26} strokeWidth={1.75} />
              </span>
              <div>
                <h1>Médias</h1>
                <p>{subtitle}</p>
              </div>
            </div>
            <p className="act-board-today">
              <CalendarDays size={16} aria-hidden="true" />
              Aujourd’hui : {todayLabel}
            </p>
          </header>

          <MobileModuleSelect label="Statut" value={filter} options={FILTERS.map(item=>({value:item.id,label:item.label}))} onChange={value=>navigate(hrefForFilter(value as MediaBoardFilter))} />
          <div className="act-board-filters" role="toolbar" aria-label="Filtres des médias">
            {FILTERS.filter((item) => PRIMARY_FILTERS.includes(item.id as (typeof PRIMARY_FILTERS)[number])).map(
              (item) => {
                const Icon = item.icon;
                const active = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={active ? 'act-board-chip is-active' : 'act-board-chip'}
                    aria-pressed={active}
                    onClick={() => navigate(hrefForFilter(item.id))}
                  >
                    <Icon size={16} aria-hidden="true" />
                    {item.label}
                  </button>
                );
              },
            )}
            <button
              type="button"
              className={moreActive ? 'act-board-chip act-board-more is-active' : 'act-board-chip act-board-more'}
              aria-pressed={moreActive}
              aria-expanded={menu?.kind === 'more'}
              aria-haspopup="menu"
              data-act-menu-trigger
              onClick={(event) =>
                toggleMenu(event, { kind: 'more', ...placeMenu(event.currentTarget, 240, 280) })
              }
            >
              {moreActive && activeMore ? <MoreIcon size={16} aria-hidden="true" /> : null}
              {moreActive && activeMore ? activeMore.label : 'Plus'}
              <ChevronDown size={15} aria-hidden="true" />
            </button>
          </div>

          <section className="act-board-list" aria-labelledby="media-board-list-title">
            <div className="act-board-toolbar">
              <h2 id="media-board-list-title">Liste des médias</h2>
              <div className="act-board-toolbar-tools">
                <label className="act-board-search">
                  <Search size={16} aria-hidden="true" />
                  <span className="sr-only">Rechercher un dossier média</span>
                  <input
                    type="search"
                    value={query}
                    placeholder="Rechercher un dossier..."
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
                {canCreate ? (
                  <button type="button" className="act-board-add" onClick={() => setComposeOpen(true)}>
                    <Plus size={16} aria-hidden="true" />
                    {createLabel}
                  </button>
                ) : null}
              </div>
            </div>

            {isLoading ? (
              <p className="act-board-state" role="status">
                Chargement des publications…
              </p>
            ) : isError ? (
              <div className="act-board-state" role="alert">
                <p>Impossible de charger les publications.</p>
                <button type="button" className="act-board-retry" onClick={() => refetch()}>
                  Réessayer
                </button>
              </div>
            ) : paged.length === 0 ? (
              <div className="act-board-state">
                <p>{emptyMessage}</p>
                {canCreate && publications.length === 0 ? (
                  <button type="button" className="act-board-add" onClick={() => setComposeOpen(true)}>
                    <Plus size={16} aria-hidden="true" />
                    {createLabel}
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="act-board-table-wrap">
                <table className="act-board-table">
                  <caption className="sr-only">Liste des dossiers photo et vidéo</caption>
                  <thead>
                    <tr>
                      <th scope="col">Média</th>
                      <th scope="col">Établissement</th>
                      <th scope="col">Statut</th>
                      <th scope="col">Mis à jour</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.map((item) => {
                      const updated = formatShortDate(item.updatedAt);
                      return (
                        <tr
                          key={item.id}
                          className="act-board-row"
                          tabIndex={0}
                          onClick={() => navigate(appRoutes.mediaPublicationDetail(item.id))}
                          onKeyDown={(event) => {
                            if (event.target !== event.currentTarget) return;
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              navigate(appRoutes.mediaPublicationDetail(item.id));
                            }
                          }}
                        >
                          <td data-label="Média">
                            <MediaMark item={item} />
                          </td>
                          <td data-label="Établissement">{item.establishmentName}</td>
                          <td data-label="Statut">
                            <span className={mediaStatusBadgeClass(item.status)}>
                              {MEDIA_STATUS_LABELS[item.status] ?? item.status}
                            </span>
                          </td>
                          <td data-label="Mis à jour">
                            {updated ? (
                              <span className="act-board-date">
                                <CalendarDays size={14} aria-hidden="true" />
                                <time dateTime={item.updatedAt}>{updated}</time>
                              </span>
                            ) : (
                              <span className="act-board-dash">—</span>
                            )}
                          </td>
                          <td data-label="Actions">
                            <button
                              type="button"
                              className="act-board-actions"
                              aria-label={`Actions pour ${item.title}`}
                              aria-haspopup="menu"
                              aria-expanded={menu?.kind === 'row' && menu.publicationId === item.id}
                              data-act-menu-trigger
                              onClick={(event) =>
                                toggleMenu(event, {
                                  kind: 'row',
                                  publicationId: item.id,
                                  ...placeMenu(event.currentTarget, 180, 52),
                                })
                              }
                            >
                              <MoreHorizontal size={16} aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <footer className="act-board-foot">
              <p>
                Affichage de {rangeStart.toLocaleString('fr-FR')} à {rangeEnd.toLocaleString('fr-FR')} sur{' '}
                {visible.length.toLocaleString('fr-FR')} média{visible.length > 1 ? 's' : ''}
              </p>
              <nav className="act-board-pager" aria-label="Pagination des médias">
                <button
                  type="button"
                  aria-label="Page précédente"
                  disabled={safePage <= 1}
                  onClick={() => setPage(safePage - 1)}
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                {pages.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={item === safePage ? 'is-active' : undefined}
                    aria-current={item === safePage ? 'page' : undefined}
                    onClick={() => setPage(item)}
                  >
                    {item}
                  </button>
                ))}
                <button
                  type="button"
                  aria-label="Page suivante"
                  disabled={safePage >= pageCount}
                  onClick={() => setPage(safePage + 1)}
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </nav>
            </footer>
          </section>
        </div>

        {menu?.kind === 'more' ? (
          <div
            className="act-board-pop"
            role="menu"
            data-act-menu
            style={{ top: menu.top, left: menu.left, width: menu.width }}
          >
            {MORE_FILTERS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={filter === item.id}
                  className={filter === item.id ? 'is-active' : undefined}
                  onClick={() => {
                    navigate(hrefForFilter(item.id));
                    setMenu(null);
                  }}
                >
                  <Icon size={16} aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </div>
        ) : null}

        {menu?.kind === 'row' ? (
          <div
            className="act-board-pop"
            role="menu"
            data-act-menu
            style={{ top: menu.top, left: menu.left, width: menu.width }}
          >
            <Link
              role="menuitem"
              href={appRoutes.mediaPublicationDetail(menu.publicationId)}
              onClick={() => setMenu(null)}
            >
              Voir le dossier
            </Link>
          </div>
        ) : null}
      </AppProPageShell>
    </AppPage>
  );
}
