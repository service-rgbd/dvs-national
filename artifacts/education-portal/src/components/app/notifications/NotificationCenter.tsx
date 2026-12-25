import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Mail,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';

import { AppResourceLink } from '@/components/app/navigation/AppResourceLink';
import type { RequestActorKind } from '@/config/request-permissions';
import {
  groupNotificationsByDay,
  notificationGroupId,
  notificationSubjectHref,
  type NotificationGroupId,
  type NotificationRecord,
} from '@/lib/notifications';
import { prefetchRequestDetail } from '@/lib/prefetch-app-data';

const GROUP_ICONS = {
  inbox: Mail,
  circuit: TrendingUp,
  activities: CalendarDays,
  other: Bell,
} as const;

type NotificationCenterProps = {
  items: NotificationRecord[];
  kind: RequestActorKind;
  emptyLabel: string;
  onMarkRead: (id: string) => void;
};

function rowVisual(notification: NotificationRecord, kind: RequestActorKind): { Icon: LucideIcon; tone: string } {
  const title = notification.title.toLowerCase();
  const type = notification.type ?? '';
  if (title.includes('soumis') || type === 'request_submitted') return { Icon: CheckCircle2, tone: 'ok' };
  if (title.includes('analyse')) return { Icon: BarChart3, tone: 'ok' };
  if (notificationGroupId(notification, kind) === 'inbox' || title.includes('par la dren')) {
    return { Icon: Mail, tone: 'mail' };
  }
  if (type.startsWith('activity_')) return { Icon: CalendarDays, tone: 'ok' };
  if (type.startsWith('request_') || title.includes('transmis')) return { Icon: TrendingUp, tone: 'ok' };
  return { Icon: Bell, tone: 'ok' };
}

function formatRowWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const today = new Date();
  const sameDay =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();
  if (sameDay) return `Aujourd’hui, ${time}`;
  const day = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  return `${day}, ${time}`;
}

export function NotificationCenter({ items, kind, emptyLabel, onMarkRead }: NotificationCenterProps) {
  const days = useMemo(() => groupNotificationsByDay(items), [items]);

  if (items.length === 0) {
    return (
      <div className="notif-empty">
        <p>{emptyLabel}</p>
      </div>
    );
  }

  return (
    <div className="notif-feed" data-actor={kind}>
      {days.map((day) => (
        <section key={day.key} className="notif-day" aria-labelledby={`notif-day-${day.key}`}>
          <h2 id={`notif-day-${day.key}`} className="notif-day-label">
            <CalendarDays size={14} aria-hidden="true" />
            {day.label}
          </h2>
          <ul className="notif-list">
            {day.items.map((item) => (
              <NotificationRow key={item.id} notification={item} kind={kind} onMarkRead={onMarkRead} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function NotificationRow({
  notification,
  kind,
  onMarkRead,
}: {
  notification: NotificationRecord;
  kind: RequestActorKind;
  onMarkRead: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const href = notificationSubjectHref(notification);
  const { Icon, tone } = rowVisual(notification, kind);
  const label = notification.isRead ? notification.title : `${notification.title}, non lue`;
  const when = formatRowWhen(notification.createdAt);

  const copy = (
    <>
      <span className={`notif-icon notif-icon--${tone}`} aria-hidden="true">
        <Icon size={16} strokeWidth={1.75} />
      </span>
      <span className="notif-copy">
        <strong>{notification.title}</strong>
        {notification.body ? <span>{notification.body}</span> : null}
      </span>
      <time dateTime={notification.createdAt}>
        <Clock size={14} aria-hidden="true" />
        {when}
      </time>
      <span className={notification.isRead ? 'notif-state is-read' : 'notif-state is-unread'}>
        {notification.isRead ? 'Lu' : 'Non lue'}
      </span>
      <ChevronRight className="notif-chevron" size={16} aria-hidden="true" />
    </>
  );

  return (
    <li className={notification.isRead ? 'is-read' : 'is-unread'}>
      {href ? (
        <AppResourceLink
          href={href}
          className="notif-row"
          ariaLabel={label}
          prefetch={
            notification.resourceType === 'request' && notification.resourceId
              ? () => prefetchRequestDetail(queryClient, notification.resourceId!)
              : undefined
          }
          onNavigate={() => {
            if (!notification.isRead) onMarkRead(notification.id);
          }}
        >
          {copy}
        </AppResourceLink>
      ) : (
        <button type="button" className="notif-row" aria-label={label} onClick={() => onMarkRead(notification.id)}>
          {copy}
        </button>
      )}
    </li>
  );
}

export function notificationGroupIcon(id: NotificationGroupId) {
  return GROUP_ICONS[id];
}
