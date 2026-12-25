import { PublicRubricMark } from '@/components/public/PublicRubricMark';
import '@/styles/institutional-public.css';
import { Link } from 'wouter';

import { PublicDocumentCards } from '@/components/portal/PublicDocumentCards';
import { PublicPage } from '@/components/portal/PublicPage';
import { newsSection } from '@/content/homepage';
import { publicPageContent } from '@/content/pages';
import { publicRoutes } from '@/content/routes';
import { usesDiscoverPublicNavigation } from '@/config/agents-portal';

export default function ActualitesPage() {
  const content = publicPageContent.actualites;
  const { latest } = newsSection;

  return (
    <PublicPage
      title={content.title}
      description={content.description}
      seoDescription={content.seoDescription}
      variant="editorial"
      breadcrumbs={[
        { label: 'Accueil', href: publicRoutes.home },
        { label: content.title },
      ]}
    >
      <div className="actualites-newsroom pnigvs-editorial">
        <header className="actualites-masthead">
          <p className="actualites-masthead__eyebrow">Direction de la Vie Scolaire</p>
          <h1 id="actualites-title" className="public-title-with-icon"><PublicRubricMark kind="news"/><span>{content.title}</span></h1>
          <p className="actualites-masthead__lead">{content.description}</p>
        </header>

        <section className="actualites-grid-section" aria-labelledby="actualites-grid-heading">
          <div className="actualites-block-head">
            <h2 id="actualites-grid-heading">{newsSection.latestLabel}</h2>
          </div>
          <ul className="actualites-grid">
            {latest.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="home-feed-card home-feed-card--media actualites-card">
                  <img
                    className="home-feed-card__cover"
                    src={item.image.src}
                    alt={item.image.alt}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="home-feed-card__body">
                    <p className="home-feed-meta">{item.kicker}</p>
                    <h3>{item.title}</h3>
                    <p>{item.legend}</p>
                    <span className="news-read-more">Consulter <span aria-hidden="true">→</span></span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="actualites-docs" aria-labelledby="actualites-docs-heading">
          <div className="actualites-block-head">
            <h2 id="actualites-docs-heading" className="public-title-with-icon"><PublicRubricMark kind="documents" size="small"/><span>{newsSection.recentDocsTitle}</span></h2>
            {!usesDiscoverPublicNavigation() && (
              <Link className="accent-link" href={publicRoutes.documents}>
                Tous les documents publics
              </Link>
            )}
          </div>
          <div className="actualites-docs__panel">
            <PublicDocumentCards
              layout="compact"
              pageSize={5}
              testIdPrefix="actualite"
              emptyMessage={newsSection.emptyMessage}
            />
          </div>
        </section>
      </div>
    </PublicPage>
  );
}
