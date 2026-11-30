import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  Factory,
  Landmark,
  Loader2,
  MapPin,
  Palette,
  PartyPopper,
  Scale,
  ScrollText,
  Sprout,
  Trophy,
} from 'lucide-react';

import { EstablishmentPicker } from '@/components/app/establishments/EstablishmentPicker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  ACTIVITY_RUBRIC_MAX,
  ACTIVITY_RUBRIC_MIN,
  ACTIVITY_RUBRICS,
  type ActivityRubric,
} from '@/config/activity-rubrics';

const RUBRIC_ICONS: Record<ActivityRubric, typeof CalendarDays> = {
  'Nature et Science': Sprout,
  'Histoire et Culture': Landmark,
  'Économie et métiers': ScrollText,
  'Art et Créativité': Palette,
  'Sport et Loisirs': Trophy,
  "Parc d'attraction et centre aéré": PartyPopper,
  'Institutions et citoyenneté': Scale,
  'Entreprise et Industries': Factory,
};

type ActivityCreateFormProps = {
  needsEstablishment: boolean;
  title: string;
  rubrics: string[];
  description: string;
  location: string;
  scheduledDate: string;
  establishmentId: string;
  isPending: boolean;
  onTitleChange: (value: string) => void;
  onRubricsChange: (value: string[]) => void;
  onDescriptionChange: (value: string) => void;
  onLocationChange: (value: string) => void;
  onScheduledDateChange: (value: string) => void;
  onEstablishmentChange: (value: string) => void;
  onEstablishmentPicked?: (establishment: { name: string; drenaName: string | null } | null) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  hideHeader?: boolean;
  resetNonce?: number;
  establishmentName?: string;
  /** DREN de l'établissement — affichée, jamais choisie librement. */
  drenaName?: string | null;
};

const STEPS = [
  { id: 'rubrics', label: 'Rubriques' },
  { id: 'describe', label: 'Description' },
  { id: 'confirm', label: 'Enregistrement' },
] as const;

function toggleRubric(current: string[], rubric: ActivityRubric): string[] {
  if (current.includes(rubric)) return current.filter((item) => item !== rubric);
  if (current.length >= ACTIVITY_RUBRIC_MAX) return current;
  return [...current, rubric];
}

