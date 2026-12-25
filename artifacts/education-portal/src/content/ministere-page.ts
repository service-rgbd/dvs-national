import { institution } from '@/config/institution';
import { publicRoutes } from './routes';

/** Contenu éditorial — présentation institutionnelle (coordonnées → page Contact). */
export const ministerePageContent = {
  hero: {
    eyebrow: `${institution.republic} · ${institution.ministry.shortName}`,
    subtitle: `${institution.direction.role}. Cadre institutionnel du PNIGVS au sein du ${institution.ministry.fullName}.`,
    image: {
      src: '/ministere/cour-etablissement-public-ci.jpg',
      alt: 'Élèves en uniforme dans la cour d’un établissement scolaire public, bâtiment récent et drapeau de la Côte d’Ivoire au second plan.',
    },
    caption:
      'La Direction de la Vie Scolaire accompagne la réussite, l’épanouissement et l’engagement des élèves dans les établissements de la République de Côte d’Ivoire.',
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
        text: 'Définir et piloter la politique éducative et d’alphabétisation.',
      },
      {
        id: 'territory',
        title: 'Directions et DRENA',
        text: 'Superviser les directions centrales et les directions régionales (DRENA).',
      },
      {
        id: 'coherence',
        title: 'Cohérence nationale',
        text: 'Assurer la cohérence du système éducatif sur l’ensemble du territoire.',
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
        text: 'Promouvoir la vie scolaire dans ses dimensions éducatives, culturelles, sociales et sportives.',
      },
      {
        id: 'cooperative',
        title: 'Coopérative scolaire',
        text: 'Promouvoir l’action coopérative en milieu scolaire.',
      },
      {
        id: 'eveil',
        title: 'Éveil social',
        text: 'Initier les activités d’éveil social.',
      },
      {
        id: 'talents',
        title: 'Talents artistiques et sportifs',
        text: 'Détecter et suivre les jeunes talents dans les arts et les sports.',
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
        text: 'Connexion sécurisée, activités scolaires, demandes d’autorisation et messagerie interne.',
      },
      {
        id: 'dashboard',
        title: 'Tableau de bord',
        text: 'Indicateurs nationaux et régionaux des activités de vie scolaire.',
      },
      {
        id: 'notifications',
        title: 'Notifications',
        text: 'Alertes sur les demandes, validations, refus et échéances.',
      },
      {
        id: 'documents',
        title: 'Gestion documentaire',
        text: 'Archivage sécurisé des rapports, photos, vidéos et PDF.',
      },
      {
        id: 'reports',
        title: 'Statistiques et rapports',
        text: 'Production automatique de rapports mensuels, annuels et régionaux.',
      },
    ],
  },

  transparency: {
    kicker: 'Transparence',
    title: 'Rapports, statistiques et documents',
    text: 'Les indicateurs du référentiel sont publiés dans les statistiques. Les rapports d’activités et les fichiers rendus publics par la Direction de la Vie Scolaire sont regroupés dans les documents.',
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
