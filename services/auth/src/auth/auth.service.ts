import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common'
import { AuthRepository } from './auth.repository'
import { ClientKafka } from '@nestjs/microservices'
import {
  type AssignableStaffRole,
  ASSIGNABLE_STAFF_ROLES,
  type CreateUserDto,
  KAFKA_TOPICS,
  LoginDto,
  LoginResponseDto,
  UserRole,
} from '@pointflow/contracts'
import { hashPassword, verifyPasswordHash } from '@pointflow/utils'
import type { User } from '@pointflow/types'
import { JwtService } from '@nestjs/jwt'
import { TokenRepository } from '../token/token.repository'

type SessionPayload = {
  sub: string
  role: string
  tenantId: string
}

type RefreshTokenPayload = {
  sub: string
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)

  constructor(
    private readonly authRepository: AuthRepository,
    @Inject('KAFKA_SERVICE') private readonly kafkaClient: ClientKafka,
    private readonly tokenRepository: TokenRepository,
    private readonly jwtService: JwtService,
    @Inject('AUTH_REFRESH_SECRET') private readonly refreshTokenSecret: string,
    @Inject('AUTH_REFRESH_TOKEN_TTL_SECONDS') private readonly refreshTokenTtlSeconds: number,
  ) {}

  async onModuleInit() {
    await this.kafkaClient.connect()
  }

  async register(data: CreateUserDto): Promise<Omit<User, 'passwordHash'>> {
    const existing = await this.authRepository.findByEmail({
      email: data.email,
      tenantId: data.tenantId,
    })

    if (existing) {
      throw new ConflictException('User with this email already exists in this tenant')
    }

    const hash = await hashPassword(data.password)

    const assignedRole = this.resolveStaffRole(data.role)

    const registeredUser = await this.authRepository.register({
      ...data,
      passwordHash: hash,
      role: assignedRole,
    })

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash, ...userWithoutPassword } = registeredUser

    this.kafkaClient.emit(KAFKA_TOPICS.USER_CREATED, userWithoutPassword)

    return userWithoutPassword
  }

  async findByEmail({
    email,
    tenantId,
  }: {
    email: string
    tenantId: string
  }): Promise<User | null> {
    return this.authRepository.findByEmail({ email, tenantId })
  }

  async login(data: LoginDto): Promise<LoginResponseDto> {
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.identifier)
    let identifier: string

    if (isEmail) {
      identifier = data.identifier
    } else {
      // Sanitise phone: extract digits only, enforce exactly 9 digits
      const digits = data.identifier.replace(/\D/g, '')
      if (digits.length < 9) throw new UnauthorizedException('Invalid credentials')
      identifier = digits.slice(-9)
    }

    const user = await this.authRepository.findByIdentifier({
      identifier,
      tenantId: data.tenantId,
    })

    if (!user) {
      this.logger.warn(
        { event: 'LOGIN_FAILED', reason: 'user_not_found', tenantId: data.tenantId },
        'Login failed: user not found',
      )
      throw new UnauthorizedException('Invalid credentials')
    }

    const isPasswordValid = await verifyPasswordHash(user.passwordHash, data.password)

    if (!isPasswordValid) {
      this.logger.warn(
        {
          event: 'LOGIN_FAILED',
          reason: 'invalid_password',
          userId: user.id,
          tenantId: data.tenantId,
        },
        'Login failed: invalid password',
      )
      throw new UnauthorizedException('Invalid credentials')
    }

    this.logger.log(
      { event: 'LOGIN_SUCCESS', userId: user.id, tenantId: data.tenantId },
      'Login successful',
    )
    return await this.createSession(user)
  }

  async refresh(refreshToken: string): Promise<LoginResponseDto> {
    const payload = this.verifyRefreshToken(refreshToken)
    const user = await this.authRepository.findById(payload.sub)

    if (!user) {
      throw new UnauthorizedException('Invalid refresh token - user not found')
    }

    const wasValid = await this.tokenRepository.getAndDelete(user.id, refreshToken)

    if (!wasValid) {
      this.logger.warn(
        { event: 'TOKEN_REFRESH_FAILED', reason: 'revoked', userId: user.id },
        'Refresh token revoked',
      )
      throw new UnauthorizedException('Refresh token has been revoked')
    }

    this.logger.log({ event: 'TOKEN_REFRESH', userId: user.id }, 'Token refreshed')
    return await this.createSession(user)
  }

  async logout(refreshToken: string): Promise<void> {
    try {
      const payload = this.verifyRefreshToken(refreshToken)
      await this.tokenRepository.delete(payload.sub, refreshToken)
      this.logger.log({ event: 'LOGOUT', userId: payload.sub }, 'User logged out')
    } catch {
      // Invalid/expired token — logout is best-effort, silently discard
    }
  }

  private async createSession(user: User): Promise<LoginResponseDto> {
    const payload = this.createSessionPayload(user)
    // Refresh token carries only `sub` — minimise exposure if the token is leaked
    const refreshToken = this.jwtService.sign({ sub: user.id } satisfies RefreshTokenPayload, {
      secret: this.refreshTokenSecret,
      expiresIn: this.refreshTokenTtlSeconds,
    })

    await this.tokenRepository.storeRefreshToken(user.id, refreshToken, this.refreshTokenTtlSeconds)

    return {
      accessToken: this.jwtService.sign(payload),
      refreshToken,
      user: this.toLoginUser(user),
    }
  }

  private createSessionPayload(user: User): SessionPayload {
    return {
      sub: user.id,
      role: user.role,
      tenantId: user.tenantId,
    }
  }

  private toLoginUser(user: User): LoginResponseDto['user'] {
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name || '',
      tenantId: user.tenantId,
    }
  }

  private resolveStaffRole(role: AssignableStaffRole | undefined): UserRole {
    if (!role) return UserRole.RECEPTIONIST
    if (!(ASSIGNABLE_STAFF_ROLES as readonly UserRole[]).includes(role)) {
      throw new BadRequestException(`Role '${role}' cannot be assigned via registration`)
    }
    return role
  }

  private verifyRefreshToken(refreshToken: string): RefreshTokenPayload {
    try {
      return this.jwtService.verify<RefreshTokenPayload>(refreshToken, {
        secret: this.refreshTokenSecret,
      })
    } catch {
      this.logger.debug('Refresh token verification failed')
      throw new UnauthorizedException('Invalid refresh token')
    }
  }
}
