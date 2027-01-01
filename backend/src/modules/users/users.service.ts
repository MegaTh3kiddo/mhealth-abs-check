import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { QueueService } from '../../queue/queue.service';
import { escapeHtml, hashSecret } from '../../common/utils/crypto.util';

const ROLE_LABELS_FA: Record<string, string> = {
  REVIEWER: 'داور علمی',
  AUTHOR: 'نویسنده / پژوهشگر',
  ASSOCIATE_EDITOR: 'دبیر علمی',
  EDITOR_IN_CHIEF: 'سردبیر / دبیر علمی کل',
  TECHNICAL_EDITOR: 'ویراستار فنی',
  TRANSLATOR: 'مترجم / ارزیاب اولیه',
  TENANT_ADMIN: 'مدیر کنفرانس',
  SUPER_ADMIN: 'مدیر کل سامانه',
};

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
    private readonly config: ConfigService,
  ) {}

  private buildAccountCredentialsEmail(params: {
    name: string;
    email: string;
    password: string;
    roleCode?: string;
    isReset?: boolean;
  }): { subject: string; html: string } {
    const baseUrl = (this.config.get<string>('FRONTEND_URL') || 'https://davar.nestorlabs.ir').replace(/\/+$/, '');
    const loginUrl = `${baseUrl}/login`;
    const roleFa = ROLE_LABELS_FA[params.roleCode || 'REVIEWER'] || params.roleCode || 'کاربر سامانه';
    const subject = params.isReset
      ? 'بازنشانی رمز عبور — سامانه داوری مقالات کنگره سلامت همراه'
      : 'اطلاعات ورود به حساب کاربری — سامانه داوری مقالات کنگره سلامت همراه';
    const title = params.isReset
      ? 'بازنشانی رمز عبور حساب کاربری'
      : 'حساب کاربری شما در سامانه داوری ایجاد شد';
    const intro = params.isReset
      ? 'رمز عبور حساب کاربری شما توسط مدیر سامانه بازنشانی شد. اطلاعات جدید ورود به شرح زیر است:'
      : `حساب کاربری شما با نقش <strong>${escapeHtml(roleFa)}</strong> در سامانه داوری مقالات کنگره سلامت همراه ایجاد شد. برای ورود از اطلاعات زیر استفاده کنید:`;

    const html = `
      <div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:1.85;color:#1f2937;max-width:580px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;background:#ffffff;">
        <h2 style="color:#0f766e;margin-top:0;font-size:18px;">${title}</h2>
        <p>با سلام و احترام، جناب/سرکار <strong>${escapeHtml(params.name)}</strong></p>
        <p>${intro}</p>
        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:16px;margin:16px 0;font-size:14px;">
          <div style="margin-bottom:8px;"><strong>آدرس ورود:</strong> <a href="${escapeHtml(loginUrl)}" style="color:#0f766e;direction:ltr;unicode-bidi:embed;">${escapeHtml(loginUrl)}</a></div>
          <div style="margin-bottom:8px;"><strong>ایمیل (نام کاربری):</strong> <code style="background:#e2e8f0;padding:2px 6px;border-radius:4px;direction:ltr;unicode-bidi:embed;">${escapeHtml(params.email)}</code></div>
          <div><strong>رمز عبور:</strong> <code style="background:#e2e8f0;padding:2px 6px;border-radius:4px;direction:ltr;unicode-bidi:embed;">${escapeHtml(params.password)}</code></div>
        </div>
        <p style="font-size:12px;color:#64748b;">توصیه امنیتی: پس از اولین ورود، می‌توانید رمز عبور خود را از بخش «تنظیمات حساب» تغییر دهید.</p>
        <p style="font-size:12px;color:#64748b;margin-bottom:0;">با سپاس از همراهی ارزشمند شما — دبیرخانه علمی کنگره سلامت همراه</p>
      </div>
    `;
    return { subject, html };
  }

  async createUser(
    data: {
      email: string;
      password?: string;
      firstName: string;
      lastName: string;
      firstNameFa?: string;
      lastNameFa?: string;
      university?: string;
      discipline?: string;
      roleCode?: string;
      maxConcurrent?: number;
      tenantId?: string;
      sendWelcomeEmail?: boolean;
    },
    actor?: AuthUser,
  ) {
    const email = data.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('این ایمیل قبلاً ثبت شده است / Email already exists');

    const roleCode = data.roleCode || 'REVIEWER';
    if (roleCode === 'SUPER_ADMIN' && actor && !actor.isSuperAdmin) {
      throw new ForbiddenException('Only Super Admin can create a Super Admin account');
    }

    const rawPassword = data.password?.trim() || '';
    const effectivePassword = rawPassword || crypto.randomBytes(12).toString('base64url').slice(0, 14);
    const generatedPassword = rawPassword ? null : effectivePassword;
    const passwordHash = await hashSecret(effectivePassword);
    const role = await this.prisma.role.findUnique({ where: { code: roleCode } });

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        firstNameFa: data.firstNameFa?.trim() || null,
        lastNameFa: data.lastNameFa?.trim() || null,
        university: data.university?.trim() || undefined,
        discipline: data.discipline?.trim() || undefined,
        isActive: true,
        isEmailVerified: true,
        memberships: data.tenantId ? { create: { tenantId: data.tenantId, isActive: true } } : undefined,
        userRoles: role
          ? { create: { roleId: role.id, tenantId: data.tenantId || null } }
          : undefined,
        reviewerProfile:
          roleCode === 'REVIEWER'
            ? { create: { maxConcurrent: data.maxConcurrent || 22, isAvailable: true } }
            : undefined,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        firstNameFa: true,
        lastNameFa: true,
        university: true,
        discipline: true,
        isActive: true,
      },
    });

    let emailStatus: string | null = null;
    if (data.sendWelcomeEmail) {
      const displayName = `${user.firstNameFa || user.firstName} ${user.lastNameFa || user.lastName}`.trim() || user.email;
      const { subject, html } = this.buildAccountCredentialsEmail({
        name: displayName,
        email: user.email,
        password: effectivePassword,
        roleCode,
        isReset: false,
      });
      const res = await this.queue.enqueueEmail({
        to: user.email,
        subject,
        html,
        eventType: 'USER_CREATED',
        tenantId: data.tenantId,
        isSensitive: true,
      });
      emailStatus = res.status;
    }

    return {
      ...user,
      ...(generatedPassword ? { generatedPassword } : {}),
      ...(emailStatus ? { emailStatus } : {}),
    };
  }

  async bulkCreateUsers(
    dto: {
      users: Array<{
        email: string;
        firstName: string;
        lastName: string;
        firstNameFa?: string;
        lastNameFa?: string;
        university?: string;
        discipline?: string;
        roleCode?: string;
        password?: string;
      }>;
      defaultRoleCode?: string;
      sendWelcomeEmail?: boolean;
      tenantId?: string;
    },
    actor?: AuthUser,
  ) {
    const list = Array.isArray(dto.users) ? dto.users : [];
    if (list.length === 0) throw new BadRequestException('لیست کاربران خالی است / Users list is empty');
    if (list.length > 200) throw new BadRequestException('حداکثر ۲۰۰ کاربر در هر دسته مجاز است / Max 200 users per batch');

    const items: Array<{
      email: string;
      name: string;
      roleCode: string;
      password?: string;
      status: 'CREATED' | 'SKIPPED_EXISTS' | 'FAILED';
      emailStatus?: string | null;
      error?: string;
    }> = [];

    for (const row of list) {
      const email = String(row.email || '').trim().toLowerCase();
      const firstName = String(row.firstName || '').trim();
      const lastName = String(row.lastName || '').trim();
      const roleCode = String(row.roleCode || dto.defaultRoleCode || 'REVIEWER').trim().toUpperCase();

      if (!email || !email.includes('@') || !firstName || !lastName) {
        items.push({
          email: email || '-',
          name: `${firstName} ${lastName}`.trim() || '-',
          roleCode,
          status: 'FAILED',
          error: 'ایمیل، نام و نام خانوادگی الزامی است',
        });
        continue;
      }

      try {
        const created = await this.createUser(
          {
            email,
            firstName,
            lastName,
            firstNameFa: row.firstNameFa || firstName,
            lastNameFa: row.lastNameFa || lastName,
            university: row.university,
            discipline: row.discipline,
            roleCode,
            password: row.password,
            tenantId: dto.tenantId,
            sendWelcomeEmail: Boolean(dto.sendWelcomeEmail),
          },
          actor,
        );
        items.push({
          email: created.email,
          name: `${created.firstNameFa || created.firstName} ${created.lastNameFa || created.lastName}`.trim(),
          roleCode,
          password: created.generatedPassword || row.password || undefined,
          status: 'CREATED',
          emailStatus: created.emailStatus || null,
        });
      } catch (err: any) {
        const msg = String(err?.message || 'Failed');
        const isDup = err instanceof ConflictException || msg.includes('already exists') || msg.includes('قبلاً ثبت شده');
        items.push({
          email,
          name: `${firstName} ${lastName}`.trim(),
          roleCode,
          status: isDup ? 'SKIPPED_EXISTS' : 'FAILED',
          error: msg,
        });
      }
    }

    const createdCount = items.filter((i) => i.status === 'CREATED').length;
    const skippedCount = items.filter((i) => i.status === 'SKIPPED_EXISTS').length;
    const failedCount = items.filter((i) => i.status === 'FAILED').length;
    const emailedCount = items.filter((i) => i.emailStatus === 'QUEUED' || i.emailStatus === 'SENT').length;

    return { createdCount, skippedCount, failedCount, emailedCount, items };
  }

  async listUsers(params: { search?: string; page?: number; limit?: number }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(1000, Math.max(1, params.limit || 20));
    const where = params.search
      ? {
          OR: [
            { email: { contains: params.search, mode: 'insensitive' as const } },
            { firstName: { contains: params.search, mode: 'insensitive' as const } },
            { lastName: { contains: params.search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          firstNameFa: true,
          lastNameFa: true,
          university: true,
          discipline: true,
          orcid: true,
          isActive: true,
          isEmailVerified: true,
          createdAt: true,
          userRoles: {
            include: {
              role: { select: { id: true, code: true, name: true, nameFa: true } },
              tenant: { select: { id: true, name: true, slug: true } },
            },
          },
          _count: {
            select: {
              submittedArticles: true,
              reviewAssignments: true,
              reviewerInvitations: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async updateMyProfile(userId: string, data: Record<string, unknown>) {
    const allowed = [
      'firstName',
      'lastName',
      'firstNameFa',
      'lastNameFa',
      'university',
      'organizationName',
      'discipline',
      'researchFields',
      'orcid',
      'degree',
      'preferredLang',
    ];
    const patch: Record<string, unknown> = {};
    for (const key of allowed) {
      if (data[key] !== undefined) patch[key] = data[key];
    }
    return this.prisma.user.update({
      where: { id: userId },
      data: patch,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        firstNameFa: true,
        lastNameFa: true,
        university: true,
        organizationName: true,
        discipline: true,
        researchFields: true,
        orcid: true,
        degree: true,
        preferredLang: true,
      },
    });
  }

  async getUserOverview(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        firstNameFa: true,
        lastNameFa: true,
        university: true,
        organizationName: true,
        discipline: true,
        orcid: true,
        degree: true,
        isActive: true,
        isEmailVerified: true,
        createdAt: true,
        reviewerProfile: true,
        userRoles: {
          include: {
            role: { select: { id: true, code: true, name: true, nameFa: true } },
            tenant: { select: { id: true, name: true, nameFa: true, slug: true } },
          },
        },
        submittedArticles: {
          select: { id: true, trackingCode: true, title: true, titleFa: true, status: true, articleType: true, updatedAt: true },
          orderBy: { updatedAt: 'desc' },
          take: 25,
        },
        reviewAssignments: {
          select: {
            id: true,
            dueDate: true,
            completedAt: true,
            isReplaced: true,
            round: {
              select: {
                roundNumber: true,
                article: { select: { id: true, trackingCode: true, title: true, titleFa: true, status: true } },
              },
            },
            review: { select: { rawScore: true, maxPossibleScore: true, normalizedScore: true, recommendation: true, isInScope: true, outOfScopeReason: true, isLocked: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
        reviewerInvitations: {
          select: {
            id: true,
            status: true,
            isOutOfScope: true,
            declineNote: true,
            dueDate: true,
            round: {
              select: {
                article: { select: { id: true, trackingCode: true, title: true, titleFa: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
      },
    });
    if (!user) throw new NotFoundException('User not found');

    const stageAssignments = await this.prisma.reviewStageAssignment.findMany({
      where: { assigneeId: userId },
      select: {
        id: true,
        status: true,
        humanScore: true,
        recommendation: true,
        completedAt: true,
        stage: { select: { name: true, nameFa: true, order: true, event: { select: { name: true, nameFa: true } } } },
        article: { select: { id: true, trackingCode: true, title: true, titleFa: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    return { ...user, stageAssignments };
  }

  async adminUpdateUser(
    userId: string,
    data: {
      firstName?: string;
      lastName?: string;
      firstNameFa?: string;
      lastNameFa?: string;
      university?: string;
      organizationName?: string;
      discipline?: string;
      orcid?: string;
      degree?: string;
      isActive?: boolean;
      maxAssignments?: number;
    },
    actor?: AuthUser,
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { userRoles: { include: { role: true } } },
    });
    if (!existing) throw new NotFoundException('User not found');

    const targetIsSuperAdmin = existing.userRoles.some((ur) => ur.role.code === 'SUPER_ADMIN');
    if (targetIsSuperAdmin && !actor?.isSuperAdmin) {
      throw new ForbiddenException('Only Super Admin can modify a Super Admin account');
    }

    const { maxAssignments, ...userData } = data;
    const patch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(userData)) {
      if (v !== undefined) patch[k] = v;
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: patch,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        firstNameFa: true,
        lastNameFa: true,
        university: true,
        organizationName: true,
        discipline: true,
        orcid: true,
        degree: true,
        isActive: true,
      },
    });

    if (typeof maxAssignments === 'number' && maxAssignments >= 1) {
      await this.prisma.reviewerProfile.upsert({
        where: { userId },
        update: { maxConcurrent: maxAssignments },
        create: { userId, maxConcurrent: maxAssignments },
      });
    }

    return updated;
  }

  async setUserActive(userId: string, isActive: boolean, actor?: AuthUser) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { userRoles: { include: { role: true } } },
    });
    if (!user) throw new NotFoundException('User not found');
    const targetIsSuperAdmin = user.userRoles.some((ur) => ur.role.code === 'SUPER_ADMIN');
    if (targetIsSuperAdmin && !actor?.isSuperAdmin) {
      throw new ForbiddenException('Only Super Admin can modify a Super Admin account');
    }
    return this.prisma.user.update({
      where: { id: userId },
      data: { isActive },
      select: { id: true, email: true, isActive: true },
    });
  }

  async adminResetPassword(
    userId: string,
    customPassword: string | undefined,
    actor?: AuthUser,
    sendEmail = false,
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { userRoles: { include: { role: true } } },
    });
    if (!existing) throw new NotFoundException('User not found');

    const targetIsSuperAdmin = existing.userRoles.some((ur) => ur.role.code === 'SUPER_ADMIN');
    if (targetIsSuperAdmin && !actor?.isSuperAdmin) {
      throw new ForbiddenException('Only Super Admin can reset a Super Admin password');
    }

    const raw = (customPassword || '').trim();
    const generatedPassword = raw && raw.length >= 8 ? raw : crypto.randomBytes(12).toString('base64url').slice(0, 14);
    const passwordHash = await hashSecret(generatedPassword);

    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
    await this.prisma.session.updateMany({
      where: { userId, isRevoked: false },
      data: { isRevoked: true },
    });

    let emailStatus: string | null = null;
    if (sendEmail) {
      const displayName =
        `${existing.firstNameFa || existing.firstName} ${existing.lastNameFa || existing.lastName}`.trim() || existing.email;
      const { subject, html } = this.buildAccountCredentialsEmail({
        name: displayName,
        email: existing.email,
        password: generatedPassword,
        isReset: true,
      });
      const res = await this.queue.enqueueEmail({
        to: existing.email,
        subject,
        html,
        eventType: 'ADMIN_PASSWORD_RESET',
        isSensitive: true,
      });
      emailStatus = res.status;
    }

    return {
      id: existing.id,
      email: existing.email,
      generatedPassword,
      ...(emailStatus ? { emailStatus } : {}),
    };
  }

  async listReviewers(tenantId: string, search?: string) {
    return this.prisma.user.findMany({
      where: {
        isActive: true,
        userRoles: {
          some: {
            role: { code: 'REVIEWER' },
            OR: [{ tenantId }, { tenantId: null }],
          },
        },
        ...(search
          ? {
              OR: [
                { firstName: { contains: search, mode: 'insensitive' } },
                { lastName: { contains: search, mode: 'insensitive' } },
                { discipline: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        university: true,
        discipline: true,
        researchFields: true,
        reviewerProfile: true,
      },
    });
  }
}
