import { useState } from 'react';
import { useLocation } from 'wouter';
import { CheckCircle2 } from 'lucide-react';

import { OutingPhotoDeposit } from '@/components/app/media-publications/OutingPhotoDeposit';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { appRoutes } from '@/content/routes';

type MediaPublicationComposeDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialActivityId?: string;
};

export function MediaPublicationComposeDialog({
  open,
  onOpenChange,
  initialActivityId = '',
}: MediaPublicationComposeDialogProps) {
  const [, setLocation] = useLocation();
  const [createdId, setCreatedId] = useState<string | null>(null);

  function resetAndClose() {
    setCreatedId(null);
    onOpenChange(false);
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
      <DialogContent className="activity-compose-dialog media-compose-dialog" aria-describedby="media-compose-desc">
        {createdId ? (
          <div className="activity-compose-success">
            <CheckCircle2 size={28} aria-hidden="true" />
            <DialogHeader>
              <DialogTitle>Photos soumises</DialogTitle>
              <DialogDescription id="media-compose-desc">
                Le directeur a soumis les dossiers Avant et Sortie. Ils partent vers la DREN, puis la DVS.
              </DialogDescription>
            </DialogHeader>
            <div className="activity-step-actions">
              <button type="button" className="dash-chip-btn" onClick={resetAndClose}>
                Rester ici
              </button>
              <Button
                type="button"
                className="app-pro-submit"
                onClick={() => {
                  const id = createdId;
                  resetAndClose();
                  setLocation(appRoutes.mediaPublicationDetail(id));
                }}
              >
                Voir les photos
              </Button>
            </div>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Dossiers Avant et Sortie</DialogTitle>
              <DialogDescription id="media-compose-desc">
                Choisissez la sortie. La DREN de l’établissement est indiquée. Le directeur soumet les deux dossiers.
              </DialogDescription>
            </DialogHeader>
            <OutingPhotoDeposit
              hideIntro
              initialActivityId={initialActivityId}
              onRecorded={(ids) => setCreatedId(ids[0] ?? null)}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
