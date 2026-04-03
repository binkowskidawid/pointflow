import { Inject, Injectable } from '@nestjs/common'
import { ClientProxy } from '@nestjs/microservices'
import { LOYALTY_MESSAGES } from '@pointflow/contracts'
import { LoyaltyCard } from '@pointflow/types'
import { Observable } from 'rxjs'

@Injectable()
export class PublicLoyaltyService {
  constructor(@Inject('LOYALTY_SERVICE') private client: ClientProxy) {}

  resolvePublicCard(code: string, phone: string): Observable<LoyaltyCard> {
    return this.client.send(LOYALTY_MESSAGES.CARD.RESOLVE, {
      identifier: code,
      tenantId: 'public',
      phone,
    })
  }
}
