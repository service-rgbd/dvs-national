import { useState } from 'react';
import { Loader2 } from 'lucide-react';

import { DocumentList } from '@/components/app/DocumentList';
import { PublicPage } from '@/components/portal/PublicPage';
import { ActionButton } from '@/components/public/ActionButton';
import { ContentCard } from '@/components/public/ContentCard';
import { PageHero } from '@/components/public/PageHero';
import { SectionHeader } from '@/components/public/SectionHeader';
import {
  DOCUMENT_CATEGORY_LABELS,
  documentCategories,
  type DocumentCategory,
} from '@/config/document-labels';
import { isDiscoverPortalSurface } from '@/config/agents-portal';
import { documentsPageContent } from '@/content/documents-page';
import { outingsSection } from '@/content/homepage';
import { publicPageContent } from '@/content/pages';
import { publicRoutes } from '@/content/routes';
import { useListPublicDocuments } from '@workspace/api-client-react';

export default function DocumentsPage() {
  const content = publicPageContent.documents;
  const page = documentsPageContent;
  const [categoryFilter, setCategoryFilter] = useState<DocumentCategory | ''>('');

  const { data, isLoading, isError, refetch } = useListPublicDocuments({
    page: 1,
    pageSize: 30,
    category: categoryFilter || undefined,
  });

  const documents = data?.data ?? [];
  const categoryHint =
    page.categorySummary[categoryFilter] ?? page.categorySummary[''];

  return (
    <PublicPage
      title={content.title}
      description={content.description}
      seoDescription={content.seoDescription}
      variant="editorial"
      breadcrumbs={[
        { label: 'Accueil', href: publicRoutes.home },
        { label: content.title },
      ]}
    >
      <div className="ps-page">
        <PageHero
          titleId="documents-hero-title"
          eyebrow="Documents"
          title={page.stripTitle}
          description={page.stripSummary}
          image={{
            src: outingsSection.photos[0].src,
            alt: outingsSection.photos[0].alt,
            caption: content.description,
          }}
          actions={
            <ActionButton href={publicRoutes.statistiques}>Statistiques publiques</ActionButton>
          }
        />

        <section className="ps-section" aria-labelledby="public-docs-heading">
          <div className="documents-layout">
            <div className="documents-main">
              <SectionHeader
                title="Bibliothèque documentaire"
                titleId="public-docs-heading"
              />

            <div className="public-filter-row public-filter-row--compact" role="tablist" aria-label="Filtrer par catégorie">
              <button
                type="button"
                role="tab"
                aria-selected={categoryFilter === ''}
                className={categoryFilter === '' ? 'public-filter-pill is-active' : 'public-filter-pill'}
                onClick={() => setCategoryFilter('')}
              >
                Tous
              </button>
              {documentCategories.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === item}
                  className={categoryFilter === item ? 'public-filter-pill is-active' : 'public-filter-pill'}
                  onClick={() => setCategoryFilter(item)}
                >
                  {DOCUMENT_CATEGORY_LABELS[item]}
                </button>
              ))}
            </div>

            <p className="public-one-line-hint">{categoryHint}</p>

            {isLoading ? (
              <div className="public-inline-status" role="status">
                <Loader2 className="animate-spin" aria-hidden="true" />
                Chargement de la bibliothèque…
              </div>
            ) : null}

            {isError ? (
              <div className="public-inline-alert" role="alert">
                <p>La bibliothèque documentaire est momentanément indisponible.</p>
                <button type="button" className="outline-btn" onClick={() => refetch()}>
                  Réessayer
                </button>
              </div>
            ) : null}

            {!isLoading && !isError ? (
              <DocumentList
                documents={documents}
                emptyTitle="Aucun document public pour le moment"
                emptyDescription="Les circulaires et rapports officiels seront publiés ici dès leur mise à disposition par la DVS."
              />
            ) : null}
            </div>

            <aside className="documents-spots" aria-labelledby="documents-spots-heading">
              <SectionHeader title="Ressources liées" titleId="documents-spots-heading" />
              <ul className="ps-grid">
                {page.spots
                  .filter((spot) => !(isDiscoverPortalSurface() && spot.href === publicRoutes.espaceAgents))
                  .map((spot) => (
                  <li key={spot.id}>
                    <ContentCard
                      badge={spot.tag}
                      title={spot.title}
                      text={spot.text}
                      action={
                        <ActionButton href={spot.href} variant="secondary">
                          Accéder
                        </ActionButton>
                      }
                    />
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </section>
      </div>
    </PublicPage>
  );
}
