import { status } from '@grpc/grpc-js'
import { Injectable, Logger } from '@nestjs/common'
import { RpcException } from '@nestjs/microservices'
import { PrismaService } from '../database/prisma.service'

const MAX_SERVER_NAME_LENGTH = 100

export interface CreateServerInput {
  name: string
  ownerId: string
}

export interface CreateServerResult {
  id: string
  name: string
}

@Injectable()
export class ServerService {
  private readonly logger = new Logger(ServerService.name)

  constructor(private readonly prisma: PrismaService) {}

  async createServer(data: CreateServerInput): Promise<CreateServerResult> {
    const name = typeof data?.name === 'string' ? data.name.trim() : ''
    const ownerId = typeof data?.ownerId === 'string' ? data.ownerId.trim() : ''

    if (!name) {
      throw new RpcException({
        code: status.INVALID_ARGUMENT,
        message: 'Server name is required',
      })
    }

    if (name.length > MAX_SERVER_NAME_LENGTH) {
      throw new RpcException({
        code: status.INVALID_ARGUMENT,
        message: `Server name must not exceed ${MAX_SERVER_NAME_LENGTH} characters`,
      })
    }

    if (!ownerId) {
      throw new RpcException({
        code: status.INVALID_ARGUMENT,
        message: 'Server ownerId is required',
      })
    }

    try {
      const server = await this.prisma.server.create({
        data: {
          name,
          ownerId,
        },
      })

      return {
        id: server.id,
        name: server.name,
      }
    } catch (error: unknown) {
      if (error instanceof RpcException) {
        throw error
      }

      this.logger.error(
        'Failed to create server',
        error instanceof Error ? error.stack : String(error),
      )

      throw new RpcException({
        code: status.INTERNAL,
        message: 'Failed to create server',
      })
    }
  }
}
