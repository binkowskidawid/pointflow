import { Inject, Injectable } from '@nestjs/common'
import { randomBytes } from 'crypto'
import Redis from 'ioredis'

const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60

export type SessionData = {
  userId: string
  role: string
  tenantId: string
  csrfToken: string
}

@Injectable()
export class SessionRepository {
  constructor(@Inject('REDIS_CLIENT') private readonly redis: Redis) {}

  async createSession(data: Omit<SessionData, 'csrfToken'>): Promise<{
    sessionId: string
    csrfToken: string
  }> {
    const sessionId = randomBytes(32).toString('hex')
    const csrfToken = randomBytes(32).toString('hex')
    const sessionData: SessionData = { ...data, csrfToken }
    await this.redis.set(
      this.buildKey(sessionId),
      JSON.stringify(sessionData),
      'EX',
      SESSION_TTL_SECONDS,
    )
    return { sessionId, csrfToken }
  }

  async getSession(sessionId: string): Promise<SessionData | null> {
    const raw = await this.redis.get(this.buildKey(sessionId))
    if (!raw) return null
    return JSON.parse(raw) as SessionData
  }

  async deleteSession(sessionId: string): Promise<void> {
    await this.redis.del(this.buildKey(sessionId))
  }

  private buildKey(sessionId: string): string {
    return `session:${sessionId}`
  }
}
