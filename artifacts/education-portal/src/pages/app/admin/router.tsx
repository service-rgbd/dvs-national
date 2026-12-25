import { Route, Switch, useLocation } from 'wouter';

import { AdminAccountsManager } from '@/components/app/admin/AdminAccountsManager';
import { AdminActivityTrace } from '@/components/app/admin/AdminActivityTrace';
import { AdminAnalytics } from '@/components/app/admin/AdminAnalytics';
import { AdminPartnersManager } from '@/components/app/admin/AdminPartnersManager';
import { AdminPlatformSettings } from '@/components/app/admin/AdminPlatformSettings';
import { AdminRolesDesk } from '@/components/app/admin/AdminRolesDesk';
import { AdminShell } from '@/components/app/admin/AdminShell';
import { appRoutes } from '@/content/routes';

function AdminSectionSwitch() {
  const [location] = useLocation();

  return (
    <Switch location={location}>
      <Route path={appRoutes.adminPartners} component={AdminPartnersManager} />
      <Route path={appRoutes.adminAudit} component={AdminActivityTrace} />
      <Route path={appRoutes.adminSettings} component={AdminPlatformSettings} />
      <Route path={appRoutes.adminRoles} component={AdminRolesDesk} />
      <Route path={appRoutes.adminAccounts} component={AdminAccountsManager} />
      <Route path={appRoutes.administration} component={AdminAnalytics} />
    </Switch>
  );
}

/** Une seule entrée route : le shell admin reste monté entre les rubriques. */
export default function AdminModulePage() {
  const [location] = useLocation();

  return (
    <AdminShell>
      <div key={location} className="adx-section-outlet">
        <AdminSectionSwitch />
      </div>
    </AdminShell>
  );
}
