import {
  BarChart3,
  Bell,
  Building2,
  ExternalLink,
  FolderArchive,
  Handshake,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  MapPinned,
  Palette,
  Sprout,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'wouter';

import { useGetPublicStatistics } from '@workspace/api-client-react';

import { PublicPage } from '@/components/portal/PublicPage';
import { ActionButton } from '@/components/public/ActionButton';
import { ContentCard } from '@/components/public/ContentCard';
import { PageHero } from '@/components/public/PageHero';
import { SectionHeader } from '@/components/public/SectionHeader';
import { StatsBand } from '@/components/public/StatsBand';
import { exposesAgentsAccess, isAgentsDestinationHref } from '@/config/agents-portal';
import { ministerePageContent } from '@/content/ministere-page';
import { publicPageContent } from '@/content/pages';
import { publicRoutes } from '@/content/routes';

const ministryIcons: Record<string, LucideIcon> = {
  policy: Landmark,
  territory: MapPinned,
  coherence: Building2,
};

const missionIcons: Record<string, LucideIcon> = {
  vie: Users,
  cooperative: Handshake,
  eveil: Sprout,
  talents: Palette,
};

const platformIcons: Record<string, LucideIcon> = {
  modules: LayoutGrid,
  dashboard: LayoutDashboard,
  notifications: Bell,
  documents: FolderArchive,
  reports: BarChart3,
};

function formatStatDate(value: Date | string): string | null {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('fr-CI', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function MinistereReferentiel() {
  const { data, isSuccess, isLoading, isError } = useGetPublicStatistics();
  const page = ministerePageContent;
  const updated = isSuccess && data ? formatStatDate(data.updatedAt) : null;
  const figures =
    isSuccess && data
      ? [
          {
            id: 'establishments',
            value: data.establishments.toLocaleString('fr-FR'),
            label: 'Établissements référencés',
          },
          {
            id: 'active',
            value: data.establishmentsActive.toLocaleString('fr-FR'),
            label: 'Établissements actifs',
          },
        ]
      : [];

  return (
    <section className="ps-section ps-section--cream" aria-labelledby="ministere-chiffres-heading">
      <SectionHeader
        eyebrow="Référentiel public"
        title="Établissements recensés"
        titleId="ministere-chiffres-heading"
      />
      {isLoading ? <p className="ps-source">Chargement des chiffres du référentiel…</p> : null}
      {isError ? <p className="ps-source">Les chiffres du référentiel sont indisponibles pour le moment.</p> : null}
      <div className="ps-stack">
        {figures.length > 0 ? (
          <StatsBand
            items={figures}
            caption={
              <p className="ps-source">
                Source : référentiel public du PNIGVS
                {updated ? ` · mise à jour le ${updated}` : ''}.{' '}
                <Link href={publicRoutes.statistiques}>Voir les statistiques publiques</Link>
              </p>
            }
          />
        ) : null}
        <ol className="ps-grid ps-grid--4">
          {page.hierarchy.map((item) => (
            <li key={item.id}>
              <ContentCard title={item.label} text={item.detail} />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default function MinisterePage() {
  const content = publicPageContent.ministere;
  const page = ministerePageContent;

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
      <div className="ps-page">
        <PageHero
          titleId="ministere-hero-title"
          eyebrow={page.hero.eyebrow}
          title={content.title}
          description={page.hero.subtitle}
          image={{
            src: page.hero.image.src,
            alt: page.hero.image.alt,
            caption: page.hero.caption,
            credit: page.hero.credit,
            width: 1600,
            height: 900,
          }}
          actions={
            <>
              <ActionButton href="#ministere-dvs">Découvrir la DVS</ActionButton>
              <ActionButton href={publicRoutes.services} variant="secondary">
                Accéder au PNIGVS
              </ActionButton>
            </>
          }
        />

        <MinistereReferentiel />

        <section className="ps-section" aria-labelledby="ministere-mena-heading">
          <SectionHeader
            eyebrow={page.ministry.kicker}
            title={page.ministry.title}
            titleId="ministere-mena-heading"
            description={page.ministry.hint}
          />
          <ul className="ps-grid ps-grid--3">
            {page.ministry.points.map((point) => {
              const Icon = ministryIcons[point.id] ?? Landmark;
              return (
                <li key={point.id}>
                  <ContentCard
                    title={point.title}
                    text={point.text}
                    icon={<Icon size={18} strokeWidth={1.75} aria-hidden="true" />}
                  />
                </li>
              );
            })}
          </ul>
          <div className="ps-actions">
            <ActionButton href={page.ministry.website} variant="secondary">
              {page.ministry.websiteLabel}
              <ExternalLink size={14} aria-hidden="true" />
            </ActionButton>
          </div>
        </section>

        <section className="ps-section ps-section--cream" id="ministere-dvs" aria-labelledby="ministere-dvs-heading">
          <SectionHeader
            eyebrow={page.dvs.kicker}
            title={page.dvs.title}
            titleId="ministere-dvs-heading"
            description={page.dvs.hint}
          />
          <ul className="ps-grid ps-grid--2">
            {page.dvs.missions.map((mission) => {
              const Icon = missionIcons[mission.id] ?? Users;
              return (
                <li key={mission.id}>
                  <ContentCard
                    title={mission.title}
                    text={mission.text}
                    icon={<Icon size={18} strokeWidth={1.75} aria-hidden="true" />}
                  />
                </li>
              );
            })}
          </ul>
        </section>

        <section className="ps-section" aria-labelledby="ministere-pnigvs-heading">
          <SectionHeader
            eyebrow={page.platform.kicker}
            title={page.platform.title}
            titleId="ministere-pnigvs-heading"
            description={page.platform.hint}
          />
          <p className="ps-lead">{page.platform.lead}</p>
          <ul className="ps-grid ps-grid--3">
            {page.platform.cards.map((card) => {
              const Icon = platformIcons[card.id] ?? LayoutGrid;
              return (
                <li key={card.id}>
                  <ContentCard
                    title={card.title}
                    text={card.text}
                    icon={<Icon size={18} strokeWidth={1.75} aria-hidden="true" />}
                  />
                </li>
              );
            })}
          </ul>
        </section>

        <section className="ps-section ps-section--cream" aria-labelledby="ministere-transparence-heading">
          <SectionHeader
            eyebrow={page.transparency.kicker}
            title={page.transparency.title}
            titleId="ministere-transparence-heading"
            description={page.transparency.text}
          />
          <div className="ps-actions">
            {page.transparency.links.map((link) => (
              <ActionButton key={link.href + link.label} href={link.href}>
                {link.label}
              </ActionButton>
            ))}
            {page.relatedLinks
              .filter((link) => exposesAgentsAccess() || !isAgentsDestinationHref(link.href))
              .map((link) => (
              <ActionButton key={link.href} href={link.href} variant="secondary">
                {link.label}
              </ActionButton>
            ))}
          </div>
        </section>
      </div>
    </PublicPage>
  );
}
