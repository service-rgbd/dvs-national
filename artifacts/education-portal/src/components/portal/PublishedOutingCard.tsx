import { Link } from 'wouter';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Camera,
  ChevronRight,
  ImageIcon,
  MapPin,
  School,
  Video,
} from 'lucide-react';
import type { MediaPublicationSummary } from '@workspace/api-client-react';

import { Skeleton } from '@/components/ui/skeleton';
import { publicRoutes } from '@/content/routes';
import { publicApiMediaUrl } from '@/lib/public-api-media-url';

const SCHOOL_LEVEL_LABELS: Record<string, string> = {
  primaire: 'Primaire',
  secondaire: 'Secondaire',
  mixte: 'Primaire & secondaire',
};

const ACTIVITY_TYPE_EYEBROWS: Record<string, string> = {
  'Sorties pédagogiques': 'Sortie pédagogique',
};

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatFileCount(count: number): string {
  if (count <= 1) return '1 fichier';
  return `${count} fichiers`;
}

function formatPhotoCount(count: number): string {
  if (count <= 0) return '0 photo';
  if (count === 1) return '1 photo';
  return `${count} photos`;
}

function activityTypeEyebrow(activityType: string): string {
  const label = ACTIVITY_TYPE_EYEBROWS[activityType] ?? activityType;
  return label.toUpperCase();
}

function splitEstablishmentLabel(name: string): { establishment: string; locality?: string } {
  const parts = name.split(/\s*\/\s*/);
  if (parts.length >= 2) {
    return {
      establishment: parts.slice(0, -1).join(' / ').trim(),
      locality: parts[parts.length - 1]?.trim(),
    };
  }
  return { establishment: name };
}

function mediaFormatLabel(coverMediaType: MediaPublicationSummary['coverMediaType']): string {
  return coverMediaType === 'video' ? 'Vidéos' : 'Photos';
}

type PublishedOutingCardSkeletonProps = {
  className?: string;
  variant?: 'grid' | 'list' | 'home';
};

