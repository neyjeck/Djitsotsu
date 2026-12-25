import { Module } from '@nestjs/common';
import { ServerService } from './server.service';
import { ServerController } from './server.controller';
import { PrismaService } from '../database/prisma.service';

@Module({
  providers: [PrismaService , ServerService],
  controllers: [ServerController]
})
export class ServerModule {}
