import { useEffect, useMemo, useState } from 'react';
import { Bell, Check, ChevronLeft, ChevronRight, LayoutGrid, Mail, MailOpen, Search, X, RefreshCw, AlertCircle } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';

import { AppPage } from '@/components/app/AppPage';
import { NotificationCenter } from '@/components/app/notifications/NotificationCenter';
import { PushNotificationControl } from '@/components/app/notifications/PushNotificationControl';
import { pageCountOf, pageSlice } from '@/components/app/ListPager';
import { AppProLoading } from '@/components/app/pro/AppProLoading';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import { getRequestActorKind } from '@/config/request-permissions';
import { type NotificationRecord } from '@/lib/notifications';
import { markNotificationReadOptimistic } from '@/lib/prefetch-app-data';
import { invalidateNotifications, liveQueryHookOptions, notificationQueryHookOptions } from '@/lib/query-sync';
import '@/styles/notifications.css';
import {
  useAuthMe,
  useGetAppDashboard,
  useListNotifications,
  useMarkNotificationRead,
} from '@workspace/api-client-react';

type ReadFilter = 'all' | 'unread' | 'read';

const PAGE_SIZE = 6;
const NOTIFICATION_LIST_LIMIT = 50; // Limite réelle de l’API existante.
const normalizeSearch = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

