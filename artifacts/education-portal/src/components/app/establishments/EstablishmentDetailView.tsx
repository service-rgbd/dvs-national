import { useEffect, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  Check,
  FileText,
  Folder,
  GraduationCap,
  Home,
  Landmark,
  Leaf,
  Loader2,
  Map as MapIcon,
  MapPin,
  Phone,
  QrCode,
  Shield,
  Users,
} from 'lucide-react';
import { Link } from 'wouter';
import type { ActivitySummary, EstablishmentDetail } from '@workspace/api-client-react';
import { useListActivities, useListPublicActivities } from '@workspace/api-client-react';

import {
  EstablishmentFicheEditButton,
  EstablishmentFicheEditor,
  useCanEditOwnEstablishment,
} from '@/components/app/establishments/EstablishmentFicheEditor';
import { EstablishmentPortalActivityGate } from '@/components/app/establishments/EstablishmentPortalActivityGate';
import { EstablishmentAvatar } from '@/components/public/EstablishmentAvatar';
import { establishmentStatusLabel } from '@/components/public/EstablishmentRecord';
import { parseActivityRubrics } from '@/config/activity-rubrics';
import { appRoutes } from '@/content/routes';
import { establishmentAvatarSource } from '@/lib/establishment-avatar';
import { liveQueryHookOptions } from '@/lib/query-sync';

type EstablishmentDetailViewProps = {
  data: EstablishmentDetail;
};

type FicheTab = 'administrative' | 'results' | 'path' | 'documents';

type Fact = {
  id: string;
  label: string;
  value: string;
  empty: boolean;
  icon: LucideIcon;
};

const EMPTY = 'Non renseigné';

const TEACHING_ORDER_LABELS: Record<string, string> = {
  LAIC: 'Enseignement laïc',
  CATHOLIQUE: 'Enseignement catholique',
  ISLAMIQUE: 'Enseignement islamique',
  METHODISTE: 'Enseignement méthodiste',
  AUTRE_CONFESSION: 'Autre confession',
};

const TABS: { id: FicheTab; label: string; short: string; icon: LucideIcon }[] = [
  { id: 'administrative', label: 'Fiche administrative', short: 'Fiche', icon: FileText },
  { id: 'results', label: 'Résultats', short: 'Résultats', icon: BarChart3 },
  { id: 'path', label: 'Parcours scolaire', short: 'Parcours', icon: CalendarDays },
  { id: 'documents', label: 'Documents', short: 'Documents', icon: Folder },
];

function filled(value: string | null | undefined): string | null {
  const text = value?.trim();
  return text ? text : null;
}

function shown(value: string | null | undefined): string {
  return filled(value) ?? EMPTY;
}

function teachingValue(value: string | null | undefined): string {
  const raw = filled(value);
  if (!raw) return EMPTY;
  return TEACHING_ORDER_LABELS[raw] ?? raw;
}

function mergeActivities(primary: ActivitySummary[], extra: ActivitySummary[]): ActivitySummary[] {
  const map = new Map<string, ActivitySummary>();
  for (const activity of [...primary, ...extra]) map.set(activity.id, activity);
  return [...map.values()];
}

function rubricIcon(type: string): LucideIcon {
  const first = parseActivityRubrics(type)[0] ?? '';
  if (first === 'Nature et Science') return Leaf;
  if (first === 'Histoire et Culture' || first === 'Institutions et citoyenneté') return Landmark;
  if (first === 'Sport et Loisirs') return Activity;
  return BookOpen;
}

function FactList({ rows, withIcons = false }: { rows: Fact[]; withIcons?: boolean }) {
  return (
    <dl className="est-app-rows">
      {rows.map((row) => {
        const Icon = row.icon;
        return (
          <div key={row.id} className="est-app-row">
            <dt>
              {withIcons ? <Icon size={16} strokeWidth={2.1} aria-hidden="true" /> : null}
              {row.label}
            </dt>
            <dd className={row.empty ? 'is-empty' : undefined}>{row.value}</dd>
          </div>
        );
      })}
    </dl>
  );
}

