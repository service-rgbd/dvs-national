import {
  BookOpen,
  Briefcase,
  Factory,
  FerrisWheel,
  Landmark,
  Leaf,
  Palette,
  Scale,
  Trophy,
  type LucideIcon,
} from 'lucide-react';

import { ACTIVITY_RUBRICS, type ActivityRubric } from '@/config/activity-rubrics';

type BreakdownItem = {
  key: string;
  label: string;
  count: number;
};

type StatisticsChartsProps = {
  requestsByStatus: BreakdownItem[];
  activitiesByType: BreakdownItem[];
  periodLabel: string;
};

const RUBRIC_ICONS: Record<ActivityRubric, LucideIcon> = {
  'Nature et Science': Leaf,
  'Histoire et Culture': Landmark,
  'Économie et métiers': Briefcase,
  'Art et Créativité': Palette,
  'Sport et Loisirs': Trophy,
  "Parc d'attraction et centre aéré": FerrisWheel,
  'Institutions et citoyenneté': Scale,
  'Entreprise et Industries': Factory,
};

function countOf(items: BreakdownItem[], keys: string[]): number {
  return items.reduce((sum, item) => (keys.includes(item.key) ? sum + item.count : sum), 0);
}

function rubricIcon(label: string): LucideIcon {
  const match = ACTIVITY_RUBRICS.find((rubric) => label.includes(rubric));
  return match ? RUBRIC_ICONS[match] : BookOpen;
}

function share(count: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((count / total) * 100);
}

const DONUT_R = 38;
const DONUT_C = 2 * Math.PI * DONUT_R;
const DONUT_GAP = 4.5;

type DonutSlice = { color: string; value: number };

function DonutRing({ slices, total }: { slices: DonutSlice[]; total: number }) {
  const visible: DonutSlice[] = total === 0 ? [{ color: '#dce6e0', value: 1 }] : slices.filter((slice) => slice.value > 0);
  const sum = visible.reduce((acc, slice) => acc + slice.value, 0);
  const gap = visible.length > 1 ? DONUT_GAP : 0;
  const usable = Math.max(DONUT_C - gap * visible.length, 0);
  let cursor = 0;

  return (
    <svg viewBox="0 0 100 100" className="stats-board-donut-svg" aria-hidden="true">
      <circle className="stats-board-donut-track" cx="50" cy="50" r={DONUT_R} />
      {visible.map((slice, index) => {
        const length = (slice.value / sum) * usable;
        const offset = cursor + gap / 2;
        cursor += length + gap;
        return (
          <circle
            key={`${slice.color}-${index}`}
            className="stats-board-donut-arc"
            cx="50"
            cy="50"
            r={DONUT_R}
            stroke={slice.color}
            strokeDasharray={`${length} ${DONUT_C - length}`}
            strokeDashoffset={-offset}
          />
        );
      })}
    </svg>
  );
}

export function StatisticsCharts({ requestsByStatus, activitiesByType, periodLabel }: StatisticsChartsProps) {
  const validated = countOf(requestsByStatus, ['approved']);
  const rejected = countOf(requestsByStatus, ['rejected']);
  const total = requestsByStatus.reduce((sum, item) => sum + item.count, 0);
  const ongoing = Math.max(0, total - validated - rejected);
  const validatedShare = share(validated, total);
  const ongoingShare = share(ongoing, total);
  const rejectedShare = Math.max(0, 100 - validatedShare - ongoingShare);
  const activityMax = Math.max(...activitiesByType.map((item) => item.count), 1);
  const allValidated = total > 0 && ongoing === 0 && rejected === 0;
  const slices: DonutSlice[] = [
    { color: '#008751', value: validated },
    { color: '#8a98a6', value: ongoing },
    { color: '#f77f00', value: rejected },
  ];

  return (
    <div className="stats-board-charts">
      <section className="stats-board-card" aria-labelledby="requests-chart-heading">
        <header className="stats-board-card-head">
          <div>
            <h2 id="requests-chart-heading">Demandes par statut</h2>
            <p>Répartition du circuit d’autorisation.</p>
          </div>
          <span className="stats-board-month">{periodLabel}</span>
        </header>
        <div className="stats-board-donut-row">
          <div className="stats-board-donut" aria-hidden="true">
            <DonutRing slices={slices} total={total} />
            <span className="stats-board-donut-center">
              <strong>{total.toLocaleString('fr-FR')}</strong>
              <small>dossiers</small>
            </span>
          </div>
          <ul className="stats-board-legend">
            <li>
              <i className="is-green" />
              <span>Validée</span>
              <strong>{validated.toLocaleString('fr-FR')}</strong>
              <em>{total === 0 ? '0 %' : `${validatedShare} %`}</em>
            </li>
            <li>
              <i className="is-gray" />
              <span>En cours</span>
              <strong>{ongoing.toLocaleString('fr-FR')}</strong>
              <em>{total === 0 ? '0 %' : `${ongoingShare} %`}</em>
            </li>
            <li>
              <i className="is-orange" />
              <span>Rejetée</span>
              <strong>{rejected.toLocaleString('fr-FR')}</strong>
              <em>{total === 0 ? '0 %' : `${rejectedShare} %`}</em>
            </li>
          </ul>
        </div>
        <p className="stats-board-note">
          <span aria-hidden="true">✓</span>
          <span>
            <strong>
              {allValidated
                ? 'Toutes vos demandes sont validées.'
                : total === 0
                  ? 'Aucune demande pour le moment.'
                  : 'Des dossiers restent dans le circuit.'}
            </strong>
            {allValidated ? 'Aucune action requise pour le moment.' : 'Les comptes suivent le périmètre connecté.'}
          </span>
        </p>
      </section>

      <section className="stats-board-card" aria-labelledby="activities-chart-heading">
        <header className="stats-board-card-head">
          <div>
            <h2 id="activities-chart-heading">Activités par type</h2>
            <p>Volume des sorties selon la nature.</p>
          </div>
          <span className="stats-board-month">{periodLabel}</span>
        </header>
        {activitiesByType.length === 0 ? (
          <p className="stats-board-empty">Aucune activité dans ce périmètre.</p>
        ) : (
          <ul className="stats-board-types">
            {activitiesByType.map((item) => {
              const Icon = rubricIcon(item.label);
              const width = Math.round((item.count / activityMax) * 100);
              return (
                <li key={item.key} title={item.label}>
                  <span className="stats-board-type-icon" aria-hidden="true">
                    <Icon size={18} strokeWidth={1.75} />
                  </span>
                  <span className="stats-board-type-label">{item.label}</span>
                  <span className="stats-board-type-track" aria-hidden="true">
                    <i style={{ width: `${Math.max(width, item.count > 0 ? 8 : 0)}%` }} />
                  </span>
                  <strong>{item.count.toLocaleString('fr-FR')}</strong>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
