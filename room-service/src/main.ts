import 'dotenv/config'
import { Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { NestFactory } from '@nestjs/core'
import { MicroserviceOptions, Transport } from '@nestjs/microservices'
import { join } from 'path'
import { CORE_PACKAGE_NAME } from '@contracts/core/core.generated'
import { AppModule } from './app.module'

const DEFAULT_ROOM_GRPC_URL = '0.0.0.0:50052'

async function bootstrap() {
  const logger = new Logger('Bootstrap')
  const configService = new ConfigService()
  const grpcUrl =
    configService.get<string>('ROOM_GRPC_URL')?.trim() || DEFAULT_ROOM_GRPC_URL

  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.GRPC,
      options: {
        package: CORE_PACKAGE_NAME,
        protoPath: join(process.cwd(), '../contracts/proto/core/core.proto'),
        url: grpcUrl,
      },
    },
  )

  await app.listen()
  logger.log(`Core Microservice is listening on ${grpcUrl}`)
}

bootstrap().catch((error: unknown) => {
  const logger = new Logger('Bootstrap')
  logger.error(
    'Failed to start Core Microservice',
    error instanceof Error ? error.stack : String(error),
  )
  process.exit(1)
})
