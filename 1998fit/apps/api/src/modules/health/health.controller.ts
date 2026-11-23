import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth';
import { SystemPrisma } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

@ApiTags('health')
@Controller('health')
@Public()
export class HealthController {
  constructor(
    private readonly db: SystemPrisma,
    private readonly redis: RedisService,
  ) {}

  @Get()
  async health() {
    const [db, redis] = await Promise.all([
      this.db.$queryRaw`SELECT 1`.then(() => 'ok').catch(() => 'down'),
      this.redis.client.ping().then(() => 'ok').catch(() => 'down'),
    ]);
    return { status: db === 'ok' && redis === 'ok' ? 'ok' : 'degraded', db, redis };
  }
}