export function PublishedOutingCardSkeleton({
  className,
  variant = 'grid',
}: PublishedOutingCardSkeletonProps) {
  const cardClassName = [
    'galerie-card',
    'galerie-card--skeleton',
    variant === 'list' ? 'galerie-card--list' : undefined,
    variant === 'home' ? 'galerie-card--home' : undefined,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (variant === 'home') {
    return (
      <div className={cardClassName} aria-hidden="true">
        <Skeleton className="galerie-home-card-media" />
        <div className="galerie-home-card-body">
          <Skeleton className="galerie-card-skeleton-line galerie-card-skeleton-line--short" />
          <Skeleton className="galerie-card-skeleton-line" />
          <Skeleton className="galerie-card-skeleton-line galerie-card-skeleton-line--muted" />
        </div>
      </div>
    );
  }

  if (variant === 'list') {
    return (
      <div className={cardClassName} aria-hidden="true">
        <Skeleton className="galerie-list-card-media" />
        <div className="galerie-list-card-body">
          <Skeleton className="galerie-card-skeleton-line galerie-card-skeleton-line--short" />
          <Skeleton className="galerie-card-skeleton-line" />
          <Skeleton className="galerie-card-skeleton-line galerie-card-skeleton-line--muted" />
          <div className="galerie-list-card-pills">
            <Skeleton className="galerie-card-skeleton-pill" />
            <Skeleton className="galerie-card-skeleton-pill" />
            <Skeleton className="galerie-card-skeleton-pill" />
          </div>
        </div>
        <div className="galerie-list-card-aside">
          <Skeleton className="galerie-card-skeleton-pill galerie-card-skeleton-pill--wide" />
          <Skeleton className="galerie-card-skeleton-arrow" />
        </div>
      </div>
    );
  }

  return (
    <div className={cardClassName} aria-hidden="true">
      <Skeleton className="galerie-card-skeleton-media" />
      <div className="galerie-card-body">
        <Skeleton className="galerie-card-skeleton-line galerie-card-skeleton-line--short" />
        <Skeleton className="galerie-card-skeleton-line" />
        <Skeleton className="galerie-card-skeleton-line galerie-card-skeleton-line--muted" />
      </div>
    </div>
  );
}

type PublishedOutingCardProps = {
  item: MediaPublicationSummary;
  className?: string;
  testId?: string;
  href?: string;
  variant?: 'grid' | 'list' | 'home';
};

export function PublishedOutingCard({
  item,
  className,
  testId,
  href,
  variant = 'grid',
}: PublishedOutingCardProps) {
  const previewUrl = item.coverDownloadUrl
    ? publicApiMediaUrl(item.coverDownloadUrl)
    : undefined;
  const cardHref = href ?? publicRoutes.galerieSortieDetail(item.id);
  const cardClassName = [
    'galerie-card',
    'portal-hover',
    variant === 'list' ? 'galerie-card--list' : undefined,
    variant === 'home' ? 'galerie-card--home' : undefined,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const fileCount = item.fileCount ?? 0;
  const displayDate = item.publishedAt ?? item.approvedAt ?? item.createdAt;
  const { establishment, locality } = splitEstablishmentLabel(item.establishmentName);

  if (variant === 'home') {
    return (
      <Link href={cardHref} className={cardClassName} data-testid={testId}>
        <div className="galerie-home-card-media">
          {previewUrl && item.coverMediaType === 'photo' ? (
            <img src={previewUrl} alt="" loading="lazy" decoding="async" />
          ) : previewUrl && item.coverMediaType === 'video' ? (
            <video src={previewUrl} preload="metadata" muted playsInline />
          ) : (
            <div className="galerie-card-placeholder" aria-hidden="true">
              {item.coverMediaType === 'video' ? <Video size={28} /> : <ImageIcon size={28} />}
            </div>
          )}
          {fileCount > 0 ? (
            <span className="galerie-home-card-count">
              <Camera size={13} aria-hidden="true" />
              {fileCount} média{fileCount!==1?"s":""}
            </span>
          ) : null}
        </div>
        <div className="galerie-home-card-body">
          <p className="galerie-home-card-eyebrow">{activityTypeEyebrow(item.activityType)}</p>
          <h3 className="galerie-home-card-title">{item.title}</h3>
          <dl className="galerie-home-card-facts">
            {displayDate ? (
              <div>
                <dt>Publication</dt>
                <dd>
                  <time dateTime={item.publishedAt || undefined}>{item.publishedAt?formatDate(item.publishedAt):"Date non renseignée"}</time>
                </dd>
              </div>
            ) : null}
            <div>
              <dt>Établissement</dt>
              <dd>{locality ? `${establishment} · ${locality}` : establishment}</dd>
            </div>
            <div>
              <dt>Médias</dt>
              <dd>{fileCount}</dd>
            </div>
          </dl>
          {item.incidentReported ? (
            <p className="galerie-home-card-alert">
              <AlertTriangle size={12} aria-hidden="true" /> Incident signalé
            </p>
          ) : null}
        </div>
        <ChevronRight className="galerie-home-card-chevron" size={20} aria-hidden="true" />
      </Link>
    );
  }

  if (variant === 'list') {
    return (
      <Link href={cardHref} className={cardClassName} data-testid={testId}>
        <div className="galerie-list-card-media">
          {previewUrl && item.coverMediaType === 'photo' ? (
            <img src={previewUrl} alt="" loading="lazy" />
          ) : previewUrl && item.coverMediaType === 'video' ? (
            <video src={previewUrl} preload="metadata" muted playsInline />
          ) : (
            <div className="galerie-card-placeholder" aria-hidden="true">
              {item.coverMediaType === 'video' ? <Video size={32} /> : <ImageIcon size={32} />}
            </div>
          )}
        </div>
        <div className="galerie-list-card-body">
          <p className="galerie-list-card-eyebrow">{activityTypeEyebrow(item.activityType)}</p>
          <h3 className="galerie-list-card-title">{item.title}</h3>
          <ul className="galerie-list-card-meta">
            {displayDate ? (
              <li>
                <CalendarDays size={14} aria-hidden="true" />
                <time dateTime={displayDate}>{formatDate(displayDate)}</time>
              </li>
            ) : null}
            <li>
              <School size={14} aria-hidden="true" />
              <span>{establishment}</span>
            </li>
            {locality ? (
              <li>
                <MapPin size={14} aria-hidden="true" />
                <span>{locality}</span>
              </li>
            ) : null}
          </ul>
          {item.description ? (
            <p className="galerie-list-card-desc">{item.description}</p>
          ) : null}
          <div className="galerie-list-card-pills">
            {item.schoolLevel ? (
              <span className="galerie-list-pill galerie-list-pill--level">
                {SCHOOL_LEVEL_LABELS[item.schoolLevel] ?? item.schoolLevel}
              </span>
            ) : null}
            <span className="galerie-list-pill">{mediaFormatLabel(item.coverMediaType)}</span>
            {item.status === 'published' ? (
              <span className="galerie-list-pill galerie-list-pill--status">Publiée</span>
            ) : null}
            {item.incidentReported ? (
              <span className="galerie-list-pill galerie-list-pill--alert">
                <AlertTriangle size={12} aria-hidden="true" /> Incident signalé
              </span>
            ) : null}
          </div>
          <span className="galerie-list-card-cta">
            Voir les photos <ArrowRight size={16} aria-hidden="true" />
          </span>
        </div>
        <div className="galerie-list-card-aside">
          <span className="galerie-list-photo-count">
            <Camera size={15} aria-hidden="true" />
            {formatPhotoCount(fileCount)}
          </span>
          <span className="galerie-list-card-arrow" aria-hidden="true">
            <ArrowRight size={20} />
          </span>
        </div>
      </Link>
    );
  }

  return (
    <Link href={cardHref} className={cardClassName} data-testid={testId}>
      <div className="galerie-card-media">
        {previewUrl && item.coverMediaType === 'photo' ? (
          <img src={previewUrl} alt={item.title} loading="lazy" />
        ) : previewUrl && item.coverMediaType === 'video' ? (
          <video src={previewUrl} controls preload="metadata" />
        ) : (
          <div className="galerie-card-placeholder" aria-hidden="true">
            {item.coverMediaType === 'video' ? <Video size={32} /> : <ImageIcon size={32} />}
          </div>
        )}
        {fileCount > 0 ? (
          <span className="galerie-card-count">
            <Camera size={13} aria-hidden="true" />
            {formatFileCount(fileCount)}
          </span>
        ) : null}
      </div>
      <div className="galerie-card-body">
        <div className="galerie-card-tags">
          <span className="galerie-tag">{item.activityType}</span>
          {item.schoolLevel ? (
            <span className="galerie-tag">{SCHOOL_LEVEL_LABELS[item.schoolLevel]}</span>
          ) : null}
          {item.incidentReported ? (
            <span className="galerie-tag galerie-tag--alert">
              <AlertTriangle size={12} aria-hidden="true" /> Incident signalé
            </span>
          ) : null}
        </div>
        <h3>{item.title}</h3>
        <p className="galerie-card-establishment">{item.establishmentName}</p>
        <p className="galerie-card-activity">{item.activityTitle}</p>
        {item.publishedAt ? (
          <time className="galerie-card-date" dateTime={item.publishedAt}>
            {formatDate(item.publishedAt)}
          </time>
        ) : null}
      </div>
    </Link>
  );
}
