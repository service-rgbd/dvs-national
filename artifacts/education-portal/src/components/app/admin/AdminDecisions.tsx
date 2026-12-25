import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';

import { appRoutes } from '@/content/routes';
import { fetchAdminDecisions, type AdminDecision } from '@/lib/admin-decisions';
import { LIVE_POLL_MS, LIVE_STALE_MS } from '@/lib/query-sync';

const KIND_LABELS: Record<AdminDecision['kind'], string> = {
  sortie: 'Sortie',
  photo: 'Photos',
};

const ACTION_LABELS: Record<AdminDecision['action'], string> = {
  approved: 'Acceptée',
  published: 'Publiée',
};

function formatDate(value: string): string {
  return new Date(value).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}

function decisionHref(item: AdminDecision): string {
  return item.kind === 'sortie'
    ? appRoutes.requestDetail(item.resourceId)
    : appRoutes.mediaPublicationDetail(item.resourceId);
}

export function AdminDecisions() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['/api/app/admin/decisions'],
    queryFn: fetchAdminDecisions,
    staleTime: LIVE_STALE_MS,
    refetchInterval: LIVE_POLL_MS,
    refetchOnWindowFocus: true,
  });

  const decisions = data?.decisions ?? [];

  return (
    <section className="adx-block">
      <h2>Acceptations</h2>
      <p>Qui, parmi les comptes d’administration, a accepté une sortie ou des photos.</p>

      {isLoading ? (
        <p className="adx-empty">Chargement…</p>
      ) : isError ? (
        <p className="adx-empty">Visible uniquement pour la direction et le staff DVS.</p>
      ) : decisions.length === 0 ? (
        <p className="adx-empty">Aucune acceptation enregistrée pour le moment.</p>
      ) : (
        <>
          <div className="adx-table-wrap adx-desktop">
            <table className="adx-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Type</th>
                  <th scope="col">Décision</th>
                  <th scope="col">Objet</th>
                  <th scope="col">Établissement</th>
                  <th scope="col">Accepté par</th>
                  <th scope="col" />
                </tr>
              </thead>
              <tbody>
                {decisions.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <time dateTime={item.at}>{formatDate(item.at)}</time>
                    </td>
                    <td>
                      <span className="adx-kind">{KIND_LABELS[item.kind]}</span>
                    </td>
                    <td>{ACTION_LABELS[item.action]}</td>
                    <td>
                      <strong>{item.title}</strong>
                    </td>
                    <td>{item.establishmentName}</td>
                    <td>
                      <strong>{item.actorName}</strong>
                      <span className="adx-muted">
                        {item.actorRole} · {item.actorEmail}
                      </span>
                    </td>
                    <td>
                      <span className="adx-actions">
                        <Link href={decisionHref(item)}>Ouvrir</Link>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="adx-mobile-list">
            {decisions.map((item) => (
              <li key={item.id}>
                <strong>{item.title}</strong>
                <p className="adx-muted">
                  {formatDate(item.at)} · {item.establishmentName}
                </p>
                <p className="adx-muted">
                  {KIND_LABELS[item.kind]} · {ACTION_LABELS[item.action]}
                </p>
                <p>
                  {item.actorName}
                  <span className="adx-muted">
                    {' '}
                    · {item.actorRole}
                  </span>
                </p>
                <span className="adx-actions">
                  <Link href={decisionHref(item)}>Ouvrir</Link>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
