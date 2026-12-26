import type { ComponentType, ReactNode } from 'react';
import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@workspace/api-client-react';
import { Redirect, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';

import { PortalLoader } from '@/components/app/pro/PortalLoader';
import { AppModuleGuard } from '@/components/auth/app-module-guards';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { PublicLayout } from '@/layouts/PublicLayout';
import { withAppShell } from '@/layouts/with-app-shell';
import ActivitesPubliquesPage from '@/pages/public/activites';
import ActualitesPage from '@/pages/public/actualites';
import GalerieSortiesPage from '@/pages/public/galerie-sorties';
import ContactPage from '@/pages/public/contact';
import DocumentsPage from '@/pages/public/documents';
import LegalNoticePage from '@/pages/public/legal';
import EspaceAgentsPage from '@/pages/public/espace-agents';
import EtablissementsPage from '@/pages/public/etablissements';
import EtablissementDetailPage from '@/pages/public/etablissement-detail';
import HomePage from '@/pages/public/home';
import MinisterePage from '@/pages/public/ministere';
import RecherchePage from '@/pages/public/recherche';
import ServicesPage from '@/pages/public/services';
import StatistiquesPage from '@/pages/public/statistiques';
import VieScolairePage from '@/pages/public/vie-scolaire';
import LoginPage from '@/pages/auth/login';
import RegisterPage from '@/pages/auth/register';
import AppDashboardPage from '@/pages/app/dashboard';
import AppEstablishmentsPage from '@/pages/app/establishments';
import AppEstablishmentDetailPage from '@/pages/app/establishment-detail';
import AppActivitiesPage from '@/pages/app/activities';
import AppActivityDetailPage from '@/pages/app/activity-detail';
import GalerieSortieDetailPage from '@/pages/public/galerie-sortie-detail';
import AppRequestsPage from '@/pages/app/requests';
import AppRequestDetailPage from '@/pages/app/request-detail';
import AppMediaPublicationsPage from '@/pages/app/media-publications';
import AppMediaPublicationDetailPage from '@/pages/app/media-publication-detail';
import AppStatisticsPage from '@/pages/app/statistics';
import AppDocumentsPage from '@/pages/app/documents';
import AdminModulePage from '@/pages/app/admin/router';
import AppProfilePage from '@/pages/app/profile';
import AppNotificationsPage from '@/pages/app/notifications';
import AppHelpPage from '@/pages/app/help';
import NotFound from '@/pages/not-found';
import { appRoutes, publicRoutes } from '@/content/routes';
import type { AppModuleId } from '@/config/app-modules';
import { ExternalRedirect } from '@/components/auth/ExternalRedirect';
import {
  agentsAppUrl,
  agentsLoginUrl,
  agentsRegisterUrl,
  isDashboardPortalSurface,
  isLegacyAgentsPortalSurface,
  isLoginPortalSurface,
  portalSurface,
} from '@/config/agents-portal';
import { useScrollToTopOnNavigate } from '@/hooks/use-scroll-to-top-on-navigate';
import { installPublicQueryCache } from '@/lib/public-query-cache';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (count, error) => !(error instanceof ApiError && error.status === 401) && count < 1,
      refetchOnWindowFocus: true,
    },
  },
});

// Cache exclusively public projected data within this tab and API environment.
// The dashboard/agents surfaces never restore persistent public queries.
if (portalSurface === 'discover' || portalSurface === 'public' || portalSurface === 'login' || portalSurface === 'full') {
  const apiScope = import.meta.env.VITE_API_ORIGIN?.trim() || import.meta.env.VITE_API_PROXY_TARGET?.trim() || (import.meta.env.PROD && (portalSurface === 'discover' || portalSurface === 'public') ? 'https://api-dvs.voyagesdecouvertes-menaet.ci' : window.location.origin);
  installPublicQueryCache(queryClient, portalSurface + ':' + apiScope);
}

function withAppModule(moduleId: AppModuleId | null, Page: ComponentType) {
  const WrappedPage = moduleId
    ? function GuardedPage() {
        return (
          <AppModuleGuard moduleId={moduleId}>
            <Page />
          </AppModuleGuard>
        );
      }
    : Page;

  return withAppShell(WrappedPage);
}

type PublicRouterProps = {
  /** Vitrine publique : pas de page espace agents / connexion. */
  allowAgentsLanding?: boolean;
};

