import type { ReactNode } from 'react';
import { ArrowLeft, Building2, Hash, MapPin } from 'lucide-react';

import { ActionButton } from '@/components/public/ActionButton';
import { EstablishmentAvatar } from '@/components/public/EstablishmentAvatar';
import { publicRoutes } from '@/content/routes';
import type { EstablishmentAvatarSource } from '@/lib/establishment-avatar';

type EstablishmentFicheHeaderProps = EstablishmentAvatarSource & {
  title: string;
  titleId: string;
  establishmentCode: string;
  localityName: string;
  drenaName: string;
  statusLabel: string;
};

function MetaItem({
  icon,
  children,
}: {
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="est-fiche-meta-item">
      <span className="est-fiche-meta-icon" aria-hidden="true">
        {icon}
      </span>
      <span>{children}</span>
    </li>
  );
}

export function EstablishmentFicheHeader({
  title,
  titleId,
  establishmentCode,
  localityName,
  drenaName,
  statusLabel,
  photoUrl,
  logoUrl,
}: EstablishmentFicheHeaderProps) {
  return (
    <header className="est-fiche-header">
      <EstablishmentAvatar
        photoUrl={photoUrl}
        logoUrl={logoUrl}
        className="est-fiche-header-avatar"
        variant="square"
      />
      <div className="est-fiche-header-main">
        <p className="est-fiche-eyebrow">Fiche scolaire</p>
        <h1 id={titleId} className="est-fiche-title">
          {title}
        </h1>
        <ul className="est-fiche-meta">
          <MetaItem icon={<Hash size={15} strokeWidth={2.25} />}>Code {establishmentCode}</MetaItem>
          <MetaItem icon={<MapPin size={15} strokeWidth={2.25} />}>{localityName}</MetaItem>
          <MetaItem icon={<Building2 size={15} strokeWidth={2.25} />}>{drenaName}</MetaItem>
          <li className="est-fiche-meta-item">
            <span>Statut : {statusLabel}</span>
          </li>
        </ul>
      </div>
      <div className="est-fiche-header-action">
        <ActionButton href={publicRoutes.etablissements} variant="secondary">
          <ArrowLeft size={16} aria-hidden="true" />
          Retour à l&apos;annuaire
        </ActionButton>
      </div>
    </header>
  );
}
