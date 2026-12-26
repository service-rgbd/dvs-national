import { PublicRubricMark } from '@/components/public/PublicRubricMark';
import '@/styles/public-photo-gallery.css';
import { Building2, Loader2, Search, SlidersHorizontal } from 'lucide-react';
import { Link } from 'wouter';
import { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  getListEstablishmentsQueryOptions,
  type ListEstablishmentsParams,
} from '@workspace/api-client-react';

import { EmptyState } from '@/components/portal/EmptyState';
import { EstablishmentDirectoryCard } from '@/components/portal/EstablishmentDirectoryCard';
import { PublicPage } from '@/components/portal/PublicPage';
import { exposesAgentsAccess, usesDiscoverPublicNavigation } from '@/config/agents-portal';
import { publicPageContent } from '@/content/pages';
import { publicRoutes } from '@/content/routes';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useEstablishmentFilters } from '@/hooks/use-establishment-filters';

const TEACHING_ORDERS = [
  'LAIC',
  'CATHOLIQUE',
  'ISLAMIQUE',
  'METHODISTE',
  'AUTRE_CONFESSION',
] as const;

const DIRECTORY_TITLE = 'Annuaire des établissements';

const STATUS_OPTIONS = [
  { value: '', label: 'Tous les statuts' },
  { value: 'active', label: 'Actifs' },
  { value: 'inactive', label: 'Inactifs' },
  { value: 'pending', label: 'En attente' },
  { value: 'archived', label: 'Archivés' },
] as const;

function buildQueryParams(
  filters: ReturnType<typeof useEstablishmentFilters>['filters'],
  debouncedSearch: string,
  debouncedRegion: string,
  debouncedDrena: string,
  debouncedLocality: string,
): ListEstablishmentsParams {
  return {
    page: filters.page,
    pageSize: filters.pageSize,
    search: debouncedSearch.trim() || undefined,
    region: debouncedRegion.trim() || undefined,
    drena: debouncedDrena.trim() || undefined,
    locality: debouncedLocality.trim() || undefined,
    type: filters.type.trim() || undefined,
    status: (filters.status as ListEstablishmentsParams['status']) || undefined,
    sort: filters.sort,
    order: filters.order,
  };
}

function hasActiveFilters(
  filters: ReturnType<typeof useEstablishmentFilters>['filters'],
  debouncedSearch: string,
  debouncedRegion: string,
  debouncedDrena: string,
  debouncedLocality: string,
): boolean {
  return Boolean(
    debouncedSearch.trim() ||
      debouncedRegion.trim() ||
      debouncedDrena.trim() ||
      debouncedLocality.trim() ||
      filters.type.trim() ||
      filters.status.trim(),
  );
}

