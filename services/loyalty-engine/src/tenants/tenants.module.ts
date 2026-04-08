import { Module } from '@nestjs/common'
import { DatabaseModule } from '../database/database.module'
import { TenantsRepository } from './tenants.repository'

@Module({
  imports: [DatabaseModule],
  providers: [TenantsRepository],
  exports: [TenantsRepository],
})
export class TenantsModule {}
