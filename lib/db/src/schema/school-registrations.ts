import { index, integer, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

import { users } from './auth';
import { drena } from './directorates';
import { establishments } from './establishments';

/** Demandes d’inscription des écoles — rattachement DREN avant activation DVS. */
export const schoolRegistrations = pgTable(
  'school_registrations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    drenaId: uuid('drena_id')
      .notNull()
      .references(() => drena.id, { onDelete: 'restrict' }),
    establishmentId: uuid('establishment_id').references(() => establishments.id, {
      onDelete: 'set null',
    }),
    establishmentName: varchar('establishment_name', { length: 500 }).notNull(),
    cycle: varchar('cycle', { length: 32 }).notNull(),
    status: varchar('status', { length: 32 }).notNull().default('pending'),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('school_registrations_drena_id_idx').on(table.drenaId),
    index('school_registrations_status_idx').on(table.status),
    index('school_registrations_user_id_idx').on(table.userId),
    index('school_registrations_expiry_idx').on(table.status,table.expiresAt),
  ],
);

/** A single durable challenge per normalized address; no plaintext verification code. */
export const schoolEmailChallenges = pgTable('school_email_challenges', {
  email: varchar('email', { length: 255 }).primaryKey(),
  digest: varchar('digest', { length: 64 }).notNull(),
  nonce: varchar('nonce', { length: 64 }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  lastSentAt: timestamp('last_sent_at', { withTimezone: true }).notNull(),
  windowStartedAt: timestamp('window_started_at', { withTimezone: true }).notNull(),
  sendCount: integer('send_count').notNull().default(0),
  attempts: integer('attempts').notNull().default(0),
  consumedAt: timestamp('consumed_at', { withTimezone: true }),
});
