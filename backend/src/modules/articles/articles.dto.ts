import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArticleStatus, FileKind } from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class AuthorInputDto {
  @IsInt() order: number;
  @IsString() firstName: string;
  @IsString() lastName: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() affiliation?: string;
  @IsOptional() @IsString() orcid?: string;
  @IsBoolean() isCorresponding: boolean;
}

export class SaveArticleDraftDto {
  @ApiProperty() @IsString() title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() titleFa?: string;
  @ApiProperty() @IsString() abstract: string;
  @ApiPropertyOptional() @IsOptional() @IsString() abstractFa?: string;
  @ApiProperty() @IsString() articleType: string;
  @ApiPropertyOptional() @IsOptional() @IsString() categoryId?: string;
  @ApiPropertyOptional() @IsOptional() @IsArray() researchFields?: string[];
  @ApiPropertyOptional() @IsOptional() @IsArray() keywords?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() conflictOfInterest?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() fundingInfo?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() ethicalStatement?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() coverLetter?: string;
  @ApiPropertyOptional({ type: [AuthorInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AuthorInputDto)
  authors?: AuthorInputDto[];
}

export class TransitionStatusDto {
  @ApiProperty({ enum: ArticleStatus })
  @IsEnum(ArticleStatus)
  toStatus: ArticleStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}

export class AssignEditorDto {
  @ApiProperty()
  @IsString()
  editorId: string;
}

export class SubmitRevisionDto {
  @ApiProperty() @IsString() title: string;
  @ApiProperty() @IsString() abstract: string;
  @ApiProperty() @IsString() changeSummary: string;
  @ApiProperty() @IsString() responseText: string;
}

export class UploadArticleFileDto {
  @ApiProperty({ enum: FileKind })
  @IsEnum(FileKind)
  kind: FileKind;
}
