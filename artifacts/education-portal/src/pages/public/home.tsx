import { PublicRubricMark } from '@/components/public/PublicRubricMark';
import '@/styles/home-editorial-news.css';
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'wouter';
import {
  useListEstablishments,
  useListAuthorizedPublicActivities,
  useListPublicMediaPublications,
  type MediaPublicationSummary,
} from '@workspace/api-client-react';

import { ActionButton } from '@/components/public/ActionButton';
import { PartnerPromoSlot } from '@/components/public/PartnerPromoSlot';
import { ActivityTypesSection } from '@/components/public/ActivityTypesSection';
import { ContentCard } from '@/components/public/ContentCard';
import { InfoPanel } from '@/components/public/InfoPanel';
import { PageHero } from '@/components/public/PageHero';
import { SectionHeader } from '@/components/public/SectionHeader';
import { ArrowLink } from '@/components/portal/ArrowLink';
import { EstablishmentHomeCard } from '@/components/portal/EstablishmentHomeCard';
import { EditorialMessageTicker } from '@/components/public/EditorialMessageTicker';
import { PublicDocumentCards } from '@/components/portal/PublicDocumentCards';
import {
  PublishedOutingCard,
  PublishedOutingCardSkeleton,
} from '@/components/portal/PublishedOutingCard';
import { Visual } from '@/components/portal/Visual';
import { exposesAgentsAccess, usesDiscoverPublicNavigation } from '@/config/agents-portal';
import { institution } from '@/config/institution';
import {
  contactSection,
  establishmentsSection,
  experiencesSection,
  heroContent,
  newsSection,
  programmeSection,
  programmeActivityIllustration,
  servicesSection,
  staffSection,
} from '@/content';
import { dvsContact } from '@/content/contact';
import { publicRoutes } from '@/content/routes';
import { siteSeo } from '@/content/seo';
import { usePageSeo } from '@/hooks/use-page-seo';

function formatActivityDate(value: string | null | undefined): string {
  if (!value) return 'Date non renseignée';
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(value));
}

