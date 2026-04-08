import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common'
import { Public } from '../auth/public.decorator'
import { PublicLoyaltyService } from './public-loyalty.service'
import { CheckCardStatusDto } from '@pointflow/contracts'

@Controller('public/loyalty')
@Public()
export class PublicLoyaltyController {
  constructor(private readonly publicLoyaltyService: PublicLoyaltyService) {}

  @Post('card-status')
  @HttpCode(HttpStatus.OK)
  async getCardStatus(@Body() dto: CheckCardStatusDto) {
    const cleanPhone = dto.phone.replace(/\D/g, '').slice(-9)
    return this.publicLoyaltyService.resolvePublicCard(dto.code, cleanPhone, dto.slug)
  }
}
