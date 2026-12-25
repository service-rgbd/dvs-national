import type { MediaPublicationStatus, WorkflowAction } from '@workspace/api-client-react';

export type MediaPipelineStep = {
  id: string;
  label: string;
};

export type MediaStepState = 'completed' | 'current' | 'pending' | 'success' | 'failed' | 'muted';

/** Parcours simplifié — plus de circuit DREN visible. */
export const MEDIA_WORKFLOW_PIPELINE: MediaPipelineStep[] = [
  { id: 'draft', label: 'Brouillon' },
  { id: 'deposited', label: 'Déposé' },
  { id: 'published', label: 'Publié' },
];

function depositedIndex(status: MediaPublicationStatus): number {
  if (status === 'draft') return 0;
  if (status === 'submitted' || status === 'under_review' || status === 'approved') return 1;
  if (status === 'published') return 2;
  if (status === 'rejected' || status === 'cancelled') return 1;
  return 0;
}

export function getMediaStepStates(status: MediaPublicationStatus): MediaStepState[] {
  const index = depositedIndex(status);

  return MEDIA_WORKFLOW_PIPELINE.map((_, stepIndex) => {
    if (status === 'published') {
      if (stepIndex < 2) return 'completed';
      return 'success';
    }

    if (status === 'rejected' || status === 'cancelled') {
      if (stepIndex === 0) return 'completed';
      if (stepIndex === 1) return 'failed';
      return 'muted';
    }

    if (status === 'approved') {
      if (stepIndex < 1) return 'completed';
      if (stepIndex === 1) return 'current';
      return 'pending';
    }

    if (stepIndex < index) return 'completed';
    if (stepIndex === index) return 'current';
    return 'pending';
  });
}

export const MEDIA_ACTION_LABELS: Partial<Record<WorkflowAction, string>> = {
  submit: 'Envoyer à la DVS',
  review: 'Prendre en analyse',
  approve: 'Valider le contenu',
  publish: 'Publier sur le site',
  reject: 'Rejeter',
  cancel: 'Annuler',
};

export const MEDIA_ACTION_HINTS: Partial<Record<WorkflowAction, string>> = {
  submit: 'Transmettre le dossier à la DVS pour validation.',
  review: 'Confirmer la prise en charge des fichiers.',
  approve: 'Valider le contenu avant publication publique.',
  publish: 'Rendre visible sur la galerie publique du portail.',
  reject: 'Refuser la publication — un motif est obligatoire.',
  cancel: 'Retirer le dossier avant publication.',
};

export const MEDIA_ACTION_ORDER: WorkflowAction[] = [
  'submit',
  'review',
  'approve',
  'publish',
  'cancel',
  'reject',
];

export function sortMediaActions(actions: WorkflowAction[]): WorkflowAction[] {
  return [...actions].sort(
    (left, right) => MEDIA_ACTION_ORDER.indexOf(left) - MEDIA_ACTION_ORDER.indexOf(right),
  );
}

export function getMediaWorkflowSummary(status: MediaPublicationStatus): string {
  switch (status) {
    case 'draft':
      return 'Étape en cours : préparez les fichiers, puis envoyez le dossier à la DVS.';
    case 'submitted':
    case 'under_review':
      return 'Étape en cours : la DVS analyse le contenu déposé.';
    case 'approved':
      return 'Étape en cours : le contenu est validé, publication possible.';
    case 'published':
      return 'Parcours terminé : le contenu est visible sur la galerie publique.';
    case 'rejected':
      return 'Parcours clos : le contenu a été rejeté par la DVS.';
    case 'cancelled':
      return 'Parcours clos : le dossier a été annulé avant publication.';
    default:
      return 'Suivez les étapes ci-dessous pour connaître l’avancement du dossier.';
  }
}

export function getMediaIdleActionMessage(
  status: MediaPublicationStatus,
  hasAllowedActions: boolean,
): string {
  if (hasAllowedActions) return '';

  switch (status) {
    case 'draft':
      return 'Brouillon — envoyez les fichiers à la DVS quand vous êtes prêt.';
    case 'submitted':
    case 'under_review':
      return 'Dossier reçu — en attente de traitement DVS.';
    case 'approved':
      return 'Contenu validé — la DVS peut le publier sur le site public.';
    case 'published':
      return 'Publication en ligne — consultation seule.';
    case 'rejected':
      return 'Dossier rejeté — le circuit est clos.';
    case 'cancelled':
      return 'Dossier annulé — le circuit est clos.';
    default:
      return 'Aucune action disponible pour votre profil sur ce dossier.';
  }
}