function EstablishmentActivities({ establishmentId }: { establishmentId: string }) {
  const activitiesQuery = useListActivities({ page: 1, pageSize: 50 }, liveQueryHookOptions());
  const publicActivitiesQuery = useListPublicActivities(
    { establishmentId, page: 1, pageSize: 50 },
    liveQueryHookOptions(),
  );

  const activities = mergeActivities(
    publicActivitiesQuery.data?.data ?? [],
    (activitiesQuery.data?.data ?? []).filter((activity) => activity.establishmentId === establishmentId),
  );

  const loading = activitiesQuery.isLoading || publicActivitiesQuery.isLoading;
  const bothFailed = activitiesQuery.isError && publicActivitiesQuery.isError;

  return (
    <section className="est-app-activities" aria-labelledby="est-activities-heading">
      <div className="est-app-card-head">
        <BarChart3 size={18} strokeWidth={2.1} aria-hidden="true" />
        <h2 id="est-activities-heading">Activités</h2>
      </div>
      {loading && activities.length === 0 ? (
        <p className="est-app-inline" role="status">
          <Loader2 className="spin" size={16} aria-hidden="true" />
          Chargement des activités…
        </p>
      ) : null}
      {!loading && bothFailed && activities.length === 0 ? (
        <p className="est-app-empty-copy">Les activités de cet établissement ne sont pas disponibles pour le moment.</p>
      ) : null}
      {!loading && !bothFailed && activities.length === 0 ? (
        <p className="est-app-empty-copy">Aucune activité enregistrée pour cet établissement.</p>
      ) : null}
      {activities.length > 0 ? (
        <ul className="est-app-activity-list">
          {activities.map((activity) => {
            const Icon = rubricIcon(activity.type);
            const rubric = parseActivityRubrics(activity.type).join(' · ');
            const title = filled(activity.title);
            const description = filled(activity.description);
            const location = filled(activity.location);
            return (
              <li key={activity.id}>
                <Link href={appRoutes.activityDetail(activity.id)} className="est-app-activity">
                  <span className="est-app-activity-icon" aria-hidden="true">
                    <Icon size={18} strokeWidth={2.1} />
                  </span>
                  <span className="est-app-activity-id">
                    <span className="est-app-activity-rubric">{rubric || EMPTY}</span>
                    <span className={title ? 'est-app-activity-title' : 'est-app-activity-title is-empty'}>
                      {title ?? EMPTY}
                    </span>
                  </span>
                  <span className={description ? 'est-app-activity-text' : 'est-app-activity-text is-empty'}>
                    {description ?? EMPTY}
                  </span>
                  <span className={location ? 'est-app-activity-place' : 'est-app-activity-place is-empty'}>
                    <MapPin size={14} strokeWidth={2.2} aria-hidden="true" />
                    Lieu : {location ?? EMPTY}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

function EmptyTab({
  id,
  labelledBy,
  title,
  text,
}: {
  id: string;
  labelledBy: string;
  title: string;
  text: string;
}) {
  return (
    <section className="est-app-empty" role="tabpanel" id={id} aria-labelledby={labelledBy}>
      <h2>{title}</h2>
      <p>{text}</p>
    </section>
  );
}

export function EstablishmentDetailView({ data }: EstablishmentDetailViewProps) {
  const [tab, setTab] = useState<FicheTab>('administrative');
  const [editing, setEditing] = useState(false);
  const canEdit = useCanEditOwnEstablishment(data.id);

  useEffect(() => {
    setEditing(false);
  }, [data.id]);
  const statusLabel = establishmentStatusLabel(data.status);
  const statusTone =
    data.status === 'active' ? 'is-on' : data.status === 'pending' ? 'is-wait' : 'is-off';

  const placeRows: Fact[] = [
    {
      id: 'region',
      label: 'Région',
      value: shown(data.region.name),
      empty: !filled(data.region.name),
      icon: MapPin,
    },
    {
      id: 'dren',
      label: 'DREN',
      value: shown(data.drena.name),
      empty: !filled(data.drena.name),
      icon: Building2,
    },
    {
      id: 'ddena',
      label: 'DDENA',
      value: shown(data.ddena?.name),
      empty: !filled(data.ddena?.name),
      icon: Shield,
    },
    {
      id: 'department',
      label: 'Département',
      value: shown(data.department?.name),
      empty: !filled(data.department?.name),
      icon: MapIcon,
    },
    {
      id: 'locality',
      label: 'Localité',
      value: shown(data.locality.name),
      empty: !filled(data.locality.name),
      icon: MapPin,
    },
  ];

  const teachingRows: Fact[] = [
    {
      id: 'order',
      label: "Ordre d'enseignement",
      value: teachingValue(data.teachingOrder),
      empty: !filled(data.teachingOrder),
      icon: GraduationCap,
    },
    {
      id: 'authorized',
      label: 'Cycle autorisé',
      value: shown(data.authorizedCycle),
      empty: !filled(data.authorizedCycle),
      icon: BookOpen,
    },
    {
      id: 'recognized',
      label: 'Cycle reconnu',
      value: shown(data.recognizedCycle),
      empty: !filled(data.recognizedCycle),
      icon: BookOpen,
    },
    {
      id: 'list',
      label: 'N° de liste',
      value: data.listNumber != null ? String(data.listNumber) : EMPTY,
      empty: data.listNumber == null,
      icon: FileText,
    },
  ];

  const contactRows: Fact[] = [
    {
      id: 'email',
      label: 'Courriel',
      value: shown(data.email),
      empty: !filled(data.email),
      icon: Phone,
    },
    {
      id: 'contacts',
      label: 'Contacts',
      value: shown(data.contacts),
      empty: !filled(data.contacts),
      icon: Phone,
    },
  ];

  return (
    <article className="est-app-fiche">
      <nav className="est-app-crumb" aria-label="Fil d'Ariane">
        <Link href={appRoutes.app}>
          <Home size={14} strokeWidth={2.2} aria-hidden="true" />
          Accueil
        </Link>
        <span aria-hidden="true">&gt;</span>
        <Link href={appRoutes.establishments}>Établissements</Link>
        <span aria-hidden="true">&gt;</span>
        <span aria-current="page">{data.name}</span>
      </nav>

      <header className="est-app-head">
        <div className="est-app-identity">
          <EstablishmentAvatar
            {...establishmentAvatarSource(data)}
            className="est-app-mark est-app-mark--photo"
            variant="square"
          />
          <span className="est-app-mark est-app-mark--glyph" aria-hidden="true">
            <GraduationCap size={26} strokeWidth={2.1} />
          </span>
          <div className="est-app-identity-copy">
            <h1>{data.name}</h1>
            <p>
              {shown(data.establishmentCode)} · {shown(data.locality.name)} · {shown(data.drena.name)}
            </p>
          </div>
        </div>
        <div className="est-app-head-actions">
          <EstablishmentFicheEditButton
            visible={canEdit}
            open={editing}
            onOpen={() => {
              setTab('administrative');
              setEditing(true);
            }}
          />
          <Link href={appRoutes.establishments} className="est-app-back">
            <ArrowLeft size={16} aria-hidden="true" />
            Annuaire
          </Link>
        </div>
      </header>

      <ul className="est-app-kpis" aria-label="Repères de l'établissement">
        <li className="est-app-kpi">
          <span className="est-app-kpi-icon" aria-hidden="true">
            <QrCode size={18} strokeWidth={2.1} />
          </span>
          <span className="est-app-kpi-copy">
            <strong className={filled(data.establishmentCode) ? undefined : 'is-empty'}>
              {shown(data.establishmentCode)}
            </strong>
            <span>Code élève</span>
          </span>
        </li>
        <li className="est-app-kpi">
          <span className="est-app-kpi-icon" aria-hidden="true">
            <Users size={18} strokeWidth={2.1} />
          </span>
          <span className="est-app-kpi-copy">
            <strong className={filled(data.locality.name) ? undefined : 'is-empty'}>
              {shown(data.locality.name)}
            </strong>
            <span>Commune</span>
          </span>
        </li>
        <li className="est-app-kpi">
          <span className="est-app-kpi-icon" aria-hidden="true">
            <Landmark size={18} strokeWidth={2.1} />
          </span>
          <span className="est-app-kpi-copy">
            <strong className={filled(data.drena.name) ? undefined : 'is-empty'}>
              {shown(data.drena.name)}
            </strong>
            <span>DREN</span>
          </span>
        </li>
        <li className="est-app-kpi">
          <span className="est-app-kpi-icon" aria-hidden="true">
            <Activity size={18} strokeWidth={2.1} />
          </span>
          <span className="est-app-kpi-copy">
            <strong className={`est-app-status ${statusTone}`}>
              {data.status === 'active' ? <Check size={14} strokeWidth={2.8} aria-hidden="true" /> : null}
              {statusLabel}
            </strong>
            <span>Statut</span>
          </span>
        </li>
      </ul>

      <div className="est-app-tabs" role="tablist" aria-label="Sections de la fiche">
        {TABS.map((item) => {
          const Icon = item.icon;
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`est-tab-${item.id}`}
              className={selected ? 'est-app-tab is-active' : 'est-app-tab'}
              aria-selected={selected}
              aria-controls={`est-panel-${item.id}`}
              onClick={() => setTab(item.id)}
            >
              <Icon size={16} strokeWidth={2.1} aria-hidden="true" />
              <span className="est-app-tab-full">{item.label}</span>
              <span className="est-app-tab-short">{item.short}</span>
            </button>
          );
        })}
      </div>

      {tab === 'administrative' ? (
        <div role="tabpanel" id="est-panel-administrative" aria-labelledby="est-tab-administrative">
          {editing && canEdit ? (
            <EstablishmentFicheEditor key={data.id} data={data} onClose={() => setEditing(false)} />
          ) : null}
          <div className="est-app-grid">
            <section className="est-app-card" aria-labelledby="est-general-heading">
              <div className="est-app-card-head">
                <Users size={18} strokeWidth={2.1} aria-hidden="true" />
                <h2 id="est-general-heading">Informations générales</h2>
              </div>
              <div className="est-app-general">
                <EstablishmentAvatar
                  {...establishmentAvatarSource(data)}
                  className="est-app-general-avatar"
                  variant="rounded"
                />
                <FactList rows={placeRows} withIcons />
              </div>
            </section>

            <div className="est-app-stack">
              <section className="est-app-card est-app-card--mint" aria-labelledby="est-school-heading">
                <div className="est-app-card-head">
                  <BookOpen size={18} strokeWidth={2.1} aria-hidden="true" />
                  <h2 id="est-school-heading">Enseignement</h2>
                </div>
                <FactList rows={teachingRows} />
              </section>
              <section className="est-app-card est-app-card--mint" aria-labelledby="est-contact-heading">
                <div className="est-app-card-head">
                  <Phone size={18} strokeWidth={2.1} aria-hidden="true" />
                  <h2 id="est-contact-heading">Coordonnées</h2>
                </div>
                <FactList rows={contactRows} />
              </section>
            </div>
          </div>

          <EstablishmentPortalActivityGate establishment={data} />
          <EstablishmentActivities establishmentId={data.id} />
        </div>
      ) : null}

      {tab === 'results' ? (
        <EmptyTab
          id="est-panel-results"
          labelledBy="est-tab-results"
          title="Résultats"
          text="Aucun résultat n'est enregistré pour cet établissement."
        />
      ) : null}

      {tab === 'path' ? (
        <EmptyTab
          id="est-panel-path"
          labelledBy="est-tab-path"
          title="Parcours scolaire"
          text="Aucun parcours scolaire n'est enregistré pour cet établissement."
        />
      ) : null}

      {tab === 'documents' ? (
        <EmptyTab
          id="est-panel-documents"
          labelledBy="est-tab-documents"
          title="Documents"
          text="Aucun document n'est enregistré sur cette fiche."
        />
      ) : null}
    </article>
  );
}
