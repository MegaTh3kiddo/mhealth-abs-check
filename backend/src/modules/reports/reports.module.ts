import { Module } from '@nestjs/common';
import { PublicResultsController, ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  controllers: [ReportsController, PublicResultsController],
  providers: [ReportsService],
})
export class ReportsModule {}
