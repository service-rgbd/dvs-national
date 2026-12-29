import { index, jsonb, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { users } from './auth';

export const operationalArchiveBatches = pgTable('operational_archive_batches', {
  id:uuid('id').primaryKey().defaultRandom(),
  kind:varchar('kind',{length:24}).notNull(),
  title:text('title').notNull(),
  reason:text('reason').notNull(),
  counts:jsonb('counts').notNull(),
  createdBy:uuid('created_by').references(()=>users.id,{onDelete:'set null'}),
  createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),
  restoredAt:timestamp('restored_at',{withTimezone:true}),
  restoredBy:uuid('restored_by').references(()=>users.id,{onDelete:'set null'}),
}, t=>[index('operational_archive_created_idx').on(t.createdAt)]);
