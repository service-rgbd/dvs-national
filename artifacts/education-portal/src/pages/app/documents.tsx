import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FileText, Image, Images } from 'lucide-react';
import { Link, useLocation, useSearch } from 'wouter';

import { AppPage } from '@/components/app/AppPage';
import { ListPager, pageCountOf, pageSlice } from '@/components/app/ListPager';
import { ModuleSectionNav } from '@/components/app/ModuleSectionNav';
import { ActivityReportDeposit } from '@/components/app/documents/ActivityReportDeposit';
import { OutingPhotoDeposit } from '@/components/app/media-publications/OutingPhotoDeposit';
import { DocumentList } from '@/components/app/DocumentList';
import { AppProEmpty } from '@/components/app/pro/AppProEmpty';
import { AppProLoading } from '@/components/app/pro/AppProLoading';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import { DashSurface } from '@/components/dash/DashSurface';
import { appRoutes } from '@/content/routes';
import { useIsCompactNav } from '@/hooks/use-mobile';
import { liveQueryHookOptions } from '@/lib/query-sync';
import '@/styles/documents.css';
import '@/styles/media-publications.css';
import '@/styles/module-rail.css';
import { useListAppDocuments, useListMediaPublications, type MediaPublicationSummary } from '@workspace/api-client-react';

type FilesView = 'hub' | 'photos-avant' | 'photos-apres' | 'rapport';

