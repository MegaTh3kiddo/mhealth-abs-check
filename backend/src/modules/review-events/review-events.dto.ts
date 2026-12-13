import { AiPrecedence, AiRevealPolicy } from '@prisma/client';
import { IsArray, IsBoolean, IsEnum, IsInt, IsOptional, IsString } from 'class-validator';

export class CreateReviewEventDto {
  @IsString() name: string;
  @IsOptional() @IsString() nameFa?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsEnum(AiPrecedence) aiPrecedence?: AiPrecedence;
}

export class CreateReviewStageDto {
  @IsInt() order: number;
  @IsString() name: string;
  @IsOptional() @IsString() nameFa?: string;
  @IsOptional() @IsString() targetRoleCode?: string;
  @IsOptional() @IsBoolean() showAuthorIdentity?: boolean;
  @IsOptional() @IsEnum(AiRevealPolicy) aiRevealPolicy?: AiRevealPolicy;
  @IsOptional() @IsArray() visibleFields?: string[];
  @IsOptional() @IsBoolean() requirePreCheck?: boolean;
}

export class AssignStageDto {
  @IsArray() articleIds: string[];
  @IsArray() assigneeIds: string[];
}

export class CompleteStageAssignmentDto {
  @IsOptional() @IsString() translatedTitleFa?: string;
  @IsOptional() @IsString() translatedAbstractFa?: string;
  @IsString() notes: string;
}
