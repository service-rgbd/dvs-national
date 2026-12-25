import type { LucideIcon } from 'lucide-react';
import { Building2, CheckCircle2, Hash, MapPin } from 'lucide-react';

import { establishmentStatusLabel } from '@/components/public/EstablishmentRecord';

const EMPTY = 'Non renseigné';

type KpiItem = {
  id: string;
  label: string;
  value: string;
  icon: LucideIcon;
  accent?: 'success';
};

type EstablishmentKpiStripProps = {
  establishmentCode: string;
  localityName: string;
  drenaName: string;
  status: string;
};

function filled(value: string | null | undefined): string | null {
  const text = value?.trim();
  return text ? text : null;
}

function shown(value: string | null | undefined): string {
  return filled(value) ?? EMPTY;
}

export function EstablishmentKpiStrip({
  establishmentCode,
  localityName,
  drenaName,
  status,
}: EstablishmentKpiStripProps) {
  const statusLabel = establishmentStatusLabel(status);
  const isActive = status === 'active';

  const items: KpiItem[] = [
    { id: 'code', label: 'Code', value: shown(establishmentCode), icon: Hash },
    { id: 'commune', label: 'Commune', value: shown(localityName), icon: MapPin },
    { id: 'dren', label: 'DREN', value: shown(drenaName), icon: Building2 },
    {
      id: 'status',
      label: 'Statut',
      value: statusLabel,
      icon: CheckCircle2,
      accent: isActive ? 'success' : undefined,
    },
  ];

  return (
    <section className="est-fiche-kpi" aria-label="Indicateurs clés">
      <ul className="est-fiche-kpi-list">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.id} className="est-fiche-kpi-card">
              <span
                className={`est-fiche-kpi-icon${item.accent === 'success' ? ' is-success' : ''}`}
                aria-hidden="true"
              >
                <Icon size={18} strokeWidth={2.1} />
              </span>
              <span className="est-fiche-kpi-copy">
                <strong>{item.value}</strong>
                <span>{item.label}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
