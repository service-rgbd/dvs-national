import { ArrowRight, MapPin } from 'lucide-react';
import { Link } from 'wouter';
import type { EstablishmentSummary } from '@workspace/api-client-react';

import { EstablishmentAvatar } from '@/components/public/EstablishmentAvatar';
import { publicRoutes } from '@/content/routes';
import { establishmentAvatarSource } from '@/lib/establishment-avatar';

type EstablishmentHomeCardProps = {
  establishment: EstablishmentSummary;
  testId?: string;
};

export function EstablishmentHomeCard({ establishment, testId }: EstablishmentHomeCardProps) {
  return (
    <article className="est-home-card" data-testid={testId}>
      <Link href={publicRoutes.establishmentDetail(establishment.id)} className="est-home-card-link">
        <div className="est-home-card-icon" aria-hidden="true">
          <EstablishmentAvatar
            {...establishmentAvatarSource(establishment)}
            className="est-home-card-avatar"
            variant="square"
            fallbackSrc="/icons/public-school-mark.svg"
          />
        </div>
        <div className="est-home-card-body">
          <h3>{establishment.name}</h3>
          <p className="est-home-card-meta">
            <MapPin size={14} aria-hidden="true" />
            {establishment.locality.name} · {establishment.drena.name}
          </p>
        </div>
        <span className="est-home-card-action" aria-hidden="true">
          <ArrowRight size={19} />
        </span>
      </Link>
    </article>
  );
}
