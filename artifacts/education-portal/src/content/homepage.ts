import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  Camera,
  FileText,
} from 'lucide-react';

import { institution } from '@/config/institution';

import { publicRoutes } from './routes';

export type NewsItem = {
  title: string;
  text: string;
  tag: string;
  image?: string;
  href: string;
  date?: string;
};

export type ServiceItem = {
  title: string;
  icon: LucideIcon;
  href: string;
};

export type ExperienceItem = {
  title: string;
  text: string;
  href: string;
  action: string;
  image?: { src: string; alt: string };
};

export type OutingPhoto = {
  src: string;
  alt: string;
};

export const heroContent = {
  eyebrow: 'PNIGVS',
  title: 'Sorties scolaires et établissements',
  description:
    'Albums des sorties, annuaire scolaire et programme Voyage Découverte.',
  ctaLabel: 'Voir les sorties publiées',
  ctaHref: publicRoutes.galerieSorties,
  visualCaption: 'SORTIES · ÉTABLISSEMENTS · PAIX',
  visualAlt: 'Illustration éditoriale du portail public de la vie scolaire en Côte d\'Ivoire',
  figureImage: {
    src: '/home/hero-students.png',
    alt: 'Élèves en travail collaboratif autour d\'une table en classe',
    width: 1024,
    height: 682,
    testId: 'img-hero-students',
  },
} as const;

export const newsSection = {
  title: 'À la une',
  description: 'Actualités de la vie scolaire.',
  viewAllLabel: 'Toutes les actualités',
  viewAllHref: publicRoutes.actualites,
  emptyMessage: 'Aucun document public publié pour le moment.',
  recentDocsTitle: 'Derniers documents publiés',
  latestLabel: 'Dernières nouvelles',
  lead: {
    kicker: 'À la une',
    title: 'L\'Éducation nationale, tutelle de la vie scolaire',
    legend: `Politique éducative et alphabétisation. ${institution.motto}.`,
    href: publicRoutes.ministere,
    image: {
      src: '/home/a-la-une-remise-kits.jpg',
      alt: 'Remise de kits scolaires à des élèves lors d\'une cérémonie officielle.',
    },
  },
  latest: [
    {
      kicker: 'Vie scolaire',
      title: 'La Direction de la Vie Scolaire, au Plateau',
      legend: `${institution.contact.dvs.address} · Directeur : ${institution.contact.dvs.director}.`,
      href: publicRoutes.contact,
      image: {
        src: '/home/programme-national.jpg',
        alt: 'Élèves et personnels lors d\'une activité de vie scolaire.',
      },
    },
    {
      kicker: 'Programme',
      title: 'Voyage Découverte dans les établissements',
      legend: 'Sorties et rencontres validées par la DVS.',
      href: publicRoutes.galerieSorties,
      image: {
        src: '/home/voyage-decouverte.jpg',
        alt: 'Élèves en sortie pédagogique.',
      },
    },
    {
      kicker: 'Éducation',
      title: 'La culture de la paix à l\'école',
      legend: 'Vivre ensemble, découvrir le pays, respecter autrui.',
      href: publicRoutes.activites,
      image: {
        src: '/home/culture-de-la-paix.jpg',
        alt: 'Élèves réunis pour une activité de culture de la paix.',
      },
    },
    {
      kicker: 'Établissements',
      title: 'L\'annuaire national est consultable',
      legend: 'Code, commune et DREN de chaque école.',
      href: publicRoutes.etablissements,
      image: {
        src: '/home/a-la-une-rapport.jpg',
        alt: 'Moment de vie scolaire dans un établissement de Côte d\'Ivoire.',
      },
    },
  ],
} as const;

/** Bandeau défilant au-dessus du bloc « À la une » (accueil public). */
export const editorialMessageTicker = {
  label: 'Message',
  text: 'Établissements, DREN et DVS : ensemble au service des élèves.',
} as const;

export const servicesSection = {
  title: 'La vie scolaire et vous',
  description:
    'Accès rapides aux services publics.',
  items: [
    { title: 'Sorties publiées', icon: Camera, href: publicRoutes.galerieSorties },
    { title: 'Annuaire des établissements', icon: Building2, href: publicRoutes.etablissements },
    { title: 'Activités publiées', icon: CalendarDays, href: publicRoutes.activites },
    { title: 'Documents publics', icon: FileText, href: publicRoutes.documents },
    { title: 'Indicateurs du référentiel', icon: BarChart3, href: publicRoutes.statistiques },
    { title: 'Programme Voyage Découverte', icon: BookOpen, href: `${publicRoutes.home}#voyage-decouverte` },
  ] satisfies ServiceItem[],
};

export const establishmentsSection = {
  id: 'etablissements',
  title: 'Annuaire des établissements',
  viewAllLabel: 'Voir l\'annuaire complet',
  viewAllHref: publicRoutes.etablissements,
  previewCount: 3,
};

export const programmeSection = {
  id: 'activites-publiees',
  title: 'Activités publiées',
  description:
    'Activités autorisées à la publication.',
  viewAllLabel: 'Voir toutes les activités',
  viewAllHref: publicRoutes.activites,
  emptyMessage: 'Aucune activité publiée pour le moment.',
  previewCount: 3,
} as const;

