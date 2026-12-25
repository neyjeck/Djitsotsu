import { status } from '@grpc/grpc-js'
import { RpcException } from '@nestjs/microservices'
import { Test, TestingModule } from '@nestjs/testing'
import { PrismaService } from '../database/prisma.service'
import { ServerService } from './server.service'

describe('ServerService', () => {
  let service: ServerService
  let createMock: jest.Mock

  beforeEach(async () => {
    createMock = jest.fn()

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServerService,
        {
          provide: PrismaService,
          useValue: {
            server: {
              create: createMock,
            },
          },
        },
      ],
    }).compile()

    service = module.get<ServerService>(ServerService)
  })

  it('creates a server with trimmed fields', async () => {
    createMock.mockResolvedValue({
      id: 'srv-123',
      name: 'Djitsotsu HQ',
      ownerId: 'user-1',
    })

    const result = await service.createServer({
      name: '  Djitsotsu HQ  ',
      ownerId: '  user-1  ',
    })

    expect(createMock).toHaveBeenCalledWith({
      data: {
        name: 'Djitsotsu HQ',
        ownerId: 'user-1',
      },
    })
    expect(result).toEqual({
      id: 'srv-123',
      name: 'Djitsotsu HQ',
    })
  })

  it('rejects an empty server name with INVALID_ARGUMENT', async () => {
    await expect(
      service.createServer({ name: '   ', ownerId: 'user-1' }),
    ).rejects.toThrow(RpcException)

    try {
      await service.createServer({ name: '   ', ownerId: 'user-1' })
    } catch (error) {
      expect((error as RpcException).getError()).toEqual({
        code: status.INVALID_ARGUMENT,
        message: 'Server name is required',
      })
    }

    expect(createMock).not.toHaveBeenCalled()
  })

  it('rejects a server name exceeding 100 characters with INVALID_ARGUMENT', async () => {
    const longName = 'a'.repeat(101)

    try {
      await service.createServer({ name: longName, ownerId: 'user-1' })
      fail('Expected RpcException to be thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(RpcException)
      expect((error as RpcException).getError()).toEqual({
        code: status.INVALID_ARGUMENT,
        message: 'Server name must not exceed 100 characters',
      })
    }

    expect(createMock).not.toHaveBeenCalled()
  })

  it('rejects a missing ownerId with INVALID_ARGUMENT', async () => {
    try {
      await service.createServer({ name: 'General', ownerId: ' ' })
      fail('Expected RpcException to be thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(RpcException)
      expect((error as RpcException).getError()).toEqual({
        code: status.INVALID_ARGUMENT,
        message: 'Server ownerId is required',
      })
    }

    expect(createMock).not.toHaveBeenCalled()
  })

  it('wraps unexpected database errors as INTERNAL RpcException', async () => {
    createMock.mockRejectedValue(new Error('connection refused'))

    try {
      await service.createServer({ name: 'General', ownerId: 'user-1' })
      fail('Expected RpcException to be thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(RpcException)
      expect((error as RpcException).getError()).toEqual({
        code: status.INTERNAL,
        message: 'Failed to create server',
      })
    }
  })
})
