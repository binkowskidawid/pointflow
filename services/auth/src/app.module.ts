import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { LoggerModule } from 'nestjs-pino'
import pino from 'pino'
import { AuthModule } from './auth/auth.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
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
    AuthModule,
  ],
})
export class AppModule {}
