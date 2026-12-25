import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  GraduationCap,
  Images,
  Leaf,
  MapPin,
  Pause,
  Play,
  School,
  Share2,
  Users,
} from 'lucide-react';

import { ActionButton } from '@/components/public/ActionButton';
import { PortalLink } from '@/components/portal/PortalLink';
import { publicRoutes } from '@/content/routes';
import { publicApiMediaUrl } from '@/lib/public-api-media-url';
import type { MediaPublicationDetail } from '@workspace/api-client-react';

function formatDate(value?: string | Date | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function outingLocation(title: string, description?: string | null): string {
  const auMatch = title.match(/\bau\s+(.+)$/i);
  if (auMatch?.[1]) return auMatch[1].trim();
  const firstSentence = description?.split(/[.·!?\n]/)[0]?.trim();
  return firstSentence && firstSentence.length < 80 ? firstSentence : '—';
}

function participantsLabel(schoolLevel?: string | null): string {
  if (schoolLevel === 'primaire') return 'Élèves du primaire';
  if (schoolLevel === 'secondaire') return 'Élèves du collège';
  if (schoolLevel === 'mixte') return 'Élèves de l’établissement';
  return 'Élèves du collège';
}

type GalerieSortieDetailViewProps = {
  data: MediaPublicationDetail;
};

export function GalerieSortieDetailView({ data }: GalerieSortieDetailViewProps) {
  const carouselLabelId = useId();
  const fullGalleryRef = useRef<HTMLElement>(null);
  const photoFiles = data.files.filter(
    (file) => file.mediaType !== 'video' && Boolean(file.downloadUrl),
  );
  const photoCount = photoFiles.length || data.fileCount || data.files.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoplay, setAutoplay] = useState(true);
  const [showFullGallery, setShowFullGallery] = useState(false);

  const activeFile = photoFiles[activeIndex];
  const hasMultiple = photoFiles.length > 1;

  const goPrev = useCallback(() => {
    if (!hasMultiple) return;
    setActiveIndex((index) => (index - 1 + photoFiles.length) % photoFiles.length);
  }, [hasMultiple, photoFiles.length]);

  const goNext = useCallback(() => {
    if (!hasMultiple) return;
    setActiveIndex((index) => (index + 1) % photoFiles.length);
  }, [hasMultiple, photoFiles.length]);

  useEffect(() => {
    if (!autoplay || !hasMultiple) return;
    const timer = window.setInterval(goNext, 6000);
    return () => window.clearInterval(timer);
  }, [autoplay, goNext, hasMultiple]);

  useEffect(() => {
    if (activeIndex >= photoFiles.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, photoFiles.length]);

  const descriptionText =
    data.description?.trim() ||
    'Photos officielles de la sortie pédagogique : accueil, visites guidées et moments pédagogiques avec les élèves.';

  const handleShare = async () => {
    const shareData = {
      title: data.activityTitle,
      text: `${data.establishmentName} — ${data.activityTitle}`,
      url: window.location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        /* annulation utilisateur */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      /* ignore */
    }
  };

  const handleDownload = () => {
    const url = publicApiMediaUrl(activeFile?.downloadUrl ?? data.files[0]?.downloadUrl);
    if (!url) return;
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = activeFile?.fileName ?? 'sortie-pedagogique.jpg';
    anchor.rel = 'noopener';
    anchor.target = '_blank';
    anchor.click();
  };

  const revealFullGallery = () => {
    setShowFullGallery(true);
    requestAnimationFrame(() => {
      fullGalleryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <article className="galerie-sortie-detail">
      <section
        className="galerie-sortie-hero"
        aria-roledescription="carousel"
        aria-labelledby={carouselLabelId}
      >
        <h2 id={carouselLabelId} className="sr-only">
          {data.activityTitle}
        </h2>
        {activeFile?.downloadUrl ? (
          <img
            src={publicApiMediaUrl(activeFile.downloadUrl)}
            alt={activeFile.caption || activeFile.fileName || data.activityTitle}
            className="galerie-sortie-hero-media"
          />
        ) : (
          <div className="galerie-sortie-hero-fallback" aria-hidden="true" />
        )}

        <div className="galerie-sortie-hero-top">
          <span className="galerie-sortie-badge">
            <GraduationCap size={15} aria-hidden="true" />
            Sortie pédagogique
          </span>
          <div className="galerie-sortie-hero-tools">
            {hasMultiple ? (
              <span className="galerie-sortie-counter" aria-live="polite">
                {activeIndex + 1} / {photoFiles.length}
              </span>
            ) : null}
            {hasMultiple ? (
              <button
                type="button"
                className="galerie-sortie-autoplay"
                onClick={() => setAutoplay((value) => !value)}
                aria-label={autoplay ? 'Mettre le diaporama en pause' : 'Reprendre le diaporama'}
              >
                {autoplay ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
              </button>
            ) : null}
          </div>
        </div>

        {hasMultiple ? (
          <>
            <button
              type="button"
              className="galerie-sortie-nav galerie-sortie-nav--prev"
              onClick={goPrev}
              aria-label="Photo précédente"
            >
              <ChevronLeft size={22} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="galerie-sortie-nav galerie-sortie-nav--next"
              onClick={goNext}
              aria-label="Photo suivante"
            >
              <ChevronRight size={22} aria-hidden="true" />
            </button>
          </>
        ) : null}

        <div className="galerie-sortie-hero-caption">
          <h1>{data.activityTitle}</h1>
          <p>
            <School size={16} aria-hidden="true" />
            <span>{data.establishmentName}</span>
          </p>
        </div>
      </section>

      {hasMultiple ? (
        <div className="galerie-sortie-thumbs" role="tablist" aria-label="Miniatures des photos">
          {photoFiles.map((file, index) => (
            <button
              key={file.id}
              type="button"
              role="tab"
              aria-selected={index === activeIndex}
              className={index === activeIndex ? 'is-active' : undefined}
              onClick={() => setActiveIndex(index)}
            >
              <img src={publicApiMediaUrl(file.downloadUrl)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      ) : null}

      <dl className="galerie-sortie-meta">
        <div>
          <dt>
            <Calendar size={18} aria-hidden="true" />
            <span>Publiée le</span>
          </dt>
          <dd>{formatDate(data.publishedAt)}</dd>
        </div>
        <div>
          <dt>
            <Calendar size={18} aria-hidden="true" />
            <span>Mise à jour</span>
          </dt>
          <dd>{formatDate(data.updatedAt)}</dd>
        </div>
        <div>
          <dt>
            <Calendar size={18} aria-hidden="true" />
            <span>Fiche créée le</span>
          </dt>
          <dd>{formatDate(data.createdAt)}</dd>
        </div>
        <div>
          <dt>
            <Calendar size={18} aria-hidden="true" />
            <span>Date de l’activité</span>
          </dt>
          <dd>Non fournie par l’API publique de la galerie</dd>
        </div>
        <div>
          <dt>
            <MapPin size={18} aria-hidden="true" />
            <span>Lieu</span>
          </dt>
          <dd>{outingLocation(data.activityTitle, data.description)}</dd>
        </div>
        <div>
          <dt>
            <Users size={18} aria-hidden="true" />
            <span>Participants</span>
          </dt>
          <dd>{participantsLabel(data.schoolLevel)}</dd>
        </div>
        <div>
          <dt>
            <Images size={18} aria-hidden="true" />
            <span>Photos</span>
          </dt>
          <dd>
            <span className="galerie-sortie-photo-count">
              {photoCount} photo{photoCount > 1 ? 's' : ''}
            </span>
            <span className="galerie-sortie-photo-label">Galerie officielle</span>
          </dd>
        </div>
      </dl>

      <div className="galerie-sortie-description">
        <span className="galerie-sortie-description-icon" aria-hidden="true">
          <BarChart3 className="galerie-sortie-icon-mobile" size={22} />
          <Leaf className="galerie-sortie-icon-desktop" size={22} />
        </span>
        <div className="galerie-sortie-description-copy">
          <h2 className="galerie-sortie-description-title">Une sortie pédagogique enrichissante</h2>
          <p>{descriptionText}</p>
        </div>
      </div>

      {data.incidentReported ? (
        <p className="galerie-sortie-incident">Un incident a été signalé pour cette sortie.</p>
      ) : null}

      <div className="galerie-sortie-actions">
        <ActionButton variant="secondary" onClick={() => void handleShare()}>
          <Share2 size={18} aria-hidden="true" />
          Partager
        </ActionButton>
        <ActionButton variant="secondary" onClick={handleDownload}>
          <Download size={18} aria-hidden="true" />
          Télécharger
        </ActionButton>
        <span className="galerie-sortie-see-all">
          <ActionButton variant="primary" onClick={revealFullGallery}>
            <Images size={18} aria-hidden="true" />
            Voir toutes les photos
          </ActionButton>
        </span>
      </div>

      {photoFiles.length > 0 ? (
        <section className="galerie-sortie-strip" aria-label="Galerie photos">
          <div className="galerie-sortie-strip-head">
            <h2>
              <Images size={18} aria-hidden="true" />
              Galerie photos
            </h2>
            <button type="button" onClick={revealFullGallery}>
              Voir toutes les photos
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
          <ul>
            {photoFiles.slice(0, 4).map((file, index) => (
              <li key={`strip-${file.id}`}>
                <button type="button" onClick={() => setActiveIndex(index)}>
                  <img
                    src={publicApiMediaUrl(file.downloadUrl)}
                    alt={file.caption || file.fileName || ''}
                    loading="lazy"
                  />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {showFullGallery ? (
        <section
          ref={fullGalleryRef}
          id="galerie-sortie-complet"
          className="galerie-sortie-full"
          aria-label="Galerie complète"
        >
          <h2>Toutes les photos</h2>
          <ul className="galerie-album-grid">
            {data.files.map((file) => (
              <li key={file.id}>
                <figure>
                  {file.mediaType === 'video' ? (
                    <video src={publicApiMediaUrl(file.downloadUrl)} controls preload="metadata" />
                  ) : (
                    <img
                      src={publicApiMediaUrl(file.downloadUrl)}
                      alt={file.caption || file.fileName}
                      loading="lazy"
                    />
                  )}
                  {file.caption ? <figcaption>{file.caption}</figcaption> : null}
                </figure>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="galerie-sortie-close">
        <p>
          L’éducation construit aujourd’hui
          <br />
          la Côte d’Ivoire de demain.
        </p>
        <span className="galerie-sortie-close-flag" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <PortalLink href={publicRoutes.galerieSorties} className="galerie-sortie-back">
          <ChevronLeft size={18} aria-hidden="true" />
          Retour aux galeries
        </PortalLink>
      </div>
    </article>
  );
}