function PublicRouter({ allowAgentsLanding = true }: PublicRouterProps) {
  return (
    <Switch>
      <Route path={publicRoutes.home} component={HomePage} />
      {allowAgentsLanding && import.meta.env.DEV ? (
        <Route path={publicRoutes.activites} component={ActivitesPubliquesPage} />
      ) : null}
      <Route path={publicRoutes.ministere} component={MinisterePage} />
      <Route path={publicRoutes.vieScolaire} component={VieScolairePage} />
      <Route path="/etablissements/:id" component={EtablissementDetailPage} />
      <Route path={publicRoutes.etablissements} component={EtablissementsPage} />
      <Route path={publicRoutes.services} component={ServicesPage} />
      <Route path={publicRoutes.actualites} component={ActualitesPage} />
      <Route path="/galerie-sorties/:id" component={GalerieSortieDetailPage} />
      <Route path={publicRoutes.galerieSorties} component={GalerieSortiesPage} />
      <Route path={publicRoutes.documents} component={DocumentsPage} />
      <Route path={publicRoutes.statistiques} component={StatistiquesPage} />
      <Route path={publicRoutes.contact} component={ContactPage} />
      <Route path={publicRoutes.recherche} component={RecherchePage} />
      <Route path={publicRoutes.mentionsLegales} component={LegalNoticePage} />
      <Route path={publicRoutes.confidentialite} component={LegalNoticePage} />
      <Route path={publicRoutes.accessibilite} component={LegalNoticePage} />
      {allowAgentsLanding ? (
        <Route path={publicRoutes.espaceAgents} component={EspaceAgentsPage} />
      ) : (
        <Route path={publicRoutes.espaceAgents}>
          <Redirect to={publicRoutes.home} />
        </Route>
      )}
      <Route path={appRoutes.register}>
        <ExternalRedirect to={agentsRegisterUrl()} />
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function appRouteElements() {
  return [
    <Route key="app-est-detail" path="/app/etablissements/:id" component={withAppModule('establishments', AppEstablishmentDetailPage)} />,
    <Route key="app-establishments" path={appRoutes.establishments} component={withAppModule('establishments', AppEstablishmentsPage)} />,
    <Route key="app-activity-detail" path="/app/activites/:id" component={withAppModule('activities', AppActivityDetailPage)} />,
    <Route key="app-activities" path={appRoutes.activities} component={withAppModule('activities', AppActivitiesPage)} />,
    <Route key="app-requests" path={appRoutes.requests} component={withAppModule('requests', AppRequestsPage)} />,
    <Route key="app-request-detail" path="/app/demandes/:id" component={withAppModule('requests', AppRequestDetailPage)} />,
    <Route key="app-media" path={appRoutes.mediaPublications} component={withAppModule('mediaPublications', AppMediaPublicationsPage)} />,
    <Route key="app-media-detail" path="/app/publications-medias/:id" component={withAppModule('mediaPublications', AppMediaPublicationDetailPage)} />,
    <Route key="app-documents" path={appRoutes.documents} component={withAppModule('documents', AppDocumentsPage)} />,
    <Route key="app-statistics" path={appRoutes.statistics} component={withAppModule('statistics', AppStatisticsPage)} />,
    <Route
      key="app-administration"
      path="/app/administration/:rest?"
      component={withAppModule('administration', AdminModulePage)}
    />,
    <Route key="app-profile" path={appRoutes.profile} component={withAppModule('profile', AppProfilePage)} />,
    <Route key="app-notifications" path={appRoutes.notifications} component={withAppModule(null, AppNotificationsPage)} />,
    <Route key="app-help" path={appRoutes.help} component={withAppModule(null, AppHelpPage)} />,
    <Route key="app-dashboard" path={appRoutes.app} component={withAppModule(null, AppDashboardPage)} />,
  ];
}

function FullRouter() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        {appRouteElements()}
        <Route path={appRoutes.login} component={LoginPage} />
        <Route path={appRoutes.register} component={RegisterPage} />
        <Route>
          <PublicLayout>
            <PublicRouter />
          </PublicLayout>
        </Route>
      </Switch>
    </RoutedErrorBoundary>
  );
}

