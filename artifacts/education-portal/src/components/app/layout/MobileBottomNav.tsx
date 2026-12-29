import { Building2, CalendarDays, ClipboardList, FolderOpen, Home, ImageIcon } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'wouter';

import type { AppModule, AppModuleId } from '@/config/app-modules';
import { appRoutes } from '@/content/routes';

const TAB_META: Partial<Record<AppModuleId, { label: string; Icon: LucideIcon }>> = {
  dashboard: { label: 'Accueil', Icon: Home },
  activities: { label: 'Planning', Icon: CalendarDays },
  requests: { label: 'Circuits', Icon: ClipboardList },
  mediaPublications: { label: 'Galerie', Icon: ImageIcon },
  documents: { label: 'Fichiers', Icon: FolderOpen },
  establishments: { label: 'Écoles', Icon: Building2 },
};

/** 4 onglets max — DVS : Circuits ; école / DREN : Fichiers (ou Écoles). */
const DVS_TABS: AppModuleId[] = ['dashboard', 'activities', 'requests', 'mediaPublications'];
const SCHOOL_TABS: AppModuleId[] = ['dashboard', 'activities', 'mediaPublications', 'documents'];
const FALLBACK_TABS: AppModuleId[] = ['establishments'];

type MobileBottomNavProps = {
  modules: AppModule[];
  location: string;
};

function isTabActive(location: string, href: string, isDashboard: boolean): boolean {
  if (isDashboard) {
    return location === appRoutes.app || location === `${appRoutes.app}/`;
  }
  return location === href || location.startsWith(`${href}/`) || location.startsWith(`${href}?`);
}

function pickBottomTabs(modules: AppModule[]): AppModule[] {
  const byId = new Map(modules.map((module) => [module.id, module]));
  const preferred = byId.has('requests') ? DVS_TABS : SCHOOL_TABS;
  const tabs: AppModule[] = [];

  for (const id of preferred) {
    const module = byId.get(id);
    if (module) tabs.push(module);
  }

  for (const id of FALLBACK_TABS) {
    if (tabs.length >= 4) break;
    const module = byId.get(id);
    if (module && !tabs.some((tab) => tab.id === module.id)) {
      tabs.push(module);
    }
  }

  return tabs.slice(0, 4);
}

export function MobileBottomNav({ modules, location }: MobileBottomNavProps) {
  const tabs = pickBottomTabs(modules);

  return (
    <nav className="pwa-bottom-nav" style={{ gridTemplateColumns: `repeat(${Math.max(1, tabs.length)}, minmax(0, 1fr))` }} aria-label="Navigation principale" data-tabs={tabs.length}>
      {tabs.map((module) => {
        const meta = TAB_META[module.id];
        if (!meta) return null;
        const isDashboard = module.href === appRoutes.app;
        const isActive = isTabActive(location, module.href, isDashboard);
        const Icon = meta.Icon;
        return (
          <Link
            key={module.id}
            href={module.href}
            className={isActive ? 'pwa-bottom-nav-item is-active' : 'pwa-bottom-nav-item'}
            aria-label={meta.label}
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon size={22} strokeWidth={isActive ? 2.15 : 1.75} aria-hidden="true" />
            <span>{meta.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
