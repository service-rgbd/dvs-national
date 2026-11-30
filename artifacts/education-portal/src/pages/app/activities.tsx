import { useMemo, useState } from 'react';
import {
  Bus,
  CalendarDays,
  ChevronRight,
  Clock,
  LayoutGrid,
  MapPin,
  Megaphone,
  Plus,
  School,
  Trophy,
  UserRound,
} from 'lucide-react';
import { Link } from 'wouter';
import type { ActivitySummary, MediaPublicationSummary } from '@workspace/api-client-react';

import { ActivityComposeDialog } from '@/components/app/activities/ActivityComposeDialog';
import { ActivitiesList } from '@/components/app/activities/ActivityWorkspace';
import { AppPage } from '@/components/app/AppPage';
import { ModuleSectionNav } from '@/components/app/ModuleSectionNav';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import { DashSurface } from '@/components/dash/DashSurface';
import { getRequestActorKind } from '@/config/request-permissions';
import { canRegisterActivityOnPortal } from '@/config/simplified-outings';
import { activityTypes } from '@/config/roles';
import { appRoutes } from '@/content/routes';
import { activityMatchesMonth, filterAndSortActivities } from '@/lib/activity-filters';
import { liveQueryHookOptions } from '@/lib/query-sync';
import '@/styles/activities.css';
import '@/styles/module-rail.css';
import { useGetAppDashboard, useListActivities, useListMediaPublications } from '@workspace/api-client-react';

type ActivityView = 'all' | (typeof activityTypes)[number];
type ActivityMonthView = 'all' | 'current' | 'next';

const MONTH_FILTERS: { id: ActivityMonthView; label: string }[] = [
  { id: 'all', label: 'Toutes les dates' },
  { id: 'current', label: 'Ce mois' },
  { id: 'next', label: 'Mois suivant' },
];

const ACTIVITY_VIEWS: { id: ActivityView; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'all', label: 'Vue d’ensemble', icon: LayoutGrid },
  ...activityTypes.map((type) => ({ id: type, label: type, icon: CalendarDays })),
];

function CalendarStarIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M3.5 10h17M8 3.5v4M16 3.5v4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path
        d="m12 12.15.62 1.26 1.39.2-1 1 .24 1.38L12 15.34l-1.25.65.24-1.38-1-1 1.39-.2z"
        fill="currentColor"
      />
    </svg>
  );
}

function FilmReelIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="9.15" cy="12" r="1.2" fill="currentColor" />
      <circle cx="14.85" cy="12" r="1.2" fill="currentColor" />
    </svg>
  );
}

function CategoryGlyph({ id }: { id: ActivityView }) {
  const props = { size: 20, strokeWidth: 2, 'aria-hidden': true as const };
  if (id === 'all') return <LayoutGrid {...props} />;
  if (id === 'Sport et Loisirs') return <Trophy {...props} />;
  return <CalendarDays {...props} />;
}

function activityPhotoById(publications: MediaPublicationSummary[]): Map<string, string> {
  const best = new Map<string, { url: string; rank: number }>();
  for (const item of publications) {
    if (item.coverMediaType !== 'photo' || !item.coverDownloadUrl) continue;
    if (item.status === 'rejected' || item.status === 'cancelled') continue;
    const rank = item.status === 'published' ? 2 : 1;
    const current = best.get(item.activityId);
    if (!current || rank > current.rank) {
      best.set(item.activityId, { url: item.coverDownloadUrl, rank });
    }
  }
  return new Map(Array.from(best, ([id, value]) => [id, value.url]));
}

function scheduledParts(value: ActivitySummary['scheduledAt']): { dateLabel: string; timeLabel: string } | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return {
    dateLabel: new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date),
    timeLabel: new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date),
  };
}

