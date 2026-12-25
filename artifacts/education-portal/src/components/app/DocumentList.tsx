import { FileText, FolderOpen, Download, Plus } from 'lucide-react';
import type { AppDashboardProfile } from '@workspace/api-client-react';

import {
  DOCUMENT_CATEGORY_LABELS,
  formatFileSize,
  type DocumentCategory,
} from '@/config/document-labels';

type DocumentItem = {
  id: string;
  title: string;
  description?: string | null;
  category: DocumentCategory;
  fileName: string;
  sizeBytes?: number | null;
  isPublic?: boolean;
  downloadUrl: string;
  createdAt: string | Date;
};

type DocumentScopeBannerProps = {
  profile: AppDashboardProfile;
  listedCount: number;
  establishments: number;
};

export function DocumentScopeBanner({ profile, listedCount, establishments }: DocumentScopeBannerProps) {
  return (
    <section className="doc-scope-banner" aria-labelledby="doc-scope-heading">
      <div className="est-scope-banner-main">
        <p className="est-scope-banner-eyebrow">Vie scolaire</p>
        <h2 id="doc-scope-heading">{profile.scopeLabel}</h2>
        <p className="est-scope-banner-role">{profile.primaryRoleLabel}</p>
      </div>
      <ul className="est-scope-banner-stats">
        <li>
          <FolderOpen size={14} aria-hidden="true" />
          <strong>{listedCount.toLocaleString('fr-FR')}</strong>
          <span>Fichiers</span>
        </li>
        <li>
          <FileText size={14} aria-hidden="true" />
          <strong>{establishments.toLocaleString('fr-FR')}</strong>
          <span>Établissements</span>
        </li>
      </ul>
    </section>
  );
}

type DocumentListProps = {
  documents: DocumentItem[];
  emptyTitle?: string;
  emptyDescription?: string;
  onDeposit?: () => void;
};

function formatDate(value: string | Date): string {
  return new Date(value).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function DocumentList({
  documents,
  emptyTitle = 'Aucun document',
  emptyDescription = 'Aucun fichier disponible pour cette sélection.',
  onDeposit,
}: DocumentListProps) {
  if (documents.length === 0) {
    return (
      <div className="document-empty" role="status">
        <FileText aria-hidden="true" />
        <p className="document-empty-title">{emptyTitle}</p>
        <p className="document-empty-desc">{emptyDescription}</p>
        {onDeposit ? (
          <button type="button" className="dash-chip-btn" onClick={onDeposit}>
            <Plus size={14} aria-hidden="true" />
            Déposer un fichier
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <div className="dash-table-wrap document-table-wrap">
        <table className="dash-table">
          <caption className="sr-only">Fichiers de vie scolaire du périmètre</caption>
          <thead>
            <tr>
              <th scope="col">Document</th>
              <th scope="col">Catégorie</th>
              <th scope="col">Visibilité</th>
              <th scope="col">Date</th>
              <th scope="col">
                <span className="sr-only">Télécharger</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {documents.map((document) => (
              <tr key={document.id}>
                <td>
                  <strong>{document.title}</strong>
                  <span className="document-table-file">
                    {document.fileName} · {formatFileSize(document.sizeBytes)}
                  </span>
                </td>
                <td>{DOCUMENT_CATEGORY_LABELS[document.category] ?? document.category}</td>
                <td>{document.isPublic ? 'Public' : 'Interne'}</td>
                <td>
                  <time dateTime={String(document.createdAt)}>{formatDate(document.createdAt)}</time>
                </td>
                <td>
                  <a className="document-download-btn" href={document.downloadUrl} download={document.fileName}>
                    <Download size={15} aria-hidden="true" />
                    Télécharger
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="document-grid">
        {documents.map((document) => (
          <li key={`card-${document.id}`} className="document-card">
            <div className="document-card-icon" aria-hidden="true">
              <FileText size={18} />
            </div>
            <div className="document-card-body">
              <div className="document-card-tags">
                <span className="document-category-badge">
                  {DOCUMENT_CATEGORY_LABELS[document.category] ?? document.category}
                </span>
                {document.isPublic ? (
                  <span className="dash-status dash-status--success">Public</span>
                ) : (
                  <span className="dash-status dash-status--neutral">Interne</span>
                )}
              </div>
              <h3 className="document-card-title">{document.title}</h3>
              {document.description ? <p className="document-card-desc">{document.description}</p> : null}
              <p className="document-card-meta">
                {document.fileName} · {formatFileSize(document.sizeBytes)} · {formatDate(document.createdAt)}
              </p>
            </div>
            <a className="document-download-btn" href={document.downloadUrl} download={document.fileName}>
              <Download size={15} aria-hidden="true" />
              Télécharger
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
