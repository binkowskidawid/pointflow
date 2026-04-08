import { Injectable } from '@nestjs/common'
import { tenants } from '@pointflow/drizzle-schemas'
import { eq } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import type * as schema from '@pointflow/drizzle-schemas'
import { InjectDatabase } from '../database/database.decorator'

@Injectable()
export class TenantsRepository {
  constructor(@InjectDatabase() private readonly db: PostgresJsDatabase<typeof schema>) {}

  async findBySlug(slug: string) {
    const [tenant] = await this.db.select().from(tenants).where(eq(tenants.slug, slug))
    return tenant || null
  }

  async findById(id: string) {
    const [tenant] = await this.db.select().from(tenants).where(eq(tenants.id, id))
    return tenant || null
  }
}
