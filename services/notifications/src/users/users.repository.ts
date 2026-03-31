import { Injectable } from '@nestjs/common'
import { users } from '@pointflow/drizzle-schemas'
import { eq } from 'drizzle-orm'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import type * as schema from '@pointflow/drizzle-schemas'
import { InjectDatabase } from '../database/database.decorator'
import { UserCreatedEvent } from '@pointflow/contracts'

// Sentinel value that will never match a real password hash — auth service owns the credential
const PASSWORD_HASH_PLACEHOLDER = '!NO_AUTH_HASH'

@Injectable()
export class UsersRepository {
  constructor(@InjectDatabase() private readonly db: PostgresJsDatabase<typeof schema>) {}

  async upsert(data: UserCreatedEvent & { updatedAt?: Date }) {
    const results = await this.db
      .insert(users)
      .values({
        id: data.id,
        email: data.email,
        phoneNumber: data.phoneNumber,
        name: data.name || data.email.split('@')[0] || 'Anonymous',
        tenantId: data.tenantId,
        role: data.role,
        passwordHash: PASSWORD_HASH_PLACEHOLDER,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.id,
        set: {
          email: data.email,
          phoneNumber: data.phoneNumber,
          name: data.name || data.email.split('@')[0] || 'Anonymous',
          role: data.role,
          updatedAt: new Date(),
        },
      })
      .returning()

    return results[0]
  }

  async findById(id: string) {
    const [user] = await this.db.select().from(users).where(eq(users.id, id))
    return user || null
  }
}
