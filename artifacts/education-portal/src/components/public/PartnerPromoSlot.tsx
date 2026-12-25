import { useListPublicPartnerPromotions } from '@workspace/api-client-react';

import { publicApiMediaUrl } from '@/lib/public-api-media-url';

type PartnerPromoSlotProps = {
  placement: 'home_mid' | 'galerie_top';
};

export function PartnerPromoSlot({ placement }: PartnerPromoSlotProps) {
  const { data, isLoading } = useListPublicPartnerPromotions({
    placement,
    page: 1,
    pageSize: 1,
  });

  const promo = data?.data[0];
  if (isLoading || !promo) return null;

  const sectionTitleId = `partner-promo-section-${placement}`;

  return (
    <section className="partner-promo-slot" aria-labelledby={sectionTitleId}>
      <div className="container">
        <h2 id={sectionTitleId} className="partner-promo-title">
          Communication partenaire
        </h2>
        <article className="partner-promo-card" aria-labelledby={`partner-promo-${promo.id}`}>
          <p className="partner-promo-badge">Contenu sponsorisé</p>
          <div className="partner-promo-media">
            <img
              src={publicApiMediaUrl(promo.imageUrl)}
              alt={promo.imageAlt}
              width={640}
              height={200}
              loading="lazy"
            />
          </div>
          <div className="partner-promo-copy">
            <p className="partner-promo-kicker">{promo.partnerName}</p>
            <h3 id={`partner-promo-${promo.id}`}>{promo.title}</h3>
            {promo.description ? <p>{promo.description}</p> : null}
            <a
              className="partner-promo-cta"
              href={promo.ctaUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {promo.ctaLabel}
            </a>
          </div>
        </article>
      </div>
    </section>
  );
}
