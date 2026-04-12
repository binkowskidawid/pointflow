import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { LoggerModule } from 'nestjs-pino'
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler'
import { APP_GUARD } from '@nestjs/core'
import pino from 'pino'
import { LoyaltyModule } from './loyalty/loyalty.module'
import { AuthModule } from './auth/auth.module'

const SENSITIVE_FIELDS = [
  'password',
  'passwordHash',
  'token',
  'refreshToken',
  'csrfToken',
  'sessionId',
  'secret',
  'twoFactorSecret',
]

function redactBody(body: unknown): unknown {
  if (!body || typeof body !== 'object') return body
  const redacted: Record<string, unknown> = { ...(body as Record<string, unknown>) }
  for (const key of SENSITIVE_FIELDS) {
    if (key in redacted) redacted[key] = '[REDACTED]'
  }
  return redacted
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 100,
      },
    ]),
    LoggerModule.forRootAsync({
      useFactory: async () => {
        const isDev = process.env.NODE_ENV !== 'production'
        const baseOptions = {
          customProps: () => ({ context: 'HTTP' }),
          serializers: {
            req: (req: { method: string; url: string; raw: { body: unknown } }) => ({
              method: req.method,
              url: req.url,
              body: isDev ? redactBody(req.raw.body) : undefined,
            }),
            res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
          },
        }
        if (!isDev) {
          return { pinoHttp: baseOptions, forRoutes: ['*path'] }
        }

        const { createStream } = await (Function('return import("pino-seq")')() as Promise<{
          createStream: (config: { serverUrl: string }) => NodeJS.WritableStream
        }>)

        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const PinoPretty = require('pino-pretty') as (opts: {
          colorize: boolean
        }) => NodeJS.WritableStream
        const streams = pino.multistream([
          { stream: PinoPretty({ colorize: true }) },
          { stream: createStream({ serverUrl: process.env.SEQ_URL ?? 'http://localhost:5341' }) },
        ])
        return { pinoHttp: [baseOptions, streams], forRoutes: ['*path'] }
      },
    }),
    LoyaltyModule,
    AuthModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
