import { Injectable } from '@nestjs/common'
import { customers, type InsertCustomer } from '@pointflow/drizzle-schemas'
import { and, eq, or } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import type * as schema from '@pointflow/drizzle-schemas'
import type { Customer } from '@pointflow/types'
import { InjectDatabase } from '../database/database.decorator'

@Injectable()
export class CustomersRepository {
  constructor(@InjectDatabase() private readonly db: PostgresJsDatabase<typeof schema>) {}

  async create(data: InsertCustomer): Promise<Customer> {
    const [customer] = await this.db.insert(customers).values(data).returning()
    return customer as unknown as Customer
  }

  async findById(id: string): Promise<Customer | null> {
    const [customer] = await this.db.select().from(customers).where(eq(customers.id, id))
    return (customer as unknown as Customer) || null
  }

  async findByPhoneOrEmail({
    phoneNumber,
    email,
    tenantId,
  }: {
    phoneNumber: string
    email: string
    tenantId: string
  }): Promise<Customer | null> {
    const [customer] = await this.db
      .select()
      .from(customers)
      .where(
        and(
          eq(customers.tenantId, tenantId),
          or(eq(customers.phoneNumber, phoneNumber), eq(customers.email, email)),
        ),
      )

    return (customer as unknown as Customer) || null
  }
}