function pageWindow(current: number, count: number): number[] {
  const width = Math.min(3, count);
  let start = Math.max(1, current - 1);
  const end = Math.min(count, start + width - 1);
  start = Math.max(1, end - width + 1);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

export default function AppNotificationsPage() {
  const queryClient = useQueryClient();
  const { data: authData, isLoading: authLoading } = useAuthMe();
  const { data: dashboard } = useGetAppDashboard(liveQueryHookOptions());
  const { data: notificationsData, isLoading, isError, isFetching, refetch } = useListNotifications(
    { unreadOnly: false },
    notificationQueryHookOptions(),
  );

  const [readFilter, setReadFilter] = useState<ReadFilter>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const kind = getRequestActorKind(dashboard?.profile.primaryRoleCode ?? '');
  const notifications = (notificationsData?.data ?? []) as NotificationRecord[];

  const markRead = useMarkNotificationRead({
    mutation: {
      onMutate: async ({ id }) => {
        markNotificationReadOptimistic(queryClient, id);
      },
      onSettled: async () => {
        await invalidateNotifications(queryClient);
      },
    },
  });

  const searched = useMemo(() => {
    const query = normalizeSearch(search);
    return notifications
      .filter((item) => {
        if (!query) return true;
        return (
          normalizeSearch(item.title).includes(query) ||
          (item.body ? normalizeSearch(item.body).includes(query) : false)
        );
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [notifications, search]);

  const counts = useMemo(
    () => ({
      all: searched.length,
      unread: searched.filter((item) => !item.isRead).length,
      read: searched.filter((item) => item.isRead).length,
    }),
    [searched],
  );

  const filtered = useMemo(() => {
    if (readFilter === 'unread') return searched.filter((item) => !item.isRead);
    if (readFilter === 'read') return searched.filter((item) => item.isRead);
    return searched;
  }, [readFilter, searched]);

  useEffect(() => {
    setPage(1);
  }, [readFilter, search]);

  const pageCount = pageCountOf(filtered.length, PAGE_SIZE);
  const safePage = Math.min(page, pageCount);
  const paged = pageSlice(filtered, safePage, PAGE_SIZE);

  const emptyLabel =
    notifications.length === 0
      ? 'Aucune notification pour le moment.'
      : readFilter === 'unread' && !search.trim()
        ? 'Vous êtes à jour. Aucune notification non lue.'
        : 'Aucune notification ne correspond à vos filtres.';

  const unreadIds = notifications.filter((item) => !item.isRead).map((item) => item.id);

  const isLimited = notifications.length >= NOTIFICATION_LIST_LIMIT;

  function markAllRead() {
    unreadIds.forEach((id) => markRead.mutate({ id }));
  }

  const filters: { id: ReadFilter; label: string; count: number; icon: typeof LayoutGrid }[] = [
    { id: 'all', label: 'Toutes', count: counts.all, icon: LayoutGrid },
    { id: 'unread', label: 'Non lues', count: counts.unread, icon: Mail },
    { id: 'read', label: 'Lues', count: counts.read, icon: MailOpen },
  ];

  return (
    <AppPage title="Notifications" hideHeading className="acx-page">
      <AppProPageShell>
        {authLoading || isLoading || !authData?.user ? (
          <AppProLoading label="Chargement des notifications…" inline />
        ) : (
          <div className="notif-home">
            <header className="notif-head">
              <span className="notif-head-icon" aria-hidden="true">
                <Bell size={22} strokeWidth={1.75} />
              </span>
              <div className="notif-head-copy">
                <h1>Notifications</h1>
                <p>{isError && !notificationsData ? "Messagerie momentanément indisponible" : unreadIds.length === 0 ? "Vous êtes à jour" : `${unreadIds.length} notification${unreadIds.length > 1 ? "s" : ""} non lue${unreadIds.length > 1 ? "s" : ""}`}{isLimited && " parmi les 50 dernières"}</p>
              </div>
              <button
                type="button"
                className="notif-primary"
                onClick={markAllRead}
                disabled={unreadIds.length === 0 || markRead.isPending}
              >
                <Check size={16} aria-hidden="true" />
                Marquer comme lues{unreadIds.length > 0 ? ` (${unreadIds.length})` : ""}
              </button>
            </header>

            <PushNotificationControl/>
            {markRead.isError && <p className="notif-feedback" role="alert"><AlertCircle size={17} aria-hidden="true"/> La mise à jour de lecture a échoué. Réessayez.</p>}
            {isError && <div className="notif-feedback" role="alert"><AlertCircle size={17} aria-hidden="true"/><span>Impossible d’actualiser les notifications.</span><button type="button" className="outline-btn" onClick={()=>void refetch()} disabled={isFetching}><RefreshCw size={15} aria-hidden="true"/> Réessayer</button></div>}
            <div className="notif-toolbar">
              <form className="notif-search" role="search" onSubmit={(event) => event.preventDefault()}>
                <Search size={16} aria-hidden="true" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Rechercher…"
                  aria-label="Rechercher une notification"
                />
                {search && <button type="button" className="notif-clear" onClick={()=>setSearch("")} aria-label="Effacer la recherche"><X size={16} aria-hidden="true"/></button>}
              </form>
              <div className="notif-chips" role="group" aria-label="Filtrer par lecture">
                {filters.map((item) => {
                  const Icon = item.icon;
                  const active = readFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={active ? 'is-active' : undefined}
                      aria-pressed={active}
                      onClick={() => setReadFilter(item.id)}
                    >
                      <Icon size={15} aria-hidden="true" />
                      {item.label}
                      <span>{item.count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {(!isError || notificationsData) && <section className="notif-board" aria-label="Liste des notifications">
              <NotificationCenter
                items={paged}
                kind={kind}
                emptyLabel={emptyLabel}
                onMarkRead={(id) => markRead.mutate({ id })}
              />
              <footer className="notif-foot">
                <p>
                  {filtered.length.toLocaleString('fr-FR')} notification{filtered.length > 1 ? 's' : ''}{isLimited ? ' parmi les 50 dernières' : ''}
                  {pageCount > 1 && ` · Page ${safePage} sur ${pageCount}`}
                </p>
                {pageCount > 1 && <nav className="notif-pager" aria-label="Pagination des notifications">
                  <button type="button" aria-label="Page précédente" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>
                    <ChevronLeft size={16} aria-hidden="true" />
                  </button>
                  {pageWindow(safePage, pageCount).map((item) => (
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
                  <button type="button" aria-label="Page suivante" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)}>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </nav>}
              </footer>
            </section>}
          </div>
        )}
      </AppProPageShell>
    </AppPage>
  );
}
