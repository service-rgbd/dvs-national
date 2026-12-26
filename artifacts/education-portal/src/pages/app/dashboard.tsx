import { useState } from 'react';

import { ActivityComposeDialog } from '@/components/app/activities/ActivityComposeDialog';
import { AppPage } from '@/components/app/AppPage';
import { DashboardHome } from '@/components/app/dashboard/DashboardHome';
import { AppProEmpty } from '@/components/app/pro/AppProEmpty';
import { AppProLoading } from '@/components/app/pro/AppProLoading';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import { appModules, getAccessibleModules } from '@/config/app-modules';
import { canCreateRequest, getRequestActorKind } from '@/config/request-permissions';
import { canRegisterActivityOnPortal } from '@/config/simplified-outings';
import {
  actionWorkload, buildCircuitTrack, countActivitiesByType, countByStatus,
  countsFromBreakdown, dashboardKpiItems, priorityRequests, schoolActivityKpis,
  treatmentRate, type DashboardKpiItem,
} from '@/lib/pilotage';
import { liveQueryHookOptions, notificationQueryHookOptions } from '@/lib/query-sync';
import '@/styles/dashboard-acadex.css';
import {
  useAuthMe, useGetAppDashboard, useGetAppStatistics, useListActivities,
  useListMediaPublications, useListNotifications, useListRequests,
} from '@workspace/api-client-react';

