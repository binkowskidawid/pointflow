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
import type { User, RequestMetadata } from '@pointflow/types'
import { SessionRepository } from '../session/session.repository'
import { InjectDatabase } from '../database/database.decorator'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import type * as schema from '@pointflow/drizzle-schemas'
import { authEvents } from '@pointflow/drizzle-schemas'
import { AuthEventType } from '@pointflow/contracts'
import type { AuthEvent } from '@pointflow/types'

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)

  constructor(
    private readonly authRepository: AuthRepository,
    @Inject('KAFKA_SERVICE') private readonly kafkaClient: ClientKafka,
    private readonly sessionRepository: SessionRepository,
    @InjectDatabase() private readonly db: PostgresJsDatabase<typeof schema>,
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

  async login(data: LoginDto, metadata?: RequestMetadata): Promise<LoginResponseDto> {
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
      await this.writeAuditEvent({
        userId: user.id,
        tenantId: user.tenantId,
        eventType: AuthEventType.LOGIN_FAILED,
        ...metadata,
      })
      throw new UnauthorizedException('Invalid credentials')
    }

    this.logger.log(
      { event: AuthEventType.LOGIN_SUCCESS, userId: user.id, tenantId: data.tenantId },
      'Login successful',
    )
    return await this.createSession(user, metadata)
  }

  async logout(sessionId: string, metadata?: RequestMetadata): Promise<void> {
    const session = await this.sessionRepository.getSession(sessionId)
    await this.sessionRepository.deleteSession(sessionId, session?.userId)
    if (session) {
      this.logger.log({ event: AuthEventType.LOGOUT, userId: session.userId }, 'User logged out')
      await this.writeAuditEvent({
        userId: session.userId,
        tenantId: session.tenantId,
        eventType: AuthEventType.LOGOUT,
        sessionId,
        ...metadata,
      })
    }
  }

  async getCsrfToken(sessionId: string): Promise<{ csrfToken: string } | null> {
    const session = await this.sessionRepository.getSession(sessionId)
    if (!session) return null
    return { csrfToken: session.csrfToken }
  }

  private async createSession(user: User, metadata?: RequestMetadata): Promise<LoginResponseDto> {
    const { sessionId, csrfToken } = await this.sessionRepository.createSession({
      userId: user.id,
      role: user.role,
      tenantId: user.tenantId,
    })
    await this.writeAuditEvent({
      userId: user.id,
      tenantId: user.tenantId,
      eventType: AuthEventType.LOGIN_SUCCESS,
      sessionId,
      ...metadata,
    })
    return {
      sessionId,
      csrfToken,
      user: this.toLoginUser(user),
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

  private async writeAuditEvent(data: Omit<AuthEvent, 'id' | 'createdAt'>): Promise<void> {
    try {
      await this.db.insert(authEvents).values(data)
    } catch (err) {
      this.logger.error({ event: 'AUDIT_LOG_ERROR', err }, 'Failed to write audit event')
    }
  }
}
