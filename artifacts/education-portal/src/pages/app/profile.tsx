import { Redirect, useSearch } from 'wouter';

import { AppPage } from '@/components/app/AppPage';
import { ProfileDesk, type ProfileSettingsSection, type ProfileTab } from '@/components/app/profile/ProfileWorkspace';
import { AppProLoading } from '@/components/app/pro/AppProLoading';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import { getRequestActorKind } from '@/config/request-permissions';
import { getAccessibleModules } from '@/config/app-modules';
import { appRoutes } from '@/content/routes';
import { actionWorkload, countByStatus, primaryActionRequest } from '@/lib/pilotage';
import { liveQueryHookOptions, notificationQueryHookOptions } from '@/lib/query-sync';
import '@/styles/profile.css';
import {
  useAuthMe,
  useGetAppDashboard,
  useListActivities,
  useListNotifications,
  useListRequests,
} from '@workspace/api-client-react';

function parseProfileSearch(search: string): {
  tab: ProfileTab;
  section: ProfileSettingsSection;
  redirectNotifications: boolean;
} {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const tab = params.get('tab');
  const section = params.get('section');

  if (tab === 'notifications') {
    return { tab: 'overview', section: 'account', redirectNotifications: true };
  }

  if (tab === 'school') {
    return { tab: 'school', section: 'account', redirectNotifications: false };
  }

  if (tab === 'activity') {
    return { tab: 'activity', section: 'account', redirectNotifications: false };
  }

  if (tab === 'settings' || tab === 'identity' || tab === 'roles' || tab === 'rights' || tab === 'dren') {
    const mapped: ProfileSettingsSection =
      section === 'rights' || tab === 'rights' || tab === 'roles'
        ? 'rights'
        : section === 'system'
          ? 'system'
          : section === 'perimeter' || tab === 'dren'
            ? 'perimeter'
            : section === 'notifications'
              ? 'notifications'
              : section === 'appearance'
                ? 'appearance'
                : 'account';
    return { tab: 'settings', section: mapped, redirectNotifications: false };
  }

  return { tab: 'overview', section: 'account', redirectNotifications: false };
}

export default function AppProfilePage() {
  const search = useSearch();
  const parsed = parseProfileSearch(search);
  const { data, isLoading } = useAuthMe();
  const { data: dashboardData } = useGetAppDashboard(liveQueryHookOptions());
  const modules = getAccessibleModules(data?.user.roles.map(role=>role.code) ?? []);
  const canRequests = modules.some(module=>module.id === 'requests');
  const canActivities = modules.some(module=>module.id === 'activities');
  const live = liveQueryHookOptions();
  const { data: requestsData } = useListRequests({ page: 1, pageSize: 50 }, {query:{...live.query,enabled:canRequests}});
  const { data: activitiesData } = useListActivities({ page: 1, pageSize: 20 }, {query:{...live.query,enabled:canActivities}});
  const { data: notificationsData } = useListNotifications(
    { unreadOnly: false },
    notificationQueryHookOptions(),
  );
  const user = data?.user;
  const profile = dashboardData?.profile;
  const actor = getRequestActorKind(profile?.primaryRoleCode ?? user?.roles[0]?.code ?? '');
  const requests = requestsData?.data ?? [];
  const counts = countByStatus(requests);
  const workload = actionWorkload(actor, counts, requests);
  const primary = primaryActionRequest(actor, requests);
  if (parsed.redirectNotifications) {
    return <Redirect to={appRoutes.notifications} />;
  }

  return (
    <AppPage title="Profil" hideHeading className="acx-page profile-app-page">
      <AppProPageShell>
        {isLoading || !user ? (
          <AppProLoading label="Chargement du profil…" inline />
        ) : (
          <ProfileDesk
            user={user}
            profile={profile}
            workload={canRequests && requestsData ? workload : undefined}
            primary={primary}
            listedTotal={requestsData?.pagination.total}
            notifications={notificationsData?.data ?? []}
            requests={requests}
            activities={activitiesData?.data ?? []}
            tab={parsed.tab}
            settingsSection={parsed.section}
          />
        )}
      </AppProPageShell>
    </AppPage>
  );
}
