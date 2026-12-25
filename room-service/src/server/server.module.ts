import { Module } from '@nestjs/common'
import { PrismaService } from '../database/prisma.service'
import { ServerController } from './server.controller'
import { ServerService } from './server.service'

@Module({
  providers: [PrismaService, ServerService],
  controllers: [ServerController],
})
export class ServerModule {}
