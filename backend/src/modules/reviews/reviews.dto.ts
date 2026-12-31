import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DecisionType, QuestionType, ReviewRecommendation } from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateReviewQuestionDto {
  @IsInt() order: number;
  @IsString() label: string;
  @IsOptional() @IsString() labelFa?: string;
  @IsEnum(QuestionType) type: QuestionType;
  @IsOptional() @IsArray() options?: string[];
  @IsOptional() @IsNumber() weight?: number;
  @IsOptional() @IsBoolean() isRequired?: boolean;
}

export class CreateReviewFormDto {
  @ApiProperty() @IsString() name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() nameFa?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() scaleMax?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isDefault?: boolean;
  @ApiProperty({ type: [CreateReviewQuestionDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateReviewQuestionDto)
  questions: CreateReviewQuestionDto[];
}

export class InviteReviewerDto {
  @ApiProperty() @IsString() reviewerId: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dueDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() assignmentRole?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() canSeeAiResults?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() canSeePriorHumanReviews?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() assignmentNote?: string;
}

export class RespondInvitationDto {
  @ApiProperty() @IsBoolean() accept: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() declineNote?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isOutOfScope?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsIn(['MEDICAL', 'ENGINEERING']) preferredChecklistDomain?: 'MEDICAL' | 'ENGINEERING';
}

export class DeclareCoiDto {
  @ApiProperty() @IsBoolean() declared: boolean;
  @ApiProperty() @IsString() reason: string;
}

export class ReviewAnswerInputDto {
  @IsString() questionId: string;
  @IsOptional() @IsString() textValue?: string;
  @IsOptional() @IsNumber() numericValue?: number;
  @IsOptional() @IsBoolean() isNotApplicable?: boolean;
  @IsOptional() @IsBoolean() isNa?: boolean;
}

export class SaveReviewDraftDto {
  @ApiProperty() @IsString() formId: string;
  @ApiPropertyOptional() @IsOptional() @IsString() recommendation?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isInScope?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() outOfScopeReason?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() commentsForAuthor?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() confidentialComments?: string;
  @ApiProperty() @IsArray() answers: ReviewAnswerInputDto[];
}

export class BulkInviteReviewersDto {
  @ApiProperty() @IsArray() @IsString({ each: true }) articleIds: string[];
  @ApiProperty() @IsArray() @IsString({ each: true }) reviewerIds: string[];
  @ApiPropertyOptional() @IsOptional() @IsDateString() dueDate?: string;
}

export class BulkDecisionDto {
  @ApiProperty() @IsArray() @IsString({ each: true }) articleIds: string[];
  @ApiProperty({ enum: DecisionType }) @IsEnum(DecisionType) decision: DecisionType;
  @ApiProperty() @IsString() rationale: string;
}

export class SubmitReviewDto {
  @ApiProperty() @IsString() formId: string;
  @ApiProperty({ enum: ReviewRecommendation }) @IsEnum(ReviewRecommendation) recommendation: ReviewRecommendation;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isInScope?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() outOfScopeReason?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() commentsForAuthor?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() confidentialComments?: string;
  @ApiProperty({ type: [ReviewAnswerInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReviewAnswerInputDto)
  answers: ReviewAnswerInputDto[];
}

export class EditorialDecisionDto {
  @ApiProperty({ enum: DecisionType }) @IsEnum(DecisionType) decision: DecisionType;
  @ApiProperty() @IsString() rationale: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() revisionDueDate?: string;
}

export class AutoAssignRandomDto {
  @ApiPropertyOptional() @IsOptional() @IsArray() @IsString({ each: true }) articleIds?: string[];
  @ApiProperty() @IsArray() @IsString({ each: true }) reviewerIds: string[];
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @IsInt() @Min(1) @Max(5) reviewersPerArticle?: number;
  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() onlyUnassigned?: boolean;
  @ApiPropertyOptional({ default: false }) @IsOptional() @IsBoolean() matchDomain?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dueDate?: string;
}

export class PairSecondReviewerDto {
  @ApiPropertyOptional() @IsOptional() @IsArray() @IsString({ each: true }) articleIds?: string[];
  @ApiProperty() @IsArray() @IsString({ each: true }) reviewerIds: string[];
  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() onlyCompletedOne?: boolean;
  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() matchDomain?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dueDate?: string;
}

export class SendTieBreakerDto {
  @ApiProperty() @IsArray() @IsString({ each: true }) articleIds: string[];
  @ApiProperty() @IsArray() @IsString({ each: true }) reviewerIds: string[];
  @ApiPropertyOptional({ default: false }) @IsOptional() @IsBoolean() randomFromPool?: boolean;
  @ApiPropertyOptional({ default: 'THIRD_REVIEWER' }) @IsOptional() @IsString() assignmentRole?: string;
  @ApiPropertyOptional({ default: false }) @IsOptional() @IsBoolean() canSeeAiResults?: boolean;
  @ApiPropertyOptional({ default: false }) @IsOptional() @IsBoolean() canSeePriorHumanReviews?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dueDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() note?: string;
}