export default function AppDashboardPage() {
  const [composeOpen, setComposeOpen] = useState(false);
  const [month, setMonth] = useState<'current' | 'next'>('current');

  const { data: authData } = useAuthMe();
  const { data, isLoading, isError, refetch } = useGetAppDashboard(liveQueryHookOptions());
  const roleCodes = (authData?.user?.roles ?? []).map((role) => role.code);
  const effectiveRoles = roleCodes.length ? roleCodes : data?.profile.primaryRoleCode ? [data.profile.primaryRoleCode] : [];
  const actor = getRequestActorKind(data?.profile.primaryRoleCode ?? effectiveRoles[0] ?? '');
  const accessible = getAccessibleModules(effectiveRoles).map(module => module.id);
  const canActivities = accessible.includes('activities');
  const canMedia = accessible.includes('mediaPublications');
  const canRequests = accessible.includes('requests');
  const canStatistics = accessible.includes('statistics');
  const canOpenEstablishments = accessible.includes('establishments');
  const options = (enabled: boolean) => ({ query: { ...liveQueryHookOptions().query, enabled } });

  const { data: requestsData, isError: requestsError } = useListRequests({ page: 1, pageSize: 50 }, options(canRequests));
  const { data: activitiesData, isError: activitiesError } = useListActivities({ page: 1, pageSize: 100 }, options(canActivities));
  // Totaux du mois remontés par l'API (filtrage UTC), plutôt qu'une estimation sur les 100 dernières créations.
  const currentMonth = useListActivities({ page: 1, pageSize: 100, month: 'current' }, options(canActivities));
  const nextMonth = useListActivities({ page: 1, pageSize: 100, month: 'next' }, options(canActivities && month === 'next'));
  const calendarQuery = month === 'current' ? currentMonth : nextMonth;
  const { data: mediaData, isError: mediaError } = useListMediaPublications({ page: 1, pageSize: 100 }, options(canMedia));
  const { data: notificationsData, isError: notificationsError } = useListNotifications(
    { unreadOnly: false }, notificationQueryHookOptions(),
  );
  const { data: statistics } = useGetAppStatistics(options(canStatistics));

  const canCreateActivity = Boolean(data && actor === 'establishment' && canActivities &&
    canCreateRequest(data.profile.primaryRoleCode) &&
    canRegisterActivityOnPortal(data.profile.portalActivityAuthorized, effectiveRoles));
  const requests = requestsData?.data ?? [];
  const activities = activitiesData?.data ?? [];
  const albums = mediaData?.data ?? [];
  const albumTotal = mediaData?.pagination.total;
  const mediaPartial = albumTotal !== undefined && albumTotal > albums.length;
  const activityTotal = activitiesData?.pagination.total;
  const activitiesPartial = activityTotal !== undefined && activityTotal > activities.length;
  const requestsPartial = requestsData?.pagination.total !== undefined && requestsData.pagination.total > requests.length;
  const countsKnown = Boolean(statistics || requestsData);
  const countsPartial = !statistics && requestsPartial;
  const counts = statistics ? countsFromBreakdown(statistics.requestsByStatus) : countByStatus(requests);
  const circuit = buildCircuitTrack(actor, counts);
  const workload = actionWorkload(actor, counts, requests);
  const rate = countsKnown && !countsPartial ? treatmentRate(counts) : null;
  const activityBreakdown = statistics?.activitiesByType.filter(item => item.count > 0) ?? countActivitiesByType(activities);
  const queue = priorityRequests(actor, requests).slice(0, 5);

  if (isLoading) {
    return <AppPage title="Tableau de bord" hideHeading className="acx-page"><AppProLoading label="Chargement du tableau de bord…" /></AppPage>;
  }
  if (isError || !data) {
    return <AppPage title="Tableau de bord" hideHeading className="acx-page">
      <AppProEmpty title="Tableau de bord indisponible" description="Impossible de charger les indicateurs de votre périmètre."
        action={<button type="button" className="dash-chip-btn" onClick={() => refetch()}>Réessayer</button>} />
    </AppPage>;
  }

  const phaseFiles = (phase: 'before' | 'after') => albums
    .filter(item => item.albumPhase === phase)
    .reduce((sum, item) => sum + item.fileCount, 0);
  const baseKpis = schoolActivityKpis({
    registered: activityTotal ?? data.kpis.activities,
    photosBefore: phaseFiles('before'),
    photosAfter: phaseFiles('after'),
    thisMonth: currentMonth.data?.pagination.total ?? 0,
  });
  // Une publication peut contenir des photos ET des vidéos. Aucun décompte par type n'est fourni.
  const coreKpis: DashboardKpiItem[] = baseKpis.map(item => {
    if (item.id === 'photos-before' || item.id === 'photos-after') return {
      ...item,
      label: item.id === 'photos-before' ? 'Médias avant sortie' : 'Médias après sortie',
      value: !mediaData ? '—' : mediaPartial ? `≥ ${Number(item.value).toLocaleString('fr-FR')}` : item.value,
      href: canMedia ? appModules.find(module => module.id === 'mediaPublications')?.href : undefined,
    };
    if (item.id === 'this-month') return { ...item, label: 'Activités ce mois', value: currentMonth.data?.pagination.total ?? '—' };
    return { ...item, label: actor === 'establishment' ? 'Activités enregistrées' : 'Activités suivies' };
  }).filter(item => (item.id === 'photos-before' || item.id === 'photos-after') ? canMedia : canActivities);

  const roleKpis = actor === 'establishment' ? [] : dashboardKpiItems({
    actor, kpis: data.kpis, counts, workload, rate, canOpenEstablishments,
  }).filter(item => item.id === 'establishments' || canRequests)
    .map(item => item.id === 'establishments' ? item : {
      ...item,
      label: item.id === 'rate' ? 'Dossiers traités' : item.label,
      value: !countsKnown ? '—' : countsPartial && typeof item.value === 'number' ? `≥ ${item.value.toLocaleString('fr-FR')}` : item.value,
      href: item.id === 'rate' ? undefined : item.href,
    });

  return (
    <AppPage title="Tableau de bord" hideHeading className="acx-page">
      <AppProPageShell>
        {canCreateActivity && <ActivityComposeDialog open={composeOpen} onOpenChange={setComposeOpen}
          needsEstablishment={!data.profile.establishmentId}
          establishmentName={data.profile.establishmentId ? data.profile.scopeLabel : undefined}
          drenaName={data.profile.drenaName} />}
        <DashboardHome actor={actor} profile={data.profile} kpis={coreKpis} roleKpis={roleKpis}
          accessible={accessible} workload={workload} circuit={circuit}
          countsKnown={countsKnown} countsPartial={countsPartial} statusCounts={counts} requests={requests}
          requestsPartial={requestsPartial} requestsError={requestsError} requestsAvailable={Boolean(requestsData)} queue={queue}
          activities={activities} activitiesAvailable={Boolean(activitiesData)} activitiesPartial={activitiesPartial} activitiesError={activitiesError}
          activityBreakdown={activityBreakdown} breakdownPartial={!statistics && activitiesPartial}
          calendarMonth={month} onCalendarMonth={setMonth} calendarItems={calendarQuery.data?.data ?? []}
          calendarTotal={calendarQuery.data?.pagination.total} calendarLoading={calendarQuery.isPending}
          calendarError={calendarQuery.isError} monthError={currentMonth.isError}
          mediaPartial={mediaPartial} mediaError={mediaError} mediaTotal={albumTotal}
          unknownPhase={albums.filter(album => album.albumPhase !== 'before' && album.albumPhase !== 'after').length}
          albums={albums} notifications={notificationsData?.data ?? []}
          notificationsError={notificationsError}
          participation={statistics?.participation}
          canCreateActivity={canCreateActivity} onCreateActivity={() => setComposeOpen(true)}
          greetingName={authData?.user?.fullName?.split(/\s+/)[0]} />
      </AppProPageShell>
    </AppPage>
  );
}