function HomeOutingsScroll({ items }: { items: MediaPublicationSummary[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const syncScrollEdges = useCallback(() => {
    const node = scrollRef.current;
    if (!node) return;
    const maxScroll = node.scrollWidth - node.clientWidth;
    setCanScrollPrev(node.scrollLeft > 6);
    setCanScrollNext(maxScroll > 6 && node.scrollLeft < maxScroll - 6);
  }, []);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    syncScrollEdges();
    node.addEventListener('scroll', syncScrollEdges, { passive: true });
    const observer = new ResizeObserver(syncScrollEdges);
    observer.observe(node);
    return () => {
      node.removeEventListener('scroll', syncScrollEdges);
      observer.disconnect();
    };
  }, [items, syncScrollEdges]);

  const scrollByStep = (direction: -1 | 1) => {
    const node = scrollRef.current;
    if (!node) return;
    const firstCard = node.querySelector<HTMLElement>('.home-outings-card');
    const gap = 14;
    const step = firstCard ? firstCard.offsetWidth + gap : node.clientWidth * 0.85;
    node.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  if (items.length === 0) return null;

  return (
    <div className="home-outings-shell">
      <button
        type="button"
        className="home-outings-nav home-outings-nav--prev"
        aria-label="Sorties précédentes"
        disabled={!canScrollPrev}
        onClick={() => scrollByStep(-1)}
      >
        <ChevronLeft size={22} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="home-outings-nav home-outings-nav--next"
        aria-label="Sorties suivantes"
        disabled={!canScrollNext}
        onClick={() => scrollByStep(1)}
      >
        <ChevronRight size={22} aria-hidden="true" />
      </button>
      <div className="home-outings-fade home-outings-fade--right" aria-hidden="true" />
      <div
        ref={scrollRef}
        className="home-outings-scroll"
        role="region"
        aria-label="Fil horizontal des sorties publiées"
      >
        <div className="home-outings-track">
          {items.map((item, index) => (
            <PublishedOutingCard
              key={item.id}
              item={item}
              variant="home"
              className="home-outings-card"
              testId={`card-outing-${index}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

type HomeNewsSlide = {
  id: string;
  kicker: string;
  title: string;
  legend: string;
  href: string;
  image: { src: string; alt: string };
};

function HomeNewsSpotlight() {
  const slides = useMemo<HomeNewsSlide[]>(() => {
    const leadHref = usesDiscoverPublicNavigation()
      ? publicRoutes.vieScolaire
      : newsSection.lead.href;
    return [
      {
        id: 'lead',
        kicker: 'À découvrir',
        title: newsSection.lead.title,
        legend: newsSection.lead.legend,
        href: leadHref,
        image: newsSection.lead.image,
      },
      ...newsSection.latest.map((item) => ({
        id: item.title,
        kicker: item.kicker,
        title: item.title,
        legend: item.legend,
        href: item.href,
        image: item.image,
      })),
    ];
  }, []);

  const [index, setIndex] = useState(0);
  const pointerStartX = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const count = slides.length;
  const active = slides[index] ?? slides[0];

  const goTo = useCallback(
    (next: number) => {
      setIndex(((next % count) + count) % count);
    },
    [count],
  );

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointerStartX.current = event.clientX;
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerStartX.current == null) return;
    const delta = event.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (Math.abs(delta) < 40) return;
    suppressClick.current = true;
    goTo(index + (delta < 0 ? 1 : -1));
  };

  const onClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressClick.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick.current = false;
  };

  return (
    <div className="home-news-grid">
      <article
        className="home-news-feature"
        aria-roledescription="carousel"
        aria-label="À la une"
      >
        <div
          className="home-news-feature-media"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            pointerStartX.current = null;
          }}
          onClickCapture={onClickCapture}
        >
          <div className="home-news-feature-viewport">
            <div
              className="home-news-feature-track"
              style={{ transform: `translateX(-${index * 100}%)` }}
            >
              {slides.map((slide, slideIndex) => (
                <Link
                  key={slide.id}
                  className="home-news-feature-slide"
                  href={slide.href}
                  tabIndex={slideIndex === index ? 0 : -1}
                  aria-hidden={slideIndex !== index}
                  data-testid={slideIndex === 0 ? 'link-news-spotlight' : undefined}
                >
                  <img
                    src={slide.image.src}
                    alt={slide.image.alt}
                    loading={slideIndex === 0 ? 'eager' : 'lazy'}
                    decoding="async"
                  />
                </Link>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="home-news-feature-nav home-news-feature-nav--prev"
            aria-label="Nouvelle précédente"
            onClick={() => goTo(index - 1)}
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="home-news-feature-nav home-news-feature-nav--next"
            aria-label="Nouvelle suivante"
            onClick={() => goTo(index + 1)}
          >
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        </div>
        <Link className="home-news-feature-link" href={active.href}>
          <div className="home-news-feature-copy" key={active.id}>
            <span className="home-news-category">{active.kicker}</span>
            <h3>{active.title}</h3>
            <p>{active.legend}</p>
            <span className="home-news-link">
              En savoir plus <ArrowRight size={17} aria-hidden="true" />
            </span>
          </div>
        </Link>
        <p className="visually-hidden" aria-live="polite">
          {active.title}
        </p>
      </article>
      <aside className="home-news-latest" aria-labelledby="latest-news-title">
        <h3 id="latest-news-title">{newsSection.latestLabel}</h3>
        <ul>
          {newsSection.latest.map((item, itemIndex) => (
            <li key={item.title} className={index === itemIndex + 1 ? 'is-active' : undefined}>
              <Link href={item.href}>
                <img src={item.image.src} alt="" loading="lazy" decoding="async" />
                <div>
                  <span className="home-news-category">{item.kicker}</span>
                  <h4>{item.title}</h4>
                </div>
                <ArrowRight className="home-news-row-arrow" size={16} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

function HomeOutingsScrollSkeleton() {
  return (
    <div className="home-outings-shell home-outings-shell--loading" aria-busy="true" aria-label="Chargement des sorties">
      <div className="home-outings-scroll">
        <div className="home-outings-track">
          {Array.from({ length: 4 }, (_, index) => (
            <PublishedOutingCardSkeleton key={index} variant="home" className="home-outings-card" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  usePageSeo({ title: siteSeo.title, description: siteSeo.description });

  const {
    data: establishmentsData,
    isLoading: establishmentsLoading,
    isError: establishmentsError,
  } = useListEstablishments({
    page: 1,
    pageSize: establishmentsSection.previewCount,
    status: 'active',
    sort: 'name',
    order: 'asc',
  });

  const previewEstablishments = establishmentsData?.data ?? [];
  const { data: publishedOutings, isLoading: outingsLoading } = useListPublicMediaPublications({
    page: 1,
    pageSize: 12,
  });
  const publishedOutingItems = publishedOutings?.data ?? [];

  const {
    data: activitiesData,
    isLoading: activitiesLoading,
    isError: activitiesError,
  } = useListAuthorizedPublicActivities({
    page: 1,
    pageSize: programmeSection.previewCount,
  });
  const publishedActivities = activitiesData?.data ?? [];
  const phoneHref = dvsContact.phone.replace(/\s/g, '');

  const heroActions = useMemo(
    () => (
      <ActionButton href={heroContent.ctaHref} variant="secondary" testId="link-hero-article">
        {heroContent.ctaLabel} <BookOpen size={18} aria-hidden="true" />
      </ActionButton>
    ),
    [],
  );

  return (
    <div className="home-page">
      <PageHero
        layout="banner"
        titleId="hero-title"
        titleTestId="text-hero-title"
        eyebrow={heroContent.eyebrow}
        title={heroContent.title}
        description={heroContent.description}
        actions={heroActions}
        figureImage={heroContent.figureImage}
        media={<Visual variant="hero" alt={heroContent.visualAlt} />}
      />

      <div className="hero-tagline-band">
        <div className="container">
          <p className="hero-tagline-band__text">{heroContent.visualCaption}</p>
        </div>
      </div>

      <ActivityTypesSection />

      <EditorialMessageTicker />

      <section className="container public-newsroom-home" aria-labelledby="news-title">
        <header className="home-news-heading">
          <div>
            <p className="home-news-eyebrow">Information institutionnelle</p>
            <h2 id="news-title" className="public-title-with-icon"><PublicRubricMark kind="news"/><span>À la une</span></h2>
            <p>{newsSection.description}</p>
          </div>
          <Link className="home-news-link" href={newsSection.viewAllHref} data-testid="link-all-news">
            {newsSection.viewAllLabel} <ArrowRight size={17} aria-hidden="true"/>
          </Link>
        </header>
        <HomeNewsSpotlight />
        <section className="home-news-documents" aria-labelledby="recent-docs-title">
          <header><h3 id="recent-docs-title" className="public-title-with-icon"><PublicRubricMark kind="documents" size="small"/><span>Documents publiés</span></h3></header>
          <div className="featured-news-recent__panel public-doc-compact" aria-labelledby="recent-docs-title">
            <PublicDocumentCards layout="compact" pageSize={5} testIdPrefix="news" emptyMessage={newsSection.emptyMessage}/>
          </div>
        </section>
      </section>

      <section className="outings-section" id="sorties-scolaires" aria-labelledby="outings-title">
        <div className="outings-section__band">
          <div className="container">
            <SectionHeader
              eyebrow="Galerie nationale"
              title="Sorties publiées"
              titleId="outings-title"
              titleTestId="heading-outings"
              description="Activités, établissements et dates — sélectionnées parmi les médias déjà rendus publics."
              action={
                <Link className="accent-link" href={publicRoutes.galerieSorties} data-testid="link-all-outings">
                  Voir la galerie des sorties
                </Link>
              }
            />
            {outingsLoading ? <HomeOutingsScrollSkeleton /> : null}
            {!outingsLoading && publishedOutingItems.length === 0 ? (
              <div className="home-outings-empty" role="status">
                <p>Aucune sortie publiée pour le moment.</p>
                <Link className="accent-link" href={publicRoutes.galerieSorties}>
                  Parcourir la galerie
                </Link>
              </div>
            ) : null}
            {!outingsLoading && publishedOutingItems.length > 0 ? (
              <HomeOutingsScroll items={publishedOutingItems} />
            ) : null}
          </div>
        </div>
      </section>

      <PartnerPromoSlot placement="home_mid" />

      <section
        className="establishments-home-section"
        id={establishmentsSection.id}
        aria-labelledby="establishments-home-title"
      >
        <div className="container">
          <SectionHeader
            variant="editorial"
            title={establishmentsSection.title}
            titleId="establishments-home-title"
            action={
              <Link className="accent-link" href={establishmentsSection.viewAllHref}>
                {establishmentsSection.viewAllLabel}
              </Link>
            }
          />
          {establishmentsLoading ? (
            <p className="est-home-empty">Chargement de l&apos;annuaire…</p>
          ) : null}
          {establishmentsError ? (
            <p className="est-home-empty">L&apos;annuaire est indisponible pour le moment.</p>
          ) : null}
          {!establishmentsLoading && !establishmentsError && previewEstablishments.length > 0 ? (
            <div className="est-home-grid">
              {previewEstablishments.map((establishment, index) => (
                <EstablishmentHomeCard
                  key={establishment.id}
                  establishment={establishment}
                  testId={`card-establishment-${index}`}
                />
              ))}
            </div>
          ) : null}
          {!establishmentsLoading && !establishmentsError && previewEstablishments.length === 0 ? (
            <p className="est-home-empty">
              L&apos;annuaire national sera affiché ici dès que le référentiel est disponible.
            </p>
          ) : null}
        </div>
      </section>

      <section className="services-section" id="services" aria-labelledby="services-title">
        <div className="container">
          <SectionHeader
            title={servicesSection.title}
            titleId="services-title"
            titleTestId="heading-services"
            description={servicesSection.description}
            descriptionPlace="aside"
          />
          <div className="service-grid">
            {servicesSection.items.filter((item) => !usesDiscoverPublicNavigation() || item.href !== publicRoutes.documents).map(({ title, icon: Icon, href }, index) => (
              <ContentCard
                key={title}
                variant="service"
                href={href}
                title={title}
                icon={<Icon aria-hidden="true" />}
                testId={`card-service-${index}`}
              />
            ))}
          </div>
        </div>
      </section>

      {!activitiesLoading && !activitiesError && publishedActivities.length > 0 && (
      <section className="container" id={programmeSection.id} aria-labelledby="activites-home-title">
        <SectionHeader
          title={programmeSection.title}
          titleId="activites-home-title"
          titleTestId="heading-activites"
          description={programmeSection.description}
          action={
            <Link className="accent-link" href={programmeSection.viewAllHref} data-testid="link-all-activites">
              {programmeSection.viewAllLabel}
            </Link>
          }
        />
          <div className="home-feed-scroll">
            <div className="home-feed-grid">
            {publishedActivities.map((activity, index) => {
              const illustration = programmeActivityIllustration(index);
              return (
              <article className="home-feed-card home-feed-card--media" key={activity.id} data-testid={`card-activite-${index}`}>
                <img
                  className="home-feed-card__cover"
                  src={illustration.src}
                  alt={illustration.alt}
                  loading="lazy"
                  decoding="async"
                />
                <div className="home-feed-card__body">
                <p className="home-feed-meta">{activity.type}</p>
                <h3>{activity.title}</h3>
                {activity.description ? <p>{activity.description}</p> : null}
                <p>
                  <Link href={publicRoutes.establishmentDetail(activity.establishmentId)}>
                    {activity.establishmentName}
                  </Link>
                  {activity.drenaName ? ` · ${activity.drenaName}` : ''}
                </p>
                <time dateTime={activity.scheduledAt ?? undefined}>{formatActivityDate(activity.scheduledAt)}</time>
                </div>
              </article>
            );
            })}
            </div>
          </div>
      </section>
      )}

      {exposesAgentsAccess() && !usesDiscoverPublicNavigation() ? (
        <section className="people-section" aria-labelledby="people-title">
          <div className="container">
            <SectionHeader
              title={staffSection.title}
              titleId="people-title"
              titleTestId="heading-people"
              description={staffSection.description}
              descriptionPlace="aside"
            />
            <div className="people-grid">
              <article className="people-feature">
                <Visual
                  variant="people"
                  caption={staffSection.feature.visualCaption}
                  alt={staffSection.feature.visualAlt}
                />
                <div className="news-body">
                  <p className="people-feature-eyebrow">Espace agents PNIGVS</p>
                  <h3>{staffSection.feature.title}</h3>
                  <p>{staffSection.feature.text}</p>
                  <ArrowLink href={staffSection.feature.ctaHref} testId="link-rh-adviser">
                    {staffSection.feature.ctaLabel}
                  </ArrowLink>
                </div>
              </article>
              <div className="people-categories">
                {staffSection.notes.map((note) => (
                  <InfoPanel key={note.id} variant="category" title={note.title} text={note.text} />
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section className="experiences" id={experiencesSection.id} aria-labelledby="experiences-title">
        <div className="container">
          <SectionHeader
            eyebrow={experiencesSection.eyebrow}
            title={experiencesSection.title}
            titleId="experiences-title"
            titleTestId="heading-experiences"
            description={experiencesSection.description}
            descriptionPlace="aside"
          />
          <div className="experience-grid">
            {experiencesSection.items.map((item, index) => (
              <ContentCard
                key={item.title}
                variant="experience"
                title={item.title}
                text={item.text}
                image={item.image}
                icon={<BookOpen size={21} aria-hidden="true" />}
                testId={`card-experience-${index}`}
                action={
                  <ArrowLink href={item.href} testId={`link-experience-${index}`}>
                    {item.action}
                  </ArrowLink>
                }
              />
            ))}
          </div>
        </div>
      </section>

      <section className="contact-section" id="contact" aria-labelledby="contact-title">
        <div className="container contact-grid">
          <div>
            <h2 id="contact-title" data-testid="heading-contact">
              {contactSection.title}
            </h2>
            <p>{contactSection.description}</p>
          </div>
          <div className="contact-links">
            <a href={`mailto:${dvsContact.email}`} data-testid="link-contact-email">
              {dvsContact.email}
              <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a href={`tel:${phoneHref}`} data-testid="link-contact-phone">
              {dvsContact.phone}
              <ArrowRight size={17} aria-hidden="true" />
            </a>
            <Link href={publicRoutes.contact} data-testid="link-contact-address">
              {dvsContact.address}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <a
              href={institution.contact.ministry.website}
              data-testid="link-contact-ministry"
              rel="noreferrer"
              target="_blank"
            >
              {contactSection.ministryLabel}
              <ArrowRight size={17} aria-hidden="true" />
            </a>
            <Link href={publicRoutes.etablissements} data-testid="link-contact-directory">
              {contactSection.directoryLabel}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link href={publicRoutes.contact} data-testid="link-contact-page">
              {contactSection.pageLabel}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
