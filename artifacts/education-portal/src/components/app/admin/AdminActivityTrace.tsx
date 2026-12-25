import { useMemo, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { CheckCircle2, FileText, FolderOpen, Link2, School } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

import {
  RosterBoard,
  RosterCounters,
  RosterFoot,
  RosterHead,
  RosterMore,
  RosterPop,
  RosterToolbar,
  rosterSummary,
  sliceRoster,
  useRosterMenu,
} from '@/components/app/admin/AdminRoster';
import { REQUEST_STATUS_LABELS } from '@/config/workflow-labels';
import { appRoutes } from '@/content/routes';
import { fetchAdminDecisions, type AdminDecision } from '@/lib/admin-decisions';
import {
  TRACE_KIND_LABELS,
  buildActivityRequestTrace,
  filterTraceEvents,
  type TraceEvent,
  type TraceFilter,
} from '@/lib/admin-trace';
import { LIVE_POLL_MS, LIVE_STALE_MS, liveQueryHookOptions } from '@/lib/query-sync';
import { useListActivities, useListRequests } from '@workspace/api-client-react';

const TABS: { id: TraceFilter | 'acceptations'; label: string }[] = [
  { id: 'all', label: 'Fil' },
  { id: 'activity', label: 'Activités' },
  { id: 'request', label: 'Dossiers' },
  { id: 'orphan', label: 'Sans lien' },
  { id: 'acceptations', label: 'Acceptées' },
];

function formatDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}

function decisionHref(item: AdminDecision): string {
  return item.kind === 'sortie'
    ? appRoutes.requestDetail(item.resourceId)
    : appRoutes.mediaPublicationDetail(item.resourceId);
}

function eventHref(event: TraceEvent): string | null {
  if (event.requestId) return appRoutes.requestDetail(event.requestId);
  if (event.activityId) return appRoutes.activities;
  return null;
}

function eventFollowUp(event: TraceEvent): string {
  if (event.requestStatus) return REQUEST_STATUS_LABELS[event.requestStatus] ?? event.requestStatus;
  return event.detail;
}

