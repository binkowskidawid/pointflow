import { Module } from '@nestjs/common'
import { ClientsModule, Transport } from '@nestjs/microservices'
import { LoyaltyController } from './loyalty.controller'
import { LoyaltyService } from './loyalty.service'
import { PublicLoyaltyController } from '../public-loyalty/public-loyalty.controller'
import { PublicLoyaltyService } from '../public-loyalty/public-loyalty.service'

@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'LOYALTY_SERVICE',
        transport: Transport.TCP,
        options: {
          host: process.env.LOYALTY_ENGINE_HOST || 'localhost',
          port: Number(process.env.LOYALTY_ENGINE_PORT) || 3002,
        },
      },
    ]),
  ],
  exports: [ClientsModule],
  controllers: [LoyaltyController, PublicLoyaltyController],
  providers: [LoyaltyService, PublicLoyaltyService],
})
export class LoyaltyModule {}
