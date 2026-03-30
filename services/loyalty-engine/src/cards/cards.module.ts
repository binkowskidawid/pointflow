import { Module } from '@nestjs/common'
import { DatabaseModule } from '../database/database.module'
import { ClientsModule, Transport } from '@nestjs/microservices'
import { CardsService } from './cards.service'
import { CardsRepository } from './cards.repository'
import { CardsController } from './cards.controller'
import { ConfigModule, ConfigService } from '@nestjs/config'

@Module({
  imports: [
    DatabaseModule,
    ClientsModule.registerAsync([
      {
        name: 'KAFKA_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.KAFKA,
          options: {
            clientId: 'loyalty-engine',
            client: { brokers: [config.get<string>('KAFKA_BROKER', 'localhost:9092')] },
            consumer: {
              groupId: config.get<string>('KAFKA_CONSUMER_GROUP', 'loyalty-engine-consumer'),
            },
          },
        }),
      },
    ]),
  ],
  controllers: [CardsController],
  providers: [CardsService, CardsRepository],
  exports: [CardsService],
})
export class CardsModule {}
