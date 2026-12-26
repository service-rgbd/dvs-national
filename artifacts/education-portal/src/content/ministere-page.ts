import { institution } from '@/config/institution';
import { publicRoutes } from './routes';

/** Contenu éditorial — présentation institutionnelle (coordonnées → page Contact). */
export const ministerePageContent = {
  hero: {
    eyebrow: `${institution.republic} · ${institution.ministry.shortName}`,
    subtitle: `${institution.direction.role} · ${institution.ministry.fullName}.`,
    image: {
      src: '/ministere/cour-etablissement-public-ci.jpg',
      alt: 'Élèves en uniforme dans la cour d’un établissement scolaire public, bâtiment récent et drapeau de la Côte d’Ivoire au second plan.',
    },
    caption:
      'La vie scolaire au service de la réussite des élèves.',
    credit: 'MENA / DVS — PNIGVS',
  },

  hierarchy: [
    {
      id: 'republic',
      label: institution.republic,
      detail: institution.motto,
    },
    {
      id: 'mena',
      label: institution.ministry.shortName,
      detail: 'Tutelle du système éducatif',
    },
    {
      id: 'dvs',
      label: institution.direction.shortName,
      detail: 'Maître d’ouvrage du PNIGVS',
    },
    {
      id: 'pnigvs',
      label: institution.platform.name,
      detail: 'Plateforme de la vie scolaire',
    },
  ],

  ministry: {
    kicker: 'Tutelle',
    title: institution.ministry.fullName,
    hint: `Autorité de tutelle · ${institution.republic}`,
    points: [
      {
        id: 'policy',
        title: 'Politique éducative',
        text: 'Politique éducative et alphabétisation.',
      },
      {
        id: 'territory',
        title: 'Directions et DRENA',
        text: 'Supervision des directions centrales et DREN.',
      },
      {
        id: 'coherence',
        title: 'Cohérence nationale',
        text: 'Cohérence du système éducatif national.',
      },
    ],
    website: institution.contact.ministry.website,
    websiteLabel: 'Site officiel du ministère',
  },

  dvs: {
    kicker: 'Maître d’ouvrage',
    title: institution.direction.fullName,
    hint: `${institution.direction.role} · Directeur : ${institution.contact.dvs.director}`,
    missions: [
      {
        id: 'vie',
        title: 'Vie scolaire',
        text: 'Éducation, culture, vie sociale et sport.',
      },
      {
        id: 'cooperative',
        title: 'Coopérative scolaire',
        text: 'Action coopérative à l’école.',
      },
      {
        id: 'eveil',
        title: 'Éveil social',
        text: 'Activités d’éveil social.',
      },
      {
        id: 'talents',
        title: 'Talents artistiques et sportifs',
        text: 'Détection et suivi des jeunes talents.',
      },
    ],
  },

  platform: {
    kicker: institution.platform.name,
    title: institution.platform.fullName,
    hint: `${institution.platform.tagline} · Version ${institution.project.version} · ${institution.project.date} · ${institution.project.status}`,
    lead: institution.platform.description,
    cards: [
      {
        id: 'modules',
        title: 'Modules',
        text: 'Connexion, activités, autorisations, messagerie.',
      },
      {
        id: 'dashboard',
        title: 'Tableau de bord',
        text: 'Indicateurs nationaux et régionaux.',
      },
      {
        id: 'notifications',
        title: 'Notifications',
        text: 'Alertes et échéances.',
      },
      {
        id: 'documents',
        title: 'Gestion documentaire',
        text: 'Archives : rapports, photos, vidéos, PDF.',
      },
      {
        id: 'reports',
        title: 'Statistiques et rapports',
        text: 'Rapports mensuels, annuels et régionaux.',
      },
    ],
  },

  transparency: {
    kicker: 'Transparence',
    title: 'Rapports, statistiques et documents',
    text: 'Indicateurs, rapports et documents publiés par la DVS.',
    links: [
      { label: 'Statistiques publiques', href: publicRoutes.statistiques },
      { label: 'Rapports et documents publics', href: publicRoutes.documents },
    ],
  },

  relatedLinks: [
    { label: 'Coordonnées DVS', href: publicRoutes.contact },
    { label: 'Services PNIGVS', href: publicRoutes.services },
    { label: 'Espace agents', href: publicRoutes.espaceAgents },
  ],
} as const;
