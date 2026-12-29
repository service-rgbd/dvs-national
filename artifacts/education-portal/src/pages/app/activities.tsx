import { MobileModuleSelect } from '@/components/app/layout/MobileModuleSelect';
import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import {
  Briefcase,
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Factory,
  FlaskConical,
  GraduationCap,
  Landmark,
  Layers,
  LayoutGrid,
  Leaf,
  MapPin,
  MoreHorizontal,
  Palette,
  ScrollText,
  Search,
  TreePine,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { Link, useLocation } from 'wouter';

import { ActivityComposeDialog } from '@/components/app/activities/ActivityComposeDialog';
import { AppPage } from '@/components/app/AppPage';
import { pageCountOf, pageSlice } from '@/components/app/ListPager';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import {
  ACTIVITY_RUBRICS,
  activityIncludesRubric,
  primaryActivityRubric,
  type ActivityRubric,
} from '@/config/activity-rubrics';
import { getRequestActorKind } from '@/config/request-permissions';
import { canRegisterActivityOnPortal } from '@/config/simplified-outings';
import { appRoutes } from '@/content/routes';
import { filterAndSortActivities } from '@/lib/activity-filters';
import { liveQueryHookOptions } from '@/lib/query-sync';
import '@/styles/activities.css';
import { useGetAppDashboard, useListActivities, type ActivitySummary } from '@workspace/api-client-react';

const PAGE_SIZE = 4;

const PRIMARY_RUBRICS = [
  'Nature et Science',
  'Art et Créativité',
  'Sport et Loisirs',
  'Économie et métiers',
] as const satisfies readonly ActivityRubric[];

const MORE_RUBRICS = ACTIVITY_RUBRICS.filter(
  (rubric) => !PRIMARY_RUBRICS.includes(rubric as (typeof PRIMARY_RUBRICS)[number]),
);

const FILTER_ICON: Record<ActivityRubric, LucideIcon> = {
  'Nature et Science': Leaf,
  'Art et Créativité': Palette,
  'Sport et Loisirs': Trophy,
  'Économie et métiers': Briefcase,
  'Histoire et Culture': ScrollText,
  "Parc d'attraction et centre aéré": TreePine,
  'Institutions et citoyenneté': Landmark,
  'Entreprise et Industries': Factory,
};

const ROW_ICON: Record<ActivityRubric, LucideIcon> = {
  ...FILTER_ICON,
  'Nature et Science': FlaskConical,
};

type RubricFilter = 'all' | ActivityRubric;

type OpenMenu =
  | { kind: 'more'; top: number; left: number; width: number }
  | { kind: 'row'; activityId: string; top: number; left: number; width: number };

function formatShortDate(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function startOfToday(): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now.getTime();
}

function countActiveRubrics(activities: ActivitySummary[]): number {
  return ACTIVITY_RUBRICS.filter((rubric) =>
    activities.some((activity) => activityIncludesRubric(activity.type, rubric)),
  ).length;
}

function countUpcoming(activities: ActivitySummary[]): number {
  const today = startOfToday();
  return activities.filter((activity) => {
    if (!activity.scheduledAt) return false;
    const time = new Date(activity.scheduledAt).getTime();
    return !Number.isNaN(time) && time >= today;
  }).length;
}

function pageWindow(current: number, count: number): number[] {
  const width = Math.min(3, count);
  let start = Math.max(1, current - 1);
  const end = Math.min(count, start + width - 1);
  start = Math.max(1, end - width + 1);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function sameMenu(current: OpenMenu | null, next: OpenMenu): boolean {
  if (!current || current.kind !== next.kind) return false;
  if (current.kind === 'row' && next.kind === 'row') return current.activityId === next.activityId;
  return true;
}

function placeMenu(
  button: HTMLElement,
  width: number,
  estimatedHeight: number,
): { top: number; left: number; width: number } {
  const rect = button.getBoundingClientRect();
  const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
  let top = rect.bottom + 6;
  if (top + estimatedHeight > window.innerHeight - 8) {
    top = Math.max(8, rect.top - estimatedHeight - 6);
  }
  return { top, left, width };
}

function ActivityMark({ activity }: { activity: ActivitySummary }) {
  const rubric = primaryActivityRubric(activity.type);
  const Icon = rubric ? ROW_ICON[rubric] : CalendarDays;
  const description = activity.description?.trim();
  return (
    <div className="act-board-activity">
      <span className="act-board-activity-icon" aria-hidden="true">
        <Icon size={18} strokeWidth={1.75} />
      </span>
      <div className="act-board-activity-copy">
        <strong>{activity.title}</strong>
        {description ? <p>{description}</p> : null}
      </div>
    </div>
  );
}

function PlaceCell({ location }: { location?: string | null }) {
  const place = location?.trim();
  if (!place) return <span className="act-board-dash">—</span>;
  return (
    <span className="act-board-place">
      <MapPin size={14} aria-hidden="true" />
      {place}
    </span>
  );
}

function DateCell({ value }: { value?: string | null }) {
  const label = formatShortDate(value);
  if (!label) return <span className="act-board-dash">—</span>;
  return (
    <span className="act-board-date">
      <CalendarDays size={14} aria-hidden="true" />
      <time dateTime={value ?? undefined}>{label}</time>
    </span>
  );
}

export default function AppActivitiesPage() {
  const { data: dashboardData } = useGetAppDashboard(liveQueryHookOptions());
  const profile = dashboardData?.profile;
  const actor = getRequestActorKind(profile?.primaryRoleCode ?? '');
  const canCreate =
    actor === 'establishment' &&
    canRegisterActivityOnPortal(
      profile?.portalActivityAuthorized,
      profile?.primaryRoleCode ? [profile.primaryRoleCode] : [],
    );
  const needsEstablishment = !dashboardData?.profile.establishmentId;

  const [composeOpen, setComposeOpen] = useState(false);
  const [rubric, setRubric] = useState<RubricFilter>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const [, navigate] = useLocation();

  const { data, isLoading, isError, refetch } = useListActivities(
    { page: 1, pageSize: 100 },
    liveQueryHookOptions(),
  );
  const activities = data?.data ?? [];
  const registeredCount = data?.pagination.total ?? activities.length;

  const visible = useMemo(
    () =>
      filterAndSortActivities(activities, {
        query,
        type: rubric === 'all' ? '' : rubric,
        period: 'all',
        sort: 'date-desc',
      }),
    [activities, query, rubric],
  );

  const activeRubrics = useMemo(() => countActiveRubrics(activities), [activities]);
  const upcomingCount = useMemo(() => countUpcoming(activities), [activities]);
  const todayLabel = formatShortDate(new Date().toISOString()) ?? '';

  useEffect(() => {
    setPage(1);
  }, [query, rubric]);

  useEffect(() => {
    if (!menu) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element)) {
        setMenu(null);
        return;
      }
      if (target.closest('[data-act-menu], [data-act-menu-trigger]')) return;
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

  const pageCount = pageCountOf(visible.length, PAGE_SIZE);
  const safePage = Math.min(page, pageCount);
  const paged = pageSlice(visible, safePage, PAGE_SIZE);
  const rangeStart = visible.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, visible.length);
  const pages = pageWindow(safePage, pageCount);
  const moreActive = rubric !== 'all' && MORE_RUBRICS.includes(rubric);
  const MoreIcon = moreActive ? FILTER_ICON[rubric] : ChevronDown;

  function openActivity(activityId: string) {
    navigate(appRoutes.activityDetail(activityId));
  }

  function toggleMenu(event: MouseEvent<HTMLButtonElement>, next: OpenMenu) {
    event.stopPropagation();
    setMenu((current) => (sameMenu(current, next) ? null : next));
  }

  const emptyMessage =
    activities.length === 0
      ? actor === 'establishment' && !canCreate
        ? 'Enregistrement d’activité : contactez la DVS après l’entretien pour obtenir le feu vert.'
        : canCreate
          ? 'Aucune activité. Créez une fiche (titre, description).'
          : 'Aucune activité dans ce périmètre.'
      : query.trim()
        ? 'Aucune activité ne correspond à cette recherche.'
        : 'Aucune activité dans cette rubrique.';

  return (
    <AppPage hideHeading title="Activités" className="ref-page ref-page--activities">
      <AppProPageShell>
        {canCreate ? (
          <ActivityComposeDialog
            open={composeOpen}
            onOpenChange={setComposeOpen}
            needsEstablishment={needsEstablishment}
            establishmentName={
              dashboardData?.profile.establishmentId ? dashboardData.profile.scopeLabel : undefined
            }
            drenaName={profile?.drenaName}
            initialRubric={rubric === 'all' ? undefined : rubric}
          />
        ) : null}

        <div className="act-board">
          <header className="act-board-head">
            <div className="act-board-title">
              <span className="act-board-mark" aria-hidden="true">
                <GraduationCap size={26} strokeWidth={1.75} />
              </span>
              <div>
                <h1>Activités</h1>
                <p>Consultez et gérez les activités pédagogiques de votre établissement.</p>
              </div>
            </div>
            <p className="act-board-today">
              <CalendarDays size={16} aria-hidden="true" />
              Aujourd’hui : {todayLabel}
            </p>
          </header>

          <ul className="act-board-kpis">
            <li>
              <span className="act-board-kpi-icon" aria-hidden="true">
                <CalendarDays size={18} strokeWidth={1.75} />
              </span>
              <div>
                <strong>{isLoading ? '—' : registeredCount.toLocaleString('fr-FR')}</strong>
                <span>Activités enregistrées</span>
              </div>
            </li>
            <li>
              <span className="act-board-kpi-icon" aria-hidden="true">
                <Layers size={18} strokeWidth={1.75} />
              </span>
              <div>
                <strong>{isLoading ? '—' : activeRubrics.toLocaleString('fr-FR')}</strong>
                <span>Catégories actives</span>
              </div>
            </li>
            <li>
              <span className="act-board-kpi-icon" aria-hidden="true">
                <Clock size={18} strokeWidth={1.75} />
              </span>
              <div>
                <strong>{isLoading ? '—' : upcomingCount.toLocaleString('fr-FR')}</strong>
                <span>Activités à venir</span>
              </div>
            </li>
          </ul>

          <MobileModuleSelect label="Catégorie" value={rubric} options={[{value:"all",label:"Toutes les catégories"},...ACTIVITY_RUBRICS.map(item=>({value:item,label:item}))]} onChange={value=>setRubric(value as RubricFilter)} />
          <div className="act-board-filters" role="toolbar" aria-label="Rubriques">
            <button
              type="button"
              className={rubric === 'all' ? 'act-board-chip is-active' : 'act-board-chip'}
              aria-pressed={rubric === 'all'}
              onClick={() => setRubric('all')}
            >
              <LayoutGrid size={16} aria-hidden="true" />
              Toutes les catégories
            </button>
            {PRIMARY_RUBRICS.map((item) => {
              const Icon = FILTER_ICON[item];
              const active = rubric === item;
              return (
                <button
                  key={item}
                  type="button"
                  className={active ? 'act-board-chip is-active' : 'act-board-chip'}
                  aria-pressed={active}
                  onClick={() => setRubric(item)}
                >
                  <Icon size={16} aria-hidden="true" />
                  {item}
                </button>
              );
            })}
            <button
              type="button"
              className={moreActive ? 'act-board-chip act-board-more is-active' : 'act-board-chip act-board-more'}
              aria-pressed={moreActive}
              aria-expanded={menu?.kind === 'more'}
              aria-haspopup="menu"
              data-act-menu-trigger
              onClick={(event) =>
                toggleMenu(event, { kind: 'more', ...placeMenu(event.currentTarget, 280, 220) })
              }
            >
              {moreActive ? <MoreIcon size={16} aria-hidden="true" /> : null}
              {moreActive ? rubric : 'Plus'}
              <ChevronDown size={15} aria-hidden="true" />
            </button>
          </div>

          <section className="act-board-list" aria-labelledby="act-board-list-title">
            <div className="act-board-toolbar">
              <h2 id="act-board-list-title">Liste des activités</h2>
              <div className="act-board-toolbar-tools">
                <label className="act-board-search">
                  <Search size={16} aria-hidden="true" />
                  <span className="sr-only">Rechercher une activité</span>
                  <input
                    type="search"
                    value={query}
                    placeholder="Rechercher une activité..."
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
                {canCreate ? (
                  <button type="button" className="act-board-add" onClick={() => setComposeOpen(true)}>
                    <CalendarPlus size={16} aria-hidden="true" />
                    Ajouter une activité
                  </button>
                ) : null}
              </div>
            </div>

            {isLoading ? (
              <p className="act-board-state" role="status">
                Chargement des activités…
              </p>
            ) : isError ? (
              <div className="act-board-state" role="alert">
                <p>Impossible de charger les activités.</p>
                <button type="button" className="act-board-retry" onClick={() => refetch()}>
                  Réessayer
                </button>
              </div>
            ) : paged.length === 0 ? (
              <div className="act-board-state">
                <p>{emptyMessage}</p>
                {canCreate && activities.length === 0 ? (
                  <button type="button" className="act-board-add" onClick={() => setComposeOpen(true)}>
                    <CalendarPlus size={16} aria-hidden="true" />
                    Ajouter une activité
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="act-board-table-wrap">
                <table className="act-board-table">
                  <caption className="sr-only">Liste des activités pédagogiques</caption>
                  <thead>
                    <tr>
                      <th scope="col">Activité</th>
                      <th scope="col">Établissement</th>
                      <th scope="col">Lieu</th>
                      <th scope="col">Date prévue</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.map((activity) => (
                      <tr
                        key={activity.id}
                        className="act-board-row"
                        tabIndex={0}
                        onClick={() => openActivity(activity.id)}
                        onKeyDown={(event) => {
                          if (event.target !== event.currentTarget) return;
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            openActivity(activity.id);
                          }
                        }}
                      >
                        <td data-label="Activité">
                          <ActivityMark activity={activity} />
                        </td>
                        <td data-label="Établissement">{activity.establishmentName}</td>
                        <td data-label="Lieu">
                          <PlaceCell location={activity.location} />
                        </td>
                        <td data-label="Date prévue">
                          <DateCell value={activity.scheduledAt} />
                        </td>
                        <td data-label="Actions">
                          <button
                            type="button"
                            className="act-board-actions"
                            aria-label={`Actions pour ${activity.title}`}
                            aria-haspopup="menu"
                            aria-expanded={menu?.kind === 'row' && menu.activityId === activity.id}
                            data-act-menu-trigger
                            onClick={(event) =>
                              toggleMenu(event, {
                                kind: 'row',
                                activityId: activity.id,
                                ...placeMenu(event.currentTarget, 168, 52),
                              })
                            }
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

            <footer className="act-board-foot">
              <p>
                Affichage de {rangeStart.toLocaleString('fr-FR')} à {rangeEnd.toLocaleString('fr-FR')} sur{' '}
                {visible.length.toLocaleString('fr-FR')} activité{visible.length > 1 ? 's' : ''}
              </p>
              <nav className="act-board-pager" aria-label="Pagination des activités">
                <button
                  type="button"
                  aria-label="Page précédente"
                  disabled={safePage <= 1}
                  onClick={() => setPage(safePage - 1)}
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                {pages.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={item === safePage ? 'is-active' : undefined}
                    aria-current={item === safePage ? 'page' : undefined}
                    onClick={() => setPage(item)}
                  >
                    {item}
                  </button>
                ))}
                <button
                  type="button"
                  aria-label="Page suivante"
                  disabled={safePage >= pageCount}
                  onClick={() => setPage(safePage + 1)}
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </nav>
            </footer>
          </section>
        </div>

        {menu?.kind === 'more' ? (
          <div
            className="act-board-pop"
            role="menu"
            data-act-menu
            style={{ top: menu.top, left: menu.left, width: menu.width }}
          >
            {MORE_RUBRICS.map((item) => {
              const Icon = FILTER_ICON[item];
              return (
                <button
                  key={item}
                  type="button"
                  role="menuitemradio"
                  aria-checked={rubric === item}
                  className={rubric === item ? 'is-active' : undefined}
                  onClick={() => {
                    setRubric(item);
                    setMenu(null);
                  }}
                >
                  <Icon size={16} aria-hidden="true" />
                  {item}
                </button>
              );
            })}
          </div>
        ) : null}

        {menu?.kind === 'row' ? (
          <div
            className="act-board-pop"
            role="menu"
            data-act-menu
            style={{ top: menu.top, left: menu.left, width: menu.width }}
          >
            <Link
              role="menuitem"
              href={appRoutes.activityDetail(menu.activityId)}
              onClick={() => setMenu(null)}
            >
              Voir le détail
            </Link>
          </div>
        ) : null}
      </AppProPageShell>
    </AppPage>
  );
}
