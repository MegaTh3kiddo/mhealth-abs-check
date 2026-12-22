import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from './prisma/prisma.service';
import { QueueService } from './queue/queue.service';
import { ClamavService } from './storage/clamav.service';
import { StorageService } from './storage/storage.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
    private readonly storage: StorageService,
    private readonly clamav: ClamavService,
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

    const [redis, minio, clamav] = await Promise.all([
      this.queue.checkHealth(),
      this.storage.checkHealth(),
      this.clamav.checkHealth(),
    ]);

    const isProd = process.env.NODE_ENV === 'production';
    const sanitize = (svc: { ok: boolean; error?: string }) =>
      isProd ? { ok: svc.ok } : svc;

    return {
      status: dbOk && redis.ok && minio.ok && clamav.ok ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      services: {
        postgres: sanitize({ ok: dbOk, error: dbError }),
        redis: sanitize(redis),
        minio: sanitize(minio),
        clamav: sanitize(clamav),
      },
    };
  }
}
