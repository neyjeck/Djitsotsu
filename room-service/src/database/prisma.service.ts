import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
import { Pool } from 'pg'

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly pool: Pool

  constructor(configService: ConfigService) {
    const databaseUrl = configService.get<string>('DATABASE_URL')?.trim()

    if (!databaseUrl) {
      throw new Error(
        'Missing required environment variable: DATABASE_URL. Configure it in .env or the process environment.',
      )
    }

    const pool = new Pool({ connectionString: databaseUrl })
    const adapter = new PrismaPg(pool)
    super({ adapter })
    this.pool = pool
  }

  async onModuleInit() {
    await this.$connect()
  }

  async onModuleDestroy() {
    await this.$disconnect()
    await this.pool.end()
  }
}