function ActivityMobileCard({ activity, cover }: { activity: ActivitySummary; cover?: string }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const when = scheduledParts(activity.scheduledAt);
  const place = activity.location?.trim() ? activity.location.trim() : 'Lieu non renseigné';
  const showPhoto = Boolean(cover) && !photoFailed;

  return (
    <li>
      <Link href={appRoutes.activityDetail(activity.id)} className="activity-pwa-card">
        {showPhoto ? (
          <img
            className="activity-pwa-thumb"
            src={cover}
            alt=""
            onError={() => setPhotoFailed(true)}
          />
        ) : (
          <span className="activity-pwa-thumb activity-pwa-thumb--empty" aria-hidden="true" />
        )}
        <span className="activity-pwa-card-copy">
          <span className="activity-pwa-type">
            <CalendarDays size={12} aria-hidden="true" />
            {activity.type}
          </span>
          <strong className="activity-pwa-school">{activity.establishmentName}</strong>
          <span className="sr-only">{activity.title}</span>
          <span className="activity-pwa-meta">
            <span>
              <MapPin size={13} aria-hidden="true" />
              {place}
            </span>
            {when ? (
              <span className="activity-pwa-when">
                <span>
                  <CalendarDays size={13} aria-hidden="true" />
                  Date : {when.dateLabel}
                </span>
                <span>
                  <Clock size={13} aria-hidden="true" />
                  Heure : {when.timeLabel}
                </span>
              </span>
            ) : null}
          </span>
        </span>
        <ChevronRight className="activity-pwa-card-chevron" size={18} aria-hidden="true" />
      </Link>
    </li>
  );
}

