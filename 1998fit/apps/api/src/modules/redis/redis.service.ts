import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { ENV, type AppEnv } from '../../config/env';

@Injectable()
export class RedisService implements OnModuleDestroy {
  readonly client: Redis;
  constructor(@Inject(ENV) env: AppEnv) {
    this.client = new Redis(env.REDIS_URL, { lazyConnect: false, maxRetriesPerRequest: 2 });
  }

  /** Fixed-window counter. Returns the count after increment. */
  async hit(key: string, windowSec: number): Promise<number> {
    const res = await this.client.multi().incr(key).expire(key, windowSec, 'NX').exec();
    return Number(res?.[0]?.[1] ?? 0);
  }

  async isSet(key: string): Promise<boolean> {
    return (await this.client.exists(key)) === 1;
  }

  async setFlag(key: string, ttlSec: number): Promise<void> {
    await this.client.set(key, '1', 'EX', ttlSec);
  }

  async onModuleDestroy() {
    this.client.disconnect();
  }
}
