import { PublicRubricMark } from '@/components/public/PublicRubricMark';
import '@/styles/institutional-public.css';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';

import { PublicPage } from '@/components/portal/PublicPage';
import { ActionButton } from '@/components/public/ActionButton';
import { PageHero } from '@/components/public/PageHero';
import { exposesAgentsAccess, isAgentsDestinationHref, usesDiscoverPublicNavigation } from '@/config/agents-portal';
import { dvsContact } from '@/content/contact';
import { publicPageContent } from '@/content/pages';
import { publicRoutes } from '@/content/routes';

function buildMapEmbedUrl(lat: number, lng: number, zoom: number) {
  const delta = 0.012;
  const bbox = [lng - delta, lat - delta, lng + delta, lat + delta].join('%2C');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lng}#map=${zoom}/${lat}/${lng}`;
}

export default function ContactPage() {
  const content = publicPageContent.contact;
  const contact = dvsContact;
  const locality = contact.district.toLocaleLowerCase('fr').includes(contact.city.toLocaleLowerCase('fr'))
    ? contact.district
    : [contact.district, contact.city].filter(Boolean).join(', ');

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
      <div className="ps-page contact-public pnigvs-editorial">
        <PageHero
          titleId="contact-hero-title"
          titleIcon={<PublicRubricMark kind="contact"/>}
          eyebrow="Direction de la Vie Scolaire"
          title="Nous contacter"
          description="Retrouvez les coordonnées et les interlocuteurs de la Direction de la Vie Scolaire."
        />
        <section className="contact-directory" aria-labelledby="contact-coords-heading">
          <div className="contact-directory__details">
            <h2 id="contact-coords-heading">Coordonnées du siège</h2>
            <dl className="contact-details">
              <div><dt><MapPin size={20} aria-hidden="true" /> Adresse</dt><dd>{contact.direction}<br />{contact.address} — {contact.poBox}<br />{locality}, {contact.country}</dd></div>
              <div><dt><Mail size={20} aria-hidden="true" /> Courriel</dt><dd><a href={`mailto:${contact.email}`}>{contact.email}</a></dd></div>
              <div><dt><Phone size={20} aria-hidden="true" /> Téléphone</dt><dd><a href={`tel:${contact.phone.replace(/\s/g, '')}`}>{contact.phone}</a></dd></div>
              <div><dt><Clock size={20} aria-hidden="true" /> Horaires</dt><dd>{contact.hours}</dd></div>
            </dl>
          </div>
          <div className="contact-directory__map" aria-labelledby="contact-map-heading">
            <h2 id="contact-map-heading">Localisation</h2>
            <div className="ps-map">
              <iframe
                title={`Carte — ${contact.direction}, ${contact.city}`}
                src={buildMapEmbedUrl(contact.mapLat, contact.mapLng, contact.mapZoom)}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </section>
        <section className="contact-interlocutors" aria-labelledby="contact-spots-heading">
          <h2 id="contact-spots-heading">Trouver le bon interlocuteur</h2>
          <dl className="contact-spot-list">
            {contact.spots.map((spot) => (
              <div key={spot.id}><dt>{spot.title}</dt><dd>{spot.text}</dd></div>
            ))}
          </dl>
        </section>
        <nav className="contact-useful" aria-label="Liens utiles">
          <h2>Liens utiles</h2>
          {contact.quickLinks
            .filter((link) => (exposesAgentsAccess() && !usesDiscoverPublicNavigation()) || !isAgentsDestinationHref(link.href))
            .filter((link) => !usesDiscoverPublicNavigation() || link.href !== publicRoutes.documents)
            .map((link) => (
              <ActionButton key={link.href} href={link.href} variant="secondary">{link.label}</ActionButton>
            ))}
        </nav>
      </div>
    </PublicPage>
  );
}
