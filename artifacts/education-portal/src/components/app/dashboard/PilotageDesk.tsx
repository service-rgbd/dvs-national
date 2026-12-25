import { useMemo } from 'react';
import { Link } from 'wouter';
import {
  Bell,
  Building2,
  CalendarDays,
  FolderOpen,
  GitBranch,
  Inbox,
  Timer,
} from 'lucide-react';

import { DashStatusDot } from '@/components/dash/DashStatusDot';
import { REQUEST_STATUS_LABELS } from '@/config/workflow-labels';
import type { RequestActorKind } from '@/config/request-permissions';
import { appRoutes } from '@/content/routes';
import {
  formatShortDate,
  primaryActionCopy,
  type ActionWorkload,
  type CircuitStep,
  type StatusCount,
} from '@/lib/pilotage';
import type { AppDashboardKpis, RequestSummary } from '@workspace/api-client-react';

type NotificationItem = {
  id: string;
  title: string;
  body?: string | null;
  createdAt: string;
  isRead?: boolean;
  resourceType?: string | null;
  resourceId?: string | null;
};

type PilotageDeskProps = {
  actor: RequestActorKind;
  kpis: AppDashboardKpis;
  workload: ActionWorkload;
  circuit: CircuitStep[];
  treatmentRate: number | null;
  queue: RequestSummary[];
  primary: RequestSummary | null;
  listedTotal: number;
  activityBreakdown: StatusCount[];
  notifications: NotificationItem[];
  onOpenRequest: (id: string) => void;
  onOpenQueue: () => void;
};

function statusTone(status: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  switch (status) {
    case 'approved':
      return 'success';
    case 'rejected':
    case 'cancelled':
    case 'returned_for_correction':
      return 'danger';
    case 'submitted':
    case 'forwarded':
      return 'warning';
    case 'under_review':
      return 'info';
    default:
      return 'neutral';
  }
}

function notificationHref(item: NotificationItem): string {
  if (item.resourceType === 'request' && item.resourceId) {
    return appRoutes.requestDetail(item.resourceId);
  }
  return appRoutes.notifications;
}

function fileTitle(actor: RequestActorKind): string {
  if (actor === 'dvs') return 'À trancher';
  if (actor === 'drena') return 'À instruire';
  return 'Vos dossiers';
}

export function PilotageDesk({
  actor,
  kpis,
  workload,
  circuit,
  treatmentRate: rate,
  queue,
  primary,
  listedTotal,
  activityBreakdown,
  notifications,
  onOpenRequest,
  onOpenQueue,
}: PilotageDeskProps) {
  const actionCopy = primary ? primaryActionCopy(actor, primary) : null;
  const recent = useMemo(() => notifications.slice(0, 4), [notifications]);
  const queuePreview = useMemo(
    () => queue.filter((row) => row.id !== primary?.id).slice(0, 6),
    [primary?.id, queue],
  );
  const typeTotal = activityBreakdown.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="pilot-desk pilot-desk--board">
      <div className="pilot-workboard">
        <section className="pilot-today" aria-labelledby="pilot-today-title">
          <header className="pilot-pane-head">
            <h2 id="pilot-today-title">
              <Inbox size={15} strokeWidth={2} aria-hidden="true" />
              {fileTitle(actor)}
            </h2>
            {workload.overdue > 0 ? (
              <span className="pilot-pane-flag">
                <Timer size={13} aria-hidden="true" />
                {workload.overdue.toLocaleString('fr-FR')} retard
              </span>
            ) : null}
          </header>

          {actionCopy && primary ? (
            <article className="pilot-today-card">
              <div>
                <strong>{primary.activityTitle ?? actionCopy.title}</strong>
                <p>
                  {primary.establishmentName}
                  {primary.activityTitle
                    ? ` · ${REQUEST_STATUS_LABELS[primary.status] ?? primary.status}`
                    : ''}
                </p>
              </div>
              <button type="button" className="dash-chip-btn" onClick={() => onOpenRequest(primary.id)}>
                {actionCopy.cta}
              </button>
            </article>
          ) : (
            <p className="pilot-today-empty">Rien à traiter.</p>
          )}

          {queuePreview.length > 0 ? (
            <ul className="pilot-today-list">
              {queuePreview.map((row) => (
                <li key={row.id}>
                  <button type="button" onClick={() => onOpenRequest(row.id)}>
                    <span>
                      <strong>{row.activityTitle ?? 'Demande d’autorisation'}</strong>
                      <em>{row.establishmentName}</em>
                    </span>
                    <DashStatusDot
                      label={REQUEST_STATUS_LABELS[row.status] ?? row.status}
                      tone={statusTone(row.status)}
                    />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <footer className="pilot-today-foot">
            <button type="button" className="pilot-text-link" onClick={onOpenQueue}>
              <FolderOpen size={14} aria-hidden="true" />
              File complète
            </button>
          </footer>
        </section>

        <aside className="pilot-side" aria-label="Indicateurs du périmètre">
          <section className="pilot-facts" aria-labelledby="pilot-facts-title">
            <header className="pilot-pane-head">
              <h2 id="pilot-facts-title">
                <GitBranch size={15} strokeWidth={2} aria-hidden="true" />
                Circuit
              </h2>
              {rate != null ? <span>{rate} %</span> : null}
            </header>
            <dl className="pilot-fact-grid">
              {actor !== 'establishment' ? (
                <div>
                  <dt>
                    <Building2 size={13} aria-hidden="true" /> Établissements
                  </dt>
                  <dd>{kpis.establishments.toLocaleString('fr-FR')}</dd>
                </div>
              ) : null}
              <div>
                <dt>
                  <CalendarDays size={13} aria-hidden="true" /> Activités
                </dt>
                <dd>{kpis.activities.toLocaleString('fr-FR')}</dd>
              </div>
              <div>
                <dt>
                  <FolderOpen size={13} aria-hidden="true" /> Dossiers
                </dt>
                <dd>{listedTotal.toLocaleString('fr-FR')}</dd>
              </div>
            </dl>
            <ol className="pilot-circuit-strip">
              {circuit.map((step) => (
                <li key={step.key} className={step.current ? 'is-current' : undefined}>
                  <Link href={step.href}>
                    <strong>{step.count.toLocaleString('fr-FR')}</strong>
                    <span>{step.label}</span>
                  </Link>
                </li>
              ))}
            </ol>
            {activityBreakdown.length > 0 ? (
              <ul className="pilot-type-list">
                {activityBreakdown.slice(0, 4).map((item) => {
                  const percent = typeTotal > 0 ? Math.round((item.count / typeTotal) * 100) : 0;
                  return (
                    <li key={item.key}>
                      <span>{item.label}</span>
                      <strong>
                        {item.count.toLocaleString('fr-FR')}
                        <em>{percent} %</em>
                      </strong>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>

          <section className="pilot-feed" aria-labelledby="pilot-activity-title">
            <header className="pilot-pane-head">
              <h2 id="pilot-activity-title">
                <Bell size={15} strokeWidth={2} aria-hidden="true" />
                Activité
              </h2>
              <Link href={appRoutes.notifications}>Tout</Link>
            </header>
            {recent.length === 0 ? (
              <p className="pilot-today-empty">Aucune alerte.</p>
            ) : (
              <ul className="pilot-side-list">
                {recent.map((item) => (
                  <li key={item.id}>
                    <Link href={notificationHref(item)}>
                      <strong>{item.title}</strong>
                      <time>{formatShortDate(item.createdAt)}</time>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
