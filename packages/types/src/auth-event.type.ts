import { AuthEventType } from '@pointflow/contracts'

export interface AuthEvent {
  id: string
  userId: string
  tenantId: string
  eventType: AuthEventType
  ipAddress?: string | null
  userAgent?: string | null
  sessionId?: string | null
  createdAt: Date
}
