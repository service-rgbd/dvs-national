import { Loader2 } from 'lucide-react';
import { useParams } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import {
  getGetEstablishmentByIdQueryOptions,
  useListAuthorizedPublicActivities,
} from '@workspace/api-client-react';

import { EmptyState } from '@/components/portal/EmptyState';
import { EstablishmentOutingsGallery } from '@/components/portal/EstablishmentOutingsGallery';
import { PublicPage } from '@/components/portal/PublicPage';
import { ActionButton } from '@/components/public/ActionButton';
import { EstablishmentFicheHeader } from '@/components/public/EstablishmentFicheHeader';
import { EstablishmentRecord, establishmentStatusLabel } from '@/components/public/EstablishmentRecord';
import { SectionHeader } from '@/components/public/SectionHeader';
import { publicPageContent } from '@/content/pages';
import { publicRoutes } from '@/content/routes';
import { establishmentAvatarSource } from '@/lib/establishment-avatar';

function EstablishmentActivities({ establishmentId }: { establishmentId: string }) {
  const { data, isLoading, isError, refetch } = useListAuthorizedPublicActivities({
    establishmentId,
    page: 1,
    pageSize: 50,
  });
  const activities = data?.data ?? [];

  if (isLoading) {
    return (
      <section className="ps-section" aria-labelledby="est-activities-heading">
        <SectionHeader title="Activités" titleId="est-activities-heading" />
        <p className="ps-inline-status" role="status">
          <Loader2 className="spin" size={18} aria-hidden="true" />
          Chargement des activités…
        </p>
      </section>
    );
  }

  if (isError) {
    return (
      <section className="ps-section" aria-labelledby="est-activities-heading">
        <SectionHeader title="Activités" titleId="est-activities-heading" />
        <p className="ps-note">Les activités liées à cet établissement ne sont pas disponibles pour le moment.</p>
        <div className="ps-actions">
          <ActionButton variant="secondary" onClick={() => refetch()}>
            Réessayer
          </ActionButton>
        </div>
      </section>
    );
  }

  if (activities.length === 0) return null;

  return (
    <section className="est-sheet-activities" aria-labelledby="est-activities-heading">
      <h2 id="est-activities-heading">Activités publiques</h2>
      <ul>
        {activities.map((activity) => (
          <li key={activity.id}>
            <p>{activity.type}</p>
            <h3>{activity.title}</h3>
            {activity.description ? <p>{activity.description}</p> : null}
            {activity.location ? <p>Lieu : {activity.location}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function EtablissementDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id ?? '';
  const content = publicPageContent.etablissements;

  const { data, isLoading, isError, error, refetch } = useQuery({
    ...getGetEstablishmentByIdQueryOptions(id),
    enabled: Boolean(id),
  });

  if (!id) {
    return (
      <PublicPage
        title="Établissement introuvable"
        breadcrumbs={[{ label: 'Accueil', href: publicRoutes.home }, { label: 'Établissement introuvable' }]}
      >
        <EmptyState title="Identifiant manquant" description="Aucun établissement n'a été spécifié." />
      </PublicPage>
    );
  }

  return (
    <PublicPage
      title={data?.name ?? content.title}
      description={data ? `Code ${data.establishmentCode}` : content.description}
      seoDescription={data ? `${data.name} — ${data.establishmentCode}` : content.seoDescription}
      variant="editorial"
      breadcrumbs={[
        { label: 'Accueil', href: publicRoutes.home },
        { label: content.title, href: publicRoutes.etablissements },
        { label: data?.name ?? 'Fiche établissement' },
      ]}
    >
      <div className="ps-page ps-fiche ps-fiche--establishment">
        {isLoading ? (
          <p className="ps-inline-status" role="status">
            <Loader2 className="spin" size={18} aria-hidden="true" />
            Chargement de la fiche…
          </p>
        ) : null}

        {isError ? (
          <EmptyState
            title="Fiche indisponible"
            description={error instanceof Error ? error.message : 'Impossible de charger cet établissement.'}
            action={
              <div className="ps-actions">
                <ActionButton variant="secondary" onClick={() => refetch()}>
                  Réessayer
                </ActionButton>
                <ActionButton href={publicRoutes.etablissements} variant="secondary">
                  Retour à l&apos;annuaire
                </ActionButton>
              </div>
            }
          />
        ) : null}

        {data ? (
          <>
            <EstablishmentFicheHeader
              titleId="etablissement-hero-title"
              establishmentCode={data.establishmentCode}
              localityName={data.locality.name.trim() || 'Non renseigné'}
              drenaName={data.drena.name.trim() || 'Non renseigné'}
              statusLabel={establishmentStatusLabel(data.status)}
              {...establishmentAvatarSource(data)}
              title={data.name}
            />
            <EstablishmentOutingsGallery establishmentId={data.id} establishmentName={data.name} />
            <EstablishmentRecord establishment={data} presentation="sheet" />
            <EstablishmentActivities establishmentId={data.id} />
          </>
        ) : null}
      </div>
    </PublicPage>
  );
}
