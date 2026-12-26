import type { ReactNode } from 'react';
import type { EstablishmentDetail } from '@workspace/api-client-react';
import { Building2, ChevronDown, ClipboardList, GraduationCap, Map, MapPin, Phone } from 'lucide-react';

import { ActionButton } from '@/components/public/ActionButton';
import { EstablishmentKpiStrip } from '@/components/public/EstablishmentKpiStrip';
import { InfoPanel } from '@/components/public/InfoPanel';
import { SectionHeader } from '@/components/public/SectionHeader';
import { StatsBand, type StatItem } from '@/components/public/StatsBand';

const EMPTY = 'Non renseigné';

const STATUS_LABELS: Record<string, string> = {
  active: 'Actif',
  inactive: 'Inactif',
  pending: 'En attente',
  archived: 'Archivé',
};

const TEACHING_ORDER_LABELS: Record<string, string> = {
  LAIC: 'Enseignement laïc',
  CATHOLIQUE: 'Enseignement catholique',
  ISLAMIQUE: 'Enseignement islamique',
  METHODISTE: 'Enseignement méthodiste',
  AUTRE_CONFESSION: 'Autre confession',
};

type FactRow = {
  id: string;
  label: string;
  value: string;
  empty: boolean;
  href?: string;
};

type EstablishmentRecordProps = {
  establishment: EstablishmentDetail;
  afterIdentification?: ReactNode;
  children?: ReactNode;
  presentation?: 'classic' | 'annuaire' | 'sheet';
};

function filled(value: string | null | undefined): string | null {
  const text = value?.trim();
  return text ? text : null;
}

function shown(value: string | null | undefined): FactRow['value'] {
  return filled(value) ?? EMPTY;
}

export function establishmentStatusLabel(status: string): string {
  const text = filled(status);
  if (!text) return EMPTY;
  return STATUS_LABELS[text] ?? text;
}

export function establishmentLocationLine(establishment: EstablishmentDetail): string {
  return [establishment.locality.name, establishment.drena.name]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' · ');
}

function teachingValue(value: string | null | undefined): string {
  const raw = filled(value);
  if (!raw) return EMPTY;
  return TEACHING_ORDER_LABELS[raw] ?? raw;
}

function phoneHref(contacts: string): string | null {
  const first = contacts
    .split(/[,;/|]/)
    .map((part) => part.trim())
    .find(Boolean);
  if (!first) return null;
  const compact = first.replace(/[^\d+]/g, '');
  if (compact.length < 8) return null;
  return `tel:${compact}`;
}

