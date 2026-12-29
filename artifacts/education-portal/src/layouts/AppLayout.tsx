import { ChevronRight, CircleHelp, Home, LayoutGrid, LogOut, Menu, PanelLeft, PanelLeftClose, Search, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'wouter';

import { AppGlobalSearch } from '@/components/app/layout/AppGlobalSearch';
import { DrenContactButton } from '@/components/app/layout/DrenContactButton';
import { MobileBottomNav } from '@/components/app/layout/MobileBottomNav';
import { NavItemWithSub } from '@/components/app/layout/NavItemWithSub';
import { NotificationBell } from '@/components/app/layout/NotificationBell';
import { ProfileMenu } from '@/components/app/layout/ProfileMenu';
import { DvsLogo } from '@/components/brand/DvsLogo';
import { InstitutionBrand } from '@/components/brand/InstitutionBrand';
import { isAdminPath } from '@/config/admin-sections';
import { ModuleNavIcon } from '@/config/app-module-icons';
import { canAccessModule, getAccessibleModules, type AppModule } from '@/config/app-modules';
import { appModules } from '@/config/app-modules';
import { appNavSubMenus } from '@/config/app-nav-submenus';
import { institution } from '@/config/institution';
import { useIsCompactNav } from '@/hooks/use-mobile';
import { appRoutes } from '@/content/routes';
import { useAuthLogout, useAuthMe } from '@workspace/api-client-react';
import { redirectToLoginAfterLogout } from '@/lib/end-session';
import { useQueryClient } from '@tanstack/react-query';

type AppLayoutProps = {
  children: ReactNode;
};

const SIDEBAR_KEY = 'pnigvs-sidebar';
const PRIMARY_NAV_IDS = ['dashboard'] as const;
const MANAGEMENT_NAV_IDS = [
  'establishments',
  'activities',
  'requests',
  'mediaPublications',
  'documents',
] as const;
const ANALYSIS_NAV_IDS = ['statistics'] as const;

function userInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .map((part) => part.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, ''))
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function isPathActive(location: string, href: string, isDashboard: boolean): boolean {
  if (isDashboard) {
    return location === appRoutes.app || location === `${appRoutes.app}/`;
  }
  if (href === appRoutes.administration) {
    return isAdminPath(location);
  }
  return (
    location === href ||
    location.startsWith(`${href}/`) ||
    location.startsWith(`${href}?`) ||
    location.startsWith(`${href}#`)
  );
}

function pickModules(modules: AppModule[], ids: readonly string[]): AppModule[] {
  return ids
    .map((id) => modules.find((module) => module.id === id))
    .filter((module): module is AppModule => Boolean(module));
}

