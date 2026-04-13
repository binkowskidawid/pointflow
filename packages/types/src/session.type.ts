export interface SessionData {
  userId: string
  role: string
  tenantId: string
  csrfToken: string
  createdAt: number
  csrfRotatedAt: number
}
