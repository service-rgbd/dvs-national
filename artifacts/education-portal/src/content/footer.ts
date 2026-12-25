import { exposesAgentsAccess, usesDiscoverPublicNavigation } from '@/config/agents-portal';

import { appRoutes, publicRoutes } from './routes';

export type FooterLink = {
  label: string;
  href: string;
  external?: boolean;
};

export type FooterGroup = {
  id: string;
  title: string;
  links: FooterLink[];
};

/** Liens existants, regroupés par usage : consulter, accompagner. Contacter reste dans les mentions. */
export const footerGroups: FooterGroup[] = [
  {
    id: 'footer-consulter',
    title: 'Consulter',
    links: [
      { label: 'Gestion des activités scolaires', href: publicRoutes.vieScolaire },
      { label: 'Sorties publiées', href: publicRoutes.galerieSorties },
      { label: 'Statistiques nationales de la vie scolaire', href: publicRoutes.statistiques },
      { label: 'Documents publics DVS', href: publicRoutes.documents },
      { label: 'Annuaire des établissements', href: publicRoutes.etablissements },
      { label: 'Données ouvertes — data.gouv.ci', href: 'https://data.gouv.ci', external: true },
    ],
  },
  {
    id: 'footer-accompagner',
    title: 'Accompagner',
    links: [
      { label: 'Connexion sécurisée et gestion des rôles', href: publicRoutes.espaceAgents },
      { label: 'Inscrire un établissement', href: appRoutes.register },
      { label: 'Services PNIGVS', href: publicRoutes.services },
      { label: 'Vie scolaire', href: publicRoutes.vieScolaire },
      { label: 'Documents publics', href: publicRoutes.documents },
      { label: 'Contactez la DVS', href: publicRoutes.contact },
    ],
  },
];

export const discoverFooterGroups: FooterGroup[] = [
  {
    id: 'footer-consulter',
    title: 'Consulter',
    links: [
      { label: 'Activités scolaires autorisées', href: publicRoutes.activites },
      { label: 'Sorties publiées', href: publicRoutes.galerieSorties },
      { label: 'Statistiques publiques', href: publicRoutes.statistiques },
      { label: 'Annuaire des établissements', href: publicRoutes.etablissements },
      { label: 'Actualités', href: publicRoutes.actualites },
    ],
  },
  {
    id: 'footer-accompagner',
    title: 'Accompagner',
    links: [
      { label: 'Inscrire un établissement', href: appRoutes.register },
      { label: 'Vie scolaire', href: publicRoutes.vieScolaire },
      { label: 'Services PNIGVS', href: publicRoutes.services },
      { label: 'Recherche', href: publicRoutes.recherche },
      { label: 'Contactez la DVS', href: publicRoutes.contact },
    ],
  },
];

export const footerLegalLinks = [
  { id: 'contact', label: 'Contactez la DVS', href: publicRoutes.contact },
  { id: 'legal', label: 'Mentions légales', href: publicRoutes.mentionsLegales },
  { id: 'privacy', label: 'Données personnelles et cookies', href: publicRoutes.confidentialite },
  { id: 'cookies', label: 'Gestion des cookies', href: publicRoutes.confidentialite, isCookieAction: true },
  { id: 'accessibility', label: 'Accessibilité', href: publicRoutes.accessibilite },
  { id: 'gov', label: 'gouvernement.ci', href: 'https://www.gouv.ci', external: true },
  { id: 'mena', label: 'Ministère de l\'Éducation Nationale et de l\'Alphabétisation', href: 'https://www.education.gouv.ci', external: true },
  { id: 'data', label: 'data.gouv.ci', href: 'https://data.gouv.ci', external: true },
] as const;

export function getFooterGroups(): FooterGroup[] {
  const groups = usesDiscoverPublicNavigation() ? discoverFooterGroups : footerGroups;
  if (exposesAgentsAccess()) return groups;
  return groups.map((group) => ({
    ...group,
    links: group.links.filter((link) => link.href !== publicRoutes.espaceAgents),
  }));
}
