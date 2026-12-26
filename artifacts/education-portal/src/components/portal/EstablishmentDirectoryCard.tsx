import { ChevronRight, MapPin } from 'lucide-react';
import { Link } from 'wouter';
import type { EstablishmentSummary } from '@workspace/api-client-react';

import { EstablishmentAvatar } from '@/components/public/EstablishmentAvatar';
import { publicRoutes } from '@/content/routes';
import { establishmentAvatarSource } from '@/lib/establishment-avatar';

type EstablishmentDirectoryCardProps = {
  establishment: EstablishmentSummary;
  testId?: string;
};

export function EstablishmentDirectoryCard({
  establishment,
  testId,
}: EstablishmentDirectoryCardProps) {
  return (
    <article className="est-dir-card" data-testid={testId}>
      <Link
        href={publicRoutes.establishmentDetail(establishment.id)}
        className="est-dir-card-link"
      >
        <div className="est-dir-card-icon" aria-hidden="true">
          <EstablishmentAvatar
            {...establishmentAvatarSource(establishment)}
            className="est-dir-card-avatar"
            variant="square"
            fallbackSrc="/icons/public-school-mark.svg"
          />
        </div>
        <div className="est-dir-card-main">
          <h3 className="est-dir-card-name">{establishment.name}</h3>
          <p className="est-dir-card-place"><MapPin size={14} aria-hidden="true"/>{establishment.locality.name} · {establishment.drena.name}</p>
          <p className="est-dir-card-code"><span>Code</span> <code>{establishment.establishmentCode}</code></p>
        </div>
        <ChevronRight className="est-dir-card-chevron" size={20} aria-hidden="true" />
      </Link>
    </article>
  );
}
