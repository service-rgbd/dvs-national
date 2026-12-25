import { publicRoutes } from './routes';

export type ActualitesSpot = {
  id: string;
  tag: string;
  title: string;
  text: string;
  href: string;
};

export type ActualitesInfoBlock = {
  title: string;
  items: string[];
};

export const actualitesPageContent = {
  stripTitle: 'Documents publics',
  stripSummary: 'Circulaires, rapports et fichiers rendus publics par la Direction de la Vie Scolaire',
  spotsTitle: 'Repères',
  spots: [
    {
      id: 'galerie',
      tag: 'Médias',
      title: 'Galerie des sorties',
      text: 'Photos et vidéos des sorties déjà publiées.',
      href: publicRoutes.galerieSorties,
    },
    {
      id: 'activites',
      tag: 'Programme',
      title: 'Activités publiées',
      text: 'Fiches d\'activité : type, établissement, date.',
      href: publicRoutes.activites,
    },
    {
      id: 'etablissements',
      tag: 'Référentiel',
      title: 'Annuaire national',
      text: 'Fiches des établissements et direction régionale de rattachement.',
      href: publicRoutes.etablissements,
    },
    {
      id: 'documents',
      tag: 'Textes',
      title: 'Documents publics',
      text: 'Circulaires, rapports et fichiers téléchargeables.',
      href: publicRoutes.documents,
    },
    {
      id: 'statistiques',
      tag: 'Référentiel',
      title: 'Indicateurs publics',
      text: 'Nombre d\'établissements actifs et référencés.',
      href: publicRoutes.statistiques,
    },
    {
      id: 'contact',
      tag: 'Institution',
      title: 'Contacter la DVS',
      text: 'Adresse, téléphone et courriel de la Direction de la Vie Scolaire.',
      href: publicRoutes.contact,
    },
  ] satisfies ActualitesSpot[],
  infoBlocks: [
    {
      title: 'Ce qui est publié',
      items: [
        'Cette page reprend les documents déjà rendus publics. Sans document, la liste reste vide.',
        'Les sorties en images figurent dans la galerie, pas dans ce fil.',
      ],
    },
    {
      title: 'Périmètre',
      items: [
        'Information nationale : sorties, établissements et programme Voyage Découverte.',
        'Aucun chiffre n\'est affiché s\'il ne provient pas du référentiel public.',
      ],
    },
  ] satisfies ActualitesInfoBlock[],
};