/** Illustrations cycliques pour les cartes « Activités publiées » sur l’accueil. */
export const programmeActivityIllustrations = [
  {
    src: '/home/programme-national.jpg',
    alt: 'Élèves et personnels lors d\'une activité de vie scolaire',
  },
  {
    src: '/home/voyage-decouverte.jpg',
    alt: 'Élèves en sortie pédagogique devant une exposition',
  },
  {
    src: '/home/culture-de-la-paix.jpg',
    alt: 'Célébration de la culture de la paix avec des élèves',
  },
  {
    src: '/home/a-la-une-rapport.jpg',
    alt: 'Moment éditorial de vie scolaire en Côte d\'Ivoire',
  },
] as const;

export function programmeActivityIllustration(index: number) {
  return programmeActivityIllustrations[index % programmeActivityIllustrations.length];
}

export const staffSection = {
  title: 'Espace agents PNIGVS',
  description:
    'Accès réservé aux agents autorisés.',
  feature: {
    title: 'Connexion des agents autorisés',
    text: 'L’établissement dépose ses fiches et photos ; la DVS autorise l’accès et sélectionne les publications.',
    ctaLabel: 'Accéder à l\'espace agents PNIGVS',
    ctaHref: publicRoutes.espaceAgents,
    visualCaption: 'DVS · ÉTABLISSEMENTS',
    visualAlt: 'Illustration éditoriale de l\'espace agents de la Direction de la Vie Scolaire',
  },
  notes: [
    {
      id: 'etablissement',
      title: 'Établissement',
      text: 'Rattachement DREN en lecture seule. Fiche : type, description et date.',
    },
    {
      id: 'dvs',
      title: 'Direction de la Vie Scolaire',
      text: 'La DVS autorise et choisit les photos publiées.',
    },
  ],
} as const;

export const outingsSection = {
  id: 'sorties-scolaires',
  eyebrow: 'Sorties scolaires',
  title: 'Olympiades des métiers Abidjan 2025',
  description: 'Compétition de couture avec la maison Pathé\' O',
  viewAllLabel: 'Voir la galerie des sorties',
  viewAllHref: publicRoutes.galerieSorties,
  heroImage: {
    src: '/olympiades/olympiades-hero.png',
    alt: 'Illustration éditoriale des Olympiades des métiers — compétition de couture à Abidjan 2025',
  },
  photos: [
    {
      src: '/olympiades/olympiades-1.png',
      alt: 'Élèves en compétition de couture lors des Olympiades des métiers à Abidjan',
    },
    {
      src: '/olympiades/olympiades-2.png',
      alt: 'Atelier de couture avec la maison Pathé\' O pendant les Olympiades des métiers',
    },
    {
      src: '/olympiades/olympiades-3.png',
      alt: 'Travaux pratiques de couture par les participants aux Olympiades des métiers',
    },
    {
      src: '/olympiades/olympiades-4.png',
      alt: 'Encadrement et démonstration lors de la compétition de couture',
    },
    {
      src: '/olympiades/olympiades-5.png',
      alt: 'Moments forts de la sortie scolaire aux Olympiades des métiers Abidjan 2025',
    },
  ] satisfies OutingPhoto[],
};

export const experiencesSection = {
  id: 'voyage-decouverte',
  eyebrow: 'Programme national',
  title: 'Voyage Découverte et culture de la paix',
  description:
    'Sorties éducatives et culture de la paix. Seuls les contenus publiés sont visibles.',
  items: [
    {
      title: 'Programme national',
      text: 'Encadrement des activités scolaires.',
      href: publicRoutes.vieScolaire,
      action: 'Découvrir la vie scolaire',
      image: {
        src: '/home/programme-national.jpg',
        alt: 'Élèves et personnels lors d\'une activité de vie scolaire en Côte d\'Ivoire',
      },
    },
    {
      title: 'Voyage Découverte',
      text: 'Visites, sorties et rencontres pédagogiques.',
      href: publicRoutes.galerieSorties,
      action: 'Voir la galerie',
      image: {
        src: '/home/voyage-decouverte.jpg',
        alt: 'Élèves en sortie pédagogique devant un panneau d\'exposition',
      },
    },
    {
      title: 'Culture de la paix',
      text: 'Vivre ensemble et découvrir le territoire.',
      href: publicRoutes.activites,
      action: 'Voir les activités',
      image: {
        src: '/home/culture-de-la-paix.jpg',
        alt: 'Célébration de la Journée nationale de la paix avec des élèves et des partenaires',
      },
    },
  ] satisfies ExperienceItem[],
};

export const contactSection = {
  title: 'Nous contacter',
  description:
    'Direction de la Vie Scolaire (DVS).',
  pageLabel: 'Fiche de contact complète',
  directoryLabel: 'Annuaire des établissements',
  ministryLabel: 'Site du ministère',
} as const;

export const skipLinks = [
  { href: '#main-content', label: 'Accéder au contenu principal', testId: 'link-skip-content' },
  { href: '#page-header--menu', label: 'Accéder au menu', testId: 'link-skip-menu' },
  { href: '#search-block-form', label: 'Accéder à la recherche', testId: 'link-skip-search' },
  { href: '#footer', label: 'Accéder au pied de page', testId: 'link-skip-footer' },
] as const;

export const searchContent = {
  label: 'Rechercher une information',
  placeholder: 'Rechercher une activité, une démarche, un établissement ou un contact',
  submitAriaLabel: 'Lancer la recherche',
  emptyMessage: 'Saisissez un terme pour lancer une recherche.',
  resultsMessage: (query: string) =>
    `Résultats pour « ${query} » — la recherche avancée sera connectée à l'API PNIGVS prochainement.`,
};
