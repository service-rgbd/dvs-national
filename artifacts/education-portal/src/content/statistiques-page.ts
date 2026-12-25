export const statistiquesPageContent = {
  badge: 'Statistiques publiques',
  title: 'Les chiffres clés de l’éducation nationale',
  subtitle:
    'Consultez les indicateurs publiés du référentiel PNIGVS, avec leur date de mise à jour et leur couverture réelle.',
  source: 'Source : API publique PNIGVS',
  schoolYear: '',
  chartTitle: 'Répartition des établissements par DREN',
  mapCaption: 'Établissements recensés dans le référentiel public',
  sourcesTitle: 'Sources et méthodologie',
  documentsLink: 'Consulter les documents',
  aboutTitle: 'À propos de ces statistiques',
  aboutSummary: 'Définitions, limites et informations complémentaires sur les indicateurs.',
  emptyDrena:
    'La répartition par DREN n’est pas incluse dans les indicateurs actuellement publiés.',
  kpis: {
    referenced: 'Établissements référencés',
    active: 'Établissements actifs',
    contacts: 'Fiches avec coordonnées renseignées',
  },
  sources: [
    { title: 'Source des données', text: 'Référentiel public PNIGVS' },
    { title: 'Rapports et documents', text: 'Bulletins, rapports et publications' },
    { title: 'Périmètre statistique', text: 'Couverture limitée aux établissements présents dans le référentiel public' },
    { title: 'Dernière mise à jour', text: '' },
  ],
  about: [
    {
      term: 'Établissements référencés',
      text: 'Établissements inscrits dans le référentiel public PNIGVS, quel que soit leur statut.',
    },
    {
      term: 'Établissements actifs',
      text: 'Établissements dont la situation administrative dans le référentiel est active.',
    },
    {
      term: 'Fiches avec coordonnées renseignées',
      text: 'Part des établissements pour lesquels un contact ou un courriel est renseigné. Le pourcentage n’est affiché que lorsque ce comptage est publié.',
    },
    {
      term: 'Répartition par DREN',
      text: 'Nombre d’établissements actifs rattachés à chaque direction régionale, lorsque la série est fournie par les indicateurs publics.',
    },
    {
      term: 'Limites',
      text: 'Ces chiffres sont des agrégats non sensibles. Ils ne détaillent ni les élèves, ni les données personnelles des établissements.',
    },
  ],
};
