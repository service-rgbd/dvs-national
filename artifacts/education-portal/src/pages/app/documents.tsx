import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, ChevronRight, Download, FileText, FolderOpen, Image, Images, Search, ShieldCheck } from 'lucide-react';
import { Link, useLocation, useSearch } from 'wouter';

import { AppPage } from '@/components/app/AppPage';
import { ListPager, pageCountOf, pageSlice } from '@/components/app/ListPager';
import { ActivityReportDeposit } from '@/components/app/documents/ActivityReportDeposit';
import { OutingPhotoDeposit } from '@/components/app/media-publications/OutingPhotoDeposit';
import { AppProEmpty } from '@/components/app/pro/AppProEmpty';
import { AppProLoading } from '@/components/app/pro/AppProLoading';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import { appRoutes } from '@/content/routes';
import { liveQueryHookOptions } from '@/lib/query-sync';
import '@/styles/documents.css';
import '@/styles/media-publications.css';
import { formatFileSize } from '@/config/document-labels';
import { mediaFilterLabel, mediaStatusBadgeClass } from '@/config/media-publication-status-filters';
import { canCreateMediaPublication } from '@/config/media-publication-permissions';
import { canRegisterActivityOnPortal } from '@/config/simplified-outings';
import './documents-workspace.css';
import { useGetAppDashboard, useListAppDocuments, useListMediaPublications, type DocumentSummary, type MediaPublicationSummary } from '@workspace/api-client-react';

type FilesView = 'hub' | 'photos-avant' | 'photos-apres' | 'rapport';

const FILES_PAGES: {
  id: Exclude<FilesView, 'hub'>;
  label: string;
  compactLabel: string;
  hint: string;
  icon: typeof Image;
}[] = [
  { id: 'photos-avant', label: 'Photos avant', compactLabel: 'Avant', hint: 'Avant la sortie', icon: Image },
  { id: 'photos-apres', label: 'Photos après', compactLabel: 'Après', hint: 'Après la sortie', icon: Images },
  { id: 'rapport', label: 'Rapport d’activité', compactLabel: 'Rapports', hint: 'Compte rendu de sortie', icon: FileText },
];

function viewFromSection(section: string, activityFromUrl: string): FilesView {
  switch (section) {
    case 'photos-avant':
    case 'photos-before':
    case 'avant':
      return 'photos-avant';
    case 'sortie':
    case 'photos-apres':
    case 'photos-after':
    case 'apres':
      return 'photos-apres';
    case 'rapport':
    case 'rapport-activite':
    case 'rapports':
    case 'reports':
      return 'rapport';
    default:
      return activityFromUrl ? 'photos-avant' : 'hub';
  }
}

function sectionQuery(view: FilesView): string | null {
  if (view === 'photos-avant') return 'photos-avant';
  if (view === 'photos-apres') return 'photos-apres';
  if (view === 'rapport') return 'rapport';
  return null;
}

