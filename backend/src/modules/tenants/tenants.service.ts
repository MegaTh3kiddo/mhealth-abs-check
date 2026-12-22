import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ReviewMode, TenantType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class TenantsService {
  constructor(private readonly prisma: PrismaService) {}

  listPublicTenants() {
    return this.prisma.tenant.findMany({
      where: { isActive: true },
      include: {
        journal: true,
        conference: true,
        categories: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createTenant(data: {
    type: TenantType;
    slug: string;
    name: string;
    nameFa?: string;
    reviewMode?: ReviewMode;
    defaultReviewDays?: number;
    description?: string;
    submissionDeadline?: string;
  }) {
    const existing = await this.prisma.tenant.findUnique({ where: { slug: data.slug } });
    if (existing) throw new ConflictException('Tenant slug already exists');

    return this.prisma.tenant.create({
      data: {
        type: data.type,
        slug: data.slug,
        name: data.name,
        nameFa: data.nameFa,
        reviewMode: data.reviewMode || ReviewMode.DOUBLE_BLIND,
        defaultReviewDays: data.defaultReviewDays || 14,
        description: data.description,
        submissionDeadline: data.submissionDeadline ? new Date(data.submissionDeadline) : undefined,
        journal: data.type === TenantType.JOURNAL ? { create: {} } : undefined,
        conference: data.type === TenantType.CONFERENCE ? { create: {} } : undefined,
      },
      include: { journal: true, conference: true },
    });
  }

  async updateTenantSettings(
    tenantId: string,
    data: {
      name?: string;
      nameFa?: string;
      reviewMode?: ReviewMode;
      defaultReviewDays?: number;
      aiAssistantEnabled?: boolean;
      publicResultLookupEnabled?: boolean;
      primaryColor?: string;
      isActive?: boolean;
      submissionDeadline?: string;
    },
  ) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');
    const { submissionDeadline, ...rest } = data;
    return this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        ...rest,
        ...(submissionDeadline !== undefined
          ? { submissionDeadline: submissionDeadline ? new Date(submissionDeadline) : null }
          : {}),
      },
    });
  }

  listCategories(tenantId: string) {
    return this.prisma.category.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    });
  }

  createCategory(tenantId: string, data: { name: string; nameFa?: string; slug: string }) {
    return this.prisma.category.create({
      data: { tenantId, name: data.name, nameFa: data.nameFa, slug: data.slug },
    });
  }
}
