import { Module } from '@nestjs/common'
import { DatabaseModule } from '../database/database.module'
import { CustomersController } from './customers.controller'
import { CustomersRepository } from './customers.repository'

@Module({
  imports: [DatabaseModule],
  controllers: [CustomersController],
  providers: [CustomersRepository],
  exports: [CustomersRepository],
})
export class CustomersModule {}
