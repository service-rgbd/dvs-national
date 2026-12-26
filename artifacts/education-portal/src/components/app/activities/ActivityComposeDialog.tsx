import { FormEvent, useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FilePlus2 } from 'lucide-react';

import { ActivityCreateForm } from '@/components/app/activities/ActivityCreateForm';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { serializeActivityRubrics } from '@/config/activity-rubrics';
import { appRoutes } from '@/content/routes';
import { invalidateActivities, invalidateDashboard } from '@/lib/query-sync';
import { useCreateActivity, type ActivitySummary } from '@workspace/api-client-react';

type ActivityComposeDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  needsEstablishment: boolean;
  establishmentName?: string;
  /** DREN déjà connue du profil établissement. */
  drenaName?: string | null;
  initialRubric?: string;
};

export function ActivityComposeDialog({
  open,
  onOpenChange,
  needsEstablishment,
  establishmentName,
  drenaName,
  initialRubric,
}: ActivityComposeDialogProps) {
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [title, setTitle] = useState('');
  const [rubrics, setRubrics] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [location, setPlace] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [establishmentId, setEstablishmentId] = useState('');
  const [pickedEstablishmentName, setPickedEstablishmentName] = useState<string | null>(null);
  const [pickedDrenaName, setPickedDrenaName] = useState<string | null>(null);
  const [formNonce, setFormNonce] = useState(0);
  const [created, setCreated] = useState<ActivitySummary | null>(null);

  useEffect(() => {
    if (!open) return;
    setRubrics(initialRubric ? [initialRubric] : []);
  }, [open, initialRubric]);

  const resolvedDrenaName = drenaName?.trim() || pickedDrenaName;
  const resolvedEstablishmentName = establishmentName ?? pickedEstablishmentName ?? undefined;

  const createActivity = useCreateActivity({
    mutation: {
      onSuccess: async (activity) => {
        await Promise.all([invalidateActivities(queryClient), invalidateDashboard(queryClient)]);
        setTitle('');
        setRubrics([]);
        setDescription('');
        setPlace('');
        setScheduledDate('');
        if (needsEstablishment) {
          setEstablishmentId('');
          setPickedEstablishmentName(null);
          setPickedDrenaName(null);
        }
        setFormNonce((value) => value + 1);
        setCreated(activity);
      },
    },
  });

  function resetAndClose() {
    setCreated(null);
    setFormNonce((value) => value + 1);
    onOpenChange(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createActivity.mutate({
      data: {
        title: title.trim(),
        rubrics,
        type: serializeActivityRubrics(rubrics),
        description: description.trim() || undefined,
        location: location.trim() || undefined,
        scheduledAt: scheduledDate ? `${scheduledDate}T12:00:00.000Z` : undefined,
        establishmentId: needsEstablishment ? establishmentId || undefined : undefined,
      },
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          resetAndClose();
          return;
        }
        onOpenChange(true);
      }}
    >
      <DialogContent
        className="activity-compose-dialog activity-wizard-dialog"
        aria-labelledby={created ? 'activity-created-title' : 'create-activity-heading'}
        aria-describedby="activity-compose-desc"
      >
        {created ? (
          <div className="activity-compose-success">
            <CheckCircle2 size={28} aria-hidden="true" />
            <DialogHeader>
              <DialogTitle id="activity-created-title">Activité enregistrée</DialogTitle>
              <DialogDescription id="activity-compose-desc">
                {created.title} est enregistrée. Déposez les photos avant et après depuis Fichiers.
              </DialogDescription>
            </DialogHeader>
            <div className="activity-step-actions">
              <button type="button" className="dash-chip-btn" onClick={resetAndClose}>
                Fermer
              </button>
              <Button
                type="button"
                className="app-pro-submit"
                onClick={() => {
                  resetAndClose();
                  setLocation(appRoutes.activityDetail(created.id));
                }}
              >
                Voir l&apos;activité
              </Button>
            </div>
          </div>
        ) : (
          <>
            <DialogHeader className="activity-wizard-dialog-header">
              <span className="activity-wizard-dialog-icon"><FilePlus2 size={24} strokeWidth={1.8} aria-hidden="true" /></span>
              <div>
                <DialogTitle id="create-activity-heading">Nouvelle activité</DialogTitle>
                <DialogDescription id="activity-compose-desc">Sortie ou activité scolaire · Enregistrement DVS</DialogDescription>
              </div>
            </DialogHeader>
            <ActivityCreateForm
              needsEstablishment={needsEstablishment}
              establishmentName={resolvedEstablishmentName}
              title={title}
              rubrics={rubrics}
              description={description}
              location={location}
              scheduledDate={scheduledDate}
              establishmentId={establishmentId}
              drenaName={resolvedDrenaName}
              isPending={createActivity.isPending}
              onTitleChange={setTitle}
              onRubricsChange={setRubrics}
              onDescriptionChange={setDescription}
              onLocationChange={setPlace}
              onScheduledDateChange={setScheduledDate}
              onEstablishmentChange={setEstablishmentId}
              onEstablishmentPicked={(establishment) => {
                setPickedEstablishmentName(establishment?.name ?? null);
                setPickedDrenaName(establishment?.drenaName ?? null);
              }}
              onSubmit={handleSubmit}
              hideHeader
              resetNonce={formNonce}
            />
            {createActivity.isError ? (
              <p className="pilot-empty" role="alert">
                Impossible d&apos;enregistrer l&apos;activité. Vérifiez les champs et réessayez.
              </p>
            ) : null}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
