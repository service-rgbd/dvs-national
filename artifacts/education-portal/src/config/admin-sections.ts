import {
  FileText,
  LayoutDashboard,
  Megaphone,
  Shield,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';

import { appRoutes } from '@/content/routes';

export type AdminSectionId = 'overview' | 'accounts' | 'roles' | 'audit' | 'partners' | 'settings';

export type AdminSection = {
  id: AdminSectionId;
  label: string;
  shortLabel: string;
  description: string;
  href: string;
  icon: LucideIcon;
};

export const ADMIN_SECTIONS: AdminSection[] = [
  {
    id: 'overview',
    label: 'Analyse',
    shortLabel: 'Analyse',
    description: 'DREN, zones, collèges et dossiers du périmètre national.',
    href: appRoutes.administration,
    icon: LayoutDashboard,
  },
  {
    id: 'accounts',
    label: 'Comptes',
    shortLabel: 'Comptes',
    description: 'Comptes staff DVS, établissements et responsables DREN.',
    href: appRoutes.adminAccounts,
    icon: Users,
  },
  {
    id: 'roles',
    label: 'Rangs',
    shortLabel: 'Rangs',
    description: 'Hiérarchie DVS, staff et DREN par profil.',
    href: appRoutes.adminRoles,
    icon: Shield,
  },
  {
    id: 'audit',
    label: 'Journal',
    shortLabel: 'Journal',
    description: 'Qui a accepté les sorties et les photos, et le fil des dossiers.',
    href: appRoutes.adminAudit,
    icon: FileText,
  },
  {
    id: 'partners',
    label: 'Partenaires',
    shortLabel: 'Partenaires',
    description: 'Campagnes sponsorisées sur le site public.',
    href: appRoutes.adminPartners,
    icon: Megaphone,
  },
];

/** Le référentiel existe déjà ; visible dans l'administration sans ajouter de rubrique au menu global. */
export const ADMIN_PAGE_SECTIONS: AdminSection[] = [
  ...ADMIN_SECTIONS,
  {
    id: 'settings',
    label: 'Paramètres',
    shortLabel: 'Paramètres',
    description: 'Règles de référence et sujets à analyser.',
    href: appRoutes.adminSettings,
    icon: Settings,
  },
];

export function getAdminSection(id: AdminSectionId): AdminSection {
  const section = ADMIN_PAGE_SECTIONS.find((item) => item.id === id);
  if (!section) throw new Error(`Section admin inconnue: ${id}`);
  return section;
}

export function isAdminPath(path: string): boolean {
  return path === appRoutes.administration || path.startsWith(`${appRoutes.administration}/`);
}

export function isAdminSectionActive(path: string, href: string): boolean {
  if (href === appRoutes.administration) {
    return path === href || path === `${href}/`;
  }
  return path === href || path.startsWith(`${href}/`);
}