export function AppLayout({ children }: AppLayoutProps) {
  const [location] = useLocation();
  const isCompactNav = useIsCompactNav();
  const [installedPwa, setInstalledPwa] = useState(() =>
    typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true),
  );
  useEffect(() => {
    const mode = window.matchMedia('(display-mode: standalone)');
    const update = () => setInstalledPwa(mode.matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);
    mode.addEventListener('change', update);
    return () => mode.removeEventListener('change', update);
  }, []);
  const queryClient = useQueryClient();
  const { data } = useAuthMe();
  const user = data?.user;
  const roleCodes = (user?.roles ?? []).map((role) => role.code);
  const modules = getAccessibleModules(roleCodes);
  const primaryNav = pickModules(modules, PRIMARY_NAV_IDS);
  const managementNav = pickModules(modules, MANAGEMENT_NAV_IDS);
  const analysisNav = pickModules(modules, ANALYSIS_NAV_IDS);
  const administrationModule = appModules.find((module) => module.id === 'administration');
  const canOpenSettings = administrationModule ? canAccessModule(administrationModule, roleCodes) : false;
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
  const [openSub, setOpenSub] = useState<string | null>(null);
  const roleLabel = user?.roles[0]?.label ?? '';

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(SIDEBAR_KEY);
      setCollapsed(stored !== 'expanded');
    } catch { /* Le menu reste fonctionnel sans stockage navigateur. */ }
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
    setSearchOpen(false);
  }, [location]);

  useEffect(() => {
    const candidates = [...primaryNav, ...managementNav, ...analysisNav];
    if (canOpenSettings && administrationModule) {
      candidates.push(administrationModule);
    }
    const active = candidates.find((module) =>
      isPathActive(location, module.href, module.href === appRoutes.app),
    );
    if (active && appNavSubMenus[active.id]) {
      setOpenSub(active.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  useEffect(() => {
    if (!isCompactNav) {
      setMobileNavOpen(false);
      setSearchOpen(false);
    }
  }, [isCompactNav]);

  useEffect(() => {
    document.body.style.overflow = mobileNavOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileNavOpen]);

  useEffect(() => {
    // Register the existing push-only worker without requesting permissions.
    // Never cache authenticated pages or API responses.
    if (window.isSecureContext && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/pnigvs-push-sw.js', { scope: '/app/' }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!isCompactNav || !mobileNavOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileNavOpen(false);
        menuButtonRef.current?.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    document.getElementById('gov-sidenav')?.querySelector<HTMLButtonElement>('.pwa-drawer-close')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [isCompactNav, mobileNavOpen]);

  const logout = useAuthLogout({
    mutation: {
      onSuccess: () => redirectToLoginAfterLogout(queryClient),
      onError: () => redirectToLoginAfterLogout(queryClient),
    },
  });

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      try { window.localStorage.setItem(SIDEBAR_KEY, next ? 'collapsed' : 'expanded'); } catch { /* Préférence facultative. */ }
      return next;
    });
  }

  const currentModule = [
    ...primaryNav,
    ...managementNav,
    ...analysisNav,
    ...(canOpenSettings && administrationModule ? [administrationModule] : []),
    ...appModules.filter((module) => module.id === 'profile'),
  ].find((module) => isPathActive(location, module.href, module.href === appRoutes.app));

  const pageTitle = currentModule
    ? currentModule.id === 'dashboard'
      ? 'Accueil'
      : currentModule.id === 'requests'
        ? 'Circuits'
        : currentModule.id === 'mediaPublications'
          ? 'Galerie'
          : currentModule.shortLabel ?? currentModule.label
    : location.startsWith(appRoutes.notifications)
      ? 'Notifications'
      : isPathActive(location, appRoutes.help, false)
        ? 'Aide'
        : 'Espace agents';

  const shellClass = [
    'dash-shell',
    'app-pro-shell',
    'erp-shell',
    isCompactNav ? 'is-compact-nav' : '',
    installedPwa ? 'is-installed-pwa' : '',
    collapsed ? 'is-sidebar-collapsed' : '',
    mobileNavOpen ? 'is-mobile-nav-open' : '',
    searchOpen ? 'is-search-open' : '',
  ]
    .filter(Boolean)
    .join(' ');

  function renderNavGroup(idPrefix: string, items: AppModule[]) {
    return items.map((module) => {
      const isDashboard = module.href === appRoutes.app;
      const isActive = isPathActive(location, module.href, isDashboard);
      const subItems = appNavSubMenus[module.id];
      const icon = <ModuleNavIcon id={module.id} size={18} />;

      if (subItems && subItems.length > 0 && (!collapsed || isCompactNav)) {
        return (
          <NavItemWithSub
            key={`${idPrefix}-${module.id}`}
            moduleId={module.id}
            label={module.shortLabel ?? module.label}
            description={module.description}
            href={module.href}
            isActive={isActive}
            isOpen={openSub === module.id}
            icon={icon}
            subItems={subItems}
            location={location}
            onToggle={() => setOpenSub((current) => (current === module.id ? null : module.id))}
            onOpen={() => setOpenSub(module.id)}
          />
        );
      }

      return (
        <li key={`${idPrefix}-${module.id}`}>
          <Link
            href={module.href}
            className={isActive ? 'app-pro-nav-link is-active' : 'app-pro-nav-link'}
            aria-current={isActive ? 'page' : undefined}
            aria-label={module.shortLabel ?? module.label}
            title={collapsed ? module.shortLabel ?? module.label : module.description}
          >
            <span className="app-pro-nav-icon" aria-hidden="true">
              {icon}
            </span>
            <span className="app-pro-nav-text">{module.shortLabel ?? module.label}</span>
            {isDashboard ? (
              <Home className="app-pro-nav-trail" size={16} aria-hidden="true" />
            ) : (
              <ChevronRight className="app-pro-nav-trail" size={16} aria-hidden="true" />
            )}
          </Link>
        </li>
      );
    });
  }

  return (
    <div className={shellClass} data-sidebar-state={collapsed ? 'collapsed' : 'expanded'}>
      <a className="gov-skip" href="#main-content">
        Aller au contenu principal
      </a>

      <div className="gov-banner">
        <DvsLogo className="gov-banner-mark" />
        <p>
          <strong>Site officiel de la {institution.republic}</strong>
          <span>
            {' '}
            — {institution.ministry.shortName} · {institution.direction.shortName} ·{' '}
            {institution.platform.name}
          </span>
        </p>
      </div>

      <aside className="app-pro-sidebar" id="gov-sidenav" aria-label="Navigation de l’espace agents" inert={isCompactNav && !mobileNavOpen}>
        <div className="app-pro-sidebar-brand">
          <InstitutionBrand variant="app-sidebar" href={appRoutes.app} />
          {isCompactNav ? (
            <button
              type="button"
              className="app-pro-icon-btn pwa-drawer-close"
              aria-label="Fermer le menu"
              onClick={() => { setMobileNavOpen(false); menuButtonRef.current?.focus(); }}
            >
              <X size={18} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {user ? (
          <Link href={appRoutes.profile} className="app-pro-sidebar-user" title="Ouvrir le profil">
            <span className="app-pro-avatar" aria-hidden="true">
              {userInitials(user.fullName)}
            </span>
            <span className="app-pro-sidebar-user-info">
              <span className="app-pro-sidebar-user-name">{user.fullName}</span>
              <span className="app-pro-sidebar-user-role">{roleLabel || user.email}</span>
            </span>
            <ChevronRight className="app-pro-sidebar-user-chevron" size={18} aria-hidden="true" />
          </Link>
        ) : null}

        <nav className="app-pro-nav">
          {primaryNav.length > 0 || managementNav.length > 0 ? (
            <div className="app-pro-nav-group">
              <p className="app-pro-nav-group-label">
                <LayoutGrid size={13} strokeWidth={2.25} aria-hidden="true" />
                <span>Menu principal</span>
              </p>
              <ul>
                {renderNavGroup('primary', primaryNav)}
                {renderNavGroup('management', managementNav)}
              </ul>
            </div>
          ) : null}

          {analysisNav.length > 0 || (canOpenSettings && administrationModule) ? (
            <div className="app-pro-nav-group">
              <p className="app-pro-nav-group-label">Pilotage</p>
              <ul>
                {renderNavGroup('analysis', analysisNav)}
                {canOpenSettings && administrationModule
                  ? renderNavGroup('admin', [administrationModule])
                  : null}
              </ul>
            </div>
          ) : null}
        </nav>

        <div className="app-pro-sidebar-footer">
          <Link href={appRoutes.help} className={`app-pro-footer-link${isPathActive(location, appRoutes.help, false) ? ' is-active' : ''}`} aria-current={isPathActive(location, appRoutes.help, false) ? 'page' : undefined} aria-label="Centre d’aide" title="Centre d’aide">
            <CircleHelp size={16} aria-hidden="true" />
            <span>Aide</span>
            <ChevronRight className="app-pro-nav-trail" size={16} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="app-pro-footer-link"
            aria-label="Déconnexion"
            title="Déconnexion"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Déconnexion</span>
            <ChevronRight className="app-pro-nav-trail" size={16} aria-hidden="true" />
          </button>
        </div>
      </aside>

      <button
        type="button"
        className="app-pro-nav-backdrop"
        aria-label="Fermer le menu"
        tabIndex={mobileNavOpen ? 0 : -1}
        onClick={() => setMobileNavOpen(false)}
      />

      <div className="app-pro-main">
        <header className="app-pro-topbar">
          {isCompactNav ? (
            <button
              type="button"
              ref={menuButtonRef}
              className="app-pro-icon-btn app-pro-menu-btn"
              aria-label={mobileNavOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={mobileNavOpen}
              aria-controls="gov-sidenav"
              onClick={() => setMobileNavOpen((current) => !current)}
            >
              {mobileNavOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            </button>
          ) : (
            <button
              type="button"
              className={`app-pro-icon-btn app-pro-menu-btn app-pro-menu-btn--${collapsed ? 'expand' : 'collapse'}`}
              aria-label={collapsed ? 'Déplier le menu latéral' : 'Replier le menu latéral'}
              aria-expanded={!collapsed}
              aria-controls="gov-sidenav"
              title={collapsed ? 'Déplier le menu latéral' : 'Replier le menu latéral'}
              onClick={toggleCollapsed}
            >
              {collapsed ? (
                <PanelLeft size={18} aria-hidden="true" />
              ) : (
                <PanelLeftClose size={18} aria-hidden="true" />
              )}
            </button>
          )}

          {isCompactNav ? (
            <div className="pwa-appbar-lead">
              <Link
                href={appRoutes.app}
                className="pwa-appbar-logo"
                aria-label={`${institution.platform.name} — accueil`}
                title={institution.platform.name}
              >
                <DvsLogo className="pwa-appbar-logo-mark" />
              </Link>
              <p className="pwa-appbar-title">{pageTitle}</p>
            </div>
          ) : null}

          {!isCompactNav && <div className="pnigvs-topbar-location" aria-label={`Rubrique actuelle : ${pageTitle}`}>
            <span>{pageTitle}</span>
          </div>}

          {!isCompactNav || searchOpen ? <AppGlobalSearch modules={modules} /> : null}

          <div className="app-pro-topbar-actions">
            {isCompactNav ? (
              <button
                type="button"
                className={`app-pro-icon-btn${searchOpen ? ' is-active' : ''}`}
                aria-label={searchOpen ? 'Fermer la recherche' : 'Rechercher'}
                aria-pressed={searchOpen}
                onClick={() => setSearchOpen((current) => !current)}
              >
                <Search size={18} aria-hidden="true" />
              </button>
            ) : (
              <DrenContactButton />
            )}
            <div className="dash-notif">
              <NotificationBell />
            </div>
            {user ? (
              <ProfileMenu
                fullName={user.fullName}
                roleLabel={roleLabel}
                email={user.email}
                initials={userInitials(user.fullName)}
                onLogout={() => logout.mutate()}
                logoutPending={logout.isPending}
              />
            ) : null}
          </div>
        </header>

        <main id="main-content" className="dash-main app-pro-content" tabIndex={-1}>
          <div className="dash-main-inner app-pro-inner">{children}</div>
        </main>
      </div>
      {isCompactNav && !mobileNavOpen ? (
        <MobileBottomNav modules={modules} location={location} />
      ) : null}
    </div>
  );
}
