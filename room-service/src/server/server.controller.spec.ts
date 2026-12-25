import { Test, TestingModule } from '@nestjs/testing'
import { ServerController } from './server.controller'
import { ServerService } from './server.service'

describe('ServerController', () => {
  let controller: ServerController
  let createServerMock: jest.Mock

  beforeEach(async () => {
    createServerMock = jest.fn()

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ServerController],
      providers: [
        {
          provide: ServerService,
          useValue: {
            createServer: createServerMock,
          },
        },
      ],
    }).compile()

    controller = module.get<ServerController>(ServerController)
  })

  it('delegates createServer to ServerService', async () => {
    const input = { name: 'General', ownerId: 'user-1' }
    const expected = { id: 'srv-1', name: 'General' }
    createServerMock.mockResolvedValue(expected)

    const result = await controller.createServer(input)

    expect(createServerMock).toHaveBeenCalledWith(input)
    expect(result).toEqual(expected)
  })
})
