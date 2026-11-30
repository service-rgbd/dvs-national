import { index, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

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
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('school_registrations_drena_id_idx').on(table.drenaId),
    index('school_registrations_status_idx').on(table.status),
    index('school_registrations_user_id_idx').on(table.userId),
  ],
);
