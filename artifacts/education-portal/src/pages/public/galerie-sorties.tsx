import { PublicRubricMark } from '@/components/public/PublicRubricMark';
import '@/styles/institutional-public.css';
import { useEffect, useId, useMemo, useState, type ComponentType } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Building2,
  CalendarDays,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Factory,
  FerrisWheel,
  ImageIcon,
  Landmark,
  Leaf,
  MapPin,
  Palette,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Trophy,
  Video,
} from 'lucide-react';
import { Link } from 'wouter';

import { PortalLink } from '@/components/portal/PortalLink';
import { PublicPage } from '@/components/portal/PublicPage';
import { PageHero } from '@/components/public/PageHero';
import { ACTIVITY_RUBRICS, activityIncludesRubric } from '@/config/activity-rubrics';
import { publicPageContent } from '@/content/pages';
import { publicRoutes } from '@/content/routes';
import { publicApiMediaUrl } from '@/lib/public-api-media-url';
import { useListPublicMediaPublications, type MediaPublicationSummary } from '@workspace/api-client-react';

const PAGE_SIZE = 6;

const RUBRIC_ICONS: Record<string, ComponentType<{ size?: number; 'aria-hidden'?: boolean }>> = {
  'Nature et Science': Leaf,
  'Histoire et Culture': Landmark,
  'Économie et métiers': Briefcase,
  'Art et Créativité': Palette,
  'Sport et Loisirs': Trophy,
  "Parc d'attraction et centre aéré": FerrisWheel,
  'Institutions et citoyenneté': Scale,
  'Entreprise et Industries': Factory,
};

const SCHOOL_LEVELS = [
  { value: '', label: 'Tous les niveaux' },
  { value: 'primaire', label: 'Primaire' },
  { value: 'secondaire', label: 'Secondaire' },
  { value: 'mixte', label: 'Primaire et secondaire' },
] as const;

type SchoolFilter = '' | 'primaire' | 'secondaire' | 'mixte';
type SortOrder = 'recent' | 'oldest';

type GalleryCard = {
  id: string;
  href: string;
  title: string;
  description: string;
  location: string;
  publishedAt: string;
  updatedAt: string;
  activityType: string;
  schoolLevel: string;
  imageSrc?: string;
  imageAlt: string;
  mediaKind: 'photo' | 'video' | 'none';
  photoCount: number;
  incident: boolean;
};

function normalize(value: string) {
  return value
    .toLocaleLowerCase('fr')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

function asIso(value: string | Date | null | undefined) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString();
}

function formatMonthYear(value: string) {
  if (!value) return 'Date à confirmer';
  const label = new Date(value).toLocaleDateString('fr-FR', {
    month: 'long',
    year: 'numeric',
  });
  return label.charAt(0).toLocaleUpperCase('fr-FR') + label.slice(1);
}

function cityOf(location: string) {
  const head = location.split(',')[0]?.trim();
  return head || location;
}

function photoLabel(count: number) {
  if (count <= 1) return '1 photo';
  return `${count} photos`;
}

function matchesLevel(level: string, filter: SchoolFilter) {
  if (!filter) return true;
  if (filter === 'primaire') return level === 'primaire' || level === 'mixte';
  if (filter === 'secondaire') return level === 'secondaire' || level === 'mixte';
  return level === 'mixte';
}

function fromPublication(item: MediaPublicationSummary): GalleryCard {
  const previewUrl = item.coverDownloadUrl ? publicApiMediaUrl(item.coverDownloadUrl) : undefined;
  const place = item.establishmentName.split(/\s*\/\s*/).pop()?.trim() || item.establishmentName;
  return {
    id: item.id,
    href: publicRoutes.galerieSortieDetail(item.id),
    title: item.title,
    description: item.description?.trim() || item.activityTitle,
    location: cityOf(place),
    publishedAt: asIso(item.publishedAt),
    updatedAt: asIso(item.updatedAt),
    activityType: item.activityType,
    schoolLevel: item.schoolLevel ?? '',
    imageSrc: previewUrl || undefined,
    imageAlt: item.title,
    mediaKind: item.coverMediaType === 'video' ? 'video' : previewUrl ? 'photo' : 'none',
    photoCount: item.fileCount ?? 0,
    incident: item.incidentReported,
  };
}