const FILES_PAGES: {
  id: Exclude<FilesView, 'hub'>;
  label: string;
  hint: string;
  icon: typeof Image;
}[] = [
  { id: 'photos-avant', label: 'Photos avant', hint: 'Déposer les photos', icon: Image },
  { id: 'photos-apres', label: 'Photos après', hint: 'Déposer les photos', icon: Images },
  { id: 'rapport', label: 'Rapport d’activité', hint: 'Image ou PDF', icon: FileText },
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

function AlbumFolder({
  title,
  empty,
  albums,
  isLoading,
  isError,
  onRetry,
  hideTitle = false,
}: {
  title: string;
  empty: string;
  albums: MediaPublicationSummary[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  hideTitle?: boolean;
}) {
  return (
    <div className="files-folder" role="region" aria-label={title}>
      {hideTitle ? null : <h2>{title}</h2>}
      {isLoading ? <AppProLoading label="Chargement des photos…" inline /> : null}
      {isError ? (
        <AppProEmpty
          title="Chargement impossible"
          description="Les dossiers photo sont indisponibles."
          action={
            <button type="button" className="dash-chip-btn" onClick={onRetry}>
              Réessayer
            </button>
          }
        />
      ) : null}
      {!isLoading && !isError && albums.length === 0 ? (
        <p className="files-folder-empty" role="status">
          {empty}
        </p>
      ) : null}
      {!isLoading && !isError && albums.length > 0 ? (
        <ul className="files-folder-list">
          {albums.map((album) => (
            <li key={album.id}>
              <Link href={appRoutes.mediaPublicationDetail(album.id)}>
                <strong>{album.title}</strong>
                <span>
                  {album.fileCount.toLocaleString('fr-FR')} fichier{album.fileCount > 1 ? 's' : ''}
                  {album.status !== 'published' ? ' · pas encore publié' : ''}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default function AppDocumentsPage() {
  const isCompactNav = useIsCompactNav();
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

  const reports = useMemo(
    () => (data?.data ?? []).filter((item) => item.category === 'rapport'),
    [data?.data],
  );

  const albums = mediaQuery.data?.data ?? [];
  const beforeAlbums = albums.filter((item) => item.albumPhase === 'before');
  const afterAlbums = albums.filter((item) => item.albumPhase !== 'before');
  const [docPage, setDocPage] = useState(1);
  const [albumPage, setAlbumPage] = useState(1);
  useEffect(() => {
    setDocPage(1);
    setAlbumPage(1);
  }, [view]);
  const documentPages = pageCountOf(reports.length);
  const safeDocPage = Math.min(docPage, documentPages);
  const pagedReports = pageSlice(reports, safeDocPage);
  const albumSource = view === 'photos-avant' ? beforeAlbums : afterAlbums;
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

  function renderHub() {
    return (
      <div className="files-hub" role="navigation" aria-label="Rubriques fichiers">
        {FILES_PAGES.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} type="button" className="files-hub-card" onClick={() => openView(item.id)}>
              <span className="files-hub-icon" aria-hidden="true">
                <Icon size={22} strokeWidth={1.75} />
              </span>
              <span className="files-hub-copy">
                <strong>{item.label}</strong>
                <small>{item.hint}</small>
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  function renderFilesBody(compact: boolean) {
    if (view === 'hub') return renderHub();

    return (
      <>
        {view === 'photos-avant' ? (
          <>
            <OutingPhotoDeposit
              initialActivityId={activityFromUrl}
              hideIntro
              phaseMode="before"
            />
            {!compact || pagedAlbums.length > 0 || mediaQuery.isLoading || mediaQuery.isError ? (
              <AlbumFolder
                title="Photos déjà déposées"
                empty="Aucune photo avant pour le moment."
                albums={pagedAlbums}
                isLoading={mediaQuery.isLoading}
                isError={mediaQuery.isError}
                onRetry={() => mediaQuery.refetch()}
                hideTitle={compact}
              />
            ) : null}
            <ListPager page={Math.min(albumPage, albumPages)} pageCount={albumPages} onPage={setAlbumPage} />
          </>
        ) : null}
        {view === 'photos-apres' ? (
          <>
            <OutingPhotoDeposit
              initialActivityId={activityFromUrl}
              hideIntro
              phaseMode="after"
            />
            {!compact || pagedAlbums.length > 0 || mediaQuery.isLoading || mediaQuery.isError ? (
              <AlbumFolder
                title="Photos déjà déposées"
                empty="Aucune photo après pour le moment."
                albums={pagedAlbums}
                isLoading={mediaQuery.isLoading}
                isError={mediaQuery.isError}
                onRetry={() => mediaQuery.refetch()}
                hideTitle={compact}
              />
            ) : null}
            <ListPager page={Math.min(albumPage, albumPages)} pageCount={albumPages} onPage={setAlbumPage} />
          </>
        ) : null}
        {view === 'rapport' ? (
          <>
            <ActivityReportDeposit />
            {isLoading ? <AppProLoading label="Chargement…" inline /> : null}
            {isError ? (
              <AppProEmpty
                title="Chargement impossible"
                description="Les rapports sont indisponibles."
                action={
                  <button type="button" className="dash-chip-btn" onClick={() => refetch()}>
                    Réessayer
                  </button>
                }
              />
            ) : null}
            {!isLoading && !isError ? (
              <DocumentList
                documents={pagedReports}
                emptyTitle="Aucun rapport déposé"
                emptyDescription={compact ? '' : 'Déposez le rapport d’activité de la sortie.'}
              />
            ) : null}
            <ListPager page={Math.min(docPage, documentPages)} pageCount={documentPages} onPage={setDocPage} />
          </>
        ) : null}
      </>
    );
  }

  return (
    <AppPage
      title="Fichiers"
      description="Photos avant, photos après et rapport d’activité."
      className="ref-page ref-page--documents"
      hideHeading
    >
      <AppProPageShell>
        {isCompactNav ? (
          <div className="files-pwa">
            <section className="files-pwa-panel">
              {view === 'hub' ? (
                <h2 className="files-pwa-head">Fichiers</h2>
              ) : (
                <div className="files-pwa-head-row">
                  <button type="button" className="files-pwa-back" onClick={() => openView('hub')}>
                    <ArrowLeft size={16} aria-hidden="true" />
                    Fichiers
                  </button>
                  <h2 className="files-pwa-head">{activePage?.label}</h2>
                </div>
              )}
              {renderFilesBody(true)}
            </section>
          </div>
        ) : (
          <>
            <section className="files-sheet" aria-labelledby="files-sheet-title">
              <header className="files-sheet-head">
                <div className="files-sheet-brand">
                  <span className="files-sheet-icon" aria-hidden="true">
                    <FileText size={18} strokeWidth={1.75} />
                  </span>
                  <div>
                    <h1 id="files-sheet-title">Fichiers</h1>
                    <p>Photos avant, photos après et rapport d’activité.</p>
                  </div>
                </div>
              </header>
            </section>

            <div className="mod-desk">
              <ModuleSectionNav
                label="Fichiers"
                items={FILES_PAGES}
                value={view === 'hub' ? '' : view}
                onChange={(id) => openView(id as FilesView)}
              />

              <DashSurface className="erp-card document-library mod-desk-body">
                {renderFilesBody(false)}
              </DashSurface>
            </div>
          </>
        )}
      </AppProPageShell>
    </AppPage>
  );
}
