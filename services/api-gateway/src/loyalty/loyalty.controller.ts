import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common'
import { LoyaltyService } from './loyalty.service'
import { firstValueFrom, Observable } from 'rxjs'
import { CreateLoyaltyCardDto, CreateVisitDto } from '@pointflow/contracts'
import type { LoyaltyCard, Visit } from '@pointflow/types'
import { Public } from '../auth/public.decorator'
import type { Request } from 'express'

type RequestWithUser = Request & {
  user: { id: string; tenantId: string; role: string }
}

@Controller('loyalty')
export class LoyaltyController {
  constructor(private readonly loyaltyService: LoyaltyService) {}

  @Post('visits')
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateVisitDto, @Req() req: RequestWithUser): Promise<Visit> {
    return await firstValueFrom(
      this.loyaltyService.createVisit({ ...dto, tenantId: req.user.tenantId }),
    )
  }

  @Get('visits')
  async getAllVisits(@Req() req: RequestWithUser): Promise<Visit[]> {
    return await firstValueFrom(this.loyaltyService.getAllVisits(req.user.tenantId))
  }

  @Post('cards')
  @HttpCode(HttpStatus.CREATED)
  async createCard(
    @Body() dto: CreateLoyaltyCardDto,
    @Req() req: RequestWithUser,
  ): Promise<LoyaltyCard> {
    return await firstValueFrom(
      this.loyaltyService.createCard({
        ...dto,
        tenantId: req.user.tenantId,
        createdBy: req.user.id,
      }),
    )
  }

  @Get('cards')
  async getAllCards(@Req() req: RequestWithUser): Promise<LoyaltyCard[]> {
    return await firstValueFrom(this.loyaltyService.getAllCards(req.user.tenantId))
  }

  @Get('cards/:cardId/visits')
  async getVisitsByCardId(
    @Param('cardId') cardId: string,
    @Req() req: RequestWithUser,
  ): Promise<Visit[]> {
    return await firstValueFrom(this.loyaltyService.getVisitsByCardId(cardId, req.user.tenantId))
  }

  @Get('ping')
  @Public()
  pingLoyaltyService(): Observable<string> {
    return this.loyaltyService.pingLoyalty()
  }
}
