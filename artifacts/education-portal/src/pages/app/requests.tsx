import { MobileModuleSelect } from '@/components/app/layout/MobileModuleSelect';
import { FormEvent, useEffect, useMemo, useState, type MouseEvent } from 'react';
import {
  Archive,
  BadgeCheck,
  Ban,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FilePen,
  Forward,
  Hourglass,
  Inbox,
  LayoutGrid,
  MoreHorizontal,
  PenLine,
  Plus,
  ScanSearch,
  Search,
  Send,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { Link, useLocation, useSearch } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import type { RequestSummary } from '@workspace/api-client-react';

import { AppPage } from '@/components/app/AppPage';
import { RequestCreateForm } from '@/components/app/requests/RequestCreateForm';
import { pageCountOf, pageSlice } from '@/components/app/ListPager';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { canCreateRequest } from '@/config/request-permissions';
import { REQUEST_STATUS_LABELS, statusBadgeClass } from '@/config/workflow-labels';
import { appRoutes } from '@/content/routes';
import { prefetchRequestDetail } from '@/lib/prefetch-app-data';
import '@/styles/requests.css';
import '@/styles/activities.css';
import {
  invalidateAfterRequestWorkflow,
  liveQueryHookOptions,
} from '@/lib/query-sync';
import { readFileAsBase64 } from '@/lib/media-utils';
import {
  useCreateDocument,
  useCreateRequest,
  useGetAppDashboard,
  useListActivities,
  useListRequests,
} from '@workspace/api-client-react';

const PAGE_SIZE = 4;

const CLOSED = new Set(['approved', 'rejected', 'cancelled', 'archived']);
const AWAITING = new Set(['submitted', 'under_review', 'forwarded']);

type RequestBoardFilter =
  | 'all'
  | 'open'
  | 'closed'
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'forwarded'
  | 'returned_for_correction'
  | 'approved'
  | 'rejected'
  | 'cancelled'
  | 'archived';

const PRIMARY_FILTERS = ['all', 'open', 'returned_for_correction', 'approved'] as const;

const FILTERS: { id: RequestBoardFilter; label: string; icon: LucideIcon }[] = [
  { id: 'all', label: 'Toutes les demandes', icon: LayoutGrid },
  { id: 'open', label: 'En cours', icon: Inbox },
  { id: 'returned_for_correction', label: 'À corriger', icon: PenLine },
  { id: 'approved', label: 'Validées', icon: BadgeCheck },
  { id: 'closed', label: 'Clôturées', icon: Archive },
  { id: 'draft', label: 'Brouillons', icon: FilePen },
  { id: 'submitted', label: 'Soumises', icon: Send },
  { id: 'under_review', label: 'En analyse', icon: ScanSearch },
  { id: 'forwarded', label: 'Transmises à la DVS', icon: Forward },
  { id: 'rejected', label: 'Rejetées', icon: XCircle },
  { id: 'cancelled', label: 'Annulées', icon: Ban },
  { id: 'archived', label: 'Archivées', icon: Archive },
];

const MORE_FILTERS = FILTERS.filter(
  (item) => !PRIMARY_FILTERS.includes(item.id as (typeof PRIMARY_FILTERS)[number]),
);

type OpenMenu =
  | { kind: 'more'; top: number; left: number; width: number }
  | { kind: 'row'; requestId: string; top: number; left: number; width: number };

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

function pageWindow(current: number, count: number): number[] {
  const width = Math.min(3, count);
  let start = Math.max(1, current - 1);
  const end = Math.min(count, start + width - 1);
  start = Math.max(1, end - width + 1);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function sameMenu(current: OpenMenu | null, next: OpenMenu): boolean {
  if (!current || current.kind !== next.kind) return false;
  if (current.kind === 'row' && next.kind === 'row') return current.requestId === next.requestId;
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

function requestActionLabel(status: string, canCreate: boolean): string {
  if (!canCreate) return 'Instruire';
  if (status === 'draft') return 'Compléter';
  if (status === 'returned_for_correction') return 'Corriger';
  return 'Ouvrir';
}

function matchesFilter(request: RequestSummary, filter: RequestBoardFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'open') return !CLOSED.has(request.status);
  if (filter === 'closed') return CLOSED.has(request.status);
  return request.status === filter;
}

function matchesQuery(request: RequestSummary, query: string): boolean {
  const tokens = query.trim().toLocaleLowerCase('fr-FR').split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const status = REQUEST_STATUS_LABELS[request.status] ?? request.status;
  const haystack = [request.activityTitle, request.establishmentName, request.description, status]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase('fr-FR');
  return tokens.every((token) => haystack.includes(token));
}

function filterFromSearch(search: string): RequestBoardFilter {
  const params = new URLSearchParams(search);
  const view = params.get('vue');
  if (view === 'open' || view === 'closed') return view;
  const status = params.get('status');
  if (status && FILTERS.some((item) => item.id === status)) return status as RequestBoardFilter;
  return 'all';
}

function hrefForFilter(filter: RequestBoardFilter): string {
  if (filter === 'all') return appRoutes.requests;
  if (filter === 'open' || filter === 'closed') return `${appRoutes.requests}?vue=${filter}`;
  return `${appRoutes.requests}?status=${filter}`;
}

function inferDocumentMime(file: File): string {
  const raw = (file.type || '').trim().toLowerCase();
  if (raw && raw !== 'application/octet-stream') {
    return raw === 'image/jpg' || raw === 'image/pjpeg' ? 'image/jpeg' : raw;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const fromExt: Record<string, string> = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
  };
  return fromExt[ext] ?? 'application/octet-stream';
}

function RequestMark({ request }: { request: RequestSummary }) {
  const description = request.description?.trim();
  return (
    <div className="act-board-activity">
      <span className="act-board-activity-icon" aria-hidden="true">
        <ClipboardList size={18} strokeWidth={1.75} />
      </span>
      <div className="act-board-activity-copy">
        <strong>{request.activityTitle?.trim() || 'Demande'}</strong>
        {description ? <p>{description}</p> : null}
      </div>
    </div>
  );
}

export default function AppRequestsPage() {
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const search = useSearch();
  const [activityId, setActivityId] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [menu, setMenu] = useState<OpenMenu | null>(null);

  const filter = useMemo(() => filterFromSearch(search), [search]);
  const requestedActivityId = useMemo(() => new URLSearchParams(search).get('activity') ?? '', [search]);

  useEffect(() => {
    if (requestedActivityId) {
      setActivityId(requestedActivityId);
      setComposeOpen(true);
    }
  }, [requestedActivityId]);

  const { data: dashboardData } = useGetAppDashboard(liveQueryHookOptions());
  const { data: activitiesData } = useListActivities({ page: 1, pageSize: 50 }, liveQueryHookOptions());
  const { data, isLoading, isError, refetch } = useListRequests(
    { page: 1, pageSize: 100 },
    liveQueryHookOptions(),
  );

  const createDocument = useCreateDocument();
  const createRequest = useCreateRequest({
    mutation: {
      onSuccess: async (result) => {
        if (files.length > 0) {
          try {
            for (const file of files) {
              if (file.size > 5 * 1024 * 1024) {
                setUploadError(`${file.name} dépasse 5 Mo. Le dossier est créé ; déposez le fichier depuis Fichiers.`);
                continue;
              }
              await createDocument.mutateAsync({
                data: {
                  title: `${result.activityTitle ?? 'Dossier'} — ${file.name}`,
                  description: `Pièce jointe du dossier ${result.id}`,
                  category: 'fichier_scolaire',
                  fileName: file.name,
                  mimeType: inferDocumentMime(file),
                  fileContentBase64: await readFileAsBase64(file),
                },
              });
            }
          } catch {
            setUploadError('Le dossier est créé, mais une pièce n’a pas pu être déposée. Reprenez depuis Fichiers.');
          }
        }
        await invalidateAfterRequestWorkflow(queryClient);
        prefetchRequestDetail(queryClient, result.id);
        navigate(appRoutes.requestDetail(result.id));
      },
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUploadError(null);
    if (!activityId) return;
    createRequest.mutate({
      data: {
        activityId,
        description: description.trim() || undefined,
      },
    });
  }

  const requests = data?.data ?? [];
  const activities = activitiesData?.data ?? [];
  const profile = dashboardData?.profile;
  const canCreate = profile ? canCreateRequest(profile.primaryRoleCode) : false;
  const registeredCount = data?.pagination.total ?? requests.length;
  const inProgressCount = requests.filter((item) => !CLOSED.has(item.status)).length;
  const awaitingCount = requests.filter((item) => AWAITING.has(item.status)).length;
  const todayLabel = formatShortDate(new Date().toISOString()) ?? '';

  const visible = useMemo(
    () => requests.filter((item) => matchesFilter(item, filter) && matchesQuery(item, query)),
    [requests, filter, query],
  );

  useEffect(() => {
    setPage(1);
  }, [query, filter]);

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

  function openRequest(requestId: string) {
    navigate(appRoutes.requestDetail(requestId));
  }

  function toggleMenu(event: MouseEvent<HTMLButtonElement>, next: OpenMenu) {
    event.stopPropagation();
    setMenu((current) => (sameMenu(current, next) ? null : next));
  }

  const emptyMessage =
    requests.length === 0
      ? canCreate
        ? 'Aucune demande. Créez un dossier à partir d’une activité.'
        : 'Aucun dossier pour ce filtre.'
      : query.trim()
        ? 'Aucune demande ne correspond à cette recherche.'
        : filter === 'open'
          ? 'Aucune demande en cours.'
          : filter === 'closed'
            ? 'Aucune demande clôturée.'
            : 'Aucune demande pour ce filtre.';

  const subtitle = canCreate
    ? 'Préparez et suivez les dossiers d’autorisation de vos sorties.'
    : 'Instruisez les dossiers d’autorisation de votre périmètre.';

  const menuRequest = menu?.kind === 'row' ? requests.find((item) => item.id === menu.requestId) : undefined;

  return (
    <AppPage hideHeading title="Demandes" className="ref-page ref-page--requests">
      <AppProPageShell>
        <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
          <DialogContent className="adx-compose-dialog request-compose-dialog">
            <DialogHeader>
              <DialogTitle>Nouvelle demande</DialogTitle>
              <DialogDescription>Liez une activité déjà enregistrée.</DialogDescription>
            </DialogHeader>
            <RequestCreateForm
              activities={activities}
              activityId={activityId}
              description={description}
              files={files}
              isPending={createRequest.isPending || createDocument.isPending}
              onActivityChange={setActivityId}
              onDescriptionChange={setDescription}
              onFilesChange={setFiles}
              onSubmit={handleSubmit}
            />
            {uploadError ? (
              <p className="request-create-hint" role="alert">
                {uploadError}
              </p>
            ) : null}
          </DialogContent>
        </Dialog>

        <div className="act-board">
          <header className="act-board-head">
            <div className="act-board-title">
              <span className="act-board-mark" aria-hidden="true">
                <ClipboardList size={26} strokeWidth={1.75} />
              </span>
              <div>
                <h1>Demandes</h1>
                <p>{subtitle}</p>
              </div>
            </div>
            <p className="act-board-today">
              <CalendarDays size={16} aria-hidden="true" />
              Aujourd’hui : {todayLabel}
            </p>
          </header>

          <ul className="act-board-kpis">
            <li>
              <span className="act-board-kpi-icon" aria-hidden="true">
                <ClipboardList size={18} strokeWidth={1.75} />
              </span>
              <div>
                <strong>{isLoading ? '—' : registeredCount.toLocaleString('fr-FR')}</strong>
                <span>Dossiers enregistrés</span>
              </div>
            </li>
            <li>
              <span className="act-board-kpi-icon" aria-hidden="true">
                <Inbox size={18} strokeWidth={1.75} />
              </span>
              <div>
                <strong>{isLoading ? '—' : inProgressCount.toLocaleString('fr-FR')}</strong>
                <span>En cours</span>
              </div>
            </li>
            <li>
              <span className="act-board-kpi-icon" aria-hidden="true">
                <Hourglass size={18} strokeWidth={1.75} />
              </span>
              <div>
                <strong>{isLoading ? '—' : awaitingCount.toLocaleString('fr-FR')}</strong>
                <span>En attente de décision</span>
              </div>
            </li>
          </ul>

          <MobileModuleSelect label="Statut" value={filter} options={FILTERS.map(item=>({value:item.id,label:item.label}))} onChange={value=>navigate(hrefForFilter(value as RequestBoardFilter))} />
          <div className="act-board-filters" role="toolbar" aria-label="Filtres des demandes">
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
                toggleMenu(event, { kind: 'more', ...placeMenu(event.currentTarget, 280, 340) })
              }
            >
              {moreActive && activeMore ? <MoreIcon size={16} aria-hidden="true" /> : null}
              {moreActive && activeMore ? activeMore.label : 'Plus'}
              <ChevronDown size={15} aria-hidden="true" />
            </button>
          </div>

          <section className="act-board-list" aria-labelledby="request-board-list-title">
            <div className="act-board-toolbar">
              <h2 id="request-board-list-title">Liste des demandes</h2>
              <div className="act-board-toolbar-tools">
                <label className="act-board-search">
                  <Search size={16} aria-hidden="true" />
                  <span className="sr-only">Rechercher une demande</span>
                  <input
                    type="search"
                    value={query}
                    placeholder="Rechercher une demande..."
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
                {canCreate ? (
                  <button type="button" className="act-board-add" onClick={() => setComposeOpen(true)}>
                    <Plus size={16} aria-hidden="true" />
                    Nouvelle demande
                  </button>
                ) : null}
              </div>
            </div>

            {isLoading ? (
              <p className="act-board-state" role="status">
                Chargement des demandes…
              </p>
            ) : isError ? (
              <div className="act-board-state" role="alert">
                <p>Impossible de charger les demandes.</p>
                <button type="button" className="act-board-retry" onClick={() => refetch()}>
                  Réessayer
                </button>
              </div>
            ) : paged.length === 0 ? (
              <div className="act-board-state">
                <p>{emptyMessage}</p>
                {canCreate && requests.length === 0 ? (
                  <button type="button" className="act-board-add" onClick={() => setComposeOpen(true)}>
                    <Plus size={16} aria-hidden="true" />
                    Nouvelle demande
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="act-board-table-wrap">
                <table className="act-board-table">
                  <caption className="sr-only">Liste des demandes d’autorisation</caption>
                  <thead>
                    <tr>
                      <th scope="col">Dossier</th>
                      <th scope="col">Établissement</th>
                      <th scope="col">Statut</th>
                      <th scope="col">Soumis le</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.map((request) => {
                      const actionLabel = requestActionLabel(request.status, canCreate);
                      const submitted = formatShortDate(request.submittedAt);
                      return (
                        <tr
                          key={request.id}
                          className="act-board-row"
                          tabIndex={0}
                          onMouseEnter={() => prefetchRequestDetail(queryClient, request.id)}
                          onFocus={() => prefetchRequestDetail(queryClient, request.id)}
                          onClick={() => openRequest(request.id)}
                          onKeyDown={(event) => {
                            if (event.target !== event.currentTarget) return;
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              openRequest(request.id);
                            }
                          }}
                        >
                          <td data-label="Dossier">
                            <RequestMark request={request} />
                          </td>
                          <td data-label="Établissement">{request.establishmentName}</td>
                          <td data-label="Statut">
                            <span className={statusBadgeClass(request.status)}>
                              {REQUEST_STATUS_LABELS[request.status] ?? request.status}
                            </span>
                          </td>
                          <td data-label="Soumis le">
                            {submitted ? (
                              <span className="act-board-date">
                                <CalendarDays size={14} aria-hidden="true" />
                                <time dateTime={request.submittedAt ?? undefined}>{submitted}</time>
                              </span>
                            ) : (
                              <span className="act-board-dash">—</span>
                            )}
                          </td>
                          <td data-label="Actions">
                            <button
                              type="button"
                              className="act-board-actions"
                              aria-label={`${actionLabel} : ${request.activityTitle ?? 'demande'}`}
                              aria-haspopup="menu"
                              aria-expanded={menu?.kind === 'row' && menu.requestId === request.id}
                              data-act-menu-trigger
                              onClick={(event) =>
                                toggleMenu(event, {
                                  kind: 'row',
                                  requestId: request.id,
                                  ...placeMenu(event.currentTarget, 168, 52),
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
                {visible.length.toLocaleString('fr-FR')} demande{visible.length > 1 ? 's' : ''}
              </p>
              <nav className="act-board-pager" aria-label="Pagination des demandes">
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

        {menu?.kind === 'row' && menuRequest ? (
          <div
            className="act-board-pop"
            role="menu"
            data-act-menu
            style={{ top: menu.top, left: menu.left, width: menu.width }}
          >
            <Link
              role="menuitem"
              href={appRoutes.requestDetail(menu.requestId)}
              onMouseEnter={() => prefetchRequestDetail(queryClient, menu.requestId)}
              onFocus={() => prefetchRequestDetail(queryClient, menu.requestId)}
              onClick={() => setMenu(null)}
            >
              {requestActionLabel(menuRequest.status, canCreate)}
            </Link>
          </div>
        ) : null}
      </AppProPageShell>
    </AppPage>
  );
}
