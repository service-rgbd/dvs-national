import { FormEvent, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useRoute } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import type { WorkflowAction } from '@workspace/api-client-react';

import { AppPage } from '@/components/app/AppPage';
import { MediaPublicationDetailView } from '@/components/app/media-publications/MediaPublicationDetailView';
import { AppProEmpty } from '@/components/app/pro/AppProEmpty';
import { AppProLoading } from '@/components/app/pro/AppProLoading';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import { DashSurface } from '@/components/dash/DashSurface';
import { appRoutes } from '@/content/routes';
import { invalidateMediaPublications } from '@/lib/query-sync';
import '@/styles/media-publications.css';
import {
  getGetMediaPublicationByIdQueryKey,
  useGetAppDashboard,
  useGetMediaPublicationById,
  useTransitionMediaPublication,
} from '@workspace/api-client-react';

export default function AppMediaPublicationDetailPage() {
  const [, params] = useRoute('/app/publications-medias/:id');
  const publicationId = params?.id ?? '';
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');

  const { data: dashboardData } = useGetAppDashboard();
  const { data, isLoading, isError, refetch } = useGetMediaPublicationById(publicationId);

  const transition = useTransitionMediaPublication({
    mutation: {
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: getGetMediaPublicationByIdQueryKey(publicationId),
        });
        await invalidateMediaPublications(queryClient);
        setReason('');
      },
    },
  });

  function runAction(action: WorkflowAction) {
    transition.mutate({
      id: publicationId,
      data: {
        action,
        reason: action === 'reject' ? reason.trim() : undefined,
      },
    });
  }

  function handleReject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runAction('reject');
  }

  if (!publicationId) {
    return (
      <AppPage
        className="ref-page"
        title="Publication introuvable"
        breadcrumb={[
          { label: 'Médias', href: appRoutes.mediaPublications },
          { label: 'Erreur' },
        ]}
      >
        <AppProEmpty title="Identifiant manquant" description="URL de dossier invalide." />
      </AppPage>
    );
  }

  if (isLoading) {
    return (
      <AppPage
        className="ref-page"
        title="Dossier média"
        breadcrumb={[
          { label: 'Médias', href: appRoutes.mediaPublications },
          { label: 'Chargement' },
        ]}
      >
        <AppProLoading label="Chargement du dossier…" />
      </AppPage>
    );
  }

  if (isError || !data) {
    return (
      <AppPage
        className="ref-page"
        title="Dossier média"
        breadcrumb={[
          { label: 'Médias', href: appRoutes.mediaPublications },
          { label: 'Introuvable' },
        ]}
      >
        <AppProEmpty
          title="Dossier introuvable"
          description="Cette publication n'existe pas ou n'est pas accessible dans votre périmètre."
          action={
            <button type="button" className="btn-secondary" onClick={() => refetch()}>
              Réessayer
            </button>
          }
        />
      </AppPage>
    );
  }

  const profile = dashboardData?.profile;

  return (
    <AppPage
      className="ref-page ref-page--media-detail"
      title="Dossier média"
      description={`${data.establishmentName} · ${data.activityTitle}`}
      breadcrumb={[
        { label: 'Médias', href: appRoutes.mediaPublications },
        { label: data.title },
      ]}
      action={
        <Link href={appRoutes.mediaPublications} className="dash-chip-btn">
          <ArrowLeft size={14} aria-hidden="true" /> Médias
        </Link>
      }
    >
      <AppProPageShell>
        <DashSurface className="erp-card request-detail-card">
          <MediaPublicationDetailView
          data={data}
          profile={profile}
          isPending={transition.isPending}
          rejectReason={reason}
          onRejectReasonChange={setReason}
          onAction={runAction}
          onRejectSubmit={handleReject}
        />
        </DashSurface>
      </AppProPageShell>
    </AppPage>
  );
}