export function ActivityCreateForm({
  needsEstablishment,
  title,
  rubrics,
  description,
  location,
  scheduledDate,
  establishmentId,
  isPending,
  onTitleChange,
  onRubricsChange,
  onDescriptionChange,
  onLocationChange,
  onScheduledDateChange,
  onEstablishmentChange,
  onEstablishmentPicked,
  onSubmit,
  hideHeader = false,
  resetNonce = 0,
  establishmentName,
  drenaName,
}: ActivityCreateFormProps) {
  const [step, setStep] = useState(0);
  const steps = needsEstablishment
    ? ([{ id: 'school', label: 'Établissement' }, ...STEPS] as const)
    : STEPS;
  const current = steps[step] ?? steps[0];
  const isLast = step === steps.length - 1;
  const drenLabel =
    needsEstablishment && !establishmentId
      ? 'Selon l’établissement choisi'
      : drenaName?.trim() || 'Non renseignée dans l’annuaire';

  useEffect(() => {
    setStep(0);
  }, [resetNonce]);

  function canContinue(): boolean {
    if (current.id === 'school') return Boolean(establishmentId);
    if (current.id === 'rubrics') {
      return rubrics.length >= ACTIVITY_RUBRIC_MIN && rubrics.length <= ACTIVITY_RUBRIC_MAX;
    }
    if (current.id === 'describe') return title.trim().length >= 3 && Boolean(scheduledDate);
    return true;
  }

  function goNext() {
    if (!canContinue() || isLast) return;
    setStep((value) => value + 1);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (!isLast) {
      event.preventDefault();
      goNext();
      return;
    }
    onSubmit(event);
  }

  return (
    <div className={hideHeader ? 'dash-form-block dash-form-block--bare' : 'dash-form-block'}>
      {hideHeader ? null : (
        <header className="dash-form-head">
          <h2 id="create-activity-heading">Nouvelle activité</h2>
          <p>DREN de rattachement, type, description et date, puis enregistrement.</p>
        </header>
      )}

      <ol className="activity-stepper" aria-label="Étapes de création">
        {steps.map((item, index) => (
          <li key={item.id} className={index === step ? 'is-current' : index < step ? 'is-done' : undefined}>
            <button type="button" onClick={() => index < step && setStep(index)} disabled={index > step}>
              <span>{index < step ? <Check size={12} aria-hidden="true" /> : index + 1}</span>
              {item.label}
            </button>
          </li>
        ))}
      </ol>

      <form className="app-pro-form activity-create-form" onSubmit={handleSubmit} aria-labelledby="create-activity-heading">
        <p className="activity-school-chip">
          DREN de rattachement · {drenLabel}
        </p>
        {establishmentName && current.id !== 'school' ? (
          <p className="activity-school-chip">Établissement · {establishmentName}</p>
        ) : null}
        {current.id === 'school' ? (
          <div className="form-field">
            <label htmlFor="activity-establishment">Établissement concerné</label>
            <EstablishmentPicker
              id="activity-establishment"
              value={establishmentId}
              onChange={onEstablishmentChange}
              onPicked={(establishment) =>
                onEstablishmentPicked?.(
                  establishment
                    ? { name: establishment.name, drenaName: establishment.drena.name }
                    : null,
                )
              }
              required
            />
          </div>
        ) : null}

        {current.id === 'rubrics' ? (
          <fieldset className="activity-type-grid activity-rubrics-grid">
            <legend>Rubriques de l&apos;activité</legend>
            <p className="activity-step-hint" id="activity-rubrics-hint">
              Une rubrique, ou plusieurs si vous le souhaitez.
            </p>
            {ACTIVITY_RUBRICS.map((item) => {
              const Icon = RUBRIC_ICONS[item] ?? Building2;
              const selected = rubrics.includes(item);
              const disabled = !selected && rubrics.length >= ACTIVITY_RUBRIC_MAX;
              return (
                <label
                  key={item}
                  className={selected ? 'is-selected' : disabled ? 'is-disabled' : undefined}
                >
                  <input
                    type="checkbox"
                    name="activity-rubrics"
                    value={item}
                    checked={selected}
                    disabled={disabled}
                    aria-describedby="activity-rubrics-hint"
                    onChange={() => onRubricsChange(toggleRubric(rubrics, item))}
                  />
                  <Icon size={18} aria-hidden="true" />
                  <span>{item}</span>
                </label>
              );
            })}
          </fieldset>
        ) : null}

        {current.id === 'describe' ? (
          <>
            <div className="form-field">
              <label htmlFor="activity-title">Intitulé de l&apos;activité</label>
              <Input
                id="activity-title"
                value={title}
                onChange={(event) => onTitleChange(event.target.value)}
                required
                maxLength={500}
                placeholder="Ex. Sortie pédagogique au musée des civilisations"
                autoFocus
              />
            </div>
            <div className="form-field">
              <label htmlFor="activity-description">Description</label>
              <Textarea
                id="activity-description"
                className="app-pro-textarea"
                value={description}
                onChange={(event) => onDescriptionChange(event.target.value)}
                placeholder="Objectifs, classes concernées, déroulement…"
                rows={4}
              />
            </div>
            <div className="form-field">
              <label htmlFor="activity-date">Date de l&apos;activité</label>
              <div className="activity-input-icon">
                <CalendarDays size={16} aria-hidden="true" />
                <Input
                  id="activity-date"
                  type="date"
                  value={scheduledDate}
                  onChange={(event) => onScheduledDateChange(event.target.value)}
                  required
                />
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="activity-location">Lieu</label>
              <div className="activity-input-icon">
                <MapPin size={16} aria-hidden="true" />
                <Input
                  id="activity-location"
                  value={location}
                  onChange={(event) => onLocationChange(event.target.value)}
                  placeholder="Ex. Musée des civilisations, Cocody"
                />
              </div>
            </div>
          </>
        ) : null}

        {current.id === 'confirm' ? (
          <dl className="activity-recap">
            <div>
              <dt>DREN de rattachement</dt>
              <dd>{drenLabel}</dd>
            </div>
            {needsEstablishment ? (
              <div>
                <dt>Établissement</dt>
                <dd>{establishmentName || (establishmentId ? 'Sélectionné' : '—')}</dd>
              </div>
            ) : null}
            <div>
              <dt>Rubriques</dt>
              <dd>{rubrics.length ? rubrics.join(' · ') : '—'}</dd>
            </div>
            <div>
              <dt>Intitulé</dt>
              <dd>{title.trim() || '—'}</dd>
            </div>
            <div>
              <dt>Description</dt>
              <dd>{description.trim() || 'Aucune'}</dd>
            </div>
            <div>
              <dt>Date</dt>
              <dd>
                {scheduledDate
                  ? new Date(`${scheduledDate}T12:00:00.000Z`).toLocaleDateString('fr-FR', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      timeZone: 'UTC',
                    })
                  : '—'}
              </dd>
            </div>
            <div>
              <dt>Lieu</dt>
              <dd>{location.trim() || 'Non précisé'}</dd>
            </div>
          </dl>
        ) : null}

        <div className="activity-step-actions">
          {step > 0 ? (
            <button type="button" className="dash-chip-btn" onClick={() => setStep((value) => value - 1)}>
              <ArrowLeft size={14} aria-hidden="true" />
              Retour
            </button>
          ) : (
            <span />
          )}
          <Button type="submit" disabled={isPending || !canContinue()} className="app-pro-submit activity-create-submit">
            {isPending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" /> Enregistrement…
              </>
            ) : isLast ? (
              <>
                <Check size={16} aria-hidden="true" /> Enregistrer l&apos;activité
              </>
            ) : (
              <>
                Continuer
                <ArrowRight size={16} aria-hidden="true" />
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
