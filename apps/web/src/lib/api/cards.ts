import type { CreateLoyaltyCardDto } from '@pointflow/contracts'
import type { LoyaltyCard } from '@pointflow/types'
import { apiClient } from '@/lib/api-client'
import { API_ROUTES } from '@/lib/api-routes'

export const cardsApi = {
  /**
   * Admin: all cards for a given tenant (receptionist dashboard).
   */
  getByTenant: async (tenantId: string): Promise<LoyaltyCard[]> => {
    const { data } = await apiClient.get<LoyaltyCard[]>(API_ROUTES.LOYALTY.CARDS, {
      params: { tenantId },
    })
    return data
  },

  /**
   * Receptionist: register a new card.
   */
  register: async (dto: CreateLoyaltyCardDto): Promise<LoyaltyCard> => {
    const { data } = await apiClient.post<LoyaltyCard>(API_ROUTES.LOYALTY.CARDS, dto)
    return data
  },
}
