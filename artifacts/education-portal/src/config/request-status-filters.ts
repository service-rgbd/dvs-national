import type { RequestStatusParamParameter } from '@workspace/api-client-react';

import { appRoutes } from '@/content/routes';
import { REQUEST_STATUS_LABELS } from '@/config/workflow-labels';

export type RequestStatusFilter = {
  id: string;
  label: string;
  shortLabel: string;
  hint: string;
  status?: RequestStatusParamParameter;
  group: 'active' | 'closed';
};

/** Sous-catégories workflow Établissement → DREN → DVS. */
export const REQUEST_STATUS_FILTERS: RequestStatusFilter[] = [
  { id: 'all', label: 'Tous', shortLabel: 'Tous', hint: 'Toute la file de votre périmètre', group: 'active' },
  {
    id: 'draft',
    label: REQUEST_STATUS_LABELS.draft,
    shortLabel: 'Brouillon',
    hint: 'Préparé par l’établissement, pas encore envoyé',
    status: 'draft',
    group: 'active',
  },
  {
    id: 'submitted',
    label: REQUEST_STATUS_LABELS.submitted,
    shortLabel: 'Soumis',
    hint: 'Reçu par la DREN, en attente d’analyse',
    status: 'submitted',
    group: 'active',
  },
  {
    id: 'under_review',
    label: 'En analyse DREN',
    shortLabel: 'Analyse',
    hint: 'Instruction en cours à la DREN',
    status: 'under_review',
    group: 'active',
  },
  {
    id: 'forwarded',
    label: REQUEST_STATUS_LABELS.forwarded,
    shortLabel: 'DVS',
    hint: 'Transmis — décision DVS attendue',
    status: 'forwarded',
    group: 'active',
  },
  {
    id: 'returned',
    label: REQUEST_STATUS_LABELS.returned_for_correction,
    shortLabel: 'À corriger',
    hint: 'À corriger puis resoumettre',
    status: 'returned_for_correction',
    group: 'active',
  },
  {
    id: 'approved',
    label: REQUEST_STATUS_LABELS.approved,
    shortLabel: 'Validé',
    hint: 'Autorisation accordée par la DVS',
    status: 'approved',
    group: 'closed',
  },
  {
    id: 'rejected',
    label: REQUEST_STATUS_LABELS.rejected,
    shortLabel: 'Rejeté',
    hint: 'Refus définitif pour l’année en cours',
    status: 'rejected',
    group: 'closed',
  },
  {
    id: 'cancelled',
    label: REQUEST_STATUS_LABELS.cancelled,
    shortLabel: 'Annulé',
    hint: 'Retiré par l’établissement',
    status: 'cancelled',
    group: 'closed',
  },
  {
    id: 'archived',
    label: REQUEST_STATUS_LABELS.archived,
    shortLabel: 'Archivé',
    hint: 'Classé après clôture',
    status: 'archived',
    group: 'closed',
  },
];

export function requestFilterHref(status?: RequestStatusParamParameter): string {
  return status ? `${appRoutes.requests}?status=${status}` : appRoutes.requests;
}

export function requestFilterLabel(status?: string | null): string {
  if (!status) return 'Tous';
  return REQUEST_STATUS_LABELS[status] ?? status;
}