export function AdminActivityTrace() {
  const { data: activitiesData, isLoading: activitiesLoading } = useListActivities(
    { page: 1, pageSize: 100 },
    liveQueryHookOptions(),
  );
  const { data: requestsData, isLoading: requestsLoading } = useListRequests(
    { page: 1, pageSize: 100 },
    liveQueryHookOptions(),
  );
  const { data: decisionsData, isLoading: decisionsLoading } = useQuery({
    queryKey: ['/api/app/admin/decisions'],
    queryFn: fetchAdminDecisions,
    staleTime: LIVE_STALE_MS,
    refetchInterval: LIVE_POLL_MS,
    refetchOnWindowFocus: true,
  });

  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const { menu, toggle, close } = useRosterMenu();
  const [, navigate] = useLocation();

  const activities = activitiesData?.data ?? [];
  const requests = requestsData?.data ?? [];
  const decisions = decisionsData?.decisions ?? [];
  const baseEvents = useMemo(
    () => buildActivityRequestTrace(activities, requests),
    [activities, requests],
  );
  const events = useMemo(
    () => filterTraceEvents(baseEvents, tab === 'acceptations' ? 'all' : tab, query),
    [baseEvents, query, tab],
  );
  const acceptations = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return decisions;
    return decisions.filter((item) =>
      `${item.title} ${item.establishmentName} ${item.actorName}`.toLowerCase().includes(needle),
    );
  }, [decisions, query]);

  const counts = useMemo(
    () => ({
      all: baseEvents.length,
      activity: filterTraceEvents(baseEvents, 'activity', '').length,
      request: filterTraceEvents(baseEvents, 'request', '').length,
      orphan: filterTraceEvents(baseEvents, 'orphan', '').length,
      acceptations: decisions.length,
    }),
    [baseEvents, decisions.length],
  );

  const loading = tab === 'acceptations' ? decisionsLoading : activitiesLoading || requestsLoading;
  const eventPage = sliceRoster(events, page);
  const decisionPage = sliceRoster(acceptations, page);
  const activePage = tab === 'acceptations' ? decisionPage : eventPage;
  const { pageCount, safePage } = activePage;

  const listedCount = tab === 'acceptations' ? acceptations.length : events.length;

  function openRow(id: string, button: HTMLButtonElement) {
    toggle(id, button, 180, 56);
  }

  return (
    <RosterBoard>
      <RosterHead
        icon={FileText}
        title="Journal"
        subtitle="Fil des activités, des dossiers et des acceptations."
      />
      <RosterCounters
        label="Filtrer le journal"
        active={tab}
        onChange={(id) => {
          setTab(id as (typeof TABS)[number]['id']);
          setPage(1);
          close();
        }}
        items={[
          { id: 'all', label: 'Fil', count: counts.all, icon: FileText },
          { id: 'activity', label: 'Activités', count: counts.activity, icon: School },
          { id: 'request', label: 'Dossiers', count: counts.request, icon: FolderOpen },
          { id: 'orphan', label: 'Sans lien', count: counts.orphan, icon: Link2 },
          { id: 'acceptations', label: 'Acceptées', count: counts.acceptations, icon: CheckCircle2 },
        ]}
      />

      <section className="adb-card" aria-labelledby="adb-journal-title">
        <h2 id="adb-journal-title" className="sr-only">
          Journal des activités et des dossiers
        </h2>
        <RosterToolbar
          query={query}
          placeholder="École, activité, personne…"
          onQuery={(value) => {
            setQuery(value);
            setPage(1);
          }}
        />
        {loading ? (
          <p className="adb-note">Chargement…</p>
        ) : activePage.rows.length === 0 ? (
          <p className="adb-note">Aucun élément pour ce filtre.</p>
        ) : tab === 'acceptations' ? (
          <div className="adb-table-wrap">
            <table className="adb-table">
              <caption className="sr-only">Sorties et photos acceptées</caption>
              <thead>
                <tr>
                  <th scope="col">Décision</th>
                  <th scope="col">Établissement</th>
                  <th scope="col">Quand</th>
                  <th scope="col">Par</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {decisionPage.rows.map((item) => {
                  const href = decisionHref(item);
                  return (
                    <tr
                      key={item.id}
                      className="adb-row is-action"
                      tabIndex={0}
                      onClick={() => navigate(href)}
                      onKeyDown={(event) => {
                        if (event.target !== event.currentTarget) return;
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          navigate(href);
                        }
                      }}
                    >
                      <td data-label="Décision">
                        <span className="adb-who">
                          <span>
                            <strong>{item.title}</strong>
                            <em>
                              {item.kind === 'sortie' ? 'Sortie' : 'Photos'} ·{' '}
                              {item.action === 'approved' ? 'Acceptée' : 'Publiée'}
                            </em>
                          </span>
                        </span>
                      </td>
                      <td data-label="Établissement">{item.establishmentName}</td>
                      <td data-label="Quand">{formatDate(item.at)}</td>
                      <td data-label="Par">{item.actorName}</td>
                      <td data-label="Actions">
                        <RosterMore
                          label={`Ouvrir ${item.title}`}
                          expanded={menu?.id === item.id}
                          onClick={(event) => openRow(item.id, event.currentTarget)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="adb-table-wrap">
            <table className="adb-table">
              <caption className="sr-only">Fil des activités et des dossiers</caption>
              <thead>
                <tr>
                  <th scope="col">Élément</th>
                  <th scope="col">Établissement</th>
                  <th scope="col">Quand</th>
                  <th scope="col">Suivi</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {eventPage.rows.map((event) => {
                  const href = eventHref(event);
                  return (
                    <tr
                      key={event.id}
                      className={href ? 'adb-row is-action' : 'adb-row'}
                      tabIndex={href ? 0 : undefined}
                      onClick={href ? () => navigate(href) : undefined}
                      onKeyDown={
                        href
                          ? (keyEvent) => {
                              if (keyEvent.target !== keyEvent.currentTarget) return;
                              if (keyEvent.key === 'Enter' || keyEvent.key === ' ') {
                                keyEvent.preventDefault();
                                navigate(href);
                              }
                            }
                          : undefined
                      }
                    >
                      <td data-label="Élément">
                        <span className="adb-who">
                          <span>
                            <strong>{event.title}</strong>
                            <em>{TRACE_KIND_LABELS[event.kind]}</em>
                          </span>
                        </span>
                      </td>
                      <td data-label="Établissement">{event.establishmentName}</td>
                      <td data-label="Quand">{formatDate(event.at)}</td>
                      <td data-label="Suivi">{eventFollowUp(event)}</td>
                      <td data-label="Actions">
                        {href ? (
                          <RosterMore
                            label={`Ouvrir ${event.title}`}
                            expanded={menu?.id === event.id}
                            onClick={(clickEvent) => openRow(event.id, clickEvent.currentTarget)}
                          />
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <RosterFoot
          summary={rosterSummary(listedCount, listedCount > 1 ? 'éléments' : 'élément', safePage)}
          page={safePage}
          pageCount={pageCount}
          onPage={setPage}
          label="Pagination du journal"
        />
      </section>

      {menu ? (
        <RosterPop menu={menu} label="Ouvrir l’élément">
          {(() => {
            const decision = decisionPage.rows.find((item) => item.id === menu.id);
            const event = eventPage.rows.find((item) => item.id === menu.id);
            const href = decision ? decisionHref(decision) : event ? eventHref(event) : null;
            if (!href) return null;
            return (
              <Link
                role="menuitem"
                href={href}
                onClick={() => close()}
              >
                Ouvrir
              </Link>
            );
          })()}
        </RosterPop>
      ) : null}
    </RosterBoard>
  );
}
