import { Link, useRoute } from 'wouter';

import { GalerieSortieDetailView } from '@/components/public/GalerieSortieDetailView';
import { PublicPage } from '@/components/portal/PublicPage';
import { publicRoutes } from '@/content/routes';
import { useGetPublicMediaPublicationById } from '@workspace/api-client-react';

export default function GalerieSortieDetailPage() {
  const [, params] = useRoute('/galerie-sorties/:id');
  const publicationId = params?.id ?? '';
  const { data, isLoading, isError, refetch } = useGetPublicMediaPublicationById(publicationId);

  if (!publicationId) {
    return (
      <PublicPage title="Galerie" description="Album introuvable.">
        <p>Identifiant manquant.</p>
      </PublicPage>
    );
  }

  if (isLoading) {
    return (
      <PublicPage title="Galerie" description="Chargement de l’album.">
        <p>Chargement de la galerie…</p>
      </PublicPage>
    );
  }

  if (isError || !data || data.status !== 'published') {
    return (
      <PublicPage title="Galerie" description="Album non disponible.">
        <p>Cet album n’est pas encore publié ou n’existe pas.</p>
        <button type="button" className="btn-secondary" onClick={() => refetch()}>
          Réessayer
        </button>
        <p>
          <Link href={publicRoutes.galerieSorties}>Retour à la galerie</Link>
        </p>
      </PublicPage>
    );
  }

  return (
    <PublicPage
      title={data.activityTitle}
      description={`${data.establishmentName} — photos validées par la DVS.`}
      seoDescription={`${data.establishmentName} — photos validées par la DVS.`}
      variant="editorial"
      breadcrumbs={[
        { label: 'Accueil', href: publicRoutes.home },
        { label: 'Galerie des sorties', href: publicRoutes.galerieSorties },
        { label: 'Album' },
      ]}
    >
      <GalerieSortieDetailView key={data.id} data={data} />
    </PublicPage>
  );
}
