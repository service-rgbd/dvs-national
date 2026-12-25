import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'wouter';
import {
  Activity,
  Bell,
  Check,
  Landmark,
  LayoutGrid,
  Minus,
  Palette,
  Pencil,
  Settings,
  Shield,
  UserRound,
} from 'lucide-react';

import { DrenContactButton } from '@/components/app/layout/DrenContactButton';
import { getPrimaryRoleCode } from '@/config/app-modules';
import { getRequestActorConfig, getRequestActorKind } from '@/config/request-permissions';
import { REQUEST_STATUS_LABELS } from '@/config/workflow-labels';
import { appRoutes } from '@/content/routes';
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

export type ProfileTab = 'overview' | 'activity' | 'settings';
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
  listedTotal = 0,
  notifications = [],
  requests = [],
  activities = [],
  tab: tabFromUrl,
  settingsSection: sectionFromUrl,
}: ProfileDeskProps) {
  const [, setLocation] = useLocation();
  const [tab, setTab] = useState<ProfileTab>(tabFromUrl);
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
        ? `${appRoutes.profile}?tab=settings&section=${section}`
        : `${appRoutes.profile}?tab=${next}`;
    setLocation(href);
  }

  function openSection(next: ProfileSettingsSection) {
    setTab('settings');
    setSection(next);
    setLocation(`${appRoutes.profile}?tab=settings&section=${next}`);
  }

  return (
    <div className="profile-desk">
      <header className="profile-hero">
        <div className="profile-identity">
          <span className="profile-avatar" aria-hidden="true">
            {userInitials(user.fullName)}
          </span>
          <div className="profile-hero-copy">
            <div className="profile-name-row">
              <h1 className="profile-name">{user.fullName}</h1>
              <span className={`profile-status profile-status--${statusTone(user.status)}`}>
                {STATUS_LABELS[user.status] ?? user.status}
              </span>
            </div>
            <p className="profile-role">{roleLabel}</p>
            <p className="profile-scope">{scopeLabel}</p>
            <p className="profile-mail">{user.email}</p>
          </div>
        </div>
        <button type="button" className="profile-edit" onClick={() => openSection('account')}>
          <Pencil size={14} aria-hidden="true" />
          Compte
        </button>
      </header>

      <ul className="profile-stats">
        <li>
          <Link href={workload?.todayHref ?? appRoutes.requests}>
            <strong>{workload?.today ?? 0}</strong>
            <em>À traiter</em>
          </Link>
        </li>
        <li>
          <Link href={workload?.overdueHref ?? appRoutes.requests}>
            <strong>{workload?.overdue ?? 0}</strong>
            <em>En retard</em>
          </Link>
        </li>
        <li>
          <Link href={appRoutes.requests}>
            <strong>{listedTotal}</strong>
            <em>Dossiers</em>
          </Link>
        </li>
        <li>
          <Link href={appRoutes.notifications}>
            <strong>{unread}</strong>
            <em>Non lues</em>
          </Link>
        </li>
      </ul>

      <div className="profile-tabs" role="tablist" aria-label="Sections du profil">
        <button
          type="button"
          className={tab === 'overview' ? 'is-active' : undefined}
          role="tab"
          aria-selected={tab === 'overview'}
          onClick={() => openTab('overview')}
        >
          <LayoutGrid size={15} aria-hidden="true" />
          Vue d’ensemble
        </button>
        <button
          type="button"
          className={tab === 'activity' ? 'is-active' : undefined}
          role="tab"
          aria-selected={tab === 'activity'}
          onClick={() => openTab('activity')}
        >
          <Activity size={15} aria-hidden="true" />
          Activité
        </button>
        <button
          type="button"
          className={tab === 'settings' ? 'is-active' : undefined}
          role="tab"
          aria-selected={tab === 'settings'}
          onClick={() => openTab('settings')}
        >
          <Settings size={15} aria-hidden="true" />
          Paramètres
        </button>
      </div>

      {tab === 'overview' ? (
        <ProfileOverview
          workload={workload}
          primary={primary}
          actionCopy={actionCopy}
          feed={feed}
          onOpenActivity={() => openTab('activity')}
        />
      ) : null}
      {tab === 'activity' ? <ProfileActivity feed={feed} /> : null}
      {tab === 'settings' ? (
        <ProfileSettings
          user={user}
          profile={profile}
          section={section}
          onSection={openSection}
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
}: {
  workload?: ActionWorkload;
  primary?: RequestSummary | null;
  actionCopy: ReturnType<typeof primaryActionCopy> | null;
  feed: FeedItem[];
  onOpenActivity: () => void;
}) {
  const [, setLocation] = useLocation();
  const recent = feed.slice(0, 5);

  return (
    <div className="profile-overview">
      <section className="acx-card profile-overview-main" aria-labelledby="profile-today-title">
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
          <p className="profile-empty">Aucun dossier n’attend votre action.</p>
        )}
        <p className="profile-overview-foot">
          {workload?.today
            ? `${workload.today.toLocaleString('fr-FR')} dossier${workload.today > 1 ? 's' : ''} à traiter aujourd’hui.`
            : 'Aucune échéance critique · Circuit à jour.'}
        </p>
      </section>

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

function ProfileActivity({ feed }: { feed: FeedItem[] }) {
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
        <Link href={appRoutes.requests} className="dash-chip-btn">
          Dossiers
        </Link>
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
  icon: typeof UserRound;
}[] = [
  { id: 'account', group: 'Général', label: 'Compte & profil', icon: UserRound },
  { id: 'appearance', group: 'Général', label: 'Apparence', icon: Palette },
  { id: 'notifications', group: 'Général', label: 'Notifications', icon: Bell },
  { id: 'perimeter', group: 'Périmètre', label: 'Périmètre en cours', icon: Landmark },
  { id: 'rights', group: 'Périmètre', label: 'Droits & rôles', icon: Shield },
  { id: 'system', group: 'Périmètre', label: 'Identifiant système', icon: Settings },
];

function ProfileSettings({
  user,
  profile,
  section,
  onSection,
}: {
  user: AuthUser;
  profile?: AppDashboardProfile;
  section: ProfileSettingsSection;
  onSection: (section: ProfileSettingsSection) => void;
}) {
  const groups = [...new Set(SETTINGS_ITEMS.map((item) => item.group))];
  const active = SETTINGS_ITEMS.some((item) => item.id === section) ? section : 'account';

  return (
    <div className="profile-settings">
      <nav className="profile-settings-nav" aria-label="Réglages du profil">
        {groups.map((group) => (
          <div key={group}>
            <p className="profile-settings-group">{group}</p>
            <ul>
              {SETTINGS_ITEMS.filter((item) => item.group === group).map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={active === item.id ? 'is-active' : undefined}
                        onClick={() => onSection(item.id)}
                      >
                        <Icon size={16} aria-hidden="true" />
                        {item.label}
                      </button>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="profile-settings-main">
        {active === 'account' ? <ProfileDetails user={user} profile={profile} /> : null}
        {active === 'appearance' ? <ProfileAppearance /> : null}
        {active === 'notifications' ? (
          <ProfileNotificationSettings />
        ) : null}
        {active === 'rights' ? <ProfileAccess user={user} profile={profile} /> : null}
        {active === 'perimeter' ? (
          <section className="profile-panel" aria-labelledby="profile-perimeter-heading">
            <h2 id="profile-perimeter-heading">Périmètre en cours</h2>
            <p className="profile-block-lead">
              Les dossiers et indicateurs affichés dans l’espace agents sont limités à ce périmètre.
            </p>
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
      </div>
    </div>
  );
}

function ProfileAppearance() {
  return (
    <section className="profile-panel" aria-labelledby="profile-appearance-heading">
      <h2 id="profile-appearance-heading">Apparence</h2>
      <p className="profile-block-lead">
        L’interface suit la charte PNIGVS, en Poppins, sur mobile comme sur grand écran.
      </p>
      <dl className="profile-rows">
        <div>
          <dt>Thème</dt>
          <dd>Charte ministérielle, vert et orange</dd>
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
      <h2 id="profile-notif-heading">Notifications</h2>
      <p className="profile-block-lead">
        Les alertes du circuit d’autorisation et des activités scolaires arrivent dans le centre de notifications.
      </p>
      <dl className="profile-rows">
        <div>
          <dt>Canal</dt>
          <dd>Centre de notifications de l’espace agents</dd>
        </div>
        <div>
          <dt>Diffusion</dt>
          <dd>Alertes métier dans l’espace agents, hors messagerie personnelle</dd>
        </div>
      </dl>
      <p className="profile-panel-foot">
        <Link href={appRoutes.notifications} className="dash-chip-btn">
          Ouvrir les notifications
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
      <h2 id="profile-details-heading">Compte & profil</h2>
      <p className="profile-block-lead">Informations nominatives liées à votre compte agent.</p>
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
          <dd>{STATUS_LABELS[user.status] ?? user.status}</dd>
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

  return (
    <section className="profile-panel" id="profile-rights" aria-labelledby="profile-access-heading">
      <h2 id="profile-access-heading">Droits & rôles</h2>
      <p className="profile-block-lead">Droits appliqués aux dossiers d’autorisation dans votre périmètre.</p>
      {actor ? (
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
        </ul>
      ) : (
        <p className="profile-empty">Aucun droit métier pour ce compte.</p>
      )}
    </section>
  );
}

export function ProfileSystem({ userId }: { userId: string }) {
  return (
    <section className="profile-panel" id="profile-system" aria-labelledby="profile-system-heading">
      <h2 id="profile-system-heading">Identifiant système</h2>
      <p className="profile-block-lead">Référence technique du compte, utile au support DVS.</p>
      <dl className="profile-rows">
        <div>
          <dt>Identifiant</dt>
          <dd className="profile-mono">{userId}</dd>
        </div>
      </dl>
    </section>
  );
}
