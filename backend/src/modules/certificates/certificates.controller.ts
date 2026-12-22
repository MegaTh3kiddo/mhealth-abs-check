import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { CertificatesService } from './certificates.service';

class IssueCertificateDto {
  @IsString() userId: string;
  @IsOptional() @IsString() articleId?: string;
  @IsString() type: string;
  @IsString() title: string;
  @IsOptional() @IsString() titleFa?: string;
  @IsString() recipientName: string;
  @IsOptional() @IsString() recipientNameFa?: string;
  @IsString() signedByName: string;
  @IsString() signedByTitle: string;
}

@ApiTags('Certificates & Letters')
@Controller('certificates')
export class CertificatesController {
  constructor(
    private readonly certificates: CertificatesService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('verify/:certificateNumber')
  verifyPublic(@Param('certificateNumber') certificateNumber: string) {
    return this.certificates.verifyPublic(certificateNumber);
  }

  @Get()
  @UseGuards(JwtAuthGuard, PermissionsGuard, TenantGuard)
  @ApiBearerAuth()
  @RequirePermissions('article:decide')
  listCertificates(@TenantId() tenantId: string) {
    return this.prisma.certificate.findMany({
      where: { tenantId },
      orderBy: { issuedAt: 'desc' },
    });
  }

  @Post()
  @UseGuards(JwtAuthGuard, PermissionsGuard, TenantGuard)
  @ApiBearerAuth()
  @RequirePermissions('article:decide')
  issueCertificate(
    @TenantId() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: IssueCertificateDto,
  ) {
    return this.certificates.issueCertificate(tenantId!, userId, dto);
  }

  @Post(':id/revoke')
  @UseGuards(JwtAuthGuard, PermissionsGuard, TenantGuard)
  @ApiBearerAuth()
  @RequirePermissions('article:decide')
  revokeCertificate(
    @TenantId() tenantId: string,
    @Param('id') id: string,
    @Body('reason') reason: string,
  ) {
    return this.certificates.revokeCertificate(tenantId!, id, reason || 'Revoked by committee');
  }

  @Get(':id/download')
  @UseGuards(JwtAuthGuard, PermissionsGuard, TenantGuard)
  @ApiBearerAuth()
  downloadCertificate(@TenantId() tenantId: string, @Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.certificates.getSignedCertificatePdf(tenantId!, id, user);
  }
}
