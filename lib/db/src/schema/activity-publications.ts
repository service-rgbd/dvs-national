import { pgTable, timestamp, uuid, index } from 'drizzle-orm/pg-core';
import { users } from './auth';
import { activities, requests } from './workflow';

/** Explicit public display consent, separate from administrative approval and media publication. */
export const activityPublications = pgTable('activity_publications', {
  activityId: uuid('activity_id').primaryKey().references(() => activities.id, { onDelete: 'cascade' }),
  requestId: uuid('request_id').references(() => requests.id, { onDelete: 'set null' }),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  changedBy: uuid('changed_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [index('activity_publications_request_id_idx').on(table.requestId)]);
