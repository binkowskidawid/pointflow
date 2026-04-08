import { Inject, Injectable } from '@nestjs/common'
import { ClientProxy } from '@nestjs/microservices'
import { LOYALTY_MESSAGES } from '@pointflow/contracts'
import type { PublicCardView } from '@pointflow/types'
import { Observable } from 'rxjs'

@Injectable()
export class PublicLoyaltyService {
  constructor(@Inject('LOYALTY_SERVICE') private client: ClientProxy) {}

  resolvePublicCard(code: string, phone: string, slug: string): Observable<PublicCardView> {
    return this.client.send(LOYALTY_MESSAGES.CARD.RESOLVE_PUBLIC, { identifier: code, phone, slug })
  }
}
