import { AiPrecedence } from '@prisma/client';
import { IsArray, IsBoolean, IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateAiConfigDto {
  @IsOptional() @IsString() endpoint?: string;
  @IsOptional() @IsString() model?: string;
  @IsOptional() @IsString() apiKey?: string;
  @IsOptional() @IsNumber() temperature?: number;
  @IsOptional() @IsEnum(AiPrecedence) precedence?: AiPrecedence;
  @IsOptional() @IsString() customSystemPrompt?: string;
  @IsOptional() @IsBoolean() isEnabled?: boolean;
}

export class RunAiEvaluationDto {
  @IsOptional() @IsString() studyTypeKey?: string;
}

export class BatchAiEvaluationDto {
  @IsArray() articleIds: string[];
  @IsOptional() @IsString() studyTypeKey?: string;
}