export default function AppActivitiesPage() {
  const { data: dashboardData } = useGetAppDashboard(liveQueryHookOptions());
  const profile = dashboardData?.profile;
  const actor = getRequestActorKind(profile?.primaryRoleCode ?? '');
  const isEstablishment = actor === 'establishment';
  const canFilterByMonth = actor === 'dvs' || actor === 'drena';
  const canCreate =
    isEstablishment &&
    canRegisterActivityOnPortal(
      profile?.portalActivityAuthorized,
      profile?.primaryRoleCode ? [profile.primaryRoleCode] : [],
    );
  const needsEstablishment = !dashboardData?.profile.establishmentId;

  const [composeOpen, setComposeOpen] = useState(false);
  const [view, setView] = useState<ActivityView>('all');
  const [month, setMonth] = useState<ActivityMonthView>('all');

  const { data, isLoading, isError, refetch } = useListActivities(
    {
      page: 1,
      pageSize: 100,
      month: month !== 'all' ? month : undefined,
    },
    liveQueryHookOptions(),
  );
  const { data: mediaData } = useListMediaPublications(
    { page: 1, pageSize: 100 },
    liveQueryHookOptions(),
  );

  const activities = data?.data ?? [];
  const photos = useMemo(() => activityPhotoById(mediaData?.data ?? []), [mediaData?.data]);
  const visible = useMemo(
    () =>
      filterAndSortActivities(activities, {
        query: '',
        type: view === 'all' ? '' : view,
        period: 'all',
        sort: month === 'all' ? 'date-desc' : 'date-asc',
      }).filter((activity) => activityMatchesMonth(activity, month)),
    [activities, view, month],
  );
  const schools = useMemo(() => {
    const grouped = new Map<string, { id: string; name: string; drenaName: string | null; count: number }>();
    for (const activity of visible) {
      const current = grouped.get(activity.establishmentId);
      if (current) {
        current.count += 1;
      } else {
        grouped.set(activity.establishmentId, {
          id: activity.establishmentId,
          name: activity.establishmentName,
          drenaName: activity.drenaName,
          count: 1,
        });
      }
    }
    return [...grouped.values()].sort((left, right) =>
      left.name.localeCompare(right.name, 'fr', { sensitivity: 'base' }),
    );
  }, [visible]);
  const emptyMessage =
    activities.length === 0
      ? isEstablishment && !canCreate
        ? 'Enregistrement d’activité : contactez la DVS après l’entretien pour obtenir le feu vert.'
        : canCreate
          ? 'Aucune activité. Créez une fiche (titre, description).'
          : 'Aucune activité dans ce périmètre.'
      : 'Aucune activité dans cette rubrique.';

  return (
    <AppPage
      title="Activités"
      description="Sorties du périmètre."
      className="ref-page ref-page--activities"
      action={
        canCreate ? (
          <button type="button" className="dash-chip-btn" onClick={() => setComposeOpen(true)}>
            <Plus size={14} aria-hidden="true" />
            Nouvelle activité
          </button>
        ) : undefined
      }
    >
      <AppProPageShell>
        {canCreate ? (
          <ActivityComposeDialog
            open={composeOpen}
            onOpenChange={setComposeOpen}
            needsEstablishment={needsEstablishment}
            establishmentName={
              dashboardData?.profile.establishmentId ? dashboardData.profile.scopeLabel : undefined
            }
            drenaName={profile?.drenaName}
          />
        ) : null}

        <div className="activity-pwa">
          <section aria-labelledby="activity-pwa-cats-heading">
            <h2 id="activity-pwa-cats-heading" className="activity-pwa-head">
              <LayoutGrid size={18} aria-hidden="true" />
              Catégories d’activités
            </h2>
            <div className="activity-pwa-cats" role="group" aria-label="Catégories d’activités">
              {ACTIVITY_VIEWS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={view === item.id ? 'activity-pwa-cat is-active' : 'activity-pwa-cat'}
                  aria-pressed={view === item.id}
                  onClick={() => setView(item.id)}
                >
                  <span className="activity-pwa-cat-icon">
                    <CategoryGlyph id={item.id} />
                  </span>
                  <span className="activity-pwa-cat-label">{item.label}</span>
                  <ChevronRight className="activity-pwa-cat-chevron" size={16} aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>

          <section aria-labelledby="activity-pwa-schools-heading">
            <h2 id="activity-pwa-schools-heading" className="activity-pwa-head">
              <School size={18} aria-hidden="true" />
              {isEstablishment ? 'Vos activités' : 'Écoles ayant une activité'}
            </h2>
            <div className="activity-pwa-months" role="group" aria-label="Période des activités">
              {MONTH_FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={month === item.id ? 'is-active' : undefined}
                  aria-pressed={month === item.id}
                  onClick={() => setMonth(item.id)}
                >
                  {item.id === 'current' ? (
                    <Clock size={14} aria-hidden="true" />
                  ) : (
                    <CalendarDays size={14} aria-hidden="true" />
                  )}
                  {item.label}
                </button>
              ))}
            </div>
            {isLoading ? (
              <p className="activity-pwa-empty" role="status">
                Chargement des activités…
              </p>
            ) : isError ? (
              <div className="activity-pwa-empty" role="alert">
                <p>Impossible de charger les activités.</p>
                <button type="button" className="dash-chip-btn" onClick={() => refetch()}>
                  Réessayer
                </button>
              </div>
            ) : visible.length === 0 ? (
              <div className="activity-pwa-empty">
                <p>{emptyMessage}</p>
                {canCreate && activities.length === 0 ? (
                  <button type="button" className="dash-chip-btn" onClick={() => setComposeOpen(true)}>
                    <Plus size={14} aria-hidden="true" />
                    Nouvelle activité
                  </button>
                ) : null}
              </div>
            ) : (
              <ul className="activity-pwa-list">
                {visible.map((activity) => (
                  <ActivityMobileCard
                    key={activity.id}
                    activity={activity}
                    cover={photos.get(activity.id)}
                  />
                ))}
              </ul>
            )}
            {data && data.pagination.total > activities.length ? (
              <p className="activity-pwa-note">Les 100 premières activités de la période sont affichées.</p>
            ) : null}
          </section>
        </div>

        <div className="mod-desk">
          <ModuleSectionNav
            label="Activités"
            items={ACTIVITY_VIEWS}
            value={view}
            onChange={(id) => setView(id as ActivityView)}
          />
          <DashSurface className="erp-card activity-file mod-desk-body">
            {canFilterByMonth ? (
              <div className="activity-month-bar">
                <p>Écoles ayant une activité</p>
                <div role="group" aria-label="Période des activités">
                  {MONTH_FILTERS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={month === item.id ? 'dash-chip-btn is-active' : 'dash-chip-btn'}
                      aria-pressed={month === item.id}
                      onClick={() => setMonth(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {canFilterByMonth && month !== 'all' ? (
              <section className="activity-schools" aria-labelledby="activity-schools-heading">
                <h2 id="activity-schools-heading">
                  {schools.length.toLocaleString('fr-FR')} école{schools.length > 1 ? 's' : ''} concernée
                  {schools.length > 1 ? 's' : ''}
                </h2>
                {schools.length === 0 ? (
                  <p>Aucune école avec une activité sur cette période.</p>
                ) : (
                  <ul>
                    {schools.map((school) => (
                      <li key={school.id}>
                        <strong>{school.name}</strong>
                        <span>
                          {school.drenaName ? `${school.drenaName} · ` : ''}
                          {school.count.toLocaleString('fr-FR')} activité{school.count > 1 ? 's' : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {data && data.pagination.total > activities.length ? (
                  <p>Les 100 premières activités de la période sont affichées.</p>
                ) : null}
              </section>
            ) : null}
            <ActivitiesList
              activities={visible}
              isLoading={isLoading}
              isError={isError}
              onRetry={() => refetch()}
              emptyMessage={emptyMessage}
              onCreate={canCreate && activities.length === 0 ? () => setComposeOpen(true) : undefined}
            />
          </DashSurface>
        </div>
      </AppProPageShell>
    </AppPage>
  );
}
