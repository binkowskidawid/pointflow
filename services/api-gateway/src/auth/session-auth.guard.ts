import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { timingSafeEqual } from 'crypto'
import { Inject } from '@nestjs/common'
import Redis from 'ioredis'
import { IS_PUBLIC_KEY } from './public.decorator'
import type { SessionData } from '@pointflow/types'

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

    const raw = await this.redis.get(`session:${sessionId}`)
    if (!raw) throw new UnauthorizedException('Session expired or invalid')

    const session = JSON.parse(raw) as SessionData

    const csrfHeader = request.headers['x-csrf-token']
    if (!csrfHeader) throw new UnauthorizedException('Missing CSRF token')

    // timingSafeEqual prevents timing attacks — both buffers must be same length
    const expected = Buffer.from(session.csrfToken)
    const provided = Buffer.from(csrfHeader)
    if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
      throw new UnauthorizedException('Invalid CSRF token')
    }

    request.user = session
    return true
  }
}

export const SESSION_COOKIE_NAME = 'pointflow_session'
export const SESSION_COOKIE_PATH = '/api/v1'
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60

function parseCookie(headerValue: string | undefined, cookieName: string): string | null {
  if (!headerValue) return null
  const match = headerValue
    .split(';')
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${cookieName}=`))
  if (!match) return null
  return decodeURIComponent(match.slice(cookieName.length + 1))
}
