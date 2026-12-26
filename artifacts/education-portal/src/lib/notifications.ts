import type { RequestActorKind } from '@/config/request-permissions';
import { appRoutes } from '@/content/routes';

export type NotificationRecord = {
  id: string;
  type?: string | null;
  title: string;
  body?: string | null;
  isRead: boolean;
  createdAt: string;
  resourceType?: string | null;
  resourceId?: string | null;
};

export type NotificationGroupId = 'inbox' | 'circuit' | 'activities' | 'other';

export type NotificationGroup = {
  id: NotificationGroupId;
  title: string;
  description: string;
  items: NotificationRecord[];
};

const GROUP_COPY: Record<
  RequestActorKind,
  Record<NotificationGroupId, { title: string; description: string }>
> = {
  establishment: {
    inbox: {
      title: 'Retours à traiter',
      description: 'Dossiers renvoyés pour correction.',
    },
    circuit: {
      title: 'Circuit d’autorisation',
      description: 'Décisions et statuts de vos demandes.',
    },
    activities: {
      title: 'Activités scolaires',
      description: 'Rappels J-7, J-1 et activités en cours.',
    },
    other: {
      title: 'Autres alertes',
      description: 'Messages hors circuit d’autorisation.',
    },
  },
  drena: {
    inbox: {
      title: 'Dossiers à analyser',
      description: 'Nouvelles soumissions des établissements de votre DREN.',
    },
    circuit: {
      title: 'Suivi du circuit',
      description: 'Transmissions et changements de statut.',
    },
    activities: {
      title: 'Activités scolaires',
      description: 'Rappels et suivis d’activités du périmètre.',
    },
    other: {
      title: 'Autres alertes',
      description: 'Messages hors instruction des dossiers.',
    },
  },
  dvs: {
    inbox: {
      title: 'Transmissions DREN',
      description: 'Dossiers transmis pour décision DVS.',
    },
    circuit: {
      title: 'Décisions et statuts',
      description: 'Suivi national des autorisations.',
    },
    activities: {
      title: 'Activités scolaires',
      description: 'Rappels des sorties validées.',
    },
    other: {
      title: 'Autres alertes',
      description: 'Messages hors décision DVS.',
    },
  },
};

export function notificationCenterIntro(kind: RequestActorKind): string {
  if (kind === 'drena') {
    return 'Centre des alertes de votre DREN : soumissions à instruire, suivi du circuit et rappels d’activités.';
  }
  if (kind === 'dvs') {
    return 'Centre des alertes DVS : transmissions des DREN, décisions du circuit et rappels d’activités.';
  }
  return 'Centre des alertes de votre établissement : retours de dossiers, décisions et rappels d’activités.';
}

export function notificationHref(item: {
  resourceType?: string | null;
  resourceId?: string | null;
}): string {
  return notificationSubjectHref(item) ?? appRoutes.notifications;
}

/** Lien vers le sujet déjà porté par la notification, sinon rien. */
export function notificationSubjectHref(item: {
  type?:string|null;
  resourceType?: string | null;
  resourceId?: string | null;
}): string | null {
  if (item.resourceType === 'school_registration' && item.resourceId) return item.type==='school_registration_approved'?null:appRoutes.adminAccounts+'?inscription='+encodeURIComponent(item.resourceId);
  if (item.resourceType === 'request' && item.resourceId) {
    return appRoutes.requestDetail(item.resourceId);
  }
  if (item.resourceType === 'activity' && item.resourceId) {
    return appRoutes.activities;
  }
  if (
    (item.resourceType === 'media_publication' || item.resourceType === 'media') &&
    item.resourceId
  ) {
    return appRoutes.mediaPublicationDetail(item.resourceId);
  }
  return null;
}

export function notificationGroupId(
  item: NotificationRecord,
  kind: RequestActorKind,
): NotificationGroupId {
  const type = item.type ?? '';

  if (type.startsWith('activity_')) return 'activities';

  if (kind === 'establishment' && type === 'request_returned_for_correction') {
    return 'inbox';
  }
  if (kind === 'drena' && type === 'request_submitted') {
    return 'inbox';
  }
  if (kind === 'dvs' && (type === 'request_forwarded'||type==='request_submitted_dvs'||type==='school_registration_submitted'||type==='school_registration_expiring')) {
    return 'inbox';
  }
  if (type.startsWith('request_')) return 'circuit';

  return 'other';
}

export function groupNotifications(
  items: NotificationRecord[],
  kind: RequestActorKind,
): NotificationGroup[] {
  const buckets: Record<NotificationGroupId, NotificationRecord[]> = {
    inbox: [],
    circuit: [],
    activities: [],
    other: [],
  };

  for (const item of items) {
    buckets[notificationGroupId(item, kind)].push(item);
  }

  const order: NotificationGroupId[] = ['inbox', 'circuit', 'activities', 'other'];

  return order
    .filter((id) => buckets[id].length > 0)
    .map((id) => ({
      id,
      title: GROUP_COPY[kind][id].title,
      description: GROUP_COPY[kind][id].description,
      items: buckets[id],
    }));
}

export function formatNotificationWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  const now = Date.now();
  const diff = now - date.getTime();
  if (diff < 45_000) return 'À l’instant';
  if (diff < 3_600_000) return `Il y a ${Math.max(1, Math.round(diff / 60_000))} min`;

  const today = new Date();
  const sameDay =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();
  if (sameDay || diff < 86_400_000) {
    return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export function notificationDayLabel(value: string): { key: string; label: string } {
  const date = new Date(value);
  const today = new Date();
  const startToday = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const start = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const delta = Math.round((startToday - start) / 86_400_000);

  if (delta <= 0) return { key: 'today', label: 'Aujourd’hui' };
  if (delta === 1) return { key: 'yesterday', label: 'Hier' };
  return {
    key: String(start),
    label: date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }),
  };
}

export function groupNotificationsByDay(items: NotificationRecord[]): { key: string; label: string; items: NotificationRecord[] }[] {
  const buckets = new Map<string, { label: string; items: NotificationRecord[] }>();

  for (const item of items) {
    const day = notificationDayLabel(item.createdAt);
    const current = buckets.get(day.key);
    if (current) {
      current.items.push(item);
    } else {
      buckets.set(day.key, { label: day.label, items: [item] });
    }
  }

  return [...buckets.entries()].map(([key, value]) => ({ key, ...value }));
}
