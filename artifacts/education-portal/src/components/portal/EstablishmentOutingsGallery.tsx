import { useMemo, useState } from 'react';
import { ChevronDown, ImageIcon, Loader2, Video } from 'lucide-react';

import { PublishedOutingCard } from '@/components/portal/PublishedOutingCard';
import { SectionHeader } from '@/components/public/SectionHeader';
import { MEDIA_ALBUM_PHASE_LABELS } from '@/config/simplified-outings';
import { publicApiMediaUrl } from '@/lib/public-api-media-url';
import { useQuery } from '@tanstack/react-query';
import type { MediaPublicationSummary } from '@workspace/api-client-react';
import {
  getGetPublicMediaPublicationByIdQueryOptions,
  useListPublicMediaPublications,
} from '@workspace/api-client-react';

function formatDate(value: string | null | undefined): string | null {
  if (!value) return null;
  return new Date(value).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

const ALBUM_PHASES = ['before', 'after'] as const;

function albumPhaseOf(item: MediaPublicationSummary): 'before' | 'after' | null {
  const phase = (item as MediaPublicationSummary & { albumPhase?: string }).albumPhase;
  return phase === 'before' || phase === 'after' ? phase : null;
}

function sortPublications(items: MediaPublicationSummary[]) {
  return [...items].sort((a, b) => {
    const dateA = new Date(a.publishedAt ?? a.createdAt).getTime();
    const dateB = new Date(b.publishedAt ?? b.createdAt).getTime();
    return dateB - dateA;
  });
}

function groupPublicationsByPhase(items: MediaPublicationSummary[]) {
  const sorted = sortPublications(items);
  const phased = sorted.some((item) => albumPhaseOf(item) != null);

  if (!phased) {
    return sorted.length > 0
      ? [{ phase: 'published' as const, label: 'Sorties publiées', items: sorted, showTitle: false }]
      : [];
  }

  const groups = ALBUM_PHASES.map((phase) => ({
    phase,
    label: MEDIA_ALBUM_PHASE_LABELS[phase],
    items: sorted.filter((item) => albumPhaseOf(item) === phase),
    showTitle: true,
  }));

  const unphased = sorted.filter((item) => albumPhaseOf(item) == null);
  if (unphased.length > 0) {
    groups.find((group) => group.phase === 'after')?.items.push(...unphased);
  }

  return groups.filter((group) => group.items.length > 0);
}

function publishedOutingsLabel(count: number): string {
  if (count === 0) return 'Cet établissement n’a publié aucune sortie.';
  if (count === 1) return '1 sortie publiée.';
  return `${count.toLocaleString('fr-FR')} sorties publiées.`;
}

type PublicationDossierProps = {
  publication: MediaPublicationSummary;
};

function PublicationDossier({ publication }: PublicationDossierProps) {
  const [open, setOpen] = useState(false);
  const displayDate = publication.publishedAt ?? publication.createdAt;
  const formattedDate = formatDate(displayDate);

  const { data, isLoading, isError } = useQuery({
    ...getGetPublicMediaPublicationByIdQueryOptions(publication.id),
    enabled: open,
  });

  const files = data?.files ?? [];

  return (
    <article className="est-outing-dossier">
      <button
        type="button"
        className="est-outing-dossier-head"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <div className="est-outing-dossier-preview">
          {publication.coverDownloadUrl && publication.coverMediaType === 'photo' ? (
            <img src={publicApiMediaUrl(publication.coverDownloadUrl)} alt="" loading="lazy" />
          ) : publication.coverDownloadUrl && publication.coverMediaType === 'video' ? (
            <span className="est-outing-dossier-video-badge" aria-hidden="true">
              <Video size={20} />
            </span>
          ) : (
            <span className="est-outing-dossier-placeholder" aria-hidden="true">
              <ImageIcon size={20} />
            </span>
          )}
        </div>
        <div className="est-outing-dossier-copy">
          <h4>{publication.title}</h4>
          <p>{publication.activityTitle}</p>
          {formattedDate ? <time dateTime={displayDate}>Ajouté le {formattedDate}</time> : null}
          <span className="est-outing-dossier-count">
            {publication.fileCount} fichier{publication.fileCount > 1 ? 's' : ''}
          </span>
        </div>
        <ChevronDown
          size={18}
          className={`est-outing-dossier-chevron${open ? ' is-open' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div className="est-outing-dossier-body">
          {isLoading ? (
            <p className="est-outing-state" role="status">
              <Loader2 className="spin" size={16} aria-hidden="true" /> Chargement des médias…
            </p>
          ) : null}
          {isError ? (
            <p className="est-outing-state est-outing-state--muted">
              Impossible de charger les fichiers de ce dossier.
            </p>
          ) : null}
          {!isLoading && !isError && files.length === 0 ? (
            <p className="est-outing-state est-outing-state--muted">Aucun fichier dans ce dossier.</p>
          ) : null}
          {files.length > 0 ? (
            <div className="est-outing-media-grid">
              {files.map((file) => (
                <figure className="est-outing-media-item" key={file.id}>
                  {file.mediaType === 'photo' ? (
                    <a href={publicApiMediaUrl(file.downloadUrl)} target="_blank" rel="noreferrer">
                      <img
                        src={publicApiMediaUrl(file.downloadUrl)}
                        alt={file.caption ?? file.fileName}
                        loading="lazy"
                      />
                    </a>
                  ) : (
                    <video src={publicApiMediaUrl(file.downloadUrl)} controls preload="metadata" />
                  )}
                  <figcaption>{file.caption ?? file.fileName}</figcaption>
                </figure>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

type EstablishmentOutingsGalleryProps = {
  establishmentId: string;
  establishmentName: string;
  publicationHref?: (id: string) => string;
};

export function EstablishmentOutingsGallery({
  establishmentId,
  establishmentName,
  publicationHref,
}: EstablishmentOutingsGalleryProps) {
  const { data, isLoading, isError } = useListPublicMediaPublications({
    establishmentId,
    page: 1,
    pageSize: 50,
  });

  const publications = data?.data ?? [];
  const publishedCount = data?.pagination.total ?? publications.length;
  const groups = useMemo(() => groupPublicationsByPhase(publications), [publications]);

  if (isLoading) {
    return (
      <section className="ps-section" aria-labelledby="est-outings-heading">
        <SectionHeader title="Sorties publiées" titleId="est-outings-heading" />
        <p className="ps-inline-status" role="status">
          <Loader2 className="spin" size={18} aria-hidden="true" />
          Chargement des sorties de {establishmentName}…
        </p>
      </section>
    );
  }

  if (isError) {
    return (
      <section className="ps-section" aria-labelledby="est-outings-heading">
        <SectionHeader title="Sorties publiées" titleId="est-outings-heading" />
        <p className="ps-note">Les sorties publiées ne sont pas disponibles pour le moment.</p>
      </section>
    );
  }

  return (
    <section className="ps-section est-outings-section" aria-labelledby="est-outings-heading">
      <SectionHeader
        title="Sorties publiées"
        titleId="est-outings-heading"
        description={publishedCount > 0 ? publishedOutingsLabel(publishedCount) : undefined}
      />

      {groups.length === 0 ? (
        <p className="est-outing-status" role="status">
          Aucune sortie n’a encore été publiée pour {establishmentName}.
        </p>
      ) : null}

      {groups.map((group) => (
        <div className="est-outings-category" key={group.phase}>
          {group.showTitle ? <h3 className="est-outings-category-title">{group.label}</h3> : null}
          {publicationHref ? (
            <div className="home-outings-scroll est-outings-scroll" role="region" aria-label={group.label}>
              <div className="home-outings-track">
                {group.items.map((publication) => (
                  <PublishedOutingCard
                    key={publication.id}
                    item={publication}
                    className="home-outings-card"
                    href={publicationHref(publication.id)}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="est-outings-dossiers">
              {group.items.map((publication) => (
                <PublicationDossier key={publication.id} publication={publication} />
              ))}
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
