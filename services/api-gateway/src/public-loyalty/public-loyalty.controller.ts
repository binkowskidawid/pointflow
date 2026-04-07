import { Controller, Get, Query } from '@nestjs/common'
import { Public } from '../auth/public.decorator'
import { PublicLoyaltyService } from './public-loyalty.service'

@Controller('public/loyalty')
@Public()
export class PublicLoyaltyController {
  constructor(private readonly publicLoyaltyService: PublicLoyaltyService) {}

  @Get('card-status')
  async getCardStatus(
    @Query('code') code: string,
    @Query('phone') phone: string,
    @Query('slug') slug: string,
  ) {
    const cleanPhone = phone.replace(/\D/g, '').slice(-9)

    return this.publicLoyaltyService.resolvePublicCard(code, cleanPhone, slug)
  }
}
