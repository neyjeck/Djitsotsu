import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { PrismaService } from '../database/prisma.service';

@Controller()
export class ServerController {
  constructor(private readonly prisma: PrismaService) {}

  @GrpcMethod('CoreService', 'CreateServer')
  async createServer(data: { name: string; ownerId: string }) {
    const server = await this.prisma.server.create({
      data: {
        name: data.name,
        ownerId: data.ownerId,
      },
    });
    return { id: server.id, name: server.name };
  }
}