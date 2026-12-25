import { ConfigService } from '@nestjs/config'
import { PrismaService } from './prisma.service'

describe('PrismaService', () => {
  it('fails fast with a clear error when DATABASE_URL is missing', () => {
    const configService = {
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as ConfigService

    expect(() => new PrismaService(configService)).toThrow(
      'Missing required environment variable: DATABASE_URL',
    )
  })

  it('fails fast when DATABASE_URL is blank', () => {
    const configService = {
      get: jest.fn().mockReturnValue('   '),
    } as unknown as ConfigService

    expect(() => new PrismaService(configService)).toThrow(
      'Missing required environment variable: DATABASE_URL',
    )
  })
})
