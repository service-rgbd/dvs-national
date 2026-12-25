import '@/styles/public-document-register.css';
import { Download, FileText } from 'lucide-react';
import { useListPublicDocuments } from '@workspace/api-client-react';

import {
  DOCUMENT_CATEGORY_LABELS,
  type DocumentCategory,
} from '@/config/document-labels';

type PublicDocumentCardsProps = {
  layout?: 'default' | 'compact';
  pageSize?: number;
  testIdPrefix?: string;
  emptyMessage: string;
};

function formatDocumentDate(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(value));
}

function categoryLabel(category: string): string {
  if (category in DOCUMENT_CATEGORY_LABELS) {
    return DOCUMENT_CATEGORY_LABELS[category as DocumentCategory];
  }
  return category;
}

export function PublicDocumentCards({
  layout = 'default',
  pageSize = 3,
  testIdPrefix = 'document',
  emptyMessage,
}: PublicDocumentCardsProps) {
  const { data, isLoading, isError, refetch } = useListPublicDocuments({
    page: 1,
    pageSize,
  });
  const documents = data?.data ?? [];

  if (layout === 'compact') {
    if (isLoading) {
      return (
        <ul className="public-doc-list public-doc-list--compact" aria-busy="true">
          {Array.from({ length: pageSize > 5 ? 5 : pageSize }, (_, index) => (
            <li key={index} className="public-doc-row public-doc-row--skeleton" aria-hidden="true">
              <span className="public-doc-row__icon" />
              <div className="public-doc-row__main">
                <span className="public-doc-row__chip public-doc-row__shimmer" />
                <span className="public-doc-row__title public-doc-row__shimmer" />
              </div>
              <time className="public-doc-row__date public-doc-row__shimmer" />
              <span className="public-doc-row__action public-doc-row__shimmer" />
            </li>
          ))}
        </ul>
      );
    }

    if (isError) {
      return (
        <div className="public-doc-compact-empty" role="alert">
          <p>Les documents publics sont indisponibles pour le moment.</p>
          <button type="button" className="outline-btn portal-hover" onClick={() => refetch()}>
            Réessayer
          </button>
        </div>
      );
    }

    if (documents.length === 0) {
      return <p className="public-doc-compact-empty">{emptyMessage}</p>;
    }

    return (
      <ul className="public-doc-list public-doc-list--compact">
        {documents.map((document, index) => (
          <li key={document.id} className="public-doc-row" data-testid={`row-${testIdPrefix}-${index}`}>
            <span className="public-doc-row__icon" aria-hidden="true">
              <FileText size={17} strokeWidth={1.75} />
            </span>
            <div className="public-doc-row__main">
              <span className="public-doc-row__chip">{categoryLabel(document.category)}</span>
              <strong className="public-doc-row__title">{document.title}</strong>
            </div>
            <time className="public-doc-row__date" dateTime={document.createdAt}>
              {formatDocumentDate(document.createdAt)}
            </time>
            <a
              className="public-doc-row__action portal-hover"
              href={document.downloadUrl}
              data-testid={`link-${testIdPrefix}-${index}`}
            >
              <Download size={15} aria-hidden="true" />
              <span className="public-doc-row__action-label">Télécharger</span>
            </a>
          </li>
        ))}
      </ul>
    );
  }

  if (isLoading) {
    return <p className="home-feed-empty">Chargement des documents publics…</p>;
  }

  if (isError) {
    return (
      <div className="home-feed-empty" role="alert">
        <p>Les documents publics sont indisponibles pour le moment.</p>
        <button type="button" className="outline-btn" onClick={() => refetch()}>
          Réessayer
        </button>
      </div>
    );
  }

  if (documents.length === 0) {
    return <p className="home-feed-empty">{emptyMessage}</p>;
  }

  return (
    <div className="home-feed-grid">
      {documents.map((document, index) => (
        <article className="home-feed-card" key={document.id} data-testid={`card-${testIdPrefix}-${index}`}>
          <p className="home-feed-meta">{categoryLabel(document.category)}</p>
          <h3>{document.title}</h3>
          <time dateTime={document.createdAt}>{formatDocumentDate(document.createdAt)}</time>
          <p>
            <a href={document.downloadUrl} data-testid={`link-${testIdPrefix}-${index}`}>
              Télécharger le document
            </a>
          </p>
        </article>
      ))}
    </div>
  );
}
