import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { LoggerModule } from 'nestjs-pino'
import pino from 'pino'
import { MailerModule } from '@nestjs-modules/mailer'
import { DatabaseModule } from './database/database.module'
import { NotificationsModule } from './notifications/notifications.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    NotificationsModule,
    LoggerModule.forRootAsync({
      useFactory: async () => {
        const isDev = process.env.NODE_ENV !== 'production'
        const baseOptions = {
          customProps: () => ({ context: 'HTTP' }),
          serializers: {
            req: (req: { method: string; url: string; raw: { body: unknown } }) => ({
              method: req.method,
              url: req.url,
              body: isDev ? req.raw.body : undefined,
            }),
            res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
          },
        }
        if (!isDev) {
          return { pinoHttp: baseOptions }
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
        return { pinoHttp: [baseOptions, streams] }
      },
    }),
    MailerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        transport: {
          host: config.get<string>('SMTP_HOST', 'localhost'),
          port: config.get<number>('SMTP_PORT', 1025),
          // In production, TLS should be enabled via SMTP_SECURE=true
          ignoreTLS: config.get<string>('NODE_ENV') !== 'production',
          secure: config.get<string>('SMTP_SECURE', 'false') === 'true',
          ...(config.get<string>('SMTP_USER')
            ? {
                auth: {
                  user: config.get<string>('SMTP_USER'),
                  pass: config.get<string>('SMTP_PASS'),
                },
              }
            : {}),
        },
        defaults: {
          from: '"PointFlow" <no-reply@pointflow.pl>',
        },
      }),
    }),
  ],
})
export class AppModule {}