export default function EtablissementsPage() {
  const content = publicPageContent.etablissements;
  const { filters, updateFilters } = useEstablishmentFilters(publicRoutes.etablissements);

  const [advancedFilters, setAdvancedFilters] = useState(Boolean(filters.region || filters.drena || filters.locality || filters.type || filters.status));
  const initialPageSize = useRef(false);
  const resultAnchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (initialPageSize.current) return;
    initialPageSize.current = true;
    if (window.matchMedia('(max-width:767px)').matches && !new URLSearchParams(window.location.search).has('pageSize') && filters.page === 1) updateFilters({pageSize:10}, true);
  }, [filters.page, updateFilters]);
  function goToPage(page:number) { updateFilters({page}); resultAnchor.current?.scrollIntoView({block:'start'}); }
  const [searchDraft, setSearchDraft] = useState(filters.search);
  const [regionDraft, setRegionDraft] = useState(filters.region);
  const [drenaDraft, setDrenaDraft] = useState(filters.drena);
  const [localityDraft, setLocalityDraft] = useState(filters.locality);

  const debouncedSearch = useDebouncedValue(searchDraft);
  const debouncedRegion = useDebouncedValue(regionDraft);
  const debouncedDrena = useDebouncedValue(drenaDraft);
  const debouncedLocality = useDebouncedValue(localityDraft);

  useEffect(() => {
    setSearchDraft(filters.search);
    setRegionDraft(filters.region);
    setDrenaDraft(filters.drena);
    setLocalityDraft(filters.locality);
  }, [filters.search, filters.region, filters.drena, filters.locality]);

  useEffect(() => {
    if (debouncedSearch !== filters.search) {
      updateFilters({ search: debouncedSearch }, true);
    }
  }, [debouncedSearch, filters.search, updateFilters]);

  useEffect(() => {
    if (debouncedRegion !== filters.region) {
      updateFilters({ region: debouncedRegion }, true);
    }
  }, [debouncedRegion, filters.region, updateFilters]);

  useEffect(() => {
    if (debouncedDrena !== filters.drena) {
      updateFilters({ drena: debouncedDrena }, true);
    }
  }, [debouncedDrena, filters.drena, updateFilters]);

  useEffect(() => {
    if (debouncedLocality !== filters.locality) {
      updateFilters({ locality: debouncedLocality }, true);
    }
  }, [debouncedLocality, filters.locality, updateFilters]);

  const queryParams = useMemo(
    () =>
      buildQueryParams(
        filters,
        debouncedSearch,
        debouncedRegion,
        debouncedDrena,
        debouncedLocality,
      ),
    [filters, debouncedSearch, debouncedRegion, debouncedDrena, debouncedLocality],
  );

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    ...getListEstablishmentsQueryOptions(queryParams),
    placeholderData: keepPreviousData,
  });

  const establishments = data?.data ?? [];
  const pagination = data?.pagination;
  const filtersActive = hasActiveFilters(
    filters,
    debouncedSearch,
    debouncedRegion,
    debouncedDrena,
    debouncedLocality,
  );

  function resetFilters() {
    setSearchDraft('');
    setRegionDraft('');
    setDrenaDraft('');
    setLocalityDraft('');
    updateFilters(
      {
        search: '',
        region: '',
        drena: '',
        locality: '',
        type: '',
        status: '',
      },
      true,
    );
  }

  return (
    <PublicPage
      title={content.title}
      description={content.description}
      seoDescription={content.seoDescription}
      variant="editorial"
      breadcrumbs={[
        { label: 'Accueil', href: publicRoutes.home },
        { label: 'Statistiques publiques', href: publicRoutes.statistiques },
        { label: DIRECTORY_TITLE },
      ]}
    >
      <div className="ps-page public-page-etablissements">
      <header className="public-directory-intro">
        <p>Référentiel national · PNIGVS</p>
        <h1 className="public-title-with-icon"><PublicRubricMark kind="directory"/><span>{DIRECTORY_TITLE}</span></h1>
      </header>
      <section className="ps-section public-directory" aria-label="Recherche et filtres">
        <div className="public-directory-filters-panel">
          <div className="public-directory-filters">
            <form
              className="public-directory-search"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                updateFilters({ search: searchDraft }, true);
              }}
            >
              <label htmlFor="establishment-search">Recherche</label>
              <div className="public-directory-search-row">
                <Search size={14} aria-hidden="true" />
                <input
                  id="establishment-search"
                  type="search"
                  value={searchDraft}
                  onChange={(event) => setSearchDraft(event.target.value)}
                  placeholder="Nom, code, localité"
                  data-testid="input-establishment-search"
                />
              </div>
            </form>
            <button type="button" className="public-directory-filter-toggle" aria-controls="public-directory-advanced" aria-expanded={advancedFilters} onClick={()=>setAdvancedFilters(v=>!v)}><SlidersHorizontal size={17} aria-hidden="true"/> Filtres{filters.region || filters.drena || filters.locality || filters.type || filters.status ? ' actifs' : ''}</button>
            <div className="public-directory-advanced" id="public-directory-advanced" data-open={advancedFilters}>
            <div className="public-directory-field">
              <label htmlFor="filter-region">Région</label>
              <div className="public-directory-field-control">
                <input
                  id="filter-region"
                  type="text"
                  value={regionDraft}
                  onChange={(event) => setRegionDraft(event.target.value)}
                  placeholder="Ex. Abidjan, ABIDJAN"
                />
                <Search size={16} aria-hidden="true" />
              </div>
            </div>
            <div className="public-directory-field">
              <label htmlFor="filter-drena">DRENA</label>
              <div className="public-directory-field-control">
                <input
                  id="filter-drena"
                  type="text"
                  value={drenaDraft}
                  onChange={(event) => setDrenaDraft(event.target.value)}
                  placeholder="Ex. DREN Abidjan 1"
                />
                <Search size={16} aria-hidden="true" />
              </div>
            </div>
            <div className="public-directory-filters-row">
              <div className="public-directory-field">
                <label htmlFor="filter-locality">Localité</label>
                <div className="public-directory-field-control">
                  <input
                    id="filter-locality"
                    type="text"
                    value={localityDraft}
                    onChange={(event) => setLocalityDraft(event.target.value)}
                    placeholder="Ex. Cocody"
                  />
                  <Search size={16} aria-hidden="true" />
                </div>
              </div>
              <div className="public-directory-field">
                <label htmlFor="filter-type">Ordre d&apos;enseignement</label>
                <select
                  id="filter-type"
                  value={filters.type}
                  onChange={(event) => updateFilters({ type: event.target.value }, true)}
                >
                  <option value="">Tous</option>
                  {TEACHING_ORDERS.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="public-directory-field public-directory-field--statut">
              <label htmlFor="filter-status">Statut</label>
              <select
                id="filter-status"
                value={filters.status}
                onChange={(event) => updateFilters({ status: event.target.value }, true)}
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value || 'all'} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            </div>
            {filtersActive ? (
              <button type="button" className="outline-btn public-directory-reset" onClick={resetFilters}>
                Réinitialiser
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {isLoading ? (
        <div className="public-inline-status" role="status">
          <Loader2 className="animate-spin" aria-hidden="true" />
          Chargement de l&apos;annuaire…
        </div>
      ) : null}

      {isError ? (
        <EmptyState
          title="Impossible de charger l'annuaire"
          description={
            error instanceof Error
              ? error.message
              : "Une erreur est survenue lors de la connexion à l'API PNIGVS. Vérifiez que le serveur API est démarré."
          }
          action={
            <button type="button" className="outline-btn" onClick={() => refetch()}>
              Réessayer
            </button>
          }
        />
      ) : null}

      {!isLoading && !isError && establishments.length === 0 ? (
        <EmptyState
          title={filtersActive ? 'Aucun établissement trouvé' : 'Référentiel vide'}
          description={
            filtersActive
              ? 'Essayez un nom, un code ou une localité.'
              : 'Aucun établissement disponible.'
          }
          action={
            filtersActive ? (
              <button type="button" className="outline-btn" onClick={resetFilters}>
                Réinitialiser les filtres
              </button>
            ) : (
              <button type="button" className="outline-btn" onClick={() => refetch()}>
                Actualiser
              </button>
            )
          }
        />
      ) : null}

      {!isLoading && !isError && establishments.length > 0 ? (
        <>
          <div className="public-directory-summary-bar" ref={resultAnchor}>
          <p className="public-directory-summary" role="status">
            <strong>{(pagination?.total ?? establishments.length).toLocaleString('fr-FR')}</strong>{' '}
            établissement{(pagination?.total ?? 0) > 1 ? 's' : ''} trouvé
            {(pagination?.total ?? 0) > 1 ? 's' : ''}
            {isFetching ? ' — mise à jour…' : ''}
          </p>
          <button type="button" className="outline-btn" disabled={isFetching} onClick={()=>void refetch()}>{isFetching?'Actualisation…':'Actualiser'}</button>

          <label>Par page <select aria-label="Établissements par page" value={filters.pageSize} onChange={e=>updateFilters({pageSize:Number(e.target.value)},true)}>{[10,20,50,100].includes(filters.pageSize)?null:<option value={filters.pageSize}>{filters.pageSize}</option>}<option value={10}>10</option><option value={20}>20</option><option value={50}>50</option><option value={100}>100</option></select></label>
          </div>
          {pagination && pagination.totalPages > 1 && <nav className="public-directory-pagination public-directory-pagination--top" aria-label="Pagination rapide"><button type="button" className="outline-btn" disabled={pagination.page <= 1} onClick={()=>goToPage(pagination.page-1)}>Précédent</button><span>{pagination.page} / {pagination.totalPages}</span><button type="button" className="outline-btn" disabled={pagination.page >= pagination.totalPages} onClick={()=>goToPage(pagination.page+1)}>Suivant</button></nav>}
          <ul className="public-directory-cards" aria-label="Résultats de l'annuaire">
            {establishments.map((item) => (
              <li key={item.id}>
                <EstablishmentDirectoryCard establishment={item} />
              </li>
            ))}
          </ul>

          {pagination && pagination.totalPages > 1 ? (
            <nav className="public-directory-pagination" aria-label="Pagination des résultats">
              <button
                type="button"
                className="outline-btn"
                disabled={pagination.page <= 1}
                onClick={() => goToPage(pagination.page - 1)}
              >
                Page précédente
              </button>
              <span>
                Page {pagination.page} sur {pagination.totalPages}
              </span>
              <button
                type="button"
                className="outline-btn"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => goToPage(pagination.page + 1)}
              >
                Page suivante
              </button>
            </nav>
          ) : null}
        </>
      ) : null}

      <nav className="public-quick-links" aria-label="Liens complémentaires">
        <Link href={publicRoutes.statistiques} className="public-quick-link">
          <Building2 size={18} aria-hidden="true" />
          Statistiques publiques
        </Link>
        {!usesDiscoverPublicNavigation() && (
          <Link href={publicRoutes.documents} className="public-quick-link">
            Documents publics
          </Link>
        )}
        {exposesAgentsAccess() && !usesDiscoverPublicNavigation() ? (
          <Link href={publicRoutes.espaceAgents} className="public-quick-link">
            Espace agents
          </Link>
        ) : null}
      </nav>
      </div>
    </PublicPage>
  );
}
