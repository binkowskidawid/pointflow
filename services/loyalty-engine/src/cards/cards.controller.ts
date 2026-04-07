import { Controller } from '@nestjs/common'
import type { LoyaltyCard, PublicCardView } from '@pointflow/types'
import { MessagePattern, Payload } from '@nestjs/microservices'
import { CardsService, CreateCardCommand } from './cards.service'
import { LOYALTY_MESSAGES } from '@pointflow/contracts'

@Controller('cards')
export class CardsController {
  constructor(private readonly cardsService: CardsService) {}

  @MessagePattern(LOYALTY_MESSAGES.CARD.CREATE)
  async createCard(@Payload() data: CreateCardCommand): Promise<LoyaltyCard> {
    return this.cardsService.createCard(data)
  }

  @MessagePattern(LOYALTY_MESSAGES.CARD.GET_BY_ID)
  async getByCardId(@Payload() data: { cardId: string }): Promise<LoyaltyCard | null> {
    return this.cardsService.getByCardId(data)
  }

  @MessagePattern(LOYALTY_MESSAGES.CARD.GET_ALL)
  async getAll(@Payload() data: { tenantId: string }): Promise<LoyaltyCard[]> {
    return this.cardsService.getAll(data)
  }

  @MessagePattern(LOYALTY_MESSAGES.CARD.RESOLVE)
  async resolveCard(
    @Payload()
    data: {
      identifier: string
      tenantId: string
      phone?: string
      slug?: string
    },
  ): Promise<LoyaltyCard> {
    return this.cardsService.resolveCard(data.identifier, data.tenantId, data.phone, data.slug)
  }

  @MessagePattern(LOYALTY_MESSAGES.CARD.RESOLVE_PUBLIC)
  async resolvePublicCard(
    @Payload() data: { identifier: string; phone: string; slug: string },
  ): Promise<PublicCardView> {
    return this.cardsService.resolvePublicCard(data.identifier, data.phone, data.slug)
  }
}
