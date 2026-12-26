import type { ReactNode } from 'react';
import { Link, useLocation } from 'wouter';

import { AdminSectionTabs } from '@/components/app/admin/AdminSectionTabs';
import { AppPage } from '@/components/app/AppPage';
import { AppProPageShell } from '@/components/app/pro/AppProPageShell';
import { ADMIN_PAGE_SECTIONS, isAdminSectionActive, type AdminSectionId } from '@/config/admin-sections';
import { appRoutes } from '@/content/routes';
import '@/styles/admin-simple.css';
import '@/styles/admin-board.css';
import '@/styles/admin-v2.css';

type AdminShellProps = {
  children: ReactNode;
  sectionId?: AdminSectionId;
  action?: ReactNode;
};

function currentAdminSection(path: string, fallback?: AdminSectionId) {
  const match = ADMIN_PAGE_SECTIONS.find((section) => isAdminSectionActive(path, section.href));
  if (match) return match;
  return ADMIN_PAGE_SECTIONS.find((section) => section.id === fallback) ?? ADMIN_PAGE_SECTIONS[0];
}

const ROSTER_SECTIONS = new Set<AdminSectionId>(['accounts', 'roles', 'audit', 'partners']);

export function AdminShell({ children, sectionId }: AdminShellProps) {
  const [location] = useLocation();
  const section = currentAdminSection(location, sectionId);
  const Icon = section.icon;
  const roster = ROSTER_SECTIONS.has(section.id);

  return (
    <AppPage
      title={section.label}
      description={section.description}
      hideHeading
      className={roster ? 'app-pro-page--admin ref-page--admin-roster' : 'app-pro-page--admin'}
    >
      <AppProPageShell>
        <div className={roster ? 'adx adx-desk adx--roster adx-admin-v2' : 'adx adx-desk adx-admin-v2'}>
          <header className="adx-hero">
            <div>
              <nav className="adx-crumbs" aria-label="Fil d'Ariane">
                <Link href={appRoutes.administration}>Administration</Link>
                <span aria-hidden="true">›</span>
                <span aria-current="page">{section.label}</span>
              </nav>
              {roster ? null : (
                <div className="adx-hero-title">
                  <span className="adx-hero-mark" aria-hidden="true">
                    <Icon size={22} strokeWidth={1.75} />
                  </span>
                  <div>
                    <h1>{section.id === 'overview' ? 'Administration' : section.label}</h1>
                    <p>{section.id === 'overview' ? 'Pilotage et gestion du périmètre DVS.' : section.description}</p>
                  </div>
                </div>
              )}
            </div>
          </header>
          <AdminSectionTabs />
          <div className="adx-canvas">{children}</div>
        </div>
      </AppProPageShell>
    </AppPage>
  );
}
