import { publicRoutes } from './routes';

export const documentsPageContent = {
  stripTitle: 'Documents DVS',
  stripSummary: 'Circulaires, rapports et documents publics.',
  categorySummary: {
    '': 'Toutes catégories.',
    circulaire: 'Notes et consignes officielles.',
    rapport: 'Rapports et synthèses.',
    fichier_scolaire: 'Documents publics des établissements.',
    autre: 'Autres ressources documentaires.',
  } as Record<string, string>,
  spots: [
    {
      id: 'stats',
      tag: 'Pilotage',
      title: 'Statistiques publiques',
      text: 'Indicateurs des établissements.',
      href: publicRoutes.statistiques,
    },
    {
      id: 'agents',
      tag: 'Professionnel',
      title: 'Espace agents',
      text: 'Dépôt de fichiers scolaires par les profils habilités.',
      href: publicRoutes.espaceAgents,
    },
    {
      id: 'vie-scolaire',
      tag: 'Vie scolaire',
      title: 'Périmètre DVS',
      text: 'Activités et autorisations.',
      href: publicRoutes.vieScolaire,
    },
  ],
};
