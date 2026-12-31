import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { ArticleStatus, FileKind } from '@prisma/client';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import {
  AssignEditorDto,
  SaveArticleDraftDto,
  SubmitRevisionDto,
  TransitionStatusDto,
} from './articles.dto';
import { ArticlesService } from './articles.service';

@ApiTags('Articles')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, TenantGuard)
@Controller('articles')
export class ArticlesController {
  constructor(private readonly articles: ArticlesService) {}

  @Post()
  @RequirePermissions('article:create')
  createDraft(
    @TenantId() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: SaveArticleDraftDto,
  ) {
    return this.articles.createDraft(tenantId!, userId, dto);
  }

  @Patch(':id')
  @RequirePermissions('article:create')
  updateDraft(
    @TenantId() tenantId: string,
    @Param('id') id: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: SaveArticleDraftDto,
  ) {
    return this.articles.updateDraft(tenantId!, id, userId, dto);
  }

  @Post(':id/submit')
  @RequirePermissions('article:create')
  submitArticle(
    @TenantId() tenantId: string,
    @Param('id') id: string,
    @CurrentUser('userId') userId: string,
  ) {
    return this.articles.submitArticle(tenantId!, id, userId);
  }

  @Post(':id/transition')
  @RequirePermissions('article:technical_check')
  transitionStatus(
    @TenantId() tenantId: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: TransitionStatusDto,
  ) {
    return this.articles.transitionStatus(tenantId!, id, dto.toStatus, user, dto.note);
  }

  @Post(':id/assign-editor')
  @RequirePermissions('article:assign_editor')
  assignEditor(
    @TenantId() tenantId: string,
    @Param('id') id: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: AssignEditorDto,
  ) {
    return this.articles.assignEditor(tenantId!, id, dto.editorId, userId);
  }

  @Post(':id/revisions')
  @RequirePermissions('article:create')
  submitRevision(
    @TenantId() tenantId: string,
    @Param('id') id: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: SubmitRevisionDto,
  ) {
    return this.articles.submitRevision(tenantId!, id, userId, dto);
  }

  @Get()
  listArticles(
    @TenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('status') status?: ArticleStatus,
    @Query('categoryId') categoryId?: string,
    @Query('mineOnly') mineOnly?: string,
    @Query('outOfScope') outOfScope?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.articles.listArticles(tenantId!, user, {
      search,
      status,
      categoryId,
      mineOnly: mineOnly === 'true',
      outOfScope: outOfScope === 'true' ? true : outOfScope === 'false' ? false : undefined,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Get(':id')
  getArticleDetail(@TenantId() tenantId: string, @Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.articles.getArticleDetail(tenantId!, id, user);
  }

  @Post(':id/files')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 25 * 1024 * 1024 } }))
  uploadFile(
    @TenantId() tenantId: string,
    @Param('id') id: string,
    @CurrentUser('userId') userId: string,
    @Body('kind') kind: FileKind,
    @Body('title') title: string | undefined,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.articles.uploadFile(tenantId!, id, userId, kind || FileKind.ANONYMOUS_MANUSCRIPT, file, title);
  }

  @Get(':id/files/:fileId/download')
  getSignedFileUrl(
    @TenantId() tenantId: string,
    @Param('id') id: string,
    @Param('fileId') fileId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.articles.getSignedFileUrl(tenantId!, id, fileId, user);
  }

  @Post(':id/files/:fileId/rescan')
  @RequirePermissions('article:technical_check')
  rescanFile(
    @TenantId() tenantId: string,
    @Param('id') id: string,
    @Param('fileId') fileId: string,
  ) {
    return this.articles.rescanFile(tenantId!, id, fileId);
  }

  @Get(':id/files/:fileId/preview')
  async previewFile(
    @TenantId() tenantId: string,
    @Param('id') id: string,
    @Param('fileId') fileId: string,
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
  ) {
    const { stream, mimeType, originalName } = await this.articles.getFilePreviewStream(tenantId!, id, fileId, user);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(originalName)}"`);
    stream.pipe(res);
  }
}
