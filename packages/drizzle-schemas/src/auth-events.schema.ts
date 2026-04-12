import { AuthEventType } from '@pointflow/contracts'
import { pgTable, uuid, varchar, timestamp } from 'drizzle-orm/pg-core'

export const authEvents = pgTable('auth_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  tenantId: uuid('tenant_id').notNull(),
  eventType: varchar('event_type', { length: 50 }).$type<AuthEventType>().notNull(),
  ipAddress: varchar('ip_address', { length: 45 }),
  userAgent: varchar('user_agent', { length: 500 }),
  sessionId: varchar('session_id', { length: 64 }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export type SelectAuthEvent = typeof authEvents.$inferSelect
export type InsertAuthEvent = typeof authEvents.$inferInsert
