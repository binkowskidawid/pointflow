import type { CardTier } from '@pointflow/contracts'

export interface PublicVisit {
  pointsEarned: number
  amountSpent: number
  currency: string
  promotionName: string
  occurredAt: Date
}

/**
 * Minimal card info safe to expose on the public customer portal.
 * Deliberately excludes customerId, tenantId, and full customer PII.
 */
export interface PublicCardView {
  code: string
  pointsBalance: number
  tier: CardTier
  customerFirstName: string
  visits: PublicVisit[]
}
