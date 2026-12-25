import { FormEvent, useMemo, useState } from 'react';
import { useRoute } from 'wouter';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { ActivityDetailView } from '@/components/app/activities/ActivityDetailView';
import { AppPage } from '@/components/app/AppPage';
import { AppProEmpty } from '@/components/app/pro/AppProEmpty';
import { AppProLoading } from '@/components/app/pro/AppProLoading';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import { canCreateMediaPublication } from '@/config/media-publication-permissions';
import { appRoutes } from '@/content/routes';
import { invalidateMediaPublications, liveQueryHookOptions } from '@/lib/query-sync';
import {
  getActivityPublication,
  updateActivityPublication,
  getGetActivityByIdQueryKey,
  useGetActivityById,
  useGetAppDashboard,
  useListMediaPublications,
  useListRequests,
} from '@workspace/api-client-react';

function apiUrl(path: string): string {
  const origin = import.meta.env.VITE_API_ORIGIN?.trim().replace(/\/+$/, '') ?? '';
  return `${origin}${path}`;
}

async function reportActivityIncident(activityId: string, description: string) {
  const response = await fetch(apiUrl(`/api/activities/${activityId}/incident`), {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ description }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(payload?.message || 'Impossible d’enregistrer l’incident.');
  }
}

export default function AppActivityDetailPage() {
  const [, params] = useRoute('/app/activites/:id');
  const activityId = params?.id ?? '';
  const queryClient = useQueryClient();
  const [incidentDescription, setIncidentDescription] = useState('');
  const [incidentError, setIncidentError] = useState<string | null>(null);
  const [isIncidentPending, setIsIncidentPending] = useState(false);

  const { data: dashboardData } = useGetAppDashboard(liveQueryHookOptions());
  const { data, isLoading, isError, refetch } = useGetActivityById(activityId, liveQueryHookOptions());
  const { data: requestsData } = useListRequests({ page: 1, pageSize: 100 }, liveQueryHookOptions());
  const { data: mediaData } = useListMediaPublications({ page: 1, pageSize: 100 }, liveQueryHookOptions());

  const requests = useMemo(
    () => (requestsData?.data ?? []).filter((item) => item.activityId === activityId),
    [activityId, requestsData?.data],
  );
  const publications = useMemo(
    () => (mediaData?.data ?? []).filter((item) => item.activityId === activityId),
    [activityId, mediaData?.data],
  );

  const profile = dashboardData?.profile;
  const canManagePublication = profile?.primaryRoleCode === 'dvs_director' || profile?.primaryRoleCode === 'dvs_staff';
  const visibility = useQuery({queryKey:['activity-publication',activityId],queryFn:({signal})=>getActivityPublication(activityId,{signal}),enabled:Boolean(canManagePublication&&activityId),retry:false});
  const [publicationPending,setPublicationPending]=useState(false);
  const [publicationError,setPublicationError]=useState<string|null>(null);
  async function changePublication(published:boolean) {
    if(!canManagePublication || !visibility.data || (published && !visibility.data.eligible)) return;
    if(published && !window.confirm('Autoriser la diffusion publique de cette fiche d’activité ?')) return;
    setPublicationPending(true);setPublicationError(null);
    try {
      const result=await updateActivityPublication(activityId,published);
      queryClient.setQueryData(['activity-publication',activityId],result);
      await Promise.all([queryClient.invalidateQueries({queryKey:['authorized-public-activities']}),queryClient.invalidateQueries({queryKey:['public-observatory-v1']})]);
    } catch(error) { setPublicationError(error instanceof Error?error.message:'Publication non modifiée.'); }
    finally {setPublicationPending(false);}
  }
  const canReportIncident = Boolean(
    profile &&
      canCreateMediaPublication(profile.primaryRoleCode) &&
      !publications.some((item) => item.incidentReported),
  );

  async function handleIncidentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIncidentError(null);
    setIsIncidentPending(true);
    try {
      await reportActivityIncident(activityId, incidentDescription.trim());
      await queryClient.invalidateQueries({ queryKey: getGetActivityByIdQueryKey(activityId) });
      await invalidateMediaPublications(queryClient);
      setIncidentDescription('');
    } catch (error) {
      setIncidentError(error instanceof Error ? error.message : 'Impossible d’enregistrer l’incident.');
    } finally {
      setIsIncidentPending(false);
    }
  }

  if (!activityId) {
    return (
      <AppPage title="Activité introuvable" breadcrumb={[{ label: 'Activités', href: appRoutes.activities }]}>
        <AppProEmpty title="Identifiant manquant" description="URL d’activité invalide." />
      </AppPage>
    );
  }

  if (isLoading) {
    return (
      <AppPage title="Activité" breadcrumb={[{ label: 'Activités', href: appRoutes.activities }]}>
        <AppProLoading label="Chargement de la sortie…" />
      </AppPage>
    );
  }

  if (isError || !data) {
    return (
      <AppPage
        title="Activité"
        breadcrumb={[
          { label: 'Activités', href: appRoutes.activities },
          { label: 'Introuvable' },
        ]}
      >
        <AppProEmpty
          title="Sortie introuvable"
          description="Cette activité n’existe pas ou n’est pas dans votre périmètre."
          action={
            <button type="button" className="btn-secondary" onClick={() => refetch()}>
              Réessayer
            </button>
          }
        />
      </AppPage>
    );
  }

  return (
    <AppPage
      className="ref-page ref-page--activity-detail"
      title={data.title}
      hideHeading
      breadcrumb={[
        { label: 'Activités', href: appRoutes.activities },
        { label: data.title },
      ]}
    >
      <AppProPageShell>
        {canManagePublication && (
          <section aria-labelledby="activity-visibility-title" className="app-pro-panel" style={{padding:'16px',marginBottom:'16px'}}>
            <h2 id="activity-visibility-title">Diffusion sur le portail public</h2>
            <p>La validation administrative ne publie pas cette fiche. La direction ou le staff DVS décide séparément de sa diffusion.</p>
            {visibility.isPending ? <p role="status">Vérification du statut…</p> : visibility.isError || !visibility.data ? <p role="status">Le contrôle de publication n’est pas disponible sur ce serveur.</p> : <>
              <p><strong>{visibility.data.published?'Visible sur le portail public':'Non publiée'}</strong></p>
              <button type="button" className="btn-secondary" disabled={publicationPending || (!visibility.data.published&&!visibility.data.eligible)} onClick={()=>void changePublication(!visibility.data!.published)}>
                {publicationPending?'Enregistrement…':visibility.data.published?'Retirer du portail public':'Autoriser la publication'}
              </button>
              {!visibility.data.eligible&&!visibility.data.published&&<p>Une demande validée et un établissement actif sont requis.</p>}
            </>}
            {publicationError&&<p role="alert">{publicationError}</p>}
          </section>
        )}
        <ActivityDetailView
          activity={data}
          requests={requests}
          publications={publications}
          profile={profile}
          canReportIncident={canReportIncident}
          incidentDescription={incidentDescription}
          incidentError={incidentError}
          onIncidentDescriptionChange={setIncidentDescription}
          onIncidentSubmit={handleIncidentSubmit}
          isIncidentPending={isIncidentPending}
        />
      </AppProPageShell>
    </AppPage>
  );
}
