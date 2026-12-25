import { index, integer, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

import { users } from './auth';

/** Campagne partenaire affichée sur le site public (gestion DVS). */
export const partnerPromotions = pgTable(
  'partner_promotions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    partnerName: varchar('partner_name', { length: 255 }).notNull(),
    title: varchar('title', { length: 500 }).notNull(),
    description: text('description'),
    ctaLabel: varchar('cta_label', { length: 120 }).notNull(),
    ctaUrl: varchar('cta_url', { length: 2048 }).notNull(),
    imageStorageKey: varchar('image_storage_key', { length: 512 }).notNull(),
    imageAlt: varchar('image_alt', { length: 500 }).notNull(),
    imageMimeType: varchar('image_mime_type', { length: 128 }).notNull(),
    /** home_mid | galerie_top */
    placement: varchar('placement', { length: 32 }).notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    /** draft | published | archived */
    status: varchar('status', { length: 32 }).notNull().default('draft'),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    publishedBy: uuid('published_by').references(() => users.id, { onDelete: 'set null' }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('partner_promotions_status_idx').on(table.status),
    index('partner_promotions_placement_idx').on(table.placement),
    index('partner_promotions_starts_at_idx').on(table.startsAt),
    index('partner_promotions_ends_at_idx').on(table.endsAt),
  ],
);
