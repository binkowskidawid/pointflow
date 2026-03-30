import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { getRequiredEnv } from '@pointflow/utils'

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getRequiredEnv('JWT_SECRET', configService.get<string>('JWT_SECRET')),
      algorithms: ['HS256'],
      issuer: 'pointflow-auth',
      audience: 'pointflow-api',
    })
  }

  validate(payload: { sub: string; tenantId: string; role: string }) {
    if (!payload.sub || !payload.tenantId || !payload.role) {
      return null
    }

    return {
      id: payload.sub,
      tenantId: payload.tenantId,
      role: payload.role,
    }
  }
}
