import { Inject, Injectable } from '@nestjs/common'
import { ClientProxy } from '@nestjs/microservices'
import { AUTH_MESSAGES, CreateUserDto, LoginDto, LoginResponseDto } from '@pointflow/contracts'
import { User, RequestMetadata } from '@pointflow/types'
import { Observable } from 'rxjs'

@Injectable()
export class AuthService {
  constructor(@Inject('AUTH_SERVICE') private client: ClientProxy) {}

  register(dto: CreateUserDto): Observable<User> {
    return this.client.send(AUTH_MESSAGES.USER.CREATE, dto)
  }

  findByEmail({ email, tenantId }: { email: string; tenantId: string }): Observable<User | null> {
    return this.client.send(AUTH_MESSAGES.USER.FIND_BY_EMAIL, { email, tenantId })
  }

  login(dto: LoginDto, metadata?: RequestMetadata): Observable<LoginResponseDto> {
    return this.client.send(AUTH_MESSAGES.USER.LOGIN, { ...dto, metadata })
  }

  logout(sessionId: string, metadata?: RequestMetadata): Observable<void> {
    return this.client.send(AUTH_MESSAGES.SESSION.DELETE, { sessionId, metadata })
  }

  getCsrf(sessionId: string): Observable<{ csrfToken: string } | null> {
    return this.client.send(AUTH_MESSAGES.SESSION.GET_CSRF, { sessionId })
  }

  pingAuth(): Observable<string> {
    return this.client.send(AUTH_MESSAGES.INTERNAL.PING, { message: 'Hello from Gateway!' })
  }
}
