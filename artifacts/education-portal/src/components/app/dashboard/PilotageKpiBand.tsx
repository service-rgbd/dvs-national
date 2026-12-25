import type { ReactNode } from 'react';
import { Link } from 'wouter';
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FileEdit,
  FileText,
  FolderOpen,
  Inbox,
  Send,
} from 'lucide-react';

import { portalIcons } from '@/config/portal-icons';

export type PilotageKpiItem = {
  id: string;
  label: string;
  value: string | number;
  hint?: string;
  icon: 'draft' | 'circuit' | 'approved' | 'activities' | 'inbox' | 'forward' | 'buildings' | 'review' | 'files';
  href?: string;
  tone?: 'default' | 'urgent';
  trend?: {
    direction: 'up' | 'down' | 'neutral';
    label: string;
  };
};

const ICONS: Record<PilotageKpiItem['icon'], ReactNode> = {
  draft: <FileEdit size={22} strokeWidth={2} />,
  circuit: <FolderOpen size={22} strokeWidth={2} />,
  approved: <CheckCircle2 size={22} strokeWidth={2} />,
  activities: <CalendarDays size={22} strokeWidth={2} />,
  inbox: <Inbox size={22} strokeWidth={2} />,
  forward: <Send size={22} strokeWidth={2} />,
  buildings: <Building2 size={22} strokeWidth={2} />,
  review: <ClipboardList size={22} strokeWidth={2} />,
  files: <FileText size={22} strokeWidth={2} />,
};

function bandArtwork(item: PilotageKpiItem): { src: string; withGlyph: boolean } | null {
  const label = item.label.toLocaleLowerCase('fr-FR');
  if (item.id === 'instruct' || label.includes('instruire')) {
    return { src: portalIcons.dossierAInstruire, withGlyph: false };
  }
  if (
    item.id === 'forward' ||
    item.icon === 'forward' ||
    label.includes('transmis') ||
    label.includes('transmission')
  ) {
    return { src: portalIcons.dossierTransmis, withGlyph: false };
  }
  if (label.includes('trancher') || label.includes('tranché')) {
    return { src: portalIcons.messaging, withGlyph: false };
  }
  if (item.icon === 'buildings' || label.includes('établissement')) {
    return { src: portalIcons.establishment, withGlyph: false };
  }
  if (item.icon === 'activities' || label.includes('activité')) {
    return { src: portalIcons.registeredActivity, withGlyph: false };
  }
  if (item.label === 'Analyse DREN' || label.includes('analyse dren') || label.includes('statist')) {
    return { src: portalIcons.drenAnalysis, withGlyph: false };
  }
  if (item.label === 'En analyse' || item.icon === 'review') {
    return { src: portalIcons.drenAnalysis, withGlyph: false };
  }
  if (label.includes('galerie') || label.includes('photo')) {
    return { src: portalIcons.photosGallery, withGlyph: false };
  }
  if (label.includes('message') || label.includes('messagerie') || label.includes('échange')) {
    return { src: portalIcons.messaging, withGlyph: false };
  }
  return null;
}

function badgeLabel(value: string | number): string {
  if (typeof value === 'number') {
    if (value > 99) return '99+';
    return value.toLocaleString('fr-FR');
  }
  const trimmed = value.trim();
  return trimmed.length > 6 ? `${trimmed.slice(0, 5)}…` : trimmed;
}

type PilotageKpiBandProps = {
  items: PilotageKpiItem[];
  variant?: 'default' | 'tiles';
};

function KpiCell({ item, variant }: { item: PilotageKpiItem; variant: 'default' | 'tiles' }) {
  const className = [
    'gov-kpi-card',
    `gov-kpi-card--${item.icon}`,
    variant === 'tiles' ? 'gov-kpi-card--tile' : '',
    item.tone === 'urgent' ? 'gov-kpi-card--urgent' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const artwork = bandArtwork(item);
  const badge = badgeLabel(item.value);
  const hint = item.hint ? <span className="gov-kpi-sr-hint">{item.hint}</span> : null;

  const body =
    variant === 'tiles' ? (
      <>
        <div className="gov-kpi-tile">
          <span
            className={
              artwork
                ? `gov-kpi-icon-wrap gov-kpi-icon gov-kpi-icon--mark${artwork.withGlyph ? ' gov-kpi-icon--dual' : ''}`
                : 'gov-kpi-icon-wrap gov-kpi-icon gov-kpi-icon--glyph'
            }
            aria-hidden="true"
          >
            {artwork ? <img src={artwork.src} alt="" width={44} height={44} /> : ICONS[item.icon]}
            <span className="gov-kpi-badge">{badge}</span>
          </span>
          <span className="gov-kpi-tile-label">{item.label}</span>
        </div>
        {hint}
      </>
    ) : (
      <>
        <div className="gov-kpi-head">
          <p className="gov-kpi-label">{item.label}</p>
          <span
            className={
              artwork
                ? `gov-kpi-icon gov-kpi-icon--mark${artwork.withGlyph ? ' gov-kpi-icon--dual' : ''}`
                : 'gov-kpi-icon gov-kpi-icon--glyph'
            }
            aria-hidden="true"
          >
            {artwork ? <img src={artwork.src} alt="" width={48} height={48} /> : null}
            {!artwork || artwork.withGlyph ? ICONS[item.icon] : null}
          </span>
        </div>
        <p className="gov-kpi-value">
          {typeof item.value === 'number' ? item.value.toLocaleString('fr-FR') : item.value}
        </p>
        {item.trend || item.hint ? (
          <div className="gov-kpi-meta">
            {item.trend ? (
              <span className={`gov-kpi-trend gov-kpi-trend--${item.trend.direction}`}>{item.trend.label}</span>
            ) : null}
            {item.hint ? <span className="gov-kpi-hint">{item.hint}</span> : null}
          </div>
        ) : null}
      </>
    );

  const ariaLabel = `${item.label} : ${typeof item.value === 'number' ? item.value.toLocaleString('fr-FR') : item.value}`;

  if (item.href) {
    return (
      <Link href={item.href} className={className} aria-label={variant === 'tiles' ? ariaLabel : undefined}>
        {body}
      </Link>
    );
  }

  return (
    <article className={className} aria-label={variant === 'tiles' ? ariaLabel : undefined}>
      {body}
    </article>
  );
}

export function PilotageKpiBand({ items, variant = 'tiles' }: PilotageKpiBandProps) {
  return (
    <section
      className={`gov-kpi-grid${variant === 'tiles' ? ' gov-kpi-grid--tiles' : ''}`}
      aria-label="Indicateurs clés"
    >
      {items.map((item) => (
        <KpiCell key={item.id} item={item} variant={variant} />
      ))}
    </section>
  );
}