function PublicOnlyRouter() {
  return (
    <RoutedErrorBoundary>
      <PublicLayout>
        <PublicRouter allowAgentsLanding={false} />
      </PublicLayout>
    </RoutedErrorBoundary>
  );
}

function RedirectToDashboard() {
  return <ExternalRedirect to={agentsAppUrl()} />;
}

function RedirectToLogin() {
  useEffect(() => {
    const path = window.location.pathname;
    const returnPath =
      path === appRoutes.login || path.startsWith(`${appRoutes.login}/`)
        ? appRoutes.app
        : path + window.location.search;
    const returnTo = encodeURIComponent(returnPath);
    const loginBase = agentsLoginUrl().split('?')[0];
    window.location.replace(`${loginBase}?returnTo=${returnTo}`);
  }, []);
  return <PortalLoader label="Redirection…" screen />;
}

function LoginOnlyRouter() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        <Route path={appRoutes.login} component={LoginPage} />
        <Route path={appRoutes.register} component={RegisterPage} />
        <Route path="/app/:rest*">
          <RedirectToDashboard />
        </Route>
        <Route path={appRoutes.app}>
          <RedirectToDashboard />
        </Route>
        <Route path={publicRoutes.home}>
          <Redirect to={appRoutes.login} />
        </Route>
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function DashboardOnlyRouter() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        {appRouteElements()}
        <Route path={appRoutes.login}>
          <RedirectToLogin />
        </Route>
        <Route path={appRoutes.register}>
          <ExternalRedirect to={agentsRegisterUrl()} />
        </Route>
        <Route path={publicRoutes.home}>
          <Redirect to={appRoutes.app} />
        </Route>
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function AgentsOnlyRouter() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        {appRouteElements()}
        <Route path={appRoutes.login} component={LoginPage} />
        <Route path={appRoutes.register} component={RegisterPage} />
        <Route path={publicRoutes.home}>
          <Redirect to={appRoutes.login} />
        </Route>
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function DiscoverRouter() {
  return (
    <Switch>
      <Route path={publicRoutes.home} component={HomePage} />
      <Route path={publicRoutes.ministere} component={MinisterePage} />
      <Route path={publicRoutes.activites} component={ActivitesPubliquesPage} />
      <Route path={publicRoutes.vieScolaire} component={VieScolairePage} />
      <Route path="/etablissements/:id" component={EtablissementDetailPage} />
      <Route path={publicRoutes.etablissements} component={EtablissementsPage} />
      <Route path={publicRoutes.services} component={ServicesPage} />
      <Route path={publicRoutes.actualites} component={ActualitesPage} />
      <Route path="/galerie-sorties/:id" component={GalerieSortieDetailPage} />
      <Route path={publicRoutes.galerieSorties} component={GalerieSortiesPage} />
      <Route path={publicRoutes.documents} component={DocumentsPage} />
      <Route path={publicRoutes.statistiques} component={StatistiquesPage} />
      <Route path={publicRoutes.contact} component={ContactPage} />
      <Route path={publicRoutes.recherche} component={RecherchePage} />
      <Route path={publicRoutes.mentionsLegales} component={LegalNoticePage} />
      <Route path={publicRoutes.confidentialite} component={LegalNoticePage} />
      <Route path={publicRoutes.accessibilite} component={LegalNoticePage} />
      <Route path={appRoutes.register} component={RegisterPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function DiscoverOnlyRouter() {
  return (
    <RoutedErrorBoundary>
      <PublicLayout>
        <Switch>
          <Route path={publicRoutes.espaceAgents}>
            <Redirect to={publicRoutes.home} />
          </Route>
          <Route>
            <DiscoverRouter />
          </Route>
        </Switch>
      </PublicLayout>
    </RoutedErrorBoundary>
  );
}

function Router() {
  if (portalSurface === 'public') {
    return <PublicOnlyRouter />;
  }
  if (portalSurface === 'discover') {
    return <DiscoverOnlyRouter />;
  }
  if (isLoginPortalSurface()) {
    return <LoginOnlyRouter />;
  }
  if (isDashboardPortalSurface()) {
    return <DashboardOnlyRouter />;
  }
  if (isLegacyAgentsPortalSurface()) {
    return <AgentsOnlyRouter />;
  }
  return <FullRouter />;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function ScrollToTopOnNavigate() {
  useScrollToTopOnNavigate();
  return null;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <ScrollToTopOnNavigate />
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
