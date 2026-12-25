import { useState } from 'react';

import { ActivityComposeDialog } from '@/components/app/activities/ActivityComposeDialog';
import { AppPage } from '@/components/app/AppPage';
import { DashboardHome } from '@/components/app/dashboard/DashboardHome';
import { AppProEmpty } from '@/components/app/pro/AppProEmpty';
import { AppProLoading } from '@/components/app/pro/AppProLoading';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import { appModules, canAccessModule } from '@/config/app-modules';
import { getRequestActorKind } from '@/config/request-permissions';
import {
  actionWorkload,
  buildCircuitTrack,
  countActivitiesByType,
  countByStatus,
  countsFromBreakdown,
  dashboardKpiItems,
  priorityRequests,
  primaryActionRequest,
  schoolActivityKpis,
  treatmentRate,
} from '@/lib/pilotage';
import { liveQueryHookOptions, notificationQueryHookOptions } from '@/lib/query-sync';
import '@/styles/dashboard-acadex.css';
import {
  useAuthMe,
  useGetAppDashboard,
  useGetAppStatistics,
  useListActivities,
  useListMediaPublications,
  useListNotifications,
  useListRequests,
} from '@workspace/api-client-react';

export default function AppDashboardPage() {
  const [composeOpen, setComposeOpen] = useState(false);

  const { data: authData } = useAuthMe();
  const roleCodes = (authData?.user?.roles ?? []).map((role) => role.code);
  const isDvs = roleCodes.some((code) => code === 'dvs_director' || code === 'dvs_staff');

  const { data, isLoading, isError, refetch } = useGetAppDashboard(liveQueryHookOptions());
  const actor = getRequestActorKind(data?.profile.primaryRoleCode ?? roleCodes[0] ?? '');
  const isSchoolDesk = actor === 'establishment';
  const { data: requestsData } = useListRequests({ page: 1, pageSize: 50 }, liveQueryHookOptions());
  const { data: activitiesData } = useListActivities({ page: 1, pageSize: 100 }, liveQueryHookOptions());
  const { data: mediaData } = useListMediaPublications(
    { page: 1, pageSize: 100 },
    { query: { ...liveQueryHookOptions().query, enabled: isSchoolDesk } },
  );
  const { data: notificationsData } = useListNotifications(
    { unreadOnly: false },
    notificationQueryHookOptions(),
  );
  const { data: statistics } = useGetAppStatistics({
    query: { enabled: isDvs, ...liveQueryHookOptions().query },
  });

  const canCreateActivity = isSchoolDesk;
  const establishmentsModule = appModules.find((module) => module.id === 'establishments');
  const canOpenEstablishments = establishmentsModule
    ? canAccessModule(establishmentsModule, roleCodes)
    : false;
  const requests = requestsData?.data ?? [];
  const activities = activitiesData?.data ?? [];
  const albums = mediaData?.data ?? [];
  const now = new Date();
  const photosBefore = albums
    .filter((item) => item.albumPhase === 'before')
    .reduce((sum, item) => sum + item.fileCount, 0);
  const photosAfter = albums
    .filter((item) => item.albumPhase === 'after')
    .reduce((sum, item) => sum + item.fileCount, 0);
  const activitiesThisMonth = activities.filter((item) => {
    if (!item.scheduledAt) return false;
    const date = new Date(item.scheduledAt);
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }).length;
  const listedTotal = requestsData?.pagination.total ?? requests.length;
  const counts = statistics ? countsFromBreakdown(statistics.requestsByStatus) : countByStatus(requests);
  const circuit = buildCircuitTrack(actor, counts);
  const workload = actionWorkload(actor, counts, requests);
  const primary = primaryActionRequest(actor, requests);
  const rate = treatmentRate(counts);
  const activityBreakdown =
    statistics?.activitiesByType.filter((item) => item.count > 0) ?? countActivitiesByType(activities);
  const queue = priorityRequests(actor, requests).slice(0, 8);

  if (isLoading) {
    return (
      <AppPage title="Tableau de bord" hideHeading className="acx-page">
        <AppProLoading label="Chargement du tableau de bord…" />
      </AppPage>
    );
  }

  if (isError || !data) {
    return (
      <AppPage title="Tableau de bord" hideHeading className="acx-page">
        <AppProEmpty
          title="Tableau de bord indisponible"
          description="Impossible de charger les indicateurs de votre périmètre."
          action={
            <button type="button" className="dash-chip-btn" onClick={() => refetch()}>
              Réessayer
            </button>
          }
        />
      </AppPage>
    );
  }

  return (
    <AppPage title="Tableau de bord" hideHeading className="acx-page">
      <AppProPageShell>
        {canCreateActivity ? (
          <ActivityComposeDialog
            open={composeOpen}
            onOpenChange={setComposeOpen}
            needsEstablishment={!data.profile.establishmentId}
            establishmentName={data.profile.establishmentId ? data.profile.scopeLabel : undefined}
            drenaName={data.profile.drenaName}
          />
        ) : null}
        {isDvs && statistics?.participation ? (
          <section className="activity-participation" aria-labelledby="participation-heading">
            <h2 id="participation-heading">Participation des écoles</h2>
            <p>
              <strong>
                {statistics.participation.percentage.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %
              </strong>
              {' — '}
              {statistics.participation.establishmentsWithActivity.toLocaleString('fr-FR')} école
              {statistics.participation.establishmentsWithActivity > 1 ? 's' : ''} avec au moins une activité, sur{' '}
              {statistics.participation.establishmentsActive.toLocaleString('fr-FR')} établissement
              {statistics.participation.establishmentsActive > 1 ? 's' : ''} actif
              {statistics.participation.establishmentsActive > 1 ? 's' : ''} du périmètre.
            </p>
          </section>
        ) : null}
        <DashboardHome
          actor={actor}
          profile={data.profile}
          kpis={
            isSchoolDesk
              ? schoolActivityKpis({
                  registered: activitiesData?.pagination.total ?? activities.length,
                  photosBefore,
                  photosAfter,
                  thisMonth: activitiesThisMonth,
                })
              : dashboardKpiItems({
                  actor,
                  kpis: data.kpis,
                  counts,
                  workload,
                  rate,
                  canOpenEstablishments,
                })
          }
          workload={workload}
          circuit={circuit}
          listedTotal={listedTotal}
          treatmentRate={rate}
          statusCounts={counts}
          requests={requests}
          queue={queue}
          primary={primary}
          activities={activities}
          activityBreakdown={activityBreakdown}
          notifications={notificationsData?.data ?? []}
          albums={albums}
          canCreateActivity={canCreateActivity}
          onCreateActivity={() => setComposeOpen(true)}
          greetingName={authData?.user?.fullName?.split(/\s+/)[0]}
        />
      </AppProPageShell>
    </AppPage>
  );
}
