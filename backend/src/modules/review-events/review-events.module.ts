import { Module } from '@nestjs/common';
import { ReviewEventsController } from './review-events.controller';
import { ReviewEventsService } from './review-events.service';

@Module({
  controllers: [ReviewEventsController],
  providers: [ReviewEventsService],
  exports: [ReviewEventsService],
})
export class ReviewEventsModule {}
