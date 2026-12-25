import { Controller } from '@nestjs/common'
import { GrpcMethod } from '@nestjs/microservices'
import { ServerService } from './server.service'
import type { CreateServerInput, CreateServerResult } from './server.service'

@Controller()
export class ServerController {
  constructor(private readonly serverService: ServerService) {}

  @GrpcMethod('CoreService', 'CreateServer')
  createServer(data: CreateServerInput): Promise<CreateServerResult> {
    return this.serverService.createServer(data)
  }
}
