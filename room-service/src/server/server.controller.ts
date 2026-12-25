import { Controller } from '@nestjs/common'
import { GrpcMethod } from '@nestjs/microservices'
import {
  CORE_SERVICE_NAME,
  type CreateServerRequest,
  type ServerResponse,
} from '@contracts/core/core.generated'
import { ServerService } from './server.service'

@Controller()
export class ServerController {
  constructor(private readonly serverService: ServerService) {}

  @GrpcMethod(CORE_SERVICE_NAME, 'CreateServer')
  createServer(data: CreateServerRequest): Promise<ServerResponse> {
    return this.serverService.createServer(data)
  }
}
