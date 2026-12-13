import { Module } from '@nestjs/common';
import { AiAssistantController, AuditController } from './audit.controller';

@Module({
  controllers: [AiAssistantController, AuditController],
})
export class AuditModule {}
