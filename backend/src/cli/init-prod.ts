import { PrismaClient, ReviewMode, TenantType } from '@prisma/client';
import * as argon2 from 'argon2';
import { MHEALTH_FORMS } from '../modules/legacy-import/legacy-import.service';

const prisma = new PrismaClient();

async function main() {
  const email = process.env.PROD_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.PROD_ADMIN_PASSWORD;
  const tenantSlug = process.env.PROD_TENANT_SLUG || 'mhealth';
  const tenantName = process.env.PROD_TENANT_NAME || 'MHealth Scientific Congress';
  const tenantNameFa = process.env.PROD_TENANT_NAME_FA || 'کنگره علمی سلامت همراه';

  if (!email || !password || password.length < 12) {
    throw new Error('PROD_ADMIN_EMAIL and PROD_ADMIN_PASSWORD (min 12 chars) are required');
  }

  const superAdminRole = await prisma.role.findUnique({ where: { code: 'SUPER_ADMIN' } });
  if (!superAdminRole) {
    throw new Error('Roles not seeded yet. Run prisma db seed (with NODE_ENV=production) first.');
  }

  const tenant = await prisma.tenant.upsert({
    where: { slug: tenantSlug },
    update: {},
    create: {
      type: TenantType.CONFERENCE,
      slug: tenantSlug,
      name: tenantName,
      nameFa: tenantNameFa,
      reviewMode: ReviewMode.DOUBLE_BLIND,
      timezone: process.env.PROD_TIMEZONE || 'Asia/Tehran',
    },
  });

  for (const formDef of MHEALTH_FORMS) {
    const exists = await prisma.reviewForm.findFirst({ where: { tenantId: tenant.id, name: formDef.name } });
    if (!exists) {
      await prisma.reviewForm.create({
        data: {
          tenantId: tenant.id,
          name: formDef.name,
          nameFa: formDef.nameFa,
          studyType: formDef.studyType,
          maxScore: formDef.maxScore,
          scaleMax: formDef.scaleMax,
          isDefault: formDef.isDefault,
          questions: { create: formDef.questions },
        },
      });
    }
  }

  const existingAdmin = await prisma.user.findUnique({ where: { email } });
  if (!existingAdmin) {
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const admin = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: 'System',
        lastName: 'Administrator',
        isActive: true,
        isEmailVerified: true,
        memberships: { create: { tenantId: tenant.id, isActive: true } },
        userRoles: { create: { roleId: superAdminRole.id, tenantId: null } },
      },
    });
    console.log(`Provisioned Super Admin: ${admin.email}`);
  } else {
    console.log(`Super Admin ${email} already exists; skipping.`);
  }
  console.log(`Production tenant ready: ${tenant.slug} (${tenant.id})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
