import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';
import { PrismaService } from '../../prisma/prisma.service';
import { QueueService } from '../../queue/queue.service';
import { escapeHtml, hashSecret, randomToken, verifySecret } from '../../common/utils/crypto.util';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './auth.dto';

function parseUserAgent(ua?: string) {
  const s = ua || '';
  const deviceType = /ipad|tablet/i.test(s)
    ? 'Tablet'
    : /mobi|android|iphone/i.test(s)
      ? 'Mobile'
      : /curl|node|axios|postman|insomnia|jest|supertest/i.test(s)
        ? 'API Client'
        : s
          ? 'Desktop'
          : 'Unknown';

  const os = /windows/i.test(s)
    ? 'Windows'
    : /android/i.test(s)
      ? 'Android'
      : /iphone|ipad|ios/i.test(s)
        ? 'iOS'
        : /mac os|macintosh/i.test(s)
          ? 'macOS'
          : /linux/i.test(s)
            ? 'Linux'
            : 'Unknown';

  const browser = /edg\//i.test(s)
    ? 'Edge'
    : /chrome|crios/i.test(s)
      ? 'Chrome'
      : /firefox|fxios/i.test(s)
        ? 'Firefox'
        : /safari/i.test(s)
          ? 'Safari'
          : /curl/i.test(s)
            ? 'cURL'
            : /node|axios|supertest/i.test(s)
              ? 'Node.js'
              : 'Unknown';

  return { deviceType, os, browser };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly queue: QueueService,
  ) {}

  async register(dto: RegisterDto, ip?: string) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await hashSecret(dto.password);
    const emailVerifyToken = randomToken(24);
    const authorRole = await this.prisma.role.findUnique({ where: { code: 'AUTHOR' } });

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        firstNameFa: dto.firstNameFa?.trim(),
        lastNameFa: dto.lastNameFa?.trim(),
        university: dto.university?.trim(),
        orcid: dto.orcid?.trim(),
        emailVerifyToken,
        userRoles: authorRole
          ? {
              create: { roleId: authorRole.id, tenantId: null },
            }
          : undefined,
      },
    });

    await this.queue.enqueueEmail({
      to: user.email,
      subject: 'تایید حساب کاربری سامانه داوری',
      html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:1.8;"><p>خوش آمدید ${escapeHtml(user.firstName)}! کد تایید ایمیل شما: <b>${escapeHtml(emailVerifyToken)}</b></p></div>`,
      eventType: 'AUTH_VERIFICATION',
    });

    await this.prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'AUTH_REGISTER',
        entityType: 'User',
        entityId: user.id,
        ipAddress: ip,
      },
    });

    return {
      id: user.id,
      email: user.email,
      isEmailVerified: user.isEmailVerified,
      message: 'Registration successful. Please verify your email.',
    };
  }

  async login(dto: LoginDto, meta: { ip?: string; userAgent?: string }) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (user) {
      const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000);
      const recentFailures = await this.prisma.loginHistory.count({
        where: { userId: user.id, success: false, createdAt: { gte: fifteenMinAgo } },
      });
      if (recentFailures >= 10) {
        throw new UnauthorizedException('Too many failed login attempts. Please try again in 15 minutes.');
      }
    }

    const uaMeta = parseUserAgent(meta.userAgent);

    if (!user || !(await verifySecret(user.passwordHash, dto.password))) {
      if (user) {
        await this.prisma.loginHistory.create({
          data: {
            userId: user.id,
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            deviceType: uaMeta.deviceType,
            browser: uaMeta.browser,
            os: uaMeta.os,
            success: false,
            reason: 'INVALID_CREDENTIALS',
          },
        });
      }
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated');
    }

    if (user.twoFactorEnabled) {
      if (!dto.totpCode) {
        return { requiresTwoFactor: true };
      }
      const validTotp = authenticator.verify({
        token: dto.totpCode,
        secret: user.twoFactorSecret || '',
      });
      if (!validTotp) {
        throw new UnauthorizedException('Invalid 2FA verification code');
      }
    }

    const ttlDays = dto.rememberMe ? 30 : 7;
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
    const refreshSecretToken = randomToken(32);
    const refreshTokenHash = await hashSecret(refreshSecretToken);

    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        deviceType: uaMeta.deviceType,
        browser: uaMeta.browser,
        os: uaMeta.os,
        expiresAt,
      },
    });

    await this.prisma.loginHistory.create({
      data: {
        userId: user.id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        deviceType: uaMeta.deviceType,
        browser: uaMeta.browser,
        os: uaMeta.os,
        success: true,
      },
    });

    const tokens = await this.issueTokenPair(user.id, user.email, session.id, refreshSecretToken, ttlDays);
    const profile = await this.getMe(user.id);

    return {
      requiresTwoFactor: false,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: profile,
    };
  }

  async refreshTokens(rawRefreshToken: string, meta: { ip?: string; userAgent?: string }) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is missing');
    }

    let decoded: { sub: string; sid: string; rt: string };
    try {
      decoded = await this.jwt.verifyAsync(rawRefreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET', 'change_this_to_a_long_random_refresh_secret_min_32_chars'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const session = await this.prisma.session.findUnique({
      where: { id: decoded.sid },
      include: { user: true },
    });

    if (!session || session.isRevoked || session.expiresAt < new Date() || !session.user.isActive) {
      throw new UnauthorizedException('Session revoked or expired');
    }

    const matches = await verifySecret(session.refreshTokenHash, decoded.rt);
    if (!matches) {
      // Refresh token reuse detected: revoke session immediately
      await this.prisma.session.update({
        where: { id: session.id },
        data: { isRevoked: true },
      });
      throw new UnauthorizedException('Refresh token reuse detected; session revoked');
    }

    // Rotate refresh token
    const nextRt = randomToken(32);
    const nextHash = await hashSecret(nextRt);
    await this.prisma.session.update({
      where: { id: session.id },
      data: {
        refreshTokenHash: nextHash,
        lastActiveAt: new Date(),
        ipAddress: meta.ip || session.ipAddress,
        userAgent: meta.userAgent || session.userAgent,
      },
    });

    const tokens = await this.issueTokenPair(session.user.id, session.user.email, session.id, nextRt, 7);
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async logout(sessionId: string) {
    await this.prisma.session.updateMany({
      where: { id: sessionId },
      data: { isRevoked: true },
    });
    return { success: true };
  }

  async verifyEmail(dto: VerifyEmailDto) {
    const user = await this.prisma.user.findFirst({
      where: { emailVerifyToken: dto.token },
    });
    if (!user) {
      throw new BadRequestException('Invalid verification token');
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { isEmailVerified: true, emailVerifyToken: null },
    });
    return { success: true };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (user) {
      const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000);
      const recentFailures = await this.prisma.loginHistory.count({
        where: { userId: user.id, success: false, createdAt: { gte: fifteenMinAgo } },
      });
      if (recentFailures >= 10) {
        throw new UnauthorizedException('Too many failed login attempts. Please try again in 15 minutes.');
      }
    }
    if (user) {
      const token = randomToken(24);
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          resetPasswordToken: token,
          resetPasswordExpiry: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      await this.queue.enqueueEmail({
        to: user.email,
        subject: 'درخواست بازیابی رمز عبور سامانه داوری',
        html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:1.8;"><p>کد بازیابی رمز عبور شما: <b>${escapeHtml(token)}</b></p></div>`,
        eventType: 'AUTH_PASSWORD_RESET',
        isSensitive: true,
      });
    }
    return { message: 'If an account exists, password reset instructions have been sent.' };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.prisma.user.findFirst({
      where: {
        resetPasswordToken: dto.token,
        resetPasswordExpiry: { gt: new Date() },
      },
    });
    if (!user) {
      throw new BadRequestException('Invalid or expired reset token');
    }
    const passwordHash = await hashSecret(dto.newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          resetPasswordToken: null,
          resetPasswordExpiry: null,
        },
      }),
      this.prisma.session.updateMany({
        where: { userId: user.id },
        data: { isRevoked: true },
      }),
    ]);
    return { success: true };
  }

  async changePassword(userId: string, currentSessionId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account not found or inactive');
    }
    const validCurrent = await verifySecret(user.passwordHash, dto.currentPassword);
    if (!validCurrent) {
      throw new BadRequestException('Current password is incorrect');
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('New password must be different from the current password');
    }
    const newHash = await hashSecret(dto.newPassword);
    const ops: any[] = [
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash: newHash },
      }),
    ];
    if (dto.revokeOtherSessions !== false) {
      ops.push(
        this.prisma.session.updateMany({
          where: { userId, id: { not: currentSessionId } },
          data: { isRevoked: true },
        }),
      );
    }
    await this.prisma.$transaction(ops);
    return { success: true };
  }

  async setupTwoFactor(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const secret = authenticator.generateSecret();
    const otpAuthUrl = authenticator.keyuri(user.email, 'AcademicPeerReview', secret);
    const qrCodeDataUrl = await QRCode.toDataURL(otpAuthUrl);

    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorSecret: secret },
    });

    return { secret, otpAuthUrl, qrCodeDataUrl };
  }

  async enableTwoFactor(userId: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.twoFactorSecret) {
      throw new BadRequestException('2FA setup has not been initiated');
    }
    const valid = authenticator.verify({ token: code, secret: user.twoFactorSecret });
    if (!valid) {
      throw new BadRequestException('Invalid TOTP code');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: true },
    });
    return { twoFactorEnabled: true };
  }

  async disableTwoFactor(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: false, twoFactorSecret: null },
    });
    return { twoFactorEnabled: false };
  }

  async getSessions(userId: string) {
    const rows = await this.prisma.session.findMany({
      where: { userId, isRevoked: false, expiresAt: { gt: new Date() } },
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        deviceType: true,
        browser: true,
        os: true,
        createdAt: true,
        lastActiveAt: true,
        expiresAt: true,
      },
      orderBy: { lastActiveAt: 'desc' },
    });
    return rows.map((r) => {
      const parsed = parseUserAgent(r.userAgent || undefined);
      return {
        ...r,
        deviceType: r.deviceType || parsed.deviceType,
        browser: r.browser || parsed.browser,
        os: r.os || parsed.os,
      };
    });
  }

  async revokeSession(userId: string, sessionId: string) {
    await this.prisma.session.updateMany({
      where: { id: sessionId, userId },
      data: { isRevoked: true },
    });
    return { success: true };
  }

  async getLoginHistory(userId: string) {
    const rows = await this.prisma.loginHistory.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    return rows.map((r) => {
      const parsed = parseUserAgent(r.userAgent || undefined);
      return {
        ...r,
        deviceType: r.deviceType || parsed.deviceType,
        browser: r.browser || parsed.browser,
        os: r.os || parsed.os,
      };
    });
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: { include: { permission: true } },
              },
            },
            tenant: {
              select: { id: true, name: true, nameFa: true, slug: true, type: true, reviewMode: true },
            },
          },
        },
        memberships: {
          where: { isActive: true },
          include: {
            tenant: {
              select: { id: true, name: true, nameFa: true, slug: true, type: true, reviewMode: true },
            },
          },
        },
      },
    });

    const permissions = new Set<string>();
    const roles = user.userRoles.map((ur) => {
      for (const rp of ur.role.rolePermissions) {
        permissions.add(rp.permission.code);
      }
      return {
        roleId: ur.role.id,
        code: ur.role.code,
        name: ur.role.name,
        nameFa: ur.role.nameFa,
        tenantId: ur.tenantId,
        tenant: ur.tenant,
      };
    });

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      firstNameFa: user.firstNameFa,
      lastNameFa: user.lastNameFa,
      university: user.university,
      organizationName: user.organizationName,
      discipline: user.discipline,
      researchFields: user.researchFields,
      orcid: user.orcid,
      degree: user.degree,
      preferredLang: user.preferredLang,
      isEmailVerified: user.isEmailVerified,
      twoFactorEnabled: user.twoFactorEnabled,
      roles,
      permissions: Array.from(permissions),
      tenants: user.memberships.map((m) => m.tenant),
    };
  }

  private async issueTokenPair(
    userId: string,
    email: string,
    sessionId: string,
    refreshSecretToken: string,
    refreshDays: number,
  ) {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, email, sid: sessionId },
      {
        secret: this.config.get<string>(
          'JWT_ACCESS_SECRET',
          'change_this_to_a_long_random_access_secret_min_32_chars',
        ),
        expiresIn: this.config.get<string>('JWT_ACCESS_EXPIRES_IN', '15m'),
      },
    );

    const refreshToken = await this.jwt.signAsync(
      { sub: userId, sid: sessionId, rt: refreshSecretToken },
      {
        secret: this.config.get<string>(
          'JWT_REFRESH_SECRET',
          'change_this_to_a_long_random_refresh_secret_min_32_chars',
        ),
        expiresIn: `${refreshDays}d`,
      },
    );

    return { accessToken, refreshToken };
  }
}
