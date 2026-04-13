import { Inject, Injectable, Logger } from '@nestjs/common'
import { randomBytes } from 'crypto'
import Redis from 'ioredis'
import type { SessionData } from '@pointflow/types'

const SESSION_TTL_SECONDS = 60 * 60
const MAX_SESSIONS_PER_USER = 5

@Injectable()
export class SessionRepository {
  private readonly logger = new Logger(SessionRepository.name)

  constructor(@Inject('REDIS_CLIENT') private readonly redis: Redis) {}

  async createSession(
    data: Omit<SessionData, 'csrfToken' | 'createdAt' | 'csrfRotatedAt'>,
  ): Promise<{
    sessionId: string
    csrfToken: string
  }> {
    const sessionId = randomBytes(32).toString('hex')
    const csrfToken = randomBytes(32).toString('hex')
    const now = Date.now()
    const sessionData: SessionData = { ...data, csrfToken, createdAt: now, csrfRotatedAt: now }

    const pipeline = this.redis.pipeline()
    pipeline.set(this.buildKey(sessionId), JSON.stringify(sessionData), 'EX', SESSION_TTL_SECONDS)
    pipeline.zadd(this.buildUserSessionsKey(data.userId), Date.now(), sessionId)
    pipeline.expire(this.buildUserSessionsKey(data.userId), SESSION_TTL_SECONDS)
    await pipeline.exec()

    await this.enforceSessionLimit(data.userId)

    return { sessionId, csrfToken }
  }

  async getSession(sessionId: string): Promise<SessionData | null> {
    const raw = await this.redis.get(this.buildKey(sessionId))
    if (!raw) return null
    return JSON.parse(raw) as SessionData
  }

  async deleteSession(sessionId: string, userId?: string): Promise<void> {
    const pipeline = this.redis.pipeline()
    pipeline.del(this.buildKey(sessionId))
    if (userId) {
      pipeline.zrem(this.buildUserSessionsKey(userId), sessionId)
    }
    await pipeline.exec()
  }

  async rotateCsrfToken(sessionId: string): Promise<{ csrfToken: string } | null> {
    const raw = await this.redis.get(this.buildKey(sessionId))
    if (!raw) return null
    const csrfToken = randomBytes(32).toString('hex')
    const updated: SessionData = {
      ...(JSON.parse(raw) as SessionData),
      csrfToken,
      csrfRotatedAt: Date.now(),
    }
    await this.redis.set(this.buildKey(sessionId), JSON.stringify(updated), 'KEEPTTL')
    return { csrfToken }
  }

  private async enforceSessionLimit(userId: string): Promise<void> {
    const key = this.buildUserSessionsKey(userId)

    const cutoff = Date.now() - SESSION_TTL_SECONDS * 1000
    await this.redis.zremrangebyscore(key, 0, cutoff)

    const count = await this.redis.zcard(key)
    if (count <= MAX_SESSIONS_PER_USER) return

    const excess = count - MAX_SESSIONS_PER_USER
    const oldestSessionIds = await this.redis.zrange(key, 0, excess - 1)

    if (oldestSessionIds.length > 0) {
      const pipeline = this.redis.pipeline()
      for (const sid of oldestSessionIds) {
        pipeline.del(this.buildKey(sid))
      }
      pipeline.zremrangebyrank(key, 0, excess - 1)
      await pipeline.exec()

      this.logger.log(
        { userId, revoked: oldestSessionIds.length },
        'Revoked oldest sessions due to session limit',
      )
    }
  }

  private buildKey(sessionId: string): string {
    return `session:${sessionId}`
  }

  private buildUserSessionsKey(userId: string): string {
    return `user_sessions:${userId}`
  }
}
