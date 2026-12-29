import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearch } from 'wouter';
import {
  Activity,
  ArrowLeft,
  ClipboardList,
  Clock3,
  School,
  Mail,
  MapPin,
  UserRoundCheck,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  LockKeyhole,
  Fingerprint,
  BellRing,
  Landmark,
  LayoutGrid,
  Minus,
  Palette,
  Settings,
  Shield,
  UserRound,
} from 'lucide-react';

import { DrenContactButton } from '@/components/app/layout/DrenContactButton';
import { getAccessibleModules, getPrimaryRoleCode } from '@/config/app-modules';
import { getRequestActorConfig, getRequestActorKind } from '@/config/request-permissions';
import { REQUEST_STATUS_LABELS } from '@/config/workflow-labels';
import { appRoutes } from '@/content/routes';
import { useIsMobile } from '@/hooks/use-mobile';
import '@/styles/settings-v2.css';
import '@/styles/profile-workspace-v3.css';
import { SchoolProfilePanel } from './SchoolProfilePanel';
import type { NotificationRecord } from '@/lib/notifications';
import {
  formatShortDate,
  primaryActionCopy,
  type ActionWorkload,
} from '@/lib/pilotage';
import type {
  ActivitySummary,
  AppDashboardProfile,
  AuthUser,
  RequestSummary,
} from '@workspace/api-client-react';

const STATUS_LABELS: Record<string, string> = {
  active: 'Actif',
  inactive: 'Inactif',
  locked: 'Verrouillé',
  pending_verification: 'En attente de validation',
};

export type ProfileTab = 'overview' | 'school' | 'activity' | 'settings';
export type ProfileSettingsSection =
  | 'account'
  | 'rights'
  | 'perimeter'
  | 'notifications'
  | 'appearance'
  | 'system';

type FeedItem = {
  id: string;
  title: string;
  body?: string | null;
  at: string;
  href: string;
  unread?: boolean;
};

function statusTone(status: string): 'success' | 'warning' | 'neutral' {
  if (status === 'active') return 'success';
  if (status === 'pending_verification') return 'warning';
  return 'neutral';
}

