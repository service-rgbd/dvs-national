import { useEffect, useState, type MouseEvent } from 'react';
import {
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Filter,
  List,
  MoreHorizontal,
  Search,
} from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  getListAppEstablishmentsQueryOptions,
  type ListAppEstablishmentsParams,
} from '@workspace/api-client-react';

import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useEstablishmentFilters } from '@/hooks/use-establishment-filters';
import { appRoutes } from '@/content/routes';

const TEACHING_ORDERS = ['LAIC', 'CATHOLIQUE', 'ISLAMIQUE', 'METHODISTE', 'AUTRE_CONFESSION'] as const;

const STATUS_OPTIONS = [
  { value: '', label: 'Tous les statuts' },
  { value: 'active', label: 'Actifs' },
  { value: 'pending', label: 'En attente' },
  { value: 'inactive', label: 'Inactifs' },
  { value: 'archived', label: 'Archivés' },
] as const;

const STATUS_LABELS: Record<string, string> = {
  active: 'Actif',
  pending: 'En attente',
  inactive: 'Inactif',
  archived: 'Archivé',
};

const SORT_OPTIONS = [
  { value: 'name', label: 'Nom (A → Z)' },
  { value: 'establishmentCode', label: 'Code' },
  { value: 'listNumber', label: 'N° liste' },
  { value: 'updatedAt', label: 'Dernière MAJ' },
] as const;

type EstablishmentDirectoryProps = {
  detailHref?: (id: string) => string;
};

type Filters = ReturnType<typeof useEstablishmentFilters>['filters'];

type RowMenu = { id: string; top: number; left: number; width: number };

