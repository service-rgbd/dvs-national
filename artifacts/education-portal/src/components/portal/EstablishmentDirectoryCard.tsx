import { ChevronRight } from 'lucide-react';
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
          />
        </div>
        <div className="est-dir-card-main">
          <p className="est-dir-card-code">
            <span className="est-dir-card-label">Code</span>
            <code>{establishment.establishmentCode}</code>
          </p>
          <h3 className="est-dir-card-name">{establishment.name}</h3>
        </div>
        <dl className="est-dir-card-meta">
          <div>
            <dt>Localité</dt>
            <dd>{establishment.locality.name}</dd>
          </div>
          <div>
            <dt>DRENA</dt>
            <dd>{establishment.drena.name}</dd>
          </div>
          <div>
            <dt>Ordre</dt>
            <dd>{establishment.teachingOrder ?? '—'}</dd>
          </div>
        </dl>
        <ChevronRight className="est-dir-card-chevron" size={20} aria-hidden="true" />
      </Link>
    </article>
  );
}
