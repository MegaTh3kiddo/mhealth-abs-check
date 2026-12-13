import { AiPrecedence, AiRevealPolicy, StageKind, StageTriggerCondition } from '@prisma/client';
import { IsArray, IsBoolean, IsEnum, IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class CreateReviewEventDto {
  @IsString() name: string;
  @IsOptional() @IsString() nameFa?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsEnum(AiPrecedence) aiPrecedence?: AiPrecedence;
  @IsOptional() @IsString() blindMode?: string;
  @IsOptional() @IsString() scoringAggregation?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(100) discrepancyThreshold?: number;
  @IsOptional() @IsString() templateKey?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class CreateReviewStageDto {
  @IsInt() order: number;
  @IsString() name: string;
  @IsOptional() @IsString() nameFa?: string;
  @IsOptional() @IsEnum(StageKind) stageKind?: StageKind;
  @IsOptional() @IsString() targetRoleCode?: string;
  @IsOptional() @IsEnum(StageTriggerCondition) triggerCondition?: StageTriggerCondition;
  @IsOptional() @IsNumber() @Min(0) @Max(100) discrepancyThreshold?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) borderlineMin?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) borderlineMax?: number;
  @IsOptional() @IsInt() @Min(1) @Max(10) minRequiredReviewers?: number;
  @IsOptional() @IsBoolean() showAuthorIdentity?: boolean;
  @IsOptional() @IsBoolean() blindBetweenReviewers?: boolean;
  @IsOptional() @IsBoolean() canSeePreviousStages?: boolean;
  @IsOptional() @IsBoolean() allowAiInStage?: boolean;
  @IsOptional() @IsEnum(AiRevealPolicy) aiRevealPolicy?: AiRevealPolicy;
  @IsOptional() @IsArray() visibleFields?: string[];
  @IsOptional() @IsBoolean() requirePreCheck?: boolean;
  @IsOptional() @IsInt() @Min(1) @Max(90) deadlineDays?: number;
}

export class AssignStageDto {
  @IsArray() articleIds: string[];
  @IsArray() assigneeIds: string[];
}

export class CompleteStageAssignmentDto {
  @IsOptional() @IsString() translatedTitleFa?: string;
  @IsOptional() @IsString() translatedAbstractFa?: string;
  @IsString() notes: string;
  @IsOptional() @IsNumber() @Min(0) @Max(100) humanScore?: number;
  @IsOptional() @IsString() recommendation?: string;
}

export class ApplyPresetDto {
  @IsString() templateKey: string;
  @IsOptional() @IsNumber() @Min(0) @Max(100) discrepancyThreshold?: number;
}