function formatAddress(establishment: EstablishmentDetail): string | null {
  const parts = [
    establishment.locality.name,
    establishment.department?.name,
    establishment.region.name,
  ]
    .map((part) => part?.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  return parts.join(', ');
}

function FactRows({ rows }: { rows: FactRow[] }) {
  return (
    <dl className="ps-fiche-rows">
      {rows.map((row) => (
        <div key={row.id}>
          <dt>{row.label}</dt>
          <dd className={row.empty ? 'is-empty' : undefined}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function AnnuaireTeachingTable({ rows }: { rows: FactRow[] }) {
  return (
    <dl className="est-fiche-table">
      {rows.map((row) => (
        <div key={row.id} className="est-fiche-table-row">
          <dt>{row.label}</dt>
          <dd className={row.empty ? 'is-empty' : undefined}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function AnnuaireRecord({
  establishment,
  afterIdentification,
  children,
}: Omit<EstablishmentRecordProps, 'presentation'>) {
  const email = filled(establishment.email);
  const contacts = filled(establishment.contacts);
  const callHref = contacts ? phoneHref(contacts) : null;
  const address = formatAddress(establishment);

  const teachingRows: FactRow[] = [
    {
      id: 'order',
      label: "Ordre d'enseignement",
      value: teachingValue(establishment.teachingOrder),
      empty: !filled(establishment.teachingOrder),
    },
    {
      id: 'authorized',
      label: 'Cycle autorisé',
      value: shown(establishment.authorizedCycle),
      empty: !filled(establishment.authorizedCycle),
    },
    {
      id: 'recognized',
      label: 'Cycle reconnu',
      value: shown(establishment.recognizedCycle),
      empty: !filled(establishment.recognizedCycle),
    },
    {
      id: 'list',
      label: 'N° de liste',
      value: establishment.listNumber != null ? String(establishment.listNumber) : EMPTY,
      empty: establishment.listNumber == null,
    },
  ];

  const contactRows: FactRow[] = [
    {
      id: 'address',
      label: 'Adresse',
      value: address ?? EMPTY,
      empty: !address,
    },
    {
      id: 'phone',
      label: 'Téléphone',
      value: contacts ?? EMPTY,
      empty: !contacts,
    },
    {
      id: 'email',
      label: 'Courriel',
      value: email ?? EMPTY,
      empty: !email,
    },
  ];

  const regionName = shown(establishment.region.name);
  const drenaName = shown(establishment.drena.name);

  return (
    <>
      <EstablishmentKpiStrip
        establishmentCode={establishment.establishmentCode}
        localityName={establishment.locality.name}
        drenaName={establishment.drena.name}
        status={establishment.status}
      />

      <div className="est-fiche-grid">
        <article className="est-fiche-card" aria-labelledby="est-admin-heading">
          <div className="est-fiche-card-head">
            <span className="est-fiche-card-icon" aria-hidden="true">
              <ClipboardList size={20} strokeWidth={2.1} />
            </span>
            <h2 id="est-admin-heading">Fiche administrative</h2>
          </div>
          <p className="est-fiche-subhead">Classification</p>
          <h3 className="est-fiche-block-title">Rattachement</h3>
          <p className="est-fiche-card-note">
            La DREN indique le rattachement de l&apos;établissement. C&apos;est une lecture seule, pas une
            étape de validation.
          </p>
          <ul className="est-fiche-attach-rows">
            <li className="est-fiche-attach-row">
              <span className="est-fiche-attach-label">
                <Map size={16} strokeWidth={2.1} aria-hidden="true" />
                Région
              </span>
              <span className={`est-fiche-attach-value${!filled(establishment.region.name) ? ' is-empty' : ''}`}>
                {regionName}
              </span>
            </li>
            <li className="est-fiche-attach-row">
              <span className="est-fiche-attach-label">
                <Building2 size={16} strokeWidth={2.1} aria-hidden="true" />
                DREN
              </span>
              <span
                className={`est-fiche-attach-value is-highlight${!filled(establishment.drena.name) ? ' is-empty' : ''}`}
              >
                {drenaName}
              </span>
            </li>
          </ul>
        </article>

        <div className="est-fiche-stack">
          <article className="est-fiche-card" aria-labelledby="est-school-heading">
            <div className="est-fiche-card-head">
              <span className="est-fiche-card-icon" aria-hidden="true">
                <GraduationCap size={20} strokeWidth={2.1} />
              </span>
              <h2 id="est-school-heading">Enseignement</h2>
            </div>
            <AnnuaireTeachingTable rows={teachingRows} />
          </article>

          <article className="est-fiche-card" aria-labelledby="est-contact-heading">
            <div className="est-fiche-card-head">
              <span className="est-fiche-card-icon" aria-hidden="true">
                <MapPin size={20} strokeWidth={2.1} />
              </span>
              <h2 id="est-contact-heading">Coordonnées</h2>
            </div>
            <AnnuaireTeachingTable rows={contactRows} />
            {email || callHref ? (
              <div className="ps-actions">
                {email ? <ActionButton href={`mailto:${email}`}>Écrire</ActionButton> : null}
                {callHref ? (
                  <ActionButton href={callHref} variant={email ? 'secondary' : 'primary'}>
                    <Phone size={16} aria-hidden="true" />
                    Appeler
                  </ActionButton>
                ) : null}
              </div>
            ) : null}
          </article>
        </div>
      </div>

      {afterIdentification}
      {children}
    </>
  );
}

function ClassicRecord({
  establishment,
  afterIdentification,
  children,
}: Omit<EstablishmentRecordProps, 'presentation'>) {
  const email = filled(establishment.email);
  const contacts = filled(establishment.contacts);
  const callHref = contacts ? phoneHref(contacts) : null;

  const glance: StatItem[] = [
    { id: 'code', value: shown(establishment.establishmentCode), label: 'Code' },
    { id: 'commune', value: shown(establishment.locality.name), label: 'Commune' },
    { id: 'dren', value: shown(establishment.drena.name), label: 'DREN' },
    { id: 'status', value: establishmentStatusLabel(establishment.status), label: 'Statut' },
  ];

  const placeRows: FactRow[] = [
    {
      id: 'region',
      label: 'Région',
      value: shown(establishment.region.name),
      empty: !filled(establishment.region.name),
    },
    {
      id: 'dren',
      label: 'DREN',
      value: shown(establishment.drena.name),
      empty: !filled(establishment.drena.name),
    },
    {
      id: 'ddena',
      label: 'DDENA',
      value: shown(establishment.ddena?.name),
      empty: !filled(establishment.ddena?.name),
    },
    {
      id: 'department',
      label: 'Département',
      value: shown(establishment.department?.name),
      empty: !filled(establishment.department?.name),
    },
    {
      id: 'locality',
      label: 'Localité',
      value: shown(establishment.locality.name),
      empty: !filled(establishment.locality.name),
    },
  ];

  const teachingRows: FactRow[] = [
    {
      id: 'order',
      label: "Ordre d'enseignement",
      value: teachingValue(establishment.teachingOrder),
      empty: !filled(establishment.teachingOrder),
    },
    {
      id: 'authorized',
      label: 'Cycle autorisé',
      value: shown(establishment.authorizedCycle),
      empty: !filled(establishment.authorizedCycle),
    },
    {
      id: 'recognized',
      label: 'Cycle reconnu',
      value: shown(establishment.recognizedCycle),
      empty: !filled(establishment.recognizedCycle),
    },
    {
      id: 'list',
      label: 'N° de liste',
      value: establishment.listNumber != null ? String(establishment.listNumber) : EMPTY,
      empty: establishment.listNumber == null,
    },
  ];

  const contactRows: FactRow[] = [
    { id: 'email', label: 'Courriel', value: email ?? EMPTY, empty: !email },
    { id: 'contacts', label: 'Contacts', value: contacts ?? EMPTY, empty: !contacts },
  ];

  return (
    <>
      <section className="ps-fiche-glance" aria-label="Identité de l'établissement">
        <StatsBand items={glance} />
      </section>

      <section className="ps-section ps-fiche-sheet" aria-labelledby="est-sheet-heading">
        <SectionHeader title="Fiche administrative" titleId="est-sheet-heading" />
        <div className="ps-fiche-columns">
          <InfoPanel
            eyebrow="Classification"
            title="Rattachement"
            titleId="est-geo-heading"
            text="La DREN indique le rattachement de l'établissement. C'est une lecture seule, pas une étape de validation."
          >
            <FactRows rows={placeRows} />
          </InfoPanel>
          <div className="ps-fiche-stack">
            <InfoPanel title="Enseignement" titleId="est-school-heading">
              <FactRows rows={teachingRows} />
            </InfoPanel>
            <InfoPanel title="Coordonnées" titleId="est-contact-heading">
              <FactRows rows={contactRows} />
              {email || callHref ? (
                <div className="ps-actions">
                  {email ? <ActionButton href={`mailto:${email}`}>Écrire</ActionButton> : null}
                  {callHref ? (
                    <ActionButton href={callHref} variant={email ? 'secondary' : 'primary'}>
                      Appeler
                    </ActionButton>
                  ) : null}
                </div>
              ) : null}
            </InfoPanel>
          </div>
        </div>
      </section>

      {afterIdentification}
      {children}
    </>
  );
}

function SheetGroup({ title, rows }: { title: string; rows: FactRow[] }) {
  return (
    <details className="est-sheet-group-panel">
      <summary className="est-sheet-group"><span>{title==='Rattachement'?<MapPin size={19} aria-hidden="true"/>:title==='Enseignement'?<GraduationCap size={19} aria-hidden="true"/>:<Phone size={18} aria-hidden="true"/>}{title}</span><ChevronDown size={18} aria-hidden="true"/></summary>
      <dl>
        {rows.map((row) => (
          <div className="est-sheet-row" key={row.id}>
            <dt>{row.label}</dt>
            <dd className={row.empty ? 'is-empty' : undefined}>
              {row.href && !row.empty ? <a href={row.href}>{row.value}</a> : row.value}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function SheetRecord({
  establishment,
  afterIdentification,
  children,
}: Omit<EstablishmentRecordProps, 'presentation'>) {
  const email = filled(establishment.email);
  const contacts = filled(establishment.contacts);
  const callHref = contacts ? phoneHref(contacts) : null;
  const address = formatAddress(establishment);

  const placeRows: FactRow[] = [
    {
      id: 'region',
      label: 'Région',
      value: shown(establishment.region.name),
      empty: !filled(establishment.region.name),
    },
    {
      id: 'dren',
      label: 'DREN',
      value: shown(establishment.drena.name),
      empty: !filled(establishment.drena.name),
    },
    {
      id: 'ddena',
      label: 'DDENA',
      value: shown(establishment.ddena?.name),
      empty: !filled(establishment.ddena?.name),
    },
    {
      id: 'department',
      label: 'Département',
      value: shown(establishment.department?.name),
      empty: !filled(establishment.department?.name),
    },
    {
      id: 'locality',
      label: 'Localité',
      value: shown(establishment.locality.name),
      empty: !filled(establishment.locality.name),
    },
  ];

  const teachingRows: FactRow[] = [
    {
      id: 'order',
      label: "Ordre d'enseignement",
      value: teachingValue(establishment.teachingOrder),
      empty: !filled(establishment.teachingOrder),
    },
    {
      id: 'authorized',
      label: 'Cycle autorisé',
      value: shown(establishment.authorizedCycle),
      empty: !filled(establishment.authorizedCycle),
    },
    {
      id: 'recognized',
      label: 'Cycle reconnu',
      value: shown(establishment.recognizedCycle),
      empty: !filled(establishment.recognizedCycle),
    },
    {
      id: 'list',
      label: 'N° de liste',
      value: establishment.listNumber != null ? String(establishment.listNumber) : EMPTY,
      empty: establishment.listNumber == null,
    },
  ];

  const contactRows: FactRow[] = [
    {
      id: 'address',
      label: 'Adresse',
      value: address ?? EMPTY,
      empty: !address,
    },
    {
      id: 'phone',
      label: 'Téléphone',
      value: contacts ?? EMPTY,
      empty: !contacts,
      href: callHref ?? undefined,
    },
    {
      id: 'email',
      label: 'Courriel',
      value: email ?? EMPTY,
      empty: !email,
      href: email ? `mailto:${email}` : undefined,
    },
  ];

  return (
    <section className="est-sheet" aria-labelledby="est-sheet-heading">
      <h2 id="est-sheet-heading">Informations</h2>
      <div className="est-sheet-rows">
        <SheetGroup title="Rattachement" rows={placeRows} />
        <SheetGroup title="Enseignement" rows={teachingRows} />
        <SheetGroup title="Coordonnées" rows={contactRows} />
      </div>
      {afterIdentification}
      {children}
    </section>
  );
}

export function EstablishmentRecord({
  establishment,
  afterIdentification,
  children,
  presentation = 'classic',
}: EstablishmentRecordProps) {
  if (presentation === 'annuaire') {
    return (
      <AnnuaireRecord establishment={establishment} afterIdentification={afterIdentification}>
        {children}
      </AnnuaireRecord>
    );
  }

  if (presentation === 'sheet') {
    return (
      <SheetRecord establishment={establishment} afterIdentification={afterIdentification}>
        {children}
      </SheetRecord>
    );
  }

  return (
    <ClassicRecord establishment={establishment} afterIdentification={afterIdentification}>
      {children}
    </ClassicRecord>
  );
}