export default function GalerieSortiesPage() {
  const content = publicPageContent.galerieSorties;
  const searchId = useId();
  const typeId = useId();
  const levelId = useId();
  const sortId = useId();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activityType, setActivityType] = useState('');
  const [schoolLevel, setSchoolLevel] = useState<SchoolFilter>('');
  const [sort, setSort] = useState<SortOrder>('recent');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const filterKey = `${debouncedQuery}|${activityType}|${schoolLevel}|${sort}`;
  const [seenKey, setSeenKey] = useState(filterKey);
  if (seenKey !== filterKey) {
    setSeenKey(filterKey);
    setPage(1);
  }

  const { data, isLoading, isError, refetch } = useListPublicMediaPublications({
    page: 1,
    pageSize: 48,
    activityType: activityType || undefined,
    schoolLevel: schoolLevel || undefined,
    search: debouncedQuery || undefined,
  });

  const cards = useMemo(() => {
    const needle = normalize(query.trim());
    const matches = (card: GalleryCard) => {
      if (activityType && !activityIncludesRubric(card.activityType, activityType) && card.activityType !== activityType) {
        return false;
      }
      if (!matchesLevel(card.schoolLevel, schoolLevel)) return false;
      if (!needle) return true;
      const haystack = normalize(`${card.title} ${card.description} ${card.location} ${card.activityType}`);
      return haystack.includes(needle);
    };

    const merged = (data?.data ?? []).map(fromPublication).filter(matches);
    merged.sort((a, b) => {
      const left = new Date(a.publishedAt).getTime();
      const right = new Date(b.publishedAt).getTime();
      return sort === 'recent' ? right - left : left - right;
    });
    return merged;
  }, [activityType, data?.data, query, schoolLevel, sort]);

  const pageCount = Math.max(1, Math.ceil(cards.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleCards = cards.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const hasActiveFilters = query !== '' || activityType !== '' || schoolLevel !== '';

  const clearFilters = () => {
    setQuery('');
    setDebouncedQuery('');
    setActivityType('');
    setSchoolLevel('');
    setSort('recent');
  };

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
      <div className="ps-page galerie-page pnigvs-editorial">
        <PageHero
          titleId="galerie-hero-title"
          titleIcon={<PublicRubricMark kind="gallery"/>}
          eyebrow="Vie scolaire · Côte d'Ivoire"
          title={content.title}
          description={content.intro}
        />

        <div className="activites-editorial-band" role="note">
          <div className="container activites-editorial-band__inner">
            <ShieldCheck size={22} aria-hidden="true" />
            <p>Seules les sorties validées par la DVS et rendues publiques sont affichées.</p>
          </div>
        </div>

        <nav className="activites-related-links" aria-label="Navigation vie scolaire">
          <PortalLink href={publicRoutes.activites} className="activites-related-link">
            Activités scolaires autorisées
          </PortalLink>
          <PortalLink href={publicRoutes.etablissements} className="activites-related-link">
            Annuaire des établissements
          </PortalLink>
          <PortalLink href={publicRoutes.statistiques} className="activites-related-link">
            Observatoire de la vie scolaire
          </PortalLink>
        </nav>

        <section className="ps-section galerie-page-section" aria-labelledby="galerie-filters-heading">
          <div className="activites-register-heading">
            <h2 id="galerie-filters-heading">Sorties publiées</h2>
            {hasActiveFilters ? (
              <button type="button" className="activites-reset" onClick={clearFilters}>
                Effacer les filtres
              </button>
            ) : null}
          </div>

          <div className="galerie-toolbar">
            <div className="galerie-toolbar-search">
              <label htmlFor={searchId}>Rechercher</label>
              <form className="activites-search-field" role="search" onSubmit={(event) => event.preventDefault()}>
                <Search size={19} aria-hidden="true" />
                <input
                  id={searchId}
                  type="search"
                  value={query}
                  placeholder="Titre, lieu ou type de sortie"
                  autoComplete="off"
                  onChange={(event) => setQuery(event.target.value)}
                />
              </form>
            </div>
            <div className="galerie-toolbar-field">
              <label htmlFor={typeId}>Type de sortie</label>
              <div className="activites-select-field">
                <select
                  id={typeId}
                  value={activityType}
                  onChange={(event) => setActivityType(event.target.value)}
                >
                  <option value="">Toutes les catégories</option>
                  {ACTIVITY_RUBRICS.map((rubric) => (
                    <option key={rubric} value={rubric}>
                      {rubric}
                    </option>
                  ))}
                </select>
                <ChevronDown size={18} aria-hidden="true" />
              </div>
            </div>
            <div className="galerie-toolbar-field">
              <label htmlFor={levelId}>Niveau scolaire</label>
              <div className="activites-select-field">
                <select
                  id={levelId}
                  value={schoolLevel}
                  onChange={(event) => setSchoolLevel(event.target.value as SchoolFilter)}
                >
                  {SCHOOL_LEVELS.map((option) => (
                    <option key={option.label} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={18} aria-hidden="true" />
              </div>
            </div>
            <div className="galerie-toolbar-field">
              <label htmlFor={sortId}>Classer</label>
              <div className="activites-select-field">
                <select
                  id={sortId}
                  value={sort}
                  onChange={(event) => setSort(event.target.value as SortOrder)}
                >
                  <option value="recent">Plus récent</option>
                  <option value="oldest">Plus ancien</option>
                </select>
                <ChevronDown size={18} aria-hidden="true" />
              </div>
            </div>
          </div>

          <div className="activites-results-summary">
            <p className="activites-results-count" role="status">
              {isLoading
                ? 'Chargement des sorties…'
                : `${cards.length.toLocaleString('fr-FR')} résultat${cards.length > 1 ? 's' : ''} trouvé${cards.length > 1 ? 's' : ''}`}
            </p>
          </div>

          {isError ? (
            <div className="galerie-state galerie-state--panel activites-state" role="alert">
              <p>
                <AlertTriangle size={16} aria-hidden="true" />
                Les publications des établissements ne sont pas disponibles pour le moment.
              </p>
              <button type="button" className="outline-btn portal-hover" onClick={() => refetch()}>
                <RefreshCw size={14} aria-hidden="true" /> Réessayer
              </button>
            </div>
          ) : null}

          {isLoading ? (
            <ul className="galerie-grid" aria-hidden="true">
              {Array.from({ length: 3 }).map((_, index) => (
                <li key={index}>
                  <article className="home-feed-card home-feed-card--media gs-card gs-card--skeleton">
                    <div className="gs-card-fallback" />
                    <div className="home-feed-card__body">
                      <h3>Chargement</h3>
                      <p>Préparation de la galerie.</p>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          ) : null}

          {!isLoading && visibleCards.length === 0 ? (
            <div className="galerie-state galerie-state--panel galerie-state--empty activites-state" role="status">
              <ImageIcon size={22} aria-hidden="true" />
              <p>Aucune sortie ne correspond à votre recherche.</p>
              {hasActiveFilters ? (
                <button type="button" className="outline-btn portal-hover" onClick={clearFilters}>
                  Effacer les filtres
                </button>
              ) : null}
            </div>
          ) : null}

          {!isLoading && visibleCards.length > 0 ? (
            <ul className="galerie-grid">
              {visibleCards.map((card) => {
                const BadgeIcon = RUBRIC_ICONS[card.activityType] ?? Building2;
                return (
                  <li key={card.id}>
                    <Link href={card.href} className="home-feed-card home-feed-card--media portal-hover gs-card">
                      <span className="gs-card-visual">
                        {card.mediaKind === 'photo' && card.imageSrc ? (
                          <img
                            className="home-feed-card__cover"
                            src={card.imageSrc}
                            alt={card.imageAlt}
                            loading="lazy"
                            decoding="async"
                          />
                        ) : card.mediaKind === 'video' && card.imageSrc ? (
                          <video
                            className="home-feed-card__cover"
                            src={card.imageSrc}
                            muted
                            playsInline
                            preload="metadata"
                          />
                        ) : (
                          <span className="gs-card-fallback" aria-hidden="true">
                            {card.mediaKind === 'video' ? <Video size={28} /> : <ImageIcon size={28} />}
                          </span>
                        )}
                        <span className="gs-card-badge">
                          <BadgeIcon size={13} aria-hidden />
                          {card.activityType}
                        </span>
                      </span>
                      <span className="home-feed-card__body">
                        <h3>{card.title}</h3>
                        <span className="gs-card-meta">
                          <span>
                            <CalendarDays size={14} aria-hidden="true" />
                            <time dateTime={card.publishedAt || undefined}>
                              Publiée : {card.publishedAt ? formatMonthYear(card.publishedAt) : 'date non renseignée'}
                            </time>
                          </span>
                          <span className="gs-card-dot" aria-hidden="true" />
                          <span>
                            <MapPin size={14} aria-hidden="true" />
                            {card.location}
                          </span>
                        </span>
                        <p>{card.description}</p>
                        {card.incident ? (
                          <p className="gs-card-alert">
                            <AlertTriangle size={13} aria-hidden="true" /> Incident signalé
                          </p>
                        ) : null}
                        <span className="gs-card-foot">
                          <span className="gs-card-cta">
                            Voir les détails <ArrowRight size={16} aria-hidden="true" />
                          </span>
                          <span className="gs-count">
                            <Camera size={14} aria-hidden="true" />
                            {photoLabel(card.photoCount)}
                          </span>
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}

          {!isLoading && pageCount > 1 ? (
            <nav className="gs-pager" aria-label="Pagination des sorties">
              <button
                type="button"
                aria-label="Page précédente"
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              {Array.from({ length: pageCount }, (_, index) => {
                const number = index + 1;
                return (
                  <button
                    key={number}
                    type="button"
                    className={number === currentPage ? 'is-active' : undefined}
                    aria-current={number === currentPage ? 'page' : undefined}
                    onClick={() => setPage(number)}
                  >
                    {number}
                  </button>
                );
              })}
              <button
                type="button"
                aria-label="Page suivante"
                disabled={currentPage === pageCount}
                onClick={() => setPage(currentPage + 1)}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </nav>
          ) : null}
        </section>
      </div>
    </PublicPage>
  );
}
