import type { PublicCardView } from '@pointflow/types'
import { API_ROUTES } from '@/lib/api-routes'
import publicApiClient from '@/lib/public-api-client'

export const publicPortalApi = {
  getCardStatus: async (code: string, phone: string, slug: string): Promise<PublicCardView> => {
    const { data } = await publicApiClient.post<PublicCardView>(API_ROUTES.PUBLIC.CARD_STATUS, {
      code,
      phone,
      slug,
    })
    return data
  },
}
