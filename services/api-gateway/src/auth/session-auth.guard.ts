import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { timingSafeEqual, randomBytes } from 'crypto'
import { Inject } from '@nestjs/common'
import Redis from 'ioredis'
import { IS_PUBLIC_KEY } from './public.decorator'
import type { SessionData } from '@pointflow/types'
import { parseCookie, isValidSessionId } from '@pointflow/utils'

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (isPublic) return true

    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>
      user?: SessionData
    }>()

    const sessionId = parseCookie(request.headers['cookie'], SESSION_COOKIE_NAME)
    if (!sessionId) throw new UnauthorizedException('Missing session cookie')
    if (!isValidSessionId(sessionId)) throw new UnauthorizedException('Invalid session format')

    const sessionKey = `session:${sessionId}`
    const raw = await this.redis.get(sessionKey)
    if (!raw) throw new UnauthorizedException('Session expired or invalid')

    const session = JSON.parse(raw) as SessionData

    if (session.createdAt && Date.now() - session.createdAt > MAX_SESSION_AGE_MS) {
      await this.redis.del(sessionKey)
      throw new UnauthorizedException('Session expired')
    }

    const csrfHeader = request.headers['x-csrf-token']
    if (!csrfHeader) throw new UnauthorizedException('Missing CSRF token')

    const expected = Buffer.from(session.csrfToken)
    const provided = Buffer.from(csrfHeader)
    if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
      throw new UnauthorizedException('Invalid CSRF token')
    }

    // CSRF rotation — every hour; new token returned in X-CSRF-Token response header
    const response = context
      .switchToHttp()
      .getResponse<{ setHeader: (k: string, v: string) => void }>()
    let activeSession = session
    if (!session.csrfRotatedAt || Date.now() - session.csrfRotatedAt > CSRF_ROTATION_INTERVAL_MS) {
      const csrfToken = randomBytes(32).toString('hex')
      activeSession = { ...session, csrfToken, csrfRotatedAt: Date.now() }
      await this.redis.set(sessionKey, JSON.stringify(activeSession), 'KEEPTTL')
      response.setHeader('X-CSRF-Token', csrfToken)
    }

    // Sliding window — refresh TTL and update sorted set score atomically
    const slidingPipeline = this.redis.pipeline()
    slidingPipeline.expire(sessionKey, SESSION_TTL_SECONDS)
    slidingPipeline.zadd(`user_sessions:${session.userId}`, Date.now(), sessionId)
    await slidingPipeline.exec()

    request.user = activeSession
    return true
  }
}

export const SESSION_COOKIE_NAME = 'pointflow_session'
export const SESSION_COOKIE_PATH = '/api/v1'
export const SESSION_TTL_SECONDS = 60 * 60
export const MAX_SESSION_AGE_SECONDS = 7 * 24 * 60 * 60

const MAX_SESSION_AGE_MS = MAX_SESSION_AGE_SECONDS * 1_000
const CSRF_ROTATION_INTERVAL_MS = 60 * 60 * 1_000
