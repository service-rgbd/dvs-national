import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  ClipboardCheck,
  FileText,
  ListChecks,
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
  ACTIVITY_RUBRIC_EMOJI,
  ACTIVITY_RUBRIC_MAX,
  ACTIVITY_RUBRIC_MIN,
  ACTIVITY_RUBRICS,
  type ActivityRubric,
} from '@/config/activity-rubrics';
import './ActivityCreateForm.css';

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
  { id: 'describe', label: 'Détails' },
  { id: 'confirm', label: 'Vérifier' },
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
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(0);
  const steps = needsEstablishment
    ? ([{ id: 'school', label: 'École' }, ...STEPS] as const)
    : STEPS;
  const current = steps[step] ?? steps[0];
  const stepTitle = current.id === 'school' ? 'Choisir l’établissement' : current.id === 'rubrics' ? 'Sélectionner les rubriques' : current.id === 'describe' ? 'Décrire l’activité' : 'Vérifier avant enregistrement';
  const StepIcon = current.id === 'school' ? Building2 : current.id === 'rubrics' ? ListChecks : current.id === 'describe' ? FileText : ClipboardCheck;
  const isLast = step === steps.length - 1;
  const drenLabel =
    needsEstablishment && !establishmentId
      ? 'Selon l’établissement choisi'
      : drenaName?.trim() || 'Non renseignée dans l’annuaire';

  useEffect(() => {
    setStep(0);
  }, [resetNonce]);

  useEffect(() => {
    if (previousStep.current !== step) {
      previousStep.current = step;
      stepHeading.current?.focus();
    }
  }, [step]);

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
    <div className="activity-wizard">
      {!hideHeader && (
        <header className="activity-wizard-heading">
          <h2 id="create-activity-heading">Nouvelle activité</h2>
        </header>
      )}

      <ol className="activity-wizard-steps" aria-label="Étapes de création">
        {steps.map((item, index) => (
          <li key={item.id} className={index === step ? 'is-current' : index < step ? 'is-done' : undefined}>
            <button
              type="button"
              onClick={() => index < step && setStep(index)}
              disabled={index > step || isPending}
              aria-current={index === step ? 'step' : undefined}
            >
              <span className="activity-wizard-step-mark" aria-hidden="true">
                {index < step ? <Check size={13} /> : index + 1}
              </span>
              <span>{item.label}</span>
            </button>
          </li>
        ))}
      </ol>

      <form className="activity-wizard-form" onSubmit={handleSubmit} aria-labelledby="create-activity-heading">
        <div className="activity-wizard-context" aria-label="Rattachement">
          <div><Building2 size={16} aria-hidden="true" /><span><small>Établissement</small><strong>{establishmentName || (needsEstablishment ? 'À sélectionner' : 'Votre établissement')}</strong></span></div>
          <div><MapPin size={16} aria-hidden="true" /><span><small>DREN de rattachement</small><strong>{drenLabel}</strong></span></div>
        </div>

        <section className="activity-wizard-section" aria-labelledby="activity-step-title">
          <header className="activity-wizard-section-head">
            <span className="activity-wizard-section-icon"><StepIcon size={20} strokeWidth={1.8} aria-hidden="true" /></span>
            <div>
              <p>Étape {step + 1} sur {steps.length}</p>
              <h3 ref={stepHeading} tabIndex={-1} id="activity-step-title">{stepTitle}</h3>
            </div>
            {current.id === 'rubrics' && (
              <span className="activity-wizard-count" role="status">{rubrics.length} sélectionnée{rubrics.length > 1 ? 's' : ''}</span>
            )}
          </header>

          {current.id === 'school' && (
            <div className="activity-wizard-field">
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
                disabled={isPending}
              />
            </div>
          )}

          {current.id === 'rubrics' && (
            <fieldset className="activity-wizard-rubrics">
              <legend id="activity-rubrics-hint">Choisissez au moins une rubrique.</legend>
              {ACTIVITY_RUBRICS.map((item) => {
                const Icon = RUBRIC_ICONS[item] ?? Building2;
                const selected = rubrics.includes(item);
                const disabled = isPending || (!selected && rubrics.length >= ACTIVITY_RUBRIC_MAX);
                return (
                  <label key={item} className={selected ? 'is-selected' : undefined}>
                    <input
                      type="checkbox"
                      name="activity-rubrics"
                      value={item}
                      checked={selected}
                      disabled={disabled}
                      aria-describedby="activity-rubrics-hint"
                      onChange={() => onRubricsChange(toggleRubric(rubrics, item))}
                    />
                    <span className="activity-wizard-rubric-icon" aria-hidden="true"><Icon size={19} strokeWidth={1.8} /></span>
                    <span className="activity-wizard-rubric-label">{item}</span>
                    <span className="activity-wizard-check" aria-hidden="true">{selected && <Check size={13} strokeWidth={2.4} />}</span>
                  </label>
                );
              })}
            </fieldset>
          )}

          {current.id === 'describe' && (
            <div className="activity-wizard-fields">
              <div className="activity-wizard-field activity-wizard-field--wide">
                <label htmlFor="activity-title">Intitulé <span className="activity-wizard-required" aria-hidden="true">*</span></label>
                <Input
                  id="activity-title"
                  value={title}
                  onChange={(event) => onTitleChange(event.target.value)}
                  required
                  minLength={3}
                  maxLength={500}
                  placeholder="Ex. Sortie pédagogique au musée"
                />
              </div>
              <div className="activity-wizard-field">
                <label htmlFor="activity-date">Date <span className="activity-wizard-required" aria-hidden="true">*</span></label>
                <div className="activity-input-icon">
                  <CalendarDays size={17} aria-hidden="true" />
                  <Input
                    id="activity-date"
                    type="date"
                    value={scheduledDate}
                    onChange={(event) => onScheduledDateChange(event.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="activity-wizard-field">
                <label htmlFor="activity-location">Lieu <small>Facultatif</small></label>
                <div className="activity-input-icon">
                  <MapPin size={17} aria-hidden="true" />
                  <Input
                    id="activity-location"
                    value={location}
                    onChange={(event) => onLocationChange(event.target.value)}
                    placeholder="Ex. Musée national"
                  />
                </div>
              </div>
              <div className="activity-wizard-field activity-wizard-field--wide">
                <label htmlFor="activity-description">Description <small>Facultatif</small></label>
                <Textarea
                  id="activity-description"
                  value={description}
                  onChange={(event) => onDescriptionChange(event.target.value)}
                  placeholder="Objectifs, classes et déroulement…"
                  rows={3}
                />
              </div>
            </div>
          )}

          {current.id === 'confirm' && (
            <div className="activity-wizard-review">
              <div className="activity-wizard-review-title">
                <span aria-hidden="true">{ACTIVITY_RUBRIC_EMOJI[rubrics[0] as ActivityRubric] || '📋'}</span>
                <h4>{title.trim() || '—'}</h4>
              </div>
              <ul className="activity-wizard-review-tags" aria-label="Rubriques">
                {rubrics.map((rubric) => <li key={rubric}>{rubric}</li>)}
              </ul>
              <dl className="activity-wizard-review-meta">
                <div><dt><CalendarDays size={17} aria-hidden="true"/> Date</dt><dd>{scheduledDate ? new Date(`${scheduledDate}T12:00:00.000Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '—'}</dd></div>
                <div><dt><MapPin size={17} aria-hidden="true"/> Lieu</dt><dd>{location.trim() || 'Non précisé'}</dd></div>
                <div className="activity-wizard-field--wide"><dt><FileText size={17} aria-hidden="true"/> Description</dt><dd>{description.trim() || 'Aucune'}</dd></div>
              </dl>
            </div>
          )}
        </section>

        <footer className="activity-wizard-actions">
          {step > 0 ? (
            <button type="button" className="activity-wizard-back" onClick={() => setStep((value) => value - 1)} disabled={isPending}>
              <ArrowLeft size={16} aria-hidden="true" />
              Retour
            </button>
          ) : <span />}
          <Button type="submit" disabled={isPending || !canContinue()} className="activity-wizard-submit">
            {isPending ? (
              <><Loader2 className="animate-spin" aria-hidden="true" /> Enregistrement…</>
            ) : isLast ? (
              <><Check size={16} aria-hidden="true" /> Enregistrer</>
            ) : (
              <>Continuer <ArrowRight size={16} aria-hidden="true" /></>
            )}
          </Button>
        </footer>
      </form>
    </div>
  );
}
