import { Link, useLocation } from 'wouter';

import { PublicPage } from '@/components/portal/PublicPage';
import { publicRoutes } from '@/content/routes';

const LEGAL_PAGES = {
  [publicRoutes.mentionsLegales]: {
    title: 'Mentions légales',
    description: 'Informations légales du portail public PNIGVS.',
    body: 'Le contenu officiel des mentions légales n’est pas encore publié. Cette page sera mise à jour dès transmission du texte validé par la Direction de la Vie Scolaire.',
  },
  [publicRoutes.confidentialite]: {
    title: 'Données personnelles et cookies',
    description: 'Information sur les données personnelles et les cookies du portail PNIGVS.',
    body: 'Le contenu officiel relatif aux données personnelles et aux cookies n’est pas encore publié. Aucune déclaration de conformité n’est formulée tant que le texte validé n’est pas disponible.',
  },
  [publicRoutes.accessibilite]: {
    title: 'Accessibilité',
    description: 'Information sur l’accessibilité du portail public PNIGVS.',
    body: 'La déclaration officielle d’accessibilité n’est pas encore publiée. Aucun niveau de conformité n’est déclaré sur cette page.',
  },
} as const;

export default function LegalNoticePage() {
  const [location] = useLocation();
  const page = LEGAL_PAGES[location as keyof typeof LEGAL_PAGES] ?? LEGAL_PAGES[publicRoutes.mentionsLegales];

  return (
    <PublicPage
      title={page.title}
      description={page.description}
      seoDescription={page.description}
      variant="narrow"
      breadcrumbs={[
        { label: 'Accueil', href: publicRoutes.home },
        { label: page.title },
      ]}
    >
      <p>{page.body}</p>
      <p>
        Pour toute question, utilisez la page <Link href={publicRoutes.contact}>Contact</Link>.
      </p>
    </PublicPage>
  );
}
