import { operationalArchiveBatches } from './operational-archives';
import { boolean, index, integer, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';

import { users } from './auth';
import { sessions } from './sessions';

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    archiveBatchId: uuid('archive_batch_id').references(() => operationalArchiveBatches.id, { onDelete: 'restrict' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 64 }).notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    body: text('body'),
    resourceType: varchar('resource_type', { length: 64 }),
    resourceId: uuid('resource_id'),
    isRead: boolean('is_read').notNull().default(false),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('notifications_user_id_idx').on(table.userId),
    index('notifications_is_read_idx').on(table.isRead),
    index('notifications_created_at_idx').on(table.createdAt),
  ],
);

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    subject: varchar('subject', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('conversations_updated_at_idx').on(table.updatedAt)],
);

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    body: text('body').notNull(),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('messages_conversation_id_idx').on(table.conversationId),
    index('messages_sender_id_idx').on(table.senderId),
    index('messages_created_at_idx').on(table.createdAt),
  ],
);

export const conversationParticipants = pgTable(
  'conversation_participants',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('conversation_participants_conversation_id_idx').on(table.conversationId),
    index('conversation_participants_user_id_idx').on(table.userId),
  ],
);

/** Per authenticated device/session, never exposed in API responses. */
export const pushSubscriptions=pgTable('push_subscriptions',{
  id:uuid('id').primaryKey().defaultRandom(),
  userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
  sessionId:uuid('session_id').notNull().references(()=>sessions.id,{onDelete:'cascade'}),
  endpoint:varchar('endpoint',{length:2048}).notNull(),
  p256dh:varchar('p256dh',{length:128}).notNull(),
  auth:varchar('auth',{length:64}).notNull(),
  createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow()
},(t)=>[uniqueIndex('push_subscriptions_endpoint_uidx').on(t.endpoint),index('push_subscriptions_user_idx').on(t.userId),index('push_subscriptions_session_idx').on(t.sessionId)]);
export const pushDeliveries=pgTable('push_deliveries',{
  id:uuid('id').primaryKey().defaultRandom(),
  subscriptionId:uuid('subscription_id').notNull().references(()=>pushSubscriptions.id,{onDelete:'cascade'}),
  notificationId:uuid('notification_id').notNull().references(()=>notifications.id,{onDelete:'cascade'}),
  state:varchar('state',{length:16}).notNull().default('sending'),
  attempts:integer('attempts').notNull().default(1),
  nextAttemptAt:timestamp('next_attempt_at',{withTimezone:true}).notNull(),
  sentAt:timestamp('sent_at',{withTimezone:true})
},(t)=>[uniqueIndex('push_deliveries_event_device_uidx').on(t.subscriptionId,t.notificationId),index('push_deliveries_retry_idx').on(t.state,t.nextAttemptAt)]);
