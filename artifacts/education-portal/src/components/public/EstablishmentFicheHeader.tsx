import { MapPin, Landmark } from 'lucide-react';
import { EstablishmentAvatar } from '@/components/public/EstablishmentAvatar';
import type { EstablishmentAvatarSource } from '@/lib/establishment-avatar';

type EstablishmentFicheHeaderProps = EstablishmentAvatarSource & {
  title:string;titleId:string;establishmentCode:string;localityName:string;drenaName:string;statusLabel:string;
};

export function EstablishmentFicheHeader({title,titleId,establishmentCode,localityName,drenaName,statusLabel,photoUrl,logoUrl}:EstablishmentFicheHeaderProps) {
  return (
    <header className="est-fiche-header school-profile-header">
      <div className="school-profile-mark"><EstablishmentAvatar photoUrl={photoUrl} logoUrl={logoUrl} fallbackSrc="/icons/public-school-mark.svg" className="est-fiche-header-avatar" variant="square"/></div>
      <div className="est-fiche-header-main">
        <div className="school-profile-label"><span>Établissement scolaire</span><span className="school-profile-status">{statusLabel}</span></div>
        <h1 id={titleId} className="est-fiche-title">{title}</h1>
        <div className="school-profile-meta"><span><MapPin size={15} aria-hidden="true"/>{localityName}</span><span><Landmark size={15} aria-hidden="true"/>{drenaName}</span><span className="school-profile-code">Code {establishmentCode}</span></div>
      </div>
    </header>
  );
}