function sectionFromHash(hash: string): string | null {
  const key = hash.replace(/^#/, '');
  if (key === 'photos-avant' || key === 'photos-before' || key === 'avant') return 'photos-avant';
  if (key === 'sortie' || key === 'photos-apres' || key === 'photos-after' || key === 'apres') return 'photos-apres';
  if (key === 'rapport' || key === 'rapports' || key === 'reports') return 'rapport';
  if (key === 'bibliotheque') return '';
  return null;
}

function reportDownloadHref(path: string): string {
  const origin = import.meta.env.VITE_API_ORIGIN?.trim().replace(/\/+$/, '');
  return origin && path.startsWith('/api/') ? `${origin}${path}` : path;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('fr-FR', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

function FilesEmpty({ label, icon: Icon }: { label: string; icon: typeof Image }) {
  return (
    <div className="files-v2-empty" role="status">
      <Icon size={24} strokeWidth={1.5} aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

function AlbumFolder({
  empty, albums, isLoading, isError, onRetry,
}: {
  empty: string;
  albums: MediaPublicationSummary[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  if (isLoading) return <AppProLoading label="Chargement des photos…" inline />;
  if (isError) return (
    <AppProEmpty title="Dossiers photo indisponibles" description=""
      action={<button type="button" className="dash-chip-btn" onClick={onRetry}>Réessayer</button>} />
  );
  if (albums.length === 0) return <FilesEmpty label={empty} icon={Images} />;
  return (
    <ul className="files-v2-list" aria-label="Dossiers photo">
      {albums.map((album) => (
        <li key={album.id}>
          <Link href={appRoutes.mediaPublicationDetail(album.id)} className="files-v2-list-row">
            <span className="files-v2-row-icon" aria-hidden="true"><Images size={20} strokeWidth={1.7} /></span>
            <span className="files-v2-row-copy">
              <strong>{album.title}</strong>
              <small>{album.establishmentName}</small>
              <span className="files-v2-row-meta">
                <span>{album.fileCount.toLocaleString('fr-FR')} fichier{album.fileCount > 1 ? 's' : ''}</span>
                <span><CalendarDays size={13} aria-hidden="true" /> <time dateTime={album.createdAt}>{formatDate(album.createdAt)}</time></span>
              </span>
              <span className="files-v2-row-meta">
                <span className={`files-v2-status ${mediaStatusBadgeClass(album.status)}`}>{mediaFilterLabel(album.status)}</span>
                {album.albumPhase !== 'before' && album.albumPhase !== 'after' && <span>Phase non renseignée</span>}
              </span>
            </span>
            <ChevronRight size={17} className="files-v2-chevron" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ReportFolder({
  reports, isLoading, isError, onRetry, empty,
}: {
  reports: DocumentSummary[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  empty: string;
}) {
  if (isLoading) return <AppProLoading label="Chargement des rapports…" inline />;
  if (isError) return (
    <AppProEmpty title="Rapports indisponibles" description=""
      action={<button type="button" className="dash-chip-btn" onClick={onRetry}>Réessayer</button>} />
  );
  if (!reports.length) return <FilesEmpty label={empty} icon={FileText} />;
  return (
    <ul className="files-v2-list" aria-label="Rapports d’activité déposés">
      {reports.map((report) => (
        <li key={report.id}>
          <article className="files-v2-list-row">
            <span className="files-v2-row-icon" aria-hidden="true"><FileText size={20} strokeWidth={1.7} /></span>
            <div className="files-v2-row-copy">
              <strong>{report.title}</strong>
              <small>{report.fileName} · {formatFileSize(report.sizeBytes)}</small>
              <span className="files-v2-row-meta">
                <span><CalendarDays size={13} aria-hidden="true" /> <time dateTime={report.createdAt}>{formatDate(report.createdAt)}</time></span>
                <span className="files-v2-status">{report.isPublic ? 'Public' : 'Interne'}</span>
              </span>
            </div>
            <a className="files-v2-download" href={reportDownloadHref(report.downloadUrl)} download={report.fileName} aria-label={`Télécharger ${report.title}`}>
              <Download size={18} aria-hidden="true" /><span>Télécharger</span>
            </a>
          </article>
        </li>
      ))}
    </ul>
  );
}

export default function AppDocumentsPage() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const activityFromUrl = params.get('activity') ?? '';
  const section = params.get('section') ?? '';
  const view = viewFromSection(section, activityFromUrl);

  const appliedHash = useRef('');

  useEffect(() => {
    const hash = window.location.hash;
    if (!hash || appliedHash.current === hash) return;
    appliedHash.current = hash;
    if (hash === '#photos-sortie') {
      document.getElementById('photos-sortie')?.scrollIntoView({ block: 'start' });
      return;
    }
    const mapped = sectionFromHash(hash);
    if (mapped === null) return;
    const next = new URLSearchParams(window.location.search);
    if (mapped) next.set('section', mapped);
    else next.delete('section');
    const qs = next.toString();
    navigate(qs ? `${appRoutes.documents}?${qs}` : appRoutes.documents);
  }, [navigate]);

  const { data, isLoading, isError, refetch } = useListAppDocuments(
    { page: 1, pageSize: 50 },
    liveQueryHookOptions(),
  );
  const mediaQuery = useListMediaPublications({ page: 1, pageSize: 100 }, liveQueryHookOptions());
  const { data: dashboardData } = useGetAppDashboard(liveQueryHookOptions());
  const profile = dashboardData?.profile;
  const canDepositPhotos = Boolean(profile && canCreateMediaPublication(profile.primaryRoleCode) && canRegisterActivityOnPortal(profile.portalActivityAuthorized, [profile.primaryRoleCode]));

  const reports = useMemo(
    () => (data?.data ?? []).filter((item) => item.category === 'rapport'),
    [data?.data],
  );

  const albums = mediaQuery.data?.data ?? [];
  const beforeAlbums = albums.filter((item) => item.albumPhase === 'before');
  const afterAlbums = albums.filter((item) => item.albumPhase !== 'before');
  const partialDocuments = Boolean(data && data.pagination.total > data.data.length);
  const partialAlbums = Boolean(mediaQuery.data && mediaQuery.data.pagination.total > albums.length);
  const hasUnknownPhase = afterAlbums.some((album) => album.albumPhase !== 'after');
  const [docPage, setDocPage] = useState(1);
  const [albumPage, setAlbumPage] = useState(1);
  const [filter, setFilter] = useState('');
  useEffect(() => {
    setDocPage(1);
    setAlbumPage(1);
    setFilter('');
  }, [view]);
  const needle = filter.trim().toLocaleLowerCase('fr');
  const matches = (...values: (string | null | undefined)[]) => !needle || values.some((value) => value?.toLocaleLowerCase('fr').includes(needle));
  const filteredReports = reports.filter((report) => matches(report.title, report.fileName));
  const documentPages = pageCountOf(filteredReports.length);
  const safeDocPage = Math.min(docPage, documentPages);
  const pagedReports = pageSlice(filteredReports, safeDocPage);
  const albumSource = (view === 'photos-avant' ? beforeAlbums : afterAlbums).filter((album) => matches(album.title, album.activityTitle, album.establishmentName));
  const albumPages = pageCountOf(albumSource.length);
  const safeAlbumPage = Math.min(albumPage, albumPages);
  const pagedAlbums = pageSlice(albumSource, safeAlbumPage);

  function openView(nextView: FilesView) {
    const next = new URLSearchParams(search);
    const value = sectionQuery(nextView);
    if (value) next.set('section', value);
    else next.delete('section');
    if (nextView !== 'photos-avant' && nextView !== 'photos-apres') next.delete('activity');
    const qs = next.toString();
    navigate(qs ? `${appRoutes.documents}?${qs}` : appRoutes.documents);
  }

  const activePage = FILES_PAGES.find((item) => item.id === view);

  const currentCount = view === 'rapport' ? filteredReports.length : albumSource.length;
  const listLoading = view === 'rapport' ? isLoading : mediaQuery.isLoading;
  const listError = view === 'rapport' ? isError : mediaQuery.isError;
  const isPhotoView = view === 'photos-avant' || view === 'photos-apres';

  function renderHub() {
    return (
      <>
        <nav className="files-v2-hub" aria-label="Rubriques fichiers">
          {FILES_PAGES.map((item, index) => {
            const Icon = item.icon;
            const count = item.id === 'rapport' ? reports.length : item.id === 'photos-avant' ? beforeAlbums.length : afterAlbums.length;
            const available = item.id === 'rapport' ? !isLoading && !isError : !mediaQuery.isLoading && !mediaQuery.isError;
            return (
              <button key={item.id} type="button" className="files-v2-hub-card" onClick={() => openView(item.id)}>
                <span className="files-v2-card-top">
                  <span className="files-v2-card-mark" aria-hidden="true"><Icon size={29} strokeWidth={1.5} /></span>
                  <span className="files-v2-card-index" aria-hidden="true">0{index + 1}</span>
                </span>
                <span className="files-v2-card-copy">
                  <strong>{item.label}</strong>
                  <small>{item.hint}</small>
                </span>
                <span className="files-v2-card-foot">
                  <small title="Éléments chargés dans la liste">{available ? `${count.toLocaleString('fr-FR')} ${item.id === 'rapport' ? 'rapport' : 'dossier'}${count === 1 ? '' : 's'}` : '—'}</small>
                  <span><span className="files-v2-open-label">Ouvrir</span><ArrowRight size={15} aria-hidden="true" /></span>
                </span>
              </button>
            );
          })}
        </nav>
        {(partialDocuments || partialAlbums) && <p className="files-v2-limit">Compteurs sur les éléments chargés uniquement.</p>}
        <div className="files-v2-workflow">
          <ShieldCheck size={21} strokeWidth={1.7} aria-hidden="true" />
          <div><strong>Les photos restent dans le circuit de validation</strong><span>Dépôt → Analyse DREN → Validation DVS → Publication autorisée</span></div>
        </div>
        <details className="files-v2-mobile-workflow">
          <summary><ShieldCheck size={19} strokeWidth={1.7} aria-hidden="true" /><span>Circuit de validation des photos</span><ChevronRight size={17} aria-hidden="true" /></summary>
          <ol aria-label="Étapes de validation">
            <li>Dépôt</li><li>Analyse DREN</li><li>Validation DVS</li><li>Publication autorisée</li>
          </ol>
        </details>
      </>
    );
  }

  function renderFilesBody() {
    if (view === 'hub') return renderHub();

    return (
      <>
        <nav className="files-v2-tabs" aria-label="Rubriques fichiers">
          {FILES_PAGES.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.id} type="button" aria-current={view === item.id ? 'page' : undefined} aria-label={item.label} onClick={() => openView(item.id)}>
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" /> <span className="files-v2-tab-full">{item.label}</span><span className="files-v2-tab-compact">{item.compactLabel}</span>
              </button>
            );
          })}
        </nav>
        <div className="files-v2-workspace">
          {isPhotoView && canDepositPhotos ? (
            <div className="files-v2-deposit">
              <OutingPhotoDeposit
                key={view}
                initialActivityId={activityFromUrl}
                hideIntro
                phaseMode={view === 'photos-avant' ? 'before' : 'after'}
              />
              <p className="files-v2-note"><ShieldCheck size={15} aria-hidden="true" /> Dépôt soumis à validation avant publication.</p>
            </div>
          ) : view === 'rapport' ? (
            <div className="files-v2-deposit">
              <ActivityReportDeposit />
            </div>
          ) : null}
          <section className="files-v2-library" aria-labelledby="files-v2-library-title">
            <header className="files-v2-library-head">
              <div><h2 id="files-v2-library-title">{view === 'rapport' ? 'Rapports déposés' : 'Dossiers photo'}</h2>
              <p className="files-v2-library-count">{listLoading || listError ? 'Dans votre périmètre' : `${currentCount.toLocaleString('fr-FR')} élément${currentCount === 1 ? '' : 's'}${(view === 'rapport' ? partialDocuments : partialAlbums) ? ' · sur les éléments chargés uniquement' : ''}`}</p></div>
              <FolderOpen size={21} strokeWidth={1.6} aria-hidden="true" />
            </header>
            {view === 'photos-apres' && hasUnknownPhase && <p className="files-v2-limit">Les dossiers sans phase renseignée restent accessibles.</p>}
            <label className="files-v2-search">
              <Search size={17} aria-hidden="true" />
              <input type="search" value={filter} placeholder={view === 'rapport' ? 'Chercher un rapport' : 'Chercher un dossier'} aria-label={view === 'rapport' ? 'Filtrer les rapports chargés' : 'Filtrer les dossiers photo chargés'}
                onChange={(event) => { setFilter(event.target.value); setDocPage(1); setAlbumPage(1); }} />
            </label>
            {isPhotoView ? (
              <>
                <AlbumFolder
                  empty={filter.trim() ? 'Aucun dossier correspondant.' : 'Aucun dossier photo déposé.'}
                  albums={pagedAlbums}
                  isLoading={mediaQuery.isLoading}
                  isError={mediaQuery.isError}
                  onRetry={() => mediaQuery.refetch()}
                />
                <ListPager page={safeAlbumPage} pageCount={albumPages} onPage={setAlbumPage} />
              </>
            ) : (
              <>
                <ReportFolder
                  reports={pagedReports}
                  empty={filter.trim() ? 'Aucun rapport correspondant.' : 'Aucun rapport déposé.'}
                  isLoading={isLoading}
                  isError={isError}
                  onRetry={() => refetch()}
                />
                <ListPager page={safeDocPage} pageCount={documentPages} onPage={setDocPage} />
              </>
            )}
          </section>
        </div>
      </>
    );
  }

  return (
    <AppPage title="Fichiers scolaires" className="ref-page ref-page--documents" hideHeading>
      <AppProPageShell>
        <div className="files-v2">
          {view !== 'hub' && (
            <button type="button" className="files-v2-back" onClick={() => openView('hub')}>
              <ArrowLeft size={17} aria-hidden="true" /> Tous les fichiers
            </button>
          )}
          <header className="files-v2-head">
            <span className="files-v2-head-icon" aria-hidden="true">{activePage ? <activePage.icon size={27} strokeWidth={1.6} /> : <FolderOpen size={27} strokeWidth={1.6} />}</span>
            <div>
              <h1>{activePage?.label || 'Fichiers scolaires'}</h1>
              <p>{view === 'hub' ? 'Photos et rapports liés aux activités.' : activePage?.hint}</p>
            </div>
            {view === 'hub' && profile?.scopeLabel && (
              <span className="files-v2-scope"><CheckCircle2 size={15} aria-hidden="true" />{profile.scopeLabel}</span>
            )}
          </header>
          {renderFilesBody()}
        </div>
      </AppProPageShell>
    </AppPage>
  );
}
