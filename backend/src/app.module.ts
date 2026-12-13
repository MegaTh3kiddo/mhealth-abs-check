import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module';
import { StorageModule } from './storage/storage.module';
import { QueueModule } from './queue/queue.module';
import { HtmlPdfModule } from './common/pdf/html-pdf.module';
import { AuthModule } from './modules/auth/auth.module';
import { RbacModule } from './modules/rbac/rbac.module';
import { UsersModule } from './modules/users/users.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { ArticlesModule } from './modules/articles/articles.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { ReportsModule } from './modules/reports/reports.module';
import { AuditModule } from './modules/audit/audit.module';
import { LegacyImportModule } from './modules/legacy-import/legacy-import.module';
import { RemindersModule } from './modules/reminders/reminders.module';
import { CertificatesModule } from './modules/certificates/certificates.module';
import { AiEvaluationModule } from './modules/ai-evaluation/ai-evaluation.module';
import { ReviewEventsModule } from './modules/review-events/review-events.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    PrismaModule,
    StorageModule,
    QueueModule,
    HtmlPdfModule,
    AuthModule,
    RbacModule,
    UsersModule,
    TenantsModule,
    ArticlesModule,
    ReviewsModule,
    NotificationsModule,
    ReportsModule,
    AuditModule,
    LegacyImportModule,
    RemindersModule,
    CertificatesModule,
    AiEvaluationModule,
    ReviewEventsModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
