import type { AppModuleId } from './app-modules';
import { ADMIN_SECTIONS } from '@/config/admin-sections';
import { appRoutes } from '@/content/routes';

export type NavSubItem = {
  label: string;
  href: string;
};

export type NavSubGroup = {
  label: string;
  items: NavSubItem[];
};

export type NavSubMenu = NavSubItem[] | NavSubGroup[];

export function isNavSubGroups(menu: NavSubMenu): menu is NavSubGroup[] {
  return menu.length > 0 && 'items' in menu[0];
}

export function flattenNavSubMenu(menu: NavSubMenu): NavSubItem[] {
  if (!isNavSubGroups(menu)) return menu;
  return menu.flatMap((group) => group.items);
}

/** Sous-menus sidebar — modules réellement disponibles dans PNIGVS. */
export const appNavSubMenus: Partial<Record<AppModuleId, NavSubMenu>> = {
  activities: [{ label: 'Vue d’ensemble', href: appRoutes.activities }],
  mediaPublications: [
    { label: 'Vue d’ensemble', href: appRoutes.mediaPublications },
    { label: 'Avant', href: `${appRoutes.mediaPublications}?phase=before` },
    { label: 'Sortie', href: `${appRoutes.mediaPublications}?phase=after` },
  ],
  documents: [
    { label: 'Fichiers', href: appRoutes.documents },
    { label: 'Photos avant', href: `${appRoutes.documents}?section=photos-avant` },
    { label: 'Photos après', href: `${appRoutes.documents}?section=photos-apres` },
    { label: 'Rapport d’activité', href: `${appRoutes.documents}?section=rapport` },
  ],
  establishments: [
    { label: 'Annuaire', href: appRoutes.establishments },
    { label: 'Actifs', href: `${appRoutes.establishments}?status=active` },
    { label: 'En attente', href: `${appRoutes.establishments}?status=pending` },
  ],
  requests: [
    { label: 'Vue d’ensemble', href: appRoutes.requests },
    { label: 'En cours', href: `${appRoutes.requests}?vue=open` },
    { label: 'Clôturées', href: `${appRoutes.requests}?vue=closed` },
  ],
  administration: ADMIN_SECTIONS.map((section) => ({
    label: section.label,
    href: section.href,
  })),
};
