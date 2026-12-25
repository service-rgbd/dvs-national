import { Link, useLocation, useSearch } from 'wouter';
import { useEffect, useMemo, useState } from 'react';

import { appRoutes } from '@/content/routes';
import { REQUEST_STATUS_FILTERS, requestFilterHref } from '@/config/request-status-filters';

type LaneId = 'circuit' | 'closed';

function laneFromStatus(status: string): LaneId {
  const match = REQUEST_STATUS_FILTERS.find((filter) => (filter.status ?? '') === status);
  return match?.group === 'closed' ? 'closed' : 'circuit';
}

const GROUPS = [
  {
    id: 'circuit',
    label: 'Circuit',
    ids: ['all', 'draft', 'submitted', 'under_review', 'forwarded', 'returned'],
  },
  {
    id: 'closed',
    label: 'Clôturés',
    ids: ['approved', 'rejected', 'cancelled', 'archived'],
  },
] as const;

export function RequestCircuitStrip() {
  return (
    <p className="request-circuit-line">
      Circuit : <strong>Établissement</strong> dépose → <strong>DREN</strong> instruit →{' '}
      <strong>DVS</strong> tranche.
    </p>
  );
}

export function RequestStatusNav() {
  const [location, navigate] = useLocation();
  const search = useSearch();
  const activeStatus = useMemo(() => {
    return new URLSearchParams(search).get('status') ?? '';
  }, [search, location]);
  const [lane, setLane] = useState<LaneId>(() => laneFromStatus(activeStatus));

  useEffect(() => {
    setLane(laneFromStatus(activeStatus));
  }, [activeStatus]);

  function selectLane(next: LaneId) {
    setLane(next);
    if (laneFromStatus(activeStatus) === next) return;
    navigate(next === 'circuit' ? appRoutes.requests : requestFilterHref('approved'));
  }

  return (
    <nav className="request-status-nav" aria-label="Filtrer les demandes">
      <p className="request-file-kicker">File d’instruction</p>
      <div className="request-lane-switch" role="tablist" aria-label="Type de file">
        {GROUPS.map((group) => (
          <button
            key={group.id}
            type="button"
            role="tab"
            aria-selected={lane === group.id}
            className={lane === group.id ? 'is-active' : undefined}
            onClick={() => selectLane(group.id)}
          >
            {group.label}
          </button>
        ))}
      </div>
      <p className="request-lane-caption">
        {lane === 'circuit' ? 'Dossiers en instruction' : 'Dossiers déjà tranchés'}
      </p>
      {GROUPS.map((group) => (
        <section
          key={group.id}
          className={`request-lane request-lane--${group.id}${lane === group.id ? ' is-open' : ''}`}
        >
          <header className="request-lane-head">
            <h3>{group.label}</h3>
          </header>
          <div className="request-lane-items">
            {REQUEST_STATUS_FILTERS.filter((filter) => (group.ids as readonly string[]).includes(filter.id)).map(
              (filter) => {
                const href = requestFilterHref(filter.status);
                const active = filter.status ? activeStatus === filter.status : !activeStatus;

                return (
                  <Link
                    key={filter.id}
                    href={href}
                    className={active ? 'request-lane-item is-active' : 'request-lane-item'}
                    aria-current={active ? 'page' : undefined}
                    title={filter.hint}
                  >
                    <strong className="request-lane-label">{filter.label}</strong>
                    <strong className="request-lane-short">{filter.shortLabel}</strong>
                    <span>{filter.hint}</span>
                  </Link>
                );
              },
            )}
          </div>
        </section>
      ))}
    </nav>
  );
}
