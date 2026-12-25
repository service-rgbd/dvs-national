import { useLayoutEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'wouter';
import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  FileEdit,
  FolderOpen,
  ImageIcon,
  Mail,
  MessageCircle,
  Send,
  Settings2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import type { RequestActorKind } from '@/config/request-permissions';
import { REQUEST_STATUS_LABELS } from '@/config/workflow-labels';
import { ListPager } from '@/components/app/ListPager';
import { appRoutes } from '@/content/routes';
import {
  formatShortDate,
  primaryActionCopy,
  type ActionWorkload,
  type CircuitStep,
  type DashboardKpiItem,
  type StatusCount,
} from '@/lib/pilotage';
import { buildMonthlyRequestSeries } from '@/components/app/dashboard/dashboard-chart-utils';
import { MEDIA_ALBUM_PHASE_LABELS } from '@/config/simplified-outings';
import { portalIcons } from '@/config/portal-icons';
import { useIsCompactNav } from '@/hooks/use-mobile';
import type {
  ActivitySummary,
  AppDashboardProfile,
  MediaPublicationSummary,
  NotificationItem,
  RequestSummary,
} from '@workspace/api-client-react';

const KPI_ICONS = {
  inbox: Mail,
  draft: FileEdit,
  review: ClipboardList,
  forward: Send,
  approved: CheckCircle2,
  buildings: Building2,
  activities: CalendarDays,
  camera: Camera,
  image: ImageIcon,
} as const;

const KPI_TONES = ['green', 'forest', 'mint', 'orange'] as const;

function kpiArtwork(item: DashboardKpiItem): string | null {
  const label = item.label.toLocaleLowerCase('fr-FR');
  if (item.id === 'instruct' || label.includes('instruire')) {
    return portalIcons.dossierAInstruire;
  }
  if (
    item.id === 'forward' ||
    label.includes('transmis') ||
    label.includes('transmission')
  ) {
    return portalIcons.dossierTransmis;
  }
  if (
    label.includes('trancher') ||
    label.includes('tranché') ||
    item.id === 'decide' ||
    item.id === 'rate'
  ) {
    return portalIcons.messaging;
  }
  if (
    item.id === 'registered' ||
    item.id === 'this-month' ||
    item.icon === 'activities' ||
    label.includes('activité')
  ) {
    return portalIcons.registeredActivity;
  }
  if (item.id === 'establishments' || item.icon === 'buildings' || label.includes('établissement')) {
    return portalIcons.establishment;
  }
  if (
    item.label === 'Analyse DREN' ||
    item.label === 'En analyse' ||
    label.includes('statist') ||
    label.includes('analyse dren')
  ) {
    return portalIcons.drenAnalysis;
  }
  if (
    item.id === 'photos-before' ||
    item.id === 'photos-after' ||
    item.icon === 'camera' ||
    item.icon === 'image' ||
    label.includes('photo') ||
    label.includes('galerie')
  ) {
    return portalIcons.photosGallery;
  }
  if (label.includes('message') || label.includes('messagerie') || label.includes('échange')) {
    return portalIcons.messaging;
  }
  return null;
}

/** Graphiques Recharts uniquement au-dessus de 1023 px : sur mobile ils étaient en display:none et mesuraient 0×0. */
function useDesktopCharts(): boolean {
  const [desktop, setDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches,
  );

  useLayoutEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const update = () => setDesktop(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return desktop;
}

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const BAR_COLORS = ['#008751', '#f77f00', '#3b82f6', '#22c55e'];
const DIST_COLORS = ['#008751', '#f77f00', '#3b82f6', '#94a3b8'];

type DashboardHomeProps = {
  actor: RequestActorKind;
  profile: AppDashboardProfile;
  kpis: DashboardKpiItem[];
  workload: ActionWorkload;
  circuit: CircuitStep[];
  listedTotal: number;
  treatmentRate: number | null;
  statusCounts: Record<string, number>;
  requests: RequestSummary[];
  queue: RequestSummary[];
  primary: RequestSummary | null;
  activities: ActivitySummary[];
  activityBreakdown: StatusCount[];
  notifications: NotificationItem[];
  albums?: MediaPublicationSummary[];
  canCreateActivity: boolean;
  onCreateActivity: () => void;
  greetingName?: string;
};

function outingStamp(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const today = new Date();
  const startToday = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const startDay = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = Math.round((startToday - startDay) / 86_400_000);
  if (diff === 0) return `Aujourd’hui, ${time}`;
  if (diff === 1) return `Hier, ${time}`;
  return `${date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}, ${time}`;
}

function outingCover(activity: ActivitySummary, albums: MediaPublicationSummary[]): string {
  const cover = albums.find((album) => album.activityId === activity.id && album.coverDownloadUrl);
  if (cover?.coverDownloadUrl) return cover.coverDownloadUrl;
  const type = activity.type.toLocaleLowerCase('fr-FR');
  if (type.includes('voyage') || type.includes('découverte') || type.includes('decouverte')) {
    return '/home/voyage-decouverte.jpg';
  }
  return '/home/sorties-pedagogiques.jpg';
}

function CompactDashboardHome({
  actor,
  greetingName,
  activities,
  albums = [],
  notifications,
}: Pick<DashboardHomeProps, 'actor' | 'greetingName' | 'activities' | 'albums' | 'notifications'>) {
  const photoCount = albums.reduce((sum, album) => sum + (album.fileCount ?? 0), 0);
  const firstName = greetingName?.trim().split(/\s+/)[0];
  const outings = [...activities]
    .sort((left, right) => {
      const leftAt = new Date(left.scheduledAt ?? left.createdAt).getTime();
      const rightAt = new Date(right.scheduledAt ?? right.createdAt).getTime();
      return rightAt - leftAt;
    })
    .slice(0, 2);
  const message = notifications[0];
  const shortcuts =
    actor === 'establishment'
      ? [
          { href: appRoutes.activities, title: 'Activités', hint: 'Créer et consulter', tone: 'green', Icon: CalendarDays },
          { href: appRoutes.mediaPublications, title: 'Photothèque', hint: 'Avant et après sortie', tone: 'blue', Icon: Camera },
          { href: appRoutes.activities, title: 'Calendrier', hint: 'Planning mensuel', tone: 'orange', Icon: CalendarDays },
          { href: appRoutes.documents, title: 'Documents', hint: 'Tous vos fichiers', tone: 'violet', Icon: FolderOpen },
        ]
      : [
          { href: appRoutes.activities, title: 'Activités', hint: 'Créer et consulter', tone: 'green', Icon: CalendarDays },
          { href: appRoutes.mediaPublications, title: 'Photothèque', hint: 'Avant et après sortie', tone: 'blue', Icon: Camera },
          { href: appRoutes.requests, title: 'Circuits', hint: 'Dossiers en cours', tone: 'orange', Icon: ClipboardList },
          { href: appRoutes.establishments, title: 'Écoles', hint: 'Annuaire du périmètre', tone: 'violet', Icon: Building2 },
        ];

  return (
    <div className="acx-home acx-home-pwa">
      <section className="acx-hero-pwa" aria-label="Bienvenue">
        <div className="acx-hero-pwa-copy">
          <p className="acx-hero-pwa-kicker">Bon retour dans votre espace</p>
          <h1>
            Bonjour{firstName ? ` ${firstName}` : ''} !<span aria-hidden="true"> 👋</span>
          </h1>
          <p>Voici le résumé de votre établissement.</p>
          <div className="acx-hero-pwa-stats">
            <Link href={appRoutes.activities}>
              <CalendarDays size={15} strokeWidth={2.2} aria-hidden="true" />
              <strong>{activities.length.toLocaleString('fr-FR').padStart(2, '0')}</strong>
              <span>
                Activités
                <br />
                enregistrées
              </span>
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
            <Link href={appRoutes.mediaPublications}>
              <Camera size={15} strokeWidth={2.2} aria-hidden="true" />
              <strong>{photoCount.toLocaleString('fr-FR').padStart(2, '0')}</strong>
              <span>
                Photos
                <br />
                disponibles
              </span>
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <img src="/home/hero-accueil.png" alt="" width={280} height={320} />
      </section>

      <section className="acx-pwa-shortcuts" aria-labelledby="acx-shortcuts-title">
        <div className="acx-pwa-section-head">
          <h2 id="acx-shortcuts-title">Accès rapides</h2>
          <Link href={appRoutes.profile} className="acx-pwa-customize">
            Personnaliser
            <Settings2 size={14} aria-hidden="true" />
          </Link>
        </div>
        <div className="acx-pwa-shortcut-grid">
          {shortcuts.map((item) => {
            const Icon = item.Icon;
            return (
              <Link key={`${item.title}-${item.href}`} href={item.href} className={`acx-pwa-shortcut is-${item.tone}`}>
                <span className="acx-pwa-shortcut-icon" aria-hidden="true">
                  <Icon size={20} strokeWidth={2.1} />
                </span>
                <span>
                  <strong>{item.title}</strong>
                  <em>{item.hint}</em>
                </span>
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </section>

      <section className="acx-card acx-pwa-recent" aria-labelledby="acx-recent-title">
        <header className="acx-card-head acx-card-head--pwa">
          <h2 id="acx-recent-title">Activités récentes</h2>
          <Link href={appRoutes.activities} className="acx-see-all">
            Voir tout
            <ChevronRight size={14} strokeWidth={2.25} aria-hidden="true" />
          </Link>
        </header>
        {outings.length === 0 ? (
          <p className="acx-empty">Aucune activité publiée</p>
        ) : (
          <ul className="acx-pwa-outings">
            {outings.map((activity) => {
              const pending = !(activity as ActivitySummary & { submittedAt?: string | null }).submittedAt;
              const when = outingStamp(activity.scheduledAt ?? activity.createdAt);
              return (
                <li key={activity.id}>
                  <Link href={appRoutes.activityDetail(activity.id)}>
                    <img className="acx-pwa-outing-photo" src={outingCover(activity, albums)} alt="" />
                    <span className="acx-pwa-outing-copy">
                      <strong>{activity.title}</strong>
                      <em>
                        <Clock size={12} aria-hidden="true" />
                        {when}
                        {pending ? ' · En attente de validation' : ' · Activité enregistrée'}
                      </em>
                    </span>
                    <span className={pending ? 'acx-pwa-outing-status is-wait' : 'acx-pwa-outing-status is-ok'}>
                      {pending ? 'En attente' : 'Validée'}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="acx-card acx-pwa-messages" aria-labelledby="acx-messages-title">
        <header className="acx-card-head acx-card-head--pwa">
          <h2 id="acx-messages-title">
            <MessageCircle size={18} strokeWidth={2.25} aria-hidden="true" />
            Messages
          </h2>
          {notifications.some((item) => !item.isRead) ? (
            <span className="acx-pwa-msg-count">{notifications.filter((item) => !item.isRead).length}</span>
          ) : null}
        </header>
        {message ? (
          <Link href={notificationHref(message)} className="acx-pwa-message">
            <span className="acx-pwa-message-mark" aria-hidden="true">
              <CheckCircle2 size={18} strokeWidth={2.2} />
            </span>
            <span className="acx-pwa-outing-copy">
              <strong>{message.title}</strong>
              <em>{message.body?.trim() || 'Ouvrir la notification.'}</em>
            </span>
            <time dateTime={message.createdAt}>
              {new Date(message.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
            </time>
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        ) : (
          <p className="acx-empty">Aucune notification.</p>
        )}
      </section>
    </div>
  );
}

function notificationHref(item: NotificationItem): string {
  if (item.resourceType === 'request' && item.resourceId) {
    return appRoutes.requestDetail(item.resourceId);
  }
  if (item.resourceType === 'activity') return appRoutes.activities;
  return appRoutes.notifications;
}

function buildCircuitDistribution(counts: Record<string, number>) {
  return [
    { key: 'submitted', label: 'Soumis', count: counts.submitted ?? 0 },
    { key: 'approved', label: 'Tranchés', count: counts.approved ?? 0 },
    {
      key: 'ongoing',
      label: 'En cours',
      count: (counts.under_review ?? 0) + (counts.forwarded ?? 0) + (counts.returned_for_correction ?? 0),
    },
    { key: 'rejected', label: 'Refusés', count: counts.rejected ?? 0 },
  ];
}

function kpiValueBadge(value: string | number): string {
  if (typeof value === 'number') {
    if (value > 99) return '99+';
    return value.toLocaleString('fr-FR');
  }
  const trimmed = value.trim();
  return trimmed.length > 6 ? `${trimmed.slice(0, 5)}…` : trimmed;
}

function kpiAriaLabel(item: DashboardKpiItem): string {
  const value =
    typeof item.value === 'number' ? item.value.toLocaleString('fr-FR') : String(item.value);
  return `${item.label} : ${value}`;
}

function initials(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function messageClock(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function capitalizeFr(value: string): string {
  if (!value) return value;
  return value.charAt(0).toLocaleUpperCase('fr-FR') + value.slice(1);
}

function monthTitle(date: Date): string {
  return capitalizeFr(date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }));
}

function activitiesInMonth(activities: ActivitySummary[], cursor: Date): ActivitySummary[] {
  return activities
    .filter((item) => {
      if (!item.scheduledAt) return false;
      const date = new Date(item.scheduledAt);
      return date.getFullYear() === cursor.getFullYear() && date.getMonth() === cursor.getMonth();
    })
    .sort(
      (left, right) =>
        new Date(left.scheduledAt as string).getTime() - new Date(right.scheduledAt as string).getTime(),
    );
}

function photoDepositHref(activityId: string): string {
  return `${appRoutes.documents}?activity=${activityId}#photos-sortie`;
}

const SCHOOL_FEED_CAP = 10;

function SchoolActivityBoard({
  activities,
  albums,
}: {
  activities: ActivitySummary[];
  albums: MediaPublicationSummary[];
}) {
  const now = new Date();
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const current = activitiesInMonth(activities, thisMonth);
  const upcoming = activitiesInMonth(activities, nextMonth);
  const undated = [...activities]
    .filter((item) => !item.scheduledAt)
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
  const recentAlbums = [...albums].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );
  const [photoPage, setPhotoPage] = useState(1);
  const photoPages = Math.max(1, Math.ceil(recentAlbums.length / SCHOOL_FEED_CAP));
  const visibleAlbums = recentAlbums.slice((photoPage - 1) * SCHOOL_FEED_CAP, photoPage * SCHOOL_FEED_CAP);

  return (
    <div className="acx-school acx-school--21">
      <MonthActivityCard
        title="Ce mois"
        period={thisMonth}
        items={current}
        undated={undated}
        empty="Aucune activité prévue ce mois."
      />
      <MonthActivityCard
        title="Mois suivant"
        period={nextMonth}
        items={upcoming}
        empty="Aucune activité prévue le mois suivant."
      />
      <section className="acx-card acx-school-photos" aria-labelledby="school-photos-heading">
        <header className="acx-card-head">
          <div>
            <h2 id="school-photos-heading">Photos</h2>
            <p>Avant et après la sortie</p>
          </div>
          <Link href={appRoutes.mediaPublications}>Galerie</Link>
        </header>
        {recentAlbums.length === 0 ? (
          <p className="acx-empty">Aucune photo déposée.</p>
        ) : (
          <>
            <ul className="acx-album-list acx-album-list--strip">
              {visibleAlbums.map((album) => {
                const phase = album.albumPhase === 'before' ? 'before' : 'after';
                return (
                  <li key={album.id}>
                    <Link href={appRoutes.mediaPublicationDetail(album.id)}>
                      <span>
                        <strong>{album.title}</strong>
                        <em>
                          {MEDIA_ALBUM_PHASE_LABELS[phase]}
                          {album.fileCount > 0
                            ? ` · ${album.fileCount.toLocaleString('fr-FR')} photo${album.fileCount > 1 ? 's' : ''}`
                            : ''}
                        </em>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <ListPager page={photoPage} pageCount={photoPages} onPage={setPhotoPage} />
          </>
        )}
      </section>
    </div>
  );
}

function ActivityOuting({ item, when }: { item: ActivitySummary; when: string }) {
  return (
    <li className="acx-outing">
      <Link href={appRoutes.activityDetail(item.id)} className="acx-outing-copy">
        <strong>{item.title}</strong>
        <em>
          {item.type}
          {' · '}
          {when}
        </em>
      </Link>
      <span className="acx-phase-links">
        <Link href={photoDepositHref(item.id)}>Photos avant et après</Link>
      </span>
    </li>
  );
}

function MonthActivityCard({
  title,
  period,
  items,
  undated = [],
  empty,
}: {
  title: string;
  period: Date;
  items: ActivitySummary[];
  undated?: ActivitySummary[];
  empty: string;
}) {
  const headingId = `school-${title.replace(/\s+/g, '-').toLowerCase()}`;
  const showUndated = items.length === 0 && undated.length > 0;
  const list = showUndated ? undated : items;
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(list.length / SCHOOL_FEED_CAP));
  const visible = list.slice((page - 1) * SCHOOL_FEED_CAP, page * SCHOOL_FEED_CAP);

  return (
    <section className="acx-card acx-school-month" aria-labelledby={headingId}>
      <header className="acx-card-head">
        <div>
          <h2 id={headingId}>{title}</h2>
          <p>{monthTitle(period)}</p>
        </div>
        <Link href={appRoutes.activities}>Tout</Link>
      </header>
      {items.length === 0 && !showUndated ? <p className="acx-empty">{empty}</p> : null}
      {showUndated ? <p className="acx-school-hint">Sans date ce mois — activités enregistrées.</p> : null}
      {list.length > 0 ? (
        <>
          <ul className="acx-outing-list">
            {visible.map((item) => (
              <ActivityOuting
                key={item.id}
                item={item}
                when={
                  item.scheduledAt
                    ? new Date(item.scheduledAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
                    : 'Date à préciser'
                }
              />
            ))}
          </ul>
          <ListPager page={page} pageCount={pages} onPage={setPage} />
        </>
      ) : null}
    </section>
  );
}

function ChartTip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="acx-tip">
      <span>{label}</span>
      {payload.map((item) => (
        <strong key={item.name} style={{ color: item.color }}>
          {item.name} · {item.value.toLocaleString('fr-FR')}
        </strong>
      ))}
    </div>
  );
}

function MonthCalendar({
  cursor,
  marked,
  onPrev,
  onNext,
}: {
  cursor: Date;
  marked: Set<number>;
  onPrev: () => void;
  onNext: () => void;
}) {
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const today = new Date();
  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: days }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <section className="acx-card acx-cal">
      <header className="acx-cal-head">
        <button type="button" onClick={onPrev} aria-label="Mois précédent">
          ‹
        </button>
        <h2>
          {cursor.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
        </h2>
        <button type="button" onClick={onNext} aria-label="Mois suivant">
          ›
        </button>
      </header>
      <div className="acx-cal-week">
        {WEEKDAYS.map((day, index) => (
          <span key={`${day}-${index}`}>{day}</span>
        ))}
      </div>
      <div className="acx-cal-grid">
        {cells.map((day, index) => {
          if (!day) return <span key={`e-${index}`} />;
          const isToday =
            day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
          const hasEvent = marked.has(day);
          return (
            <span
              key={day}
              className={[
                'acx-cal-day',
                isToday ? 'is-today' : '',
                hasEvent ? 'has-event' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {day}
            </span>
          );
        })}
      </div>
    </section>
  );
}

export function DashboardHome({
  actor,
  profile,
  kpis,
  workload,
  circuit,
  listedTotal,
  treatmentRate: rate,
  statusCounts,
  requests,
  queue,
  primary,
  activities,
  activityBreakdown,
  notifications,
  albums = [],
  canCreateActivity,
  onCreateActivity,
  greetingName,
}: DashboardHomeProps) {
  const [, setLocation] = useLocation();
  const isCompactNav = useIsCompactNav();
  const chartsOnDesktop = useDesktopCharts();
  const [cursor, setCursor] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const actionCopy = primary ? primaryActionCopy(actor, primary) : null;

  const monthly = useMemo(() => buildMonthlyRequestSeries(requests), [requests]);
  const distribution = useMemo(() => buildCircuitDistribution(statusCounts), [statusCounts]);
  const showCircuitCharts = actor !== 'establishment';
  const donut = useMemo(
    () =>
      circuit
        .map((step, index) => ({
          name: step.label,
          value: step.count,
          key: step.key,
          color: BAR_COLORS[index % BAR_COLORS.length],
        }))
        .filter((step) => step.value > 0),
    [circuit],
  );
  const typeTotal = activityBreakdown.reduce((sum, item) => sum + item.count, 0);
  const markedDays = useMemo(() => {
    const days = new Set<number>();
    for (const activity of activities) {
      if (!activity.scheduledAt) continue;
      const date = new Date(activity.scheduledAt);
      if (date.getFullYear() === cursor.getFullYear() && date.getMonth() === cursor.getMonth()) {
        days.add(date.getDate());
      }
    }
    return days;
  }, [activities, cursor]);

  const schedule = useMemo(() => {
    return [...activities]
      .filter((item) => item.scheduledAt)
      .sort((a, b) => new Date(a.scheduledAt as string).getTime() - new Date(b.scheduledAt as string).getTime())
      .filter((item) => new Date(item.scheduledAt as string).getTime() >= Date.now() - 86400000)
      .slice(0, 4);
  }, [activities]);

  const messages = useMemo(() => notifications.slice(0, 5), [notifications]);
  const latestMessage = messages[0];

  const recent = notifications.slice(0, 4);
  const notices = queue.filter((row) => row.id !== primary?.id).slice(0, 4);
  const fileLabel = actor === 'dvs' ? 'À trancher' : actor === 'drena' ? 'À instruire' : 'À compléter';

  if (isCompactNav) {
    return (
      <CompactDashboardHome
        actor={actor}
        greetingName={greetingName}
        activities={activities}
        albums={albums}
        notifications={notifications}
      />
    );
  }

  return (
    <div className="acx-home">
      <header className="acx-top">
        <div className="acx-title">
          <p className="acx-hello">{greetingName ? `Bonjour, ${greetingName}` : 'Bonjour'}</p>
          <h1>Tableau de bord</h1>
          <p>
            <span>{profile.primaryRoleLabel}</span>
            <span>{profile.scopeLabel}</span>
          </p>
        </div>
        <div className="acx-top-actions">
          {canCreateActivity ? (
            <button type="button" className="acx-add" onClick={onCreateActivity}>
              Nouvelle activité
            </button>
          ) : null}
          <time className="acx-month">
            {new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
          </time>
        </div>
      </header>

      <section className="acx-kpis acx-kpis--tiles" aria-label="Indicateurs">
        {kpis.map((item, index) => {
          const Icon = KPI_ICONS[item.icon];
          const artwork = kpiArtwork(item);
          const withGlyph = item.label === 'En analyse';
          const badge = kpiValueBadge(item.value);

          const iconShell = (
            <span
              className={
                artwork
                  ? `acx-kpi-icon-wrap acx-kpi-icon acx-kpi-icon--mark${withGlyph ? ' acx-kpi-icon--dual' : ''}`
                  : `acx-kpi-icon-wrap acx-kpi-icon acx-kpi-icon--glyph acx-kpi-icon--${KPI_TONES[index % KPI_TONES.length]}`
              }
              aria-hidden="true"
            >
              {artwork ? <img src={artwork} alt="" width={48} height={48} /> : <Icon size={26} strokeWidth={2} />}
              {withGlyph ? <Icon size={20} strokeWidth={2.25} aria-hidden="true" /> : null}
              <span className="acx-kpi-badge">{badge}</span>
            </span>
          );

          const body = (
            <div className="acx-kpi-tile">
              {iconShell}
              <span className="acx-kpi-tile-label">{item.label}</span>
            </div>
          );

          const className = 'acx-kpi acx-kpi--tile';

          return item.href ? (
            <Link key={item.id} href={item.href} className={className} aria-label={kpiAriaLabel(item)}>
              {body}
            </Link>
          ) : (
            <article key={item.id} className={className} aria-label={kpiAriaLabel(item)}>
              {body}
            </article>
          );
        })}
      </section>

      {actor === 'establishment' ? (
        <div className="acx-school-desk">
          <SchoolActivityBoard activities={activities} albums={albums} />
        </div>
      ) : null}

      <div className={actor === 'establishment' ? 'acx-board acx-board--school-mobile' : 'acx-board'}>
        <div className="acx-main">
          {showCircuitCharts && chartsOnDesktop ? (
          <div className="acx-charts">
            <section className="acx-card acx-chart">
              <header className="acx-card-head acx-chart-head">
                <div className="acx-chart-head-copy">
                  <h2>Activité du circuit</h2>
                  <p>Dossiers soumis et tranchés</p>
                </div>
                <span className="acx-legend">
                  <i className="is-green" /> Soumis
                  <i className="is-orange" /> Tranchés
                </span>
              </header>
              <div className="acx-chart-body">
                <ResponsiveContainer width="100%" height={220} minWidth={0}>
                  <AreaChart data={monthly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="acxFillA" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#008751" stopOpacity={0.32} />
                        <stop offset="100%" stopColor="#008751" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="acxFillB" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f77f00" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#f77f00" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="#eef2f6" />
                    <XAxis dataKey="label" tick={{ fill: '#8b95a5', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} width={32} tick={{ fill: '#8b95a5', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} />
                    <Area type="monotone" dataKey="soumis" name="Soumis" stroke="#008751" strokeWidth={2.5} fill="url(#acxFillA)" />
                    <Area type="monotone" dataKey="tranchés" name="Tranchés" stroke="#f77f00" strokeWidth={2.5} fill="url(#acxFillB)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="acx-card acx-chart">
              <header className="acx-card-head acx-chart-head">
                <div className="acx-chart-head-copy">
                  <h2>Répartition</h2>
                  <p>Soumis, tranchés, en cours, refusés</p>
                </div>
              </header>
              <div className="acx-chart-body">
                <ResponsiveContainer width="100%" height={220} minWidth={0}>
                  <BarChart data={distribution} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#eef2f6" />
                    <XAxis dataKey="label" tick={{ fill: '#8b95a5', fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
                    <YAxis allowDecimals={false} width={32} tick={{ fill: '#8b95a5', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} />
                    <Bar dataKey="count" name="Dossiers" radius={[8, 8, 0, 0]} maxBarSize={46}>
                      {distribution.map((step, index) => (
                        <Cell key={step.key} fill={DIST_COLORS[index % DIST_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
          ) : null}

          <div className="acx-mid">
            {actor !== 'establishment' && chartsOnDesktop ? (
            <section className="acx-card acx-donut-card" aria-labelledby="acx-dossiers-title">
              <header className="acx-card-head">
                <div className="acx-chart-head-copy">
                  <h2 id="acx-dossiers-title">Dossiers</h2>
                  <p>{rate != null ? `${rate} % déjà tranchés` : 'Suivi du circuit'}</p>
                </div>
                <Link href={appRoutes.requests}>Ouvrir</Link>
              </header>
              <div className="acx-dossier-body">
                <div className="acx-donut">
                  <ResponsiveContainer width="100%" height={168} minWidth={0}>
                    <PieChart>
                      <Pie
                        data={donut.length ? donut : [{ name: 'Aucun', value: 1, key: 'empty' }]}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={46}
                        outerRadius={64}
                        paddingAngle={donut.length > 1 ? 3 : 0}
                        stroke="none"
                      >
                        {(donut.length ? donut : [{ key: 'empty', color: '#e8edf3' }]).map((entry) => (
                          <Cell key={entry.key} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="acx-donut-center">
                    <strong>{listedTotal.toLocaleString('fr-FR')}</strong>
                    <span>au total</span>
                  </div>
                </div>
                <ul className="acx-dossier-legend">
                  {circuit.map((step, index) => {
                    const share = listedTotal > 0 ? Math.round((step.count / listedTotal) * 100) : 0;
                    return (
                      <li key={step.key}>
                        <Link
                          href={step.href}
                          className={step.current ? 'is-current' : undefined}
                          aria-current={step.current ? 'true' : undefined}
                        >
                          <i style={{ background: BAR_COLORS[index % BAR_COLORS.length] }} aria-hidden="true" />
                          <span>{step.label}</span>
                          <strong>
                            {step.count.toLocaleString('fr-FR')}
                            <small>{share} %</small>
                          </strong>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </section>
            ) : null}

            <section className="acx-card acx-activities-card">
              <header className="acx-card-head acx-card-head--pwa">
                <h2>
                  <BarChart3 size={18} strokeWidth={2.25} aria-hidden="true" />
                  Activités
                </h2>
                <Link href={appRoutes.activities} className="acx-see-all">
                  Tout voir
                  <ChevronRight size={14} strokeWidth={2.25} aria-hidden="true" />
                </Link>
              </header>
              {activityBreakdown.length === 0 ? (
                <p className="acx-empty">Aucune activité.</p>
              ) : (
                <ul className="acx-bars">
                  {activityBreakdown.slice(0, 5).map((item, index) => {
                    const percent = typeTotal > 0 ? Math.round((item.count / typeTotal) * 100) : 0;
                    return (
                      <li key={item.key}>
                        <div>
                          <span>{item.label}</span>
                          <strong>{item.count.toLocaleString('fr-FR')}</strong>
                        </div>
                        <b>
                          <i style={{ width: `${percent}%`, background: BAR_COLORS[index % BAR_COLORS.length] }} />
                        </b>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="acx-card acx-messages">
              <header className="acx-card-head acx-card-head--pwa">
                <h2>
                  <MessageCircle size={18} strokeWidth={2.25} aria-hidden="true" />
                  Messages
                </h2>
                <Link href={appRoutes.notifications} className="acx-see-all">
                  Tout voir
                  <ChevronRight size={14} strokeWidth={2.25} aria-hidden="true" />
                </Link>
              </header>
              {latestMessage ? (
                <Link href={notificationHref(latestMessage)} className="acx-message acx-mobile-only">
                  <span className="acx-message-icon acx-message-icon--art" aria-hidden="true">
                    <img src={portalIcons.messaging} alt="" width={56} height={56} />
                  </span>
                  <span className="acx-message-copy">
                    <strong>{latestMessage.title}</strong>
                    <em>{latestMessage.body?.trim() || 'Ouvrir la notification.'}</em>
                  </span>
                  <time dateTime={latestMessage.createdAt}>{messageClock(latestMessage.createdAt)}</time>
                  {latestMessage.isRead ? null : <span className="acx-message-dot" aria-hidden="true" />}
                </Link>
              ) : (
                <div className="acx-messages-empty acx-mobile-only" role="status">
                  <span className="acx-messages-empty-copy">
                    <Bell size={20} strokeWidth={2} aria-hidden="true" />
                    <p>Aucune notification.</p>
                  </span>
                  <img
                    className="acx-messages-empty-art"
                    src={portalIcons.messaging}
                    alt=""
                    width={72}
                    height={72}
                  />
                </div>
              )}
              {messages.length === 0 ? (
                <p className="acx-empty acx-desk-only">Aucune notification.</p>
              ) : (
                <ul className="acx-people acx-desk-only">
                  {messages.slice(0, 3).map((item) => (
                    <li key={item.id}>
                      <Link href={notificationHref(item)}>
                        <span className={`acx-avatar${item.isRead ? '' : ' is-new'}`}>{initials(item.title)}</span>
                        <span>
                          <strong>{item.title}</strong>
                          <em>{formatShortDate(item.createdAt)}</em>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="acx-card acx-recent-mobile acx-mobile-only" aria-label="Activité récente">
              <header className="acx-card-head">
                <h2>Activité récente</h2>
                <Link href={appRoutes.notifications} className="acx-see-all">
                  Tout voir
                  <ChevronRight size={14} strokeWidth={2.25} aria-hidden="true" />
                </Link>
              </header>
              {recent.length === 0 ? (
                <p className="acx-empty">Pas encore d’activité.</p>
              ) : (
                <ul className="acx-recent">
                  {recent.map((item) => (
                    <li key={item.id}>
                      <Link href={notificationHref(item)}>
                        <span>
                          <strong>{item.title}</strong>
                          <em>{formatShortDate(item.createdAt)}</em>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {actor !== 'establishment' ? (
          <section className="acx-card acx-notice">
            <header className="acx-card-head">
              <h2>Tableau d’annonces</h2>
              <Link href={appRoutes.requests}>{fileLabel}</Link>
            </header>
            {workload.overdue > 0 ? (
              <p className="acx-alert">
                {workload.overdue.toLocaleString('fr-FR')} dossier{workload.overdue > 1 ? 's' : ''} en retard (plus de 7 jours).
              </p>
            ) : null}
            {actionCopy && primary ? (
              <button type="button" className="acx-notice-lead" onClick={() => setLocation(appRoutes.requestDetail(primary.id))}>
                <span>
                  <strong>{primary.activityTitle ?? actionCopy.title}</strong>
                  <em>
                    {primary.establishmentName} · {REQUEST_STATUS_LABELS[primary.status] ?? primary.status}
                  </em>
                </span>
                <b>{actionCopy.cta}</b>
              </button>
            ) : (
              <p className="acx-empty">Rien à traiter aujourd’hui.</p>
            )}
            {notices.length > 0 ? (
              <ul className="acx-notice-list">
                {notices.map((row) => (
                  <li key={row.id}>
                    <button type="button" onClick={() => setLocation(appRoutes.requestDetail(row.id))}>
                      <strong>{row.activityTitle ?? 'Demande d’autorisation'}</strong>
                      <em>{REQUEST_STATUS_LABELS[row.status] ?? row.status}</em>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
          ) : null}
        </div>

        <aside className="acx-rail acx-desk-only">
          <MonthCalendar
            cursor={cursor}
            marked={markedDays}
            onPrev={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
            onNext={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
          />

          <section className="acx-card">
            <header className="acx-card-head">
              <h2>Agenda</h2>
              <Link href={appRoutes.activities}>Voir</Link>
            </header>
            {schedule.length === 0 ? (
              <p className="acx-empty">Aucune sortie planifiée.</p>
            ) : (
              <ul className="acx-agenda">
                {schedule.map((item, index) => {
                  const date = new Date(item.scheduledAt as string);
                  return (
                    <li key={item.id}>
                      <i style={{ background: BAR_COLORS[index % BAR_COLORS.length] }} />
                      <span>
                        <strong>{item.title}</strong>
                        <em>
                          {date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                          {' · '}
                          {date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                        </em>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="acx-card">
            <header className="acx-card-head">
              <h2>Activité récente</h2>
              <Link href={appRoutes.notifications}>Tout</Link>
            </header>
            {recent.length === 0 ? (
              <p className="acx-empty">Pas encore d’activité.</p>
            ) : (
              <ul className="acx-recent">
                {recent.map((item, index) => (
                  <li key={item.id}>
                    <Link href={notificationHref(item)}>
                      <span className={`acx-dot acx-dot--${KPI_TONES[index % KPI_TONES.length]}`}>
                        <Bell size={13} />
                      </span>
                      <span>
                        <strong>{item.title}</strong>
                        <em>{formatShortDate(item.createdAt)}</em>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
