import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common'
import { AuthService } from './auth.service'
import { firstValueFrom, Observable } from 'rxjs'
import { CreateUserDto, LoginDto, LoginResponseDto, UserRole } from '@pointflow/contracts'
import type { User, RequestMetadata } from '@pointflow/types'
import type { Request, Response } from 'express'
import { Public } from './public.decorator'
import { Roles } from './roles.decorator'
import { RolesGuard } from './roles.guard'
import {
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_PATH,
  MAX_SESSION_AGE_SECONDS,
} from './session-auth.guard'
import type { SessionData } from '@pointflow/types'
import { parseCookie } from '@pointflow/utils'

type RequestWithUser = Request & { user: SessionData }

function buildSessionCookieOptions(ttlSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: process.env.NODE_ENV === 'production',
    path: SESSION_COOKIE_PATH,
    maxAge: ttlSeconds * 1_000,
  }
}

function extractMetadata(request: Request): RequestMetadata {
  return {
    ipAddress: request.ip ?? null,
    userAgent: request.headers['user-agent'] ?? null,
  }
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(RolesGuard)
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.SYSTEM_ADMIN)
  async register(@Body() dto: CreateUserDto, @Req() req: RequestWithUser): Promise<User> {
    const callerRole = req.user.role as UserRole

    if (callerRole !== UserRole.SYSTEM_ADMIN && req.user.tenantId !== dto.tenantId) {
      throw new ForbiddenException('Cannot create staff in a different tenant')
    }

    if (callerRole === UserRole.MANAGER && dto.role === UserRole.OWNER) {
      throw new ForbiddenException('MANAGER cannot create an OWNER account')
    }

    return await firstValueFrom(this.authService.register(dto))
  }

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: LoginResponseDto['user']; csrfToken: string }> {
    const metadata = extractMetadata(request)
    const { csrfToken, sessionId, user } = await firstValueFrom(
      this.authService.login(dto, metadata),
    )
    response.cookie(
      SESSION_COOKIE_NAME,
      sessionId,
      buildSessionCookieOptions(MAX_SESSION_AGE_SECONDS),
    )
    return { user, csrfToken }
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: RequestWithUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const sessionId = parseCookie(request.headers.cookie, SESSION_COOKIE_NAME)
    const metadata = extractMetadata(request)

    if (sessionId) {
      await firstValueFrom(this.authService.logout(sessionId, metadata), {
        defaultValue: undefined,
      })
    }

    response.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'strict' as const,
      secure: process.env.NODE_ENV === 'production',
      path: SESSION_COOKIE_PATH,
    })
  }

  @Get('csrf')
  @Public()
  @HttpCode(HttpStatus.OK)
  async getCsrf(@Req() request: Request): Promise<{ csrfToken: string }> {
    if (!request.headers['x-requested-with']) {
      throw new UnauthorizedException('Missing X-Requested-With header')
    }

    const sessionId = parseCookie(request.headers.cookie, SESSION_COOKIE_NAME)
    if (!sessionId) throw new UnauthorizedException('No active session')

    const result = await firstValueFrom(this.authService.getCsrf(sessionId))
    if (!result) throw new UnauthorizedException('Session expired')

    return result
  }

  @Get('me')
  me(@Req() request: RequestWithUser): SessionData {
    return request.user
  }

  @Get('ping')
  @Public()
  pingAuthService(): Observable<string> {
    return this.authService.pingAuth()
  }
}