export function userInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function buildAccountFeed(
  notifications: NotificationRecord[],
  requests: RequestSummary[],
  activities: ActivitySummary[],
): FeedItem[] {
  const items: FeedItem[] = [
    ...notifications.map((item) => ({
      id: `n-${item.id}`,
      title: item.title,
      body: item.body,
      at: item.createdAt,
      href:
        item.resourceType === 'request' && item.resourceId
          ? appRoutes.requestDetail(item.resourceId)
          : appRoutes.notifications,
      unread: item.isRead === false,
    })),
    ...requests.map((item) => ({
      id: `r-${item.id}`,
      title: item.activityTitle ?? 'Dossier d’autorisation',
      body: `${item.establishmentName} · ${REQUEST_STATUS_LABELS[item.status] ?? item.status}`,
      at: String(item.updatedAt ?? item.createdAt),
      href: appRoutes.requestDetail(item.id),
    })),
    ...activities.map((item) => ({
      id: `a-${item.id}`,
      title: item.title,
      body: item.location ? `${item.type} · ${item.location}` : item.type,
      at: item.scheduledAt ?? item.createdAt,
      href: appRoutes.activities,
    })),
  ];

  return items
    .filter((item) => item.at)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

type ProfileDeskProps = {
  user: AuthUser;
  profile?: AppDashboardProfile;
  workload?: ActionWorkload;
  primary?: RequestSummary | null;
  listedTotal?: number;
  notifications?: NotificationRecord[];
  requests?: RequestSummary[];
  activities?: ActivitySummary[];
  tab: ProfileTab;
  settingsSection: ProfileSettingsSection;
};

export function ProfileDesk({
  user,
  profile,
  workload,
  primary,
  listedTotal,
  notifications = [],
  requests = [],
  activities = [],
  tab: tabFromUrl,
  settingsSection: sectionFromUrl,
}: ProfileDeskProps) {
  const [, setLocation] = useLocation();
  const mobile = useIsMobile();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const showSettingsMenu = mobile && params.get('tab') === 'settings' && !params.has('section');
  const schoolHead = user.status === 'active' && user.roles.some(role=>role.code === 'school_head_primary' || role.code === 'school_head_secondary');
  const canRequests = getAccessibleModules(user.roles.map(role=>role.code)).some(module=>module.id === 'requests');
  const [requestedTab, setTab] = useState<ProfileTab>(tabFromUrl);
  const tab = requestedTab === 'school' && !schoolHead ? 'overview' : requestedTab;
  const [section, setSection] = useState<ProfileSettingsSection>(sectionFromUrl);
  const feed = useMemo(
    () => buildAccountFeed(notifications, requests, activities),
    [activities, notifications, requests],
  );

  useEffect(() => {
    setTab(tabFromUrl);
  }, [tabFromUrl]);

  useEffect(() => {
    setSection(sectionFromUrl);
  }, [sectionFromUrl]);

  const roleLabel = profile?.primaryRoleLabel ?? user.roles[0]?.label ?? 'Agent';
  const scopeLabel = profile?.scopeLabel ?? 'Périmètre non rattaché';
  const unread = notifications.filter((item) => item.isRead === false).length;
  const actionCopy = primary ? primaryActionCopy(getRequestActorKind(profile?.primaryRoleCode ?? ''), primary) : null;

  function openTab(next: ProfileTab) {
    setTab(next);
    const href =
      next === 'settings'
        ? mobile ? `${appRoutes.profile}?tab=settings` : `${appRoutes.profile}?tab=settings&section=${section}`
        : `${appRoutes.profile}?tab=${next}`;
    setLocation(href);
  }

  function openSection(next: ProfileSettingsSection) {
    setTab('settings');
    setSection(next);
    setLocation(`${appRoutes.profile}?tab=settings&section=${next}`);
  }

  return (
    <div className={`profile-desk profile-v3${tab === 'settings' ? ' profile-desk--settings' : ''}${schoolHead ? ' profile-v3--school' : ''}`}>
      {tab === 'settings' ? (
        <header className={`settings-profile-heading${showSettingsMenu ? ' is-settings-menu' : ''}`}>
          <div className="settings-heading-mark" aria-hidden="true"><Settings size={26} strokeWidth={1.7}/></div>
          <div>
            <p className="settings-eyebrow">Espace personnel</p>
            <h1>Paramètres</h1>
            <p className="settings-heading-user"><span>{user.fullName}</span><span className="settings-heading-role">{roleLabel}</span></p>
          </div>
          <span className={`profile-status profile-status--${statusTone(user.status)}`}>{STATUS_LABELS[user.status] ?? user.status}</span>
        </header>
      ) : <>
      <header className="profile-hero">
        <div className="profile-identity">
          <span className="profile-avatar" aria-hidden="true">
            {userInitials(user.fullName)}
          </span>
          <div className="profile-hero-copy">
            <p className="profile-v3-eyebrow">MON ESPACE · COMPTE AGENT</p>
            <div className="profile-name-row">
              <h1 className="profile-name">{user.fullName}</h1>
              <span className={`profile-status profile-status--${statusTone(user.status)}`}>
                {STATUS_LABELS[user.status] ?? user.status}
              </span>
            </div>
            <p className="profile-role">{roleLabel}</p>
            <div className="profile-v3-identity-meta"><span><MapPin size={15} aria-hidden="true"/>{scopeLabel}</span><span><Mail size={15} aria-hidden="true"/>{user.email}</span></div>
          </div>
        </div>
        <button type="button" className="profile-edit" onClick={() => openSection('account')}>
          <UserRoundCheck size={16} aria-hidden="true" />
          Mon compte
        </button>
      </header>


      </>}

      <div className="profile-tabs" role="tablist" aria-label="Sections du profil">
        <button
          type="button"
          className={tab === 'overview' ? 'is-active' : undefined}
          role="tab"
          aria-selected={tab === 'overview'} aria-label="Vue d’ensemble"
          onClick={() => openTab('overview')}
        >
          <LayoutGrid size={15} aria-hidden="true" />
          <span className="profile-tab-full">Vue d’ensemble</span><span className="profile-tab-mobile">Profil</span>
        </button>
        {schoolHead && <button type="button" className={tab === 'school' ? 'is-active' : undefined} role="tab" aria-selected={tab === 'school'} aria-label="Établissement" onClick={()=>openTab('school')}>
          <School size={15} aria-hidden="true"/> <span className="profile-tab-full">Établissement</span><span className="profile-tab-mobile">École</span>
        </button>}
        <button
          type="button"
          className={tab === 'activity' ? 'is-active' : undefined}
          role="tab"
          aria-selected={tab === 'activity'}
          onClick={() => openTab('activity')}
        >
          <Activity size={15} aria-hidden="true" />
          <span>Activité</span>
        </button>
        <button
          type="button"
          className={tab === 'settings' ? 'is-active' : undefined}
          role="tab"
          aria-selected={tab === 'settings'} aria-label="Paramètres"
          onClick={() => openTab('settings')}
        >
          <Settings size={15} aria-hidden="true" />
          <span className="profile-tab-full">Paramètres</span><span className="profile-tab-mobile">Réglages</span>
        </button>
      </div>

      {tab === 'overview' ? (
        <>
          {schoolHead && <section className="profile-v3-school-banner" aria-label="Mon établissement">
            <span className="profile-v3-school-mark"><School size={25} aria-hidden="true"/></span>
            <div><p>MON ÉTABLISSEMENT</p><h2>{profile?.establishmentId ? scopeLabel : 'Rattachement à vérifier'}</h2><span>{profile?.drenaName ?? 'Coordonnées et fiche école'}</span></div>
            <button type="button" className="profile-v3-primary" onClick={()=>openTab('school')}><School size={16} aria-hidden="true"/> Fiche école <ChevronRight size={15} aria-hidden="true"/></button>
          </section>}
          <ul className="profile-stats">
            {canRequests && <>
              <li><Link href={workload?.todayHref ?? appRoutes.requests}><ClipboardList className="profile-stat-mobile-icon" size={19} aria-hidden="true"/><strong>{workload?.today ?? '—'}</strong><em>À traiter</em></Link></li>
              <li><Link href={workload?.overdueHref ?? appRoutes.requests}><Clock3 className="profile-stat-mobile-icon" size={19} aria-hidden="true"/><strong>{workload?.overdue ?? '—'}</strong><em>En retard</em></Link></li>
              <li><Link href={appRoutes.requests}><ClipboardList className="profile-stat-mobile-icon" size={19} aria-hidden="true"/><strong>{listedTotal ?? '—'}</strong><em>Dossiers</em></Link></li>
            </>}
            <li><Link href={appRoutes.notifications} aria-label={`Notifications : ${unread} non lues`}><Bell className="profile-stat-mobile-icon" size={19} aria-hidden="true"/><strong>{unread}</strong><em className="profile-stat-desktop-label">{notifications.length >= 50 ? 'Non lues · 50 dernières' : 'Non lues'}</em><em className="profile-stat-mobile-label">Notifications</em>{unread>0 && <span className="profile-stat-mobile-dot" aria-hidden="true" />}</Link></li>
          </ul>
        <ProfileOverview
          workload={workload}
          primary={primary}
          actionCopy={actionCopy}
          feed={feed}
          onOpenActivity={() => openTab('activity')}
          canRequests={canRequests}
        />
        </>
      ) : null}
      {tab === 'school' && schoolHead ? <SchoolProfilePanel key={profile?.establishmentId ?? 'unassigned'} establishmentId={profile?.establishmentId ?? null} /> : null}
      {tab === 'activity' ? <ProfileActivity feed={feed} canRequests={canRequests} /> : null}
      {tab === 'settings' ? (
        <ProfileSettings
          user={user}
          profile={profile}
          section={section}
          onSection={openSection}
          mobile={mobile}
          showMenu={showSettingsMenu}
          onBack={() => openTab('settings')}
        />
      ) : null}
    </div>
  );
}

function ProfileOverview({
  workload,
  primary,
  actionCopy,
  feed,
  onOpenActivity,
  canRequests,
}: {
  workload?: ActionWorkload;
  primary?: RequestSummary | null;
  actionCopy: ReturnType<typeof primaryActionCopy> | null;
  feed: FeedItem[];
  onOpenActivity: () => void;
  canRequests: boolean;
}) {
  const [, setLocation] = useLocation();
  const recent = feed.slice(0, 5);

  return (
    <div className={`profile-overview${canRequests ? "" : " profile-overview--single"}`}>
      {canRequests && <section className="acx-card profile-overview-main" aria-labelledby="profile-today-title">
        <h2 id="profile-today-title">À traiter aujourd’hui</h2>
        {workload && workload.overdue > 0 ? (
          <p className="profile-priority-kicker">
            {workload.overdue.toLocaleString('fr-FR')} dossier{workload.overdue > 1 ? 's' : ''} en retard
          </p>
        ) : null}
        {actionCopy && primary ? (
          <article className="profile-priority-card">
            <div>
              <strong>{primary.activityTitle ?? actionCopy.title}</strong>
              <p>{actionCopy.hint}</p>
            </div>
            <button type="button" className="dash-chip-btn" onClick={() => setLocation(appRoutes.requestDetail(primary.id))}>
              {actionCopy.cta}
            </button>
          </article>
        ) : (
          <p className="profile-empty">{workload ? "Aucun dossier n’attend votre action." : "Dossiers momentanément indisponibles."}</p>
        )}
        <p className="profile-overview-foot">
          {workload?.today
            ? `${workload.today.toLocaleString('fr-FR')} dossier${workload.today > 1 ? 's' : ''} à traiter aujourd’hui.`
            : workload ? 'Aucune échéance critique · Circuit à jour.' : 'Indicateurs indisponibles.'}
        </p>
      </section>}

      <aside className="acx-card profile-overview-aside" aria-labelledby="profile-activity-title">
        <header>
          <h2 id="profile-activity-title">Dernière activité</h2>
          <button type="button" className="profile-inline-link" onClick={onOpenActivity}>
            Voir toute l’activité
          </button>
        </header>
        {recent.length === 0 ? (
          <p className="profile-empty">Aucune activité récente sur ce compte.</p>
        ) : (
          <FeedList items={recent} />
        )}
      </aside>
    </div>
  );
}

function ProfileActivity({ feed,canRequests }: { feed: FeedItem[];canRequests:boolean }) {
  return (
    <section className="acx-card profile-activity-panel" aria-labelledby="profile-activity-heading">
      <header className="acx-card-head">
        <h2 id="profile-activity-heading">Activité du compte</h2>
      </header>
      {feed.length === 0 ? (
        <p className="profile-empty">Aucune activité récente sur ce compte.</p>
      ) : (
        <FeedList items={feed.slice(0, 16)} />
      )}
      <p className="profile-panel-foot">
        <Link href={appRoutes.notifications} className="dash-chip-btn">
          Centre de notifications
        </Link>
        {canRequests && <Link href={appRoutes.requests} className="dash-chip-btn">Dossiers</Link>}
      </p>
    </section>
  );
}

function FeedList({ items }: { items: FeedItem[] }) {
  return (
    <ul className="profile-activity-list">
      {items.map((item) => (
        <li key={item.id}>
          <Link href={item.href} className={item.unread ? 'is-unread' : undefined}>
            <span>
              <strong>{item.title}</strong>
              {item.body ? <em>{item.body}</em> : null}
              <time>{formatShortDate(item.at)}</time>
            </span>
            <span className="profile-activity-go" aria-hidden="true">
              ›
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const SETTINGS_ITEMS: {
  id: ProfileSettingsSection;
  group: string;
  label: string;
  hint: string;
  icon: typeof UserRound;
}[] = [
  { id: 'account', group: 'Général', label: 'Compte et profil', hint: 'Identité, e-mail, statut', icon: UserRound },
  { id: 'appearance', group: 'Général', label: 'Apparence', hint: 'Charte et typographie', icon: Palette },
  { id: 'notifications', group: 'Général', label: 'Notifications', hint: 'Alertes et centre de suivi', icon: Bell },
  { id: 'perimeter', group: 'Accès', label: 'Périmètre', hint: 'Rattachement administratif', icon: Landmark },
  { id: 'rights', group: 'Accès', label: 'Droits et rôles', hint: 'Rubriques accessibles', icon: Shield },
  { id: 'system', group: 'Accès', label: 'Identifiant système', hint: 'Référence de compte', icon: Fingerprint },
];

function ProfileSettings({
  user,
  profile,
  section,
  onSection,
  mobile,
  showMenu,
  onBack,
}: {
  user: AuthUser;
  profile?: AppDashboardProfile;
  section: ProfileSettingsSection;
  onSection: (section: ProfileSettingsSection) => void;
  mobile: boolean;
  showMenu: boolean;
  onBack: () => void;
}) {
  const groups = [...new Set(SETTINGS_ITEMS.map((item) => item.group))];
  const active = SETTINGS_ITEMS.some((item) => item.id === section) ? section : 'account';

  return (
    <div className={`profile-settings settings-v2${showMenu ? ' is-mobile-settings-menu' : ''}`}>
      {(!mobile || showMenu) && <nav className="profile-settings-nav settings-nav" aria-label="Catégories des paramètres">
        {groups.map((group) => (
          <div key={group}>
            <p className="profile-settings-group">{group}</p>
            <ul>
              {SETTINGS_ITEMS.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                return <li key={item.id}>
                  <button type="button" className={!showMenu && active === item.id ? 'is-active' : undefined}
                    aria-current={!showMenu && active === item.id ? 'page' : undefined} onClick={() => onSection(item.id)}>
                    <span className="settings-nav-icon"><Icon size={19} strokeWidth={1.8} aria-hidden="true"/></span>
                    <span className="settings-nav-copy"><strong>{item.label}</strong><small>{item.hint}</small></span>
                    <ChevronRight size={16} className="settings-nav-arrow" aria-hidden="true"/>
                  </button>
                </li>;
              })}
            </ul>
          </div>
        ))}
      </nav>}
      {!mobile && <div className="settings-mobile-picker">
        <label htmlFor="profile-settings-category">Catégorie</label>
        <div>
          <select id="profile-settings-category" value={active} onChange={event => onSection(event.target.value as ProfileSettingsSection)}>
            {groups.map(group => <optgroup key={group} label={group}>
              {SETTINGS_ITEMS.filter(item => item.group === group).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </optgroup>)}
          </select>
          <ChevronDown size={18} aria-hidden="true"/>
        </div>
      </div>}
      {mobile && !showMenu && <button type="button" className="settings-mobile-back" onClick={onBack}><ArrowLeft size={17} aria-hidden="true"/>Tous les paramètres</button>}

      {!showMenu && <div className="profile-settings-main">
        {active === 'account' ? <ProfileDetails user={user} profile={profile} /> : null}
        {active === 'appearance' ? <ProfileAppearance /> : null}
        {active === 'notifications' ? (
          <ProfileNotificationSettings />
        ) : null}
        {active === 'rights' ? <ProfileAccess user={user} profile={profile} /> : null}
        {active === 'perimeter' ? (
          <section className="profile-panel" aria-labelledby="profile-perimeter-heading">
            <SettingsPanelHeading id="profile-perimeter-heading" title="Périmètre" Icon={Landmark} description="Rattachement qui détermine les données accessibles." />
            <dl className="profile-rows">
              <div>
                <dt>Périmètre</dt>
                <dd>{profile?.scopeLabel ?? '—'}</dd>
              </div>
              <div>
                <dt>Rôle principal</dt>
                <dd>{profile?.primaryRoleLabel ?? user.roles[0]?.label ?? '—'}</dd>
              </div>
            </dl>
            <div className="profile-panel-foot">
              <DrenContactButton variant="chip" />
            </div>
          </section>
        ) : null}
        {active === 'system' ? <ProfileSystem userId={user.id} /> : null}
      </div>}
    </div>
  );
}

function SettingsPanelHeading({ id, title, Icon, description }: { id: string; title: string; Icon: typeof UserRound; description: string }) {
  return (
    <header className="settings-panel-heading">
      <span aria-hidden="true" className="settings-panel-icon"><Icon size={24} strokeWidth={1.75} /></span>
      <div><h2 id={id}>{title}</h2><p>{description}</p></div>
      <span className="settings-readonly"><LockKeyhole size={13} aria-hidden="true"/>Lecture seule</span>
    </header>
  );
}

function ProfileAppearance() {
  return (
    <section className="profile-panel" aria-labelledby="profile-appearance-heading">
      <SettingsPanelHeading id="profile-appearance-heading" title="Apparence" Icon={Palette} description="Charte institutionnelle commune au web et au mobile." />
      <dl className="profile-rows">
        <div>
          <dt>Thème</dt>
          <dd className="settings-color-value"><span>Charte ministérielle</span><span className="settings-color"><i className="is-green" aria-hidden="true"/>Vert</span><span className="settings-color"><i className="is-orange" aria-hidden="true"/>Orange</span></dd>
        </div>
        <div>
          <dt>Police</dt>
          <dd>Poppins</dd>
        </div>
      </dl>
    </section>
  );
}

function ProfileNotificationSettings() {
  return (
    <section className="profile-panel" aria-labelledby="profile-notif-heading">
      <SettingsPanelHeading id="profile-notif-heading" title="Notifications" Icon={Bell} description="Alertes liées à votre espace agents." />
      <dl className="profile-rows">
        <div>
          <dt>Canal</dt>
          <dd>Centre de notifications de l’espace agents</dd>
        </div>
        <div>
          <dt>Diffusion</dt>
          <dd>Alertes métier, hors messagerie personnelle</dd>
        </div>
      </dl>
      <p className="profile-panel-foot">
        <Link href={appRoutes.notifications} className="settings-action-link">
          <BellRing size={18} aria-hidden="true"/><span><strong>Ouvrir le centre de notifications</strong><small>Consulter les alertes et gérer les alertes PWA</small></span><ChevronRight size={17} aria-hidden="true"/>
        </Link>
      </p>
    </section>
  );
}

export function ProfileDetails({ user, profile }: { user: AuthUser; profile?: AppDashboardProfile }) {
  const primaryCode = getPrimaryRoleCode(user.roles.map((role) => role.code));
  const otherRoles = user.roles.filter((role) => role.code !== primaryCode);

  return (
    <section className="profile-panel" id="profile-identity" aria-labelledby="profile-details-heading">
      <SettingsPanelHeading id="profile-details-heading" title="Compte et profil" Icon={UserRound} description="Informations rattachées à votre compte agent." />
      <dl className="profile-rows">
        <div>
          <dt>Nom</dt>
          <dd>{user.fullName}</dd>
        </div>
        <div>
          <dt>Adresse e-mail</dt>
          <dd>{user.email}</dd>
        </div>
        <div>
          <dt>Rôle</dt>
          <dd>
            {profile?.primaryRoleLabel ?? user.roles[0]?.label ?? '—'}
            {otherRoles.length > 0 ? (
              <span className="profile-rows-extra">{otherRoles.map((role) => role.label).join(', ')}</span>
            ) : null}
          </dd>
        </div>
        <div>
          <dt>Statut</dt>
          <dd><span className={`profile-status profile-status--${statusTone(user.status)}`}>{STATUS_LABELS[user.status] ?? user.status}</span></dd>
        </div>
      </dl>
    </section>
  );
}

export function ProfileAccess({ user, profile }: { user: AuthUser; profile?: AppDashboardProfile }) {
  const actor = profile
    ? getRequestActorConfig(profile)
    : user.roles[0]
      ? getRequestActorConfig({
          primaryRoleCode: user.roles[0].code,
          primaryRoleLabel: user.roles[0].label,
          scopeLabel: 'Périmètre',
          establishmentId: null,
          drenaId: null,
          drenaContactEmail: null,
        })
      : null;

  const modules = getAccessibleModules(user.roles.map(role => role.code));
  const canViewLegacyRequests = modules.some(module => module.id === 'requests');

  return (
    <section className="profile-panel" id="profile-rights" aria-labelledby="profile-access-heading">
      <SettingsPanelHeading id="profile-access-heading" title="Droits et rôles" Icon={Shield} description="Accès associés à vos fonctions, sans modification ici." />
      <h3 className="settings-subheading">Rubriques accessibles</h3>
      <ul className="settings-module-list">
        {modules.map(module => <li key={module.id}><Check size={15} aria-hidden="true"/><Link href={module.href}>{module.shortLabel ?? module.label}</Link></li>)}
      </ul>
      {actor ? (
        <details className="settings-rights-detail">
          <summary>{canViewLegacyRequests ? 'Droits du circuit d’autorisation' : 'Référence du circuit historique'}<ChevronDown size={16} aria-hidden="true"/></summary>
          {!canViewLegacyRequests && <p className="settings-note">Ce référentiel ne donne pas accès au module Dossiers.</p>}
        <ul className="profile-rights">
          {actor.capabilities.map((capability) => (
            <li key={capability.id} className={capability.allowed ? 'is-allowed' : 'is-denied'}>
              <span>{capability.label}</span>
              <em>
                {capability.allowed ? <Check size={14} aria-hidden="true" /> : <Minus size={14} aria-hidden="true" />}
                {capability.allowed ? 'Autorisé' : 'Non autorisé'}
              </em>
            </li>
          ))}
        </ul></details>
      ) : (
        <p className="profile-empty">Aucun droit du circuit d’autorisation renseigné pour ce compte.</p>
      )}
    </section>
  );
}

export function ProfileSystem({ userId }: { userId: string }) {
  return (
    <section className="profile-panel" id="profile-system" aria-labelledby="profile-system-heading">
      <SettingsPanelHeading id="profile-system-heading" title="Identifiant système" Icon={Fingerprint} description="Référence technique à communiquer au support DVS si nécessaire." />
      <dl className="profile-rows">
        <div>
          <dt>Identifiant</dt>
          <dd className="profile-mono">{userId}</dd>
        </div>
      </dl>
    </section>
  );
}