function formatToday(): string {
  return new Date().toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function buildQueryParams(filters: Filters, debouncedSearch: string): ListAppEstablishmentsParams {
  return {
    page: filters.page,
    pageSize: filters.pageSize,
    search: debouncedSearch.trim() || undefined,
    region: filters.region.trim() || undefined,
    drena: filters.drena.trim() || undefined,
    locality: filters.locality.trim() || undefined,
    type: filters.type.trim() || undefined,
    status: (filters.status as ListAppEstablishmentsParams['status']) || undefined,
    sort: filters.sort,
    order: filters.order,
  };
}

function hasActiveFilters(filters: Filters): boolean {
  return Boolean(
    filters.search.trim() ||
      filters.region.trim() ||
      filters.drena.trim() ||
      filters.locality.trim() ||
      filters.type.trim() ||
      filters.status.trim() ||
      filters.sort !== 'name' ||
      filters.order !== 'asc',
  );
}

function hasGeoFilters(filters: Filters): boolean {
  return Boolean(filters.region.trim() || filters.drena.trim() || filters.locality.trim());
}

function pagerTokens(current: number, count: number): Array<number | 'gap'> {
  if (count <= 5) {
    return Array.from({ length: count }, (_, index) => index + 1);
  }
  if (current <= 3) return [1, 2, 3, 'gap', count];
  if (current >= count - 2) return [1, 'gap', count - 2, count - 1, count];
  return [1, 'gap', current - 1, current, current + 1, 'gap', count];
}

function placeMenu(button: HTMLElement, width: number, estimatedHeight: number) {
  const rect = button.getBoundingClientRect();
  const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
  let top = rect.bottom + 6;
  if (top + estimatedHeight > window.innerHeight - 8) {
    top = Math.max(8, rect.top - estimatedHeight - 6);
  }
  return { top, left, width };
}

function StatusPill({ status }: { status: string }) {
  return (
    <span className={`est-status est-status--${status}`}>
      <span className="est-status-dot" aria-hidden="true" />
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function EstablishmentDirectory({
  detailHref = appRoutes.establishmentDetail,
}: EstablishmentDirectoryProps) {
  const { filters, updateFilters } = useEstablishmentFilters(appRoutes.establishments);
  const [searchDraft, setSearchDraft] = useState(filters.search);
  const [regionDraft, setRegionDraft] = useState(filters.region);
  const [drenaDraft, setDrenaDraft] = useState(filters.drena);
  const [localityDraft, setLocalityDraft] = useState(filters.locality);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menu, setMenu] = useState<RowMenu | null>(null);
  const [, navigate] = useLocation();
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
    if (debouncedSearch !== filters.search) updateFilters({ search: debouncedSearch }, true);
  }, [debouncedSearch, filters.search, updateFilters]);

  useEffect(() => {
    if (debouncedRegion !== filters.region) updateFilters({ region: debouncedRegion }, true);
  }, [debouncedRegion, filters.region, updateFilters]);

  useEffect(() => {
    if (debouncedDrena !== filters.drena) updateFilters({ drena: debouncedDrena }, true);
  }, [debouncedDrena, filters.drena, updateFilters]);

  useEffect(() => {
    if (debouncedLocality !== filters.locality) updateFilters({ locality: debouncedLocality }, true);
  }, [debouncedLocality, filters.locality, updateFilters]);

  useEffect(() => {
    if (!menu) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element)) {
        setMenu(null);
        return;
      }
      if (target.closest('[data-est-menu], [data-est-menu-trigger]')) return;
      setMenu(null);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenu(null);
    }
    function close() {
      setMenu(null);
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [menu]);

  const queryParams = buildQueryParams(filters, debouncedSearch);
  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    ...getListAppEstablishmentsQueryOptions(queryParams),
    placeholderData: keepPreviousData,
  });

  const establishments = data?.data ?? [];
  const pagination = data?.pagination;
  const total = pagination?.total ?? establishments.length;
  const page = pagination?.page ?? filters.page;
  const pageSize = pagination?.pageSize ?? filters.pageSize;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = total === 0 ? 0 : Math.min(page * pageSize, total);
  const pages = pagerTokens(Math.min(page, totalPages), totalPages);
  const geoActive = hasGeoFilters(filters);
  const todayLabel = formatToday();

  const resetFilters = () => {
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
        sort: 'name',
        order: 'asc',
      },
      true,
    );
  };

  function openEstablishment(id: string) {
    navigate(detailHref(id));
  }

  function toggleMenu(event: MouseEvent<HTMLButtonElement>, id: string) {
    event.stopPropagation();
    const next = { id, ...placeMenu(event.currentTarget, 168, 52) };
    setMenu((current) => (current?.id === id ? null : next));
  }

  return (
    <div className="est-board">
      <header className="est-board-head">
        <div className="est-board-title">
          <span className="est-board-mark" aria-hidden="true">
            <Building2 size={26} strokeWidth={1.75} />
          </span>
          <div>
            <h1>Établissements</h1>
            <p>Référentiel scolaire filtré sur votre périmètre.</p>
          </div>
        </div>
        <p className="est-board-today">
          <CalendarDays size={16} aria-hidden="true" />
          Mis à jour le {todayLabel}
        </p>
      </header>

      <div className="est-board-filters" role="toolbar" aria-label="Filtres des établissements">
        <button
          type="button"
          className={filtersOpen ? 'est-board-filter-btn is-open' : 'est-board-filter-btn'}
          aria-expanded={filtersOpen}
          aria-pressed={geoActive}
          aria-controls="est-board-filter-panel"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <Filter size={16} aria-hidden="true" />
          Filtres
        </button>
        <label className="est-board-field">
          <span>Statut</span>
          <select
            value={filters.status}
            onChange={(event) => updateFilters({ status: event.target.value }, true)}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value || 'all'} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="est-board-field">
          <span>Ordre d’enseignement</span>
          <select
            value={filters.type}
            onChange={(event) => updateFilters({ type: event.target.value }, true)}
          >
            <option value="">Tous les ordres</option>
            {TEACHING_ORDERS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="est-board-field">
          <span>Tri</span>
          <select
            value={filters.sort}
            onChange={(event) =>
              updateFilters({ sort: event.target.value as Filters['sort'] }, true)
            }
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="est-board-search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Rechercher un établissement</span>
          <input
            type="search"
            value={searchDraft}
            placeholder="Rechercher un établissement…"
            onChange={(event) => setSearchDraft(event.target.value)}
          />
        </label>
      </div>

      {filtersOpen ? (
        <div className="est-board-panel" id="est-board-filter-panel">
          <label className="est-board-field">
            <span>Région</span>
            <input
              type="text"
              value={regionDraft}
              placeholder="Nom ou code"
              onChange={(event) => setRegionDraft(event.target.value)}
            />
          </label>
          <label className="est-board-field">
            <span>DRENA</span>
            <input
              type="text"
              value={drenaDraft}
              placeholder="Nom ou code"
              onChange={(event) => setDrenaDraft(event.target.value)}
            />
          </label>
          <label className="est-board-field">
            <span>Localité</span>
            <input
              type="text"
              value={localityDraft}
              placeholder="Nom"
              onChange={(event) => setLocalityDraft(event.target.value)}
            />
          </label>
          {hasActiveFilters(filters) ? (
            <button type="button" className="est-board-reset" onClick={resetFilters}>
              Réinitialiser
            </button>
          ) : null}
        </div>
      ) : null}

      <section className="est-board-list" aria-labelledby="est-board-list-title">
        <div className="est-board-toolbar">
          <h2 id="est-board-list-title">
            <Building2 size={18} aria-hidden="true" />
            <span>
              {isLoading ? '…' : total.toLocaleString('fr-FR')} établissement{total > 1 ? 's' : ''}
            </span>
            {isFetching && !isLoading ? <span className="est-board-sync">mise à jour…</span> : null}
          </h2>
          <div className="est-board-views" role="group" aria-label="Mode d’affichage">
            <span className="est-board-view is-active">
              <List size={16} aria-hidden="true" />
              Liste
            </span>
          </div>
        </div>

        {isLoading ? (
          <p className="est-board-state" role="status">
            Chargement du référentiel…
          </p>
        ) : isError ? (
          <div className="est-board-state" role="alert">
            <p>Impossible de charger les établissements.</p>
            <button type="button" className="est-board-retry" onClick={() => refetch()}>
              Réessayer
            </button>
          </div>
        ) : establishments.length === 0 ? (
          <div className="est-board-state">
            <p>
              {hasActiveFilters(filters)
                ? 'Aucun établissement ne correspond à ces filtres.'
                : 'Aucun établissement dans ce périmètre.'}
            </p>
            {hasActiveFilters(filters) ? (
              <button type="button" className="est-board-retry" onClick={resetFilters}>
                Réinitialiser
              </button>
            ) : null}
          </div>
        ) : (
          <div className="est-board-table-wrap">
            <table className="est-board-table">
              <caption className="sr-only">Annuaire des établissements scolaires</caption>
              <thead>
                <tr>
                  <th scope="col">Code</th>
                  <th scope="col">Établissement</th>
                  <th scope="col">Région</th>
                  <th scope="col">Localité</th>
                  <th scope="col">Drena</th>
                  <th scope="col">Ordre</th>
                  <th scope="col">Statut</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {establishments.map((item) => (
                  <tr
                    key={item.id}
                    className="est-board-row"
                    tabIndex={0}
                    onClick={() => openEstablishment(item.id)}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openEstablishment(item.id);
                      }
                    }}
                  >
                    <td data-label="Code">
                      <code>{item.establishmentCode}</code>
                    </td>
                    <td data-label="Établissement">
                      <span className="est-board-name">{item.name}</span>
                    </td>
                    <td data-label="Région">{item.region.name}</td>
                    <td data-label="Localité">{item.locality.name}</td>
                    <td data-label="Drena">{item.drena.name}</td>
                    <td data-label="Ordre">{item.teachingOrder ?? '—'}</td>
                    <td data-label="Statut">
                      <StatusPill status={item.status} />
                    </td>
                    <td data-label="Actions">
                      <button
                        type="button"
                        className="est-board-actions"
                        aria-label={`Actions pour ${item.name}`}
                        aria-haspopup="menu"
                        aria-expanded={menu?.id === item.id}
                        data-est-menu-trigger
                        onClick={(event) => toggleMenu(event, item.id)}
                      >
                        <MoreHorizontal size={16} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <footer className="est-board-foot">
          <p>
            Affichage de {rangeStart.toLocaleString('fr-FR')} à {rangeEnd.toLocaleString('fr-FR')} sur{' '}
            {total.toLocaleString('fr-FR')} établissement{total > 1 ? 's' : ''}
          </p>
          <nav className="est-board-pager" aria-label="Pagination des établissements">
            <button
              type="button"
              aria-label="Page précédente"
              disabled={page <= 1}
              onClick={() => updateFilters({ page: page - 1 })}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            {pages.map((item, index) =>
              item === 'gap' ? (
                <span key={`gap-${index}`} className="est-board-pager-gap" aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  className={item === page ? 'is-active' : undefined}
                  aria-current={item === page ? 'page' : undefined}
                  onClick={() => updateFilters({ page: item })}
                >
                  {item}
                </button>
              ),
            )}
            <button
              type="button"
              aria-label="Page suivante"
              disabled={page >= totalPages}
              onClick={() => updateFilters({ page: page + 1 })}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </nav>
        </footer>
      </section>

      {menu ? (
        <div
          className="est-board-pop"
          role="menu"
          data-est-menu
          style={{ top: menu.top, left: menu.left, width: menu.width }}
        >
          <Link role="menuitem" href={detailHref(menu.id)} onClick={() => setMenu(null)}>
            Voir la fiche
          </Link>
        </div>
      ) : null}
    </div>
  );
}
