import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from './prisma/prisma.service';
import { QueueService } from './queue/queue.service';
import { StorageService } from './storage/storage.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
    private readonly storage: StorageService,
  ) {}

  @Get()
  async check() {
    let dbOk = false;
    let dbError: string | undefined;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbOk = true;
    } catch (err) {
      dbError = (err as Error).message;
    }

    const [redis, minio] = await Promise.all([
      this.queue.checkHealth(),
      this.storage.checkHealth(),
    ]);

    return {
      status: dbOk && redis.ok && minio.ok ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      services: {
        postgres: { ok: dbOk, error: dbError },
        redis,
        minio,
      },
    };
  }
}
