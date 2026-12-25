import { useMemo, useState } from 'react';
import { Mail, School, Shield, UserRound, Users } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

import {
  RosterBoard,
  RosterCounters,
  RosterFoot,
  RosterHead,
  RosterStatus,
  RosterToolbar,
  rosterSummary,
  sliceRoster,
  type RosterCounter,
} from '@/components/app/admin/AdminRoster';
import { userInitials } from '@/components/app/admin/admin-utils';
import {
  fetchAdminDirectory,
  type AdminDirectory,
  type AdminDirectoryMember,
} from '@/lib/admin-directory';
import { LIVE_POLL_MS, LIVE_STALE_MS } from '@/lib/query-sync';

const STATUS: Record<string, string> = {
  active: 'Actif',
  inactive: 'Inactif',
  locked: 'Verrouillé',
  pending_verification: 'En attente',
};

type RankFilter = 'all' | 'direction' | 'staff' | 'dren' | 'loose';

function statusTone(status: string): 'on' | 'wait' | 'off' {
  if (status === 'active') return 'on';
  if (status === 'pending_verification') return 'wait';
  return 'off';
}

function rankTone(roleCode: string) {
  if (roleCode === 'dvs_director') return 'staff';
  if (roleCode === 'dvs_staff') return 'primary';
  if (roleCode === 'drena_manager') return 'dren';
  return 'neutral';
}

function scopeOf(member: AdminDirectoryMember): string {
  if (member.roleCode === 'drena_manager') {
    if (!member.drenaId) return 'Sans rattachement';
    return member.regionName ? `${member.drenaName ?? 'DREN'} · ${member.regionName}` : (member.drenaName ?? '—');
  }
  return 'National';
}

function matchesRank(member: AdminDirectoryMember, filter: RankFilter) {
  if (filter === 'all') return true;
  if (filter === 'direction') return member.roleCode === 'dvs_director';
  if (filter === 'staff') return member.roleCode === 'dvs_staff';
  if (filter === 'dren') return member.roleCode === 'drena_manager' && Boolean(member.drenaId);
  return member.roleCode === 'drena_manager' && !member.drenaId;
}

function rankOrder(member: AdminDirectoryMember) {
  if (member.roleCode === 'dvs_director') return 0;
  if (member.roleCode === 'dvs_staff') return 1;
  if (member.drenaId) return 2;
  return 3;
}

export function AdminOrgHierarchy() {
  const [filter, setFilter] = useState<RankFilter>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const { data, isLoading, isError } = useQuery<AdminDirectory>({
    queryKey: ['/api/app/admin/directory'],
    queryFn: fetchAdminDirectory,
    staleTime: LIVE_STALE_MS,
    refetchInterval: LIVE_POLL_MS,
    refetchOnWindowFocus: true,
  });

  const directors = data?.members.filter((member) => member.roleCode === 'dvs_director') ?? [];
  const staff = data?.members.filter((member) => member.roleCode === 'dvs_staff') ?? [];
  const assigned =
    data?.members.filter((member) => member.roleCode === 'drena_manager' && member.drenaId) ?? [];
  const unassigned =
    data?.members.filter((member) => member.roleCode === 'drena_manager' && !member.drenaId) ?? [];

  const counters: RosterCounter[] = [
    { id: 'all', label: 'Tous', count: data?.members.length ?? 0, icon: Users },
    { id: 'direction', label: 'Direction', count: directors.length, icon: Shield },
    { id: 'staff', label: 'Staff', count: staff.length, icon: UserRound },
    { id: 'dren', label: 'DREN', count: assigned.length, icon: School },
    { id: 'loose', label: 'Sans DREN', count: unassigned.length, icon: UserRound },
  ];

  const visible = useMemo(() => {
    const members = data?.members ?? [];
    const needle = query.trim().toLowerCase();
    return members
      .filter((member) => matchesRank(member, filter))
      .filter((member) => {
        if (!needle) return true;
        return `${member.fullName} ${member.email} ${member.roleLabel} ${scopeOf(member)}`
          .toLowerCase()
          .includes(needle);
      })
      .sort((left, right) => {
        const order = rankOrder(left) - rankOrder(right);
        if (order !== 0) return order;
        return left.fullName.localeCompare(right.fullName, 'fr');
      });
  }, [data?.members, filter, query]);

  const { pageCount, safePage, rows } = sliceRoster(visible, page);

  return (
    <RosterBoard>
      <RosterHead
        icon={Shield}
        title="Rangs"
        subtitle="Hiérarchie DVS, staff et responsables de DREN."
      />
      <RosterCounters
        label="Filtrer les rangs"
        active={filter}
        onChange={(id) => {
          setFilter(id as RankFilter);
          setPage(1);
        }}
        items={counters}
      />
      <section className="adb-card" aria-labelledby="adb-ranks-title">
        <h2 id="adb-ranks-title" className="sr-only">
          Annuaire des rangs
        </h2>
        <RosterToolbar
          query={query}
          placeholder="Nom, e-mail ou DREN…"
          onQuery={(value) => {
            setQuery(value);
            setPage(1);
          }}
        />
        {isLoading ? (
          <p className="adb-note">Chargement…</p>
        ) : isError || !data ? (
          <p className="adb-note">Visible uniquement pour la direction et le staff DVS.</p>
        ) : rows.length === 0 ? (
          <p className="adb-note">Aucune personne pour ce filtre.</p>
        ) : (
          <div className="adb-table-wrap">
            <table className="adb-table">
              <caption className="sr-only">Personnes de la hiérarchie DVS et DREN</caption>
              <thead>
                <tr>
                  <th scope="col">Nom</th>
                  <th scope="col">E-mail</th>
                  <th scope="col">Rang</th>
                  <th scope="col">Périmètre</th>
                  <th scope="col">Statut</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((member) => (
                  <tr key={`${member.id}-${member.roleCode}`} className="adb-row">
                    <td data-label="Nom">
                      <span className="adb-who">
                        <span className="adb-avatar" aria-hidden="true">
                          {userInitials(member.fullName)}
                        </span>
                        <span>
                          <strong>{member.fullName}</strong>
                          <em>{member.roleLabel}</em>
                        </span>
                      </span>
                    </td>
                    <td data-label="E-mail">
                      <span className="adb-mail">
                        <Mail size={13} aria-hidden="true" />
                        {member.email}
                      </span>
                    </td>
                    <td data-label="Rang">
                      <span className={`adb-pill adb-pill--${rankTone(member.roleCode)}`}>{member.roleLabel}</span>
                    </td>
                    <td data-label="Périmètre">{scopeOf(member)}</td>
                    <td data-label="Statut">
                      <RosterStatus tone={statusTone(member.status)}>
                        {STATUS[member.status] ?? member.status}
                      </RosterStatus>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <RosterFoot
          summary={rosterSummary(visible.length, visible.length > 1 ? 'personnes' : 'personne', safePage)}
          page={safePage}
          pageCount={pageCount}
          onPage={setPage}
          label="Pagination des rangs"
        />
      </section>
    </RosterBoard>
  );
}
