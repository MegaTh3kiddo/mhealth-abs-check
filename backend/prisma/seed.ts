import { PrismaClient, QuestionType, ReviewMode, TenantType } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

const PERMISSIONS = [
  { code: 'system:manage', module: 'system', description: 'Manage global system settings' },
  { code: 'rbac:manage', module: 'rbac', description: 'Create and edit roles & permissions' },
  { code: 'audit:read', module: 'audit', description: 'View audit logs' },
  { code: 'tenant:manage', module: 'tenants', description: 'Manage journals and conferences' },
  { code: 'users:manage', module: 'users', description: 'Manage users and role assignments' },
  { code: 'forms:manage', module: 'reviews', description: 'Manage dynamic review forms' },
  { code: 'templates:manage', module: 'notifications', description: 'Manage email templates' },
  { code: 'reports:view', module: 'reports', description: 'View and export analytics reports' },
  { code: 'article:create', module: 'articles', description: 'Create and submit articles' },
  { code: 'article:view_all', module: 'articles', description: 'View all articles in tenant' },
  { code: 'article:view_assigned', module: 'articles', description: 'View assigned articles' },
  { code: 'article:assign_editor', module: 'articles', description: 'Assign associate editor' },
  { code: 'article:technical_check', module: 'articles', description: 'Run technical check & workflow transitions' },
  { code: 'article:decide', module: 'reviews', description: 'Record final editorial decision' },
  { code: 'review:invite', module: 'reviews', description: 'Invite and manage reviewers' },
  { code: 'review:submit', module: 'reviews', description: 'Accept/decline invitations and submit reviews' },
  { code: 'stage:check', module: 'review-events', description: 'Perform translator/first-pass stage checks' },
  { code: 'ai:use', module: 'ai', description: 'Use optional AI assistant tools' },
];

const ROLES: Array<{ code: string; name: string; nameFa: string; perms: string[] }> = [
  {
    code: 'SUPER_ADMIN',
    name: 'Super Admin',
    nameFa: 'مدیر کل سامانه',
    perms: PERMISSIONS.map((p) => p.code),
  },
  {
    code: 'TENANT_ADMIN',
    name: 'Journal / Conference Admin',
    nameFa: 'مدیر مجله / کنفرانس',
    perms: [
      'audit:read', 'tenant:manage', 'users:manage', 'forms:manage',
      'templates:manage', 'reports:view', 'article:create', 'article:view_all',
      'article:assign_editor', 'article:technical_check', 'review:invite', 'ai:use',
    ],
  },
  {
    code: 'EDITOR_IN_CHIEF',
    name: 'Editor-in-Chief',
    nameFa: 'سردبیر / دبیر علمی کل',
    perms: [
      'forms:manage', 'reports:view', 'article:create', 'article:view_all',
      'article:view_assigned', 'article:assign_editor', 'article:technical_check',
      'article:decide', 'review:invite', 'ai:use',
    ],
  },
  {
    code: 'ASSOCIATE_EDITOR',
    name: 'Associate Editor',
    nameFa: 'دبیر علمی',
    perms: [
      'reports:view', 'article:create', 'article:view_assigned',
      'review:invite', 'ai:use',
    ],
  },
  {
    code: 'TECHNICAL_EDITOR',
    name: 'Technical Editor',
    nameFa: 'ویراستار فنی',
    perms: ['article:create', 'article:view_all', 'article:technical_check'],
  },
  {
    code: 'REVIEWER',
    name: 'Reviewer',
    nameFa: 'داور',
    perms: ['article:create', 'article:view_assigned', 'review:submit', 'stage:check'],
  },
  {
    code: 'TRANSLATOR',
    name: 'Translator / First-Pass Checker',
    nameFa: 'مترجم / ارزیاب اولیه',
    perms: ['article:create', 'article:view_assigned', 'stage:check'],
  },
  {
    code: 'AUTHOR',
    name: 'Author',
    nameFa: 'نویسنده',
    perms: ['article:create'],
  },
];

async function main() {
  console.log('Seeding permissions and roles...');
  const permMap = new Map<string, string>();
  for (const p of PERMISSIONS) {
    const rec = await prisma.permission.upsert({
      where: { code: p.code },
      update: { module: p.module, description: p.description },
      create: p,
    });
    permMap.set(p.code, rec.id);
  }

  const roleMap = new Map<string, string>();
  for (const r of ROLES) {
    const role = await prisma.role.upsert({
      where: { code: r.code },
      update: { name: r.name, nameFa: r.nameFa, isSystem: true },
      create: { code: r.code, name: r.name, nameFa: r.nameFa, isSystem: true },
    });
    roleMap.set(r.code, role.id);

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: r.perms.map((code) => ({ roleId: role.id, permissionId: permMap.get(code)! })),
      skipDuplicates: true,
    });
  }

  const org = await prisma.organization.upsert({
    where: { slug: 'shiraz-medical-sciences' },
    update: {},
    create: {
      slug: 'shiraz-medical-sciences',
      name: 'Shiraz University of Medical Sciences',
      nameFa: 'دانشگاه علوم پزشکی شیراز',
    },
  });

  const tenant = await prisma.tenant.upsert({
    where: { slug: 'mhealth7' },
    update: {},
    create: {
      organizationId: org.id,
      type: TenantType.CONFERENCE,
      slug: 'mhealth7',
      name: '7th National mHealth Congress',
      nameFa: 'هفتمین کنگره ملی سلامت همراه',
      reviewMode: ReviewMode.DOUBLE_BLIND,
      defaultReviewDays: 14,
      conference: { create: { location: 'Shiraz, Iran' } },
    },
  });

  const categories = [
    { slug: 'ai-and-emerging-tech', name: 'AI & Emerging Tech in mHealth', nameFa: 'فناوری‌های نوظهور و هوش مصنوعی در سلامت همراه' },
    { slug: 'crisis-resilience', name: 'mHealth in Crisis & Health System Resilience', nameFa: 'نقش سلامت همراه در مدیریت بحران‌ها و تاب‌آوری نظام سلامت' },
    { slug: 'digital-transformation', name: 'mHealth & Health System Transformation', nameFa: 'سلامت همراه و تحول نظام سلامت' },
  ];
  for (const c of categories) {
    await prisma.category.upsert({
      where: { tenantId_slug: { tenantId: tenant.id, slug: c.slug } },
      update: {},
      create: { tenantId: tenant.id, ...c },
    });
  }

  const existingForm = await prisma.reviewForm.findFirst({ where: { tenantId: tenant.id, isDefault: true } });
  if (!existingForm) {
    await prisma.reviewForm.create({
      data: {
        tenantId: tenant.id,
        name: 'Standard Academic Peer Review Form',
        nameFa: 'فرم استاندارد داوری علمی مقالات',
        scaleMax: 5,
        isDefault: true,
        questions: {
          create: [
            { order: 1, label: 'Originality', labelFa: 'نوآوری و اصالت پژوهش', type: QuestionType.RATING, weight: 1.5 },
            { order: 2, label: 'Scientific Contribution', labelFa: 'ارزش علمی و کاربردی', type: QuestionType.RATING, weight: 1.5 },
            { order: 3, label: 'Research Methodology', labelFa: 'روش‌شناسی پژوهش', type: QuestionType.RATING, weight: 2.0 },
            { order: 4, label: 'Literature Review', labelFa: 'مرور متون و پیشینه', type: QuestionType.RATING, weight: 1.0 },
            { order: 5, label: 'Technical Accuracy', labelFa: 'دقت فنی و آماری', type: QuestionType.RATING, weight: 1.5 },
            { order: 6, label: 'Quality of Results', labelFa: 'کیفیت ارائه نتایج', type: QuestionType.RATING, weight: 1.5 },
            { order: 7, label: 'Clarity of Presentation', labelFa: 'شفافیت و نگارش علمی', type: QuestionType.RATING, weight: 1.0 },
            { order: 8, label: 'References', labelFa: 'تناسب و به‌روز بودن منابع', type: QuestionType.RATING, weight: 0.5 },
            { order: 9, label: 'Ethical Compliance', labelFa: 'رعایت ملاحظات اخلاقی', type: QuestionType.RATING, weight: 1.0 },
            { order: 10, label: 'Overall Quality', labelFa: 'ارزیابی کلی', type: QuestionType.RATING, weight: 1.5 },
          ],
        },
      },
    });
  }

  if (process.env.NODE_ENV !== 'production') {
    const devPasswordHash = await argon2.hash('PeerReview@2026!', { type: argon2.argon2id });
    const devAccounts = [
      { email: 'superadmin@peerreview.local', firstName: 'Super', lastName: 'Admin', firstNameFa: 'مدیر', lastNameFa: 'کل', role: 'SUPER_ADMIN', global: true },
      { email: 'admin@peerreview.local', firstName: 'Conference', lastName: 'Admin', firstNameFa: 'مدیر', lastNameFa: 'کنگره', role: 'TENANT_ADMIN', global: false },
      { email: 'eic@peerreview.local', firstName: 'Chief', lastName: 'Editor', firstNameFa: 'سردبیر', lastNameFa: 'مجله', role: 'EDITOR_IN_CHIEF', global: false },
      { email: 'editor@peerreview.local', firstName: 'Associate', lastName: 'Editor', firstNameFa: 'دبیر', lastNameFa: 'علمی', role: 'ASSOCIATE_EDITOR', global: false },
      { email: 'tech@peerreview.local', firstName: 'Technical', lastName: 'Editor', firstNameFa: 'ویراستار', lastNameFa: 'فنی', role: 'TECHNICAL_EDITOR', global: false },
      { email: 'reviewer@peerreview.local', firstName: 'Peer', lastName: 'Reviewer', firstNameFa: 'داور', lastNameFa: 'علمی', role: 'REVIEWER', global: false },
      { email: 'translator@peerreview.local', firstName: 'Academic', lastName: 'Translator', firstNameFa: 'مترجم', lastNameFa: 'علمی', role: 'TRANSLATOR', global: false },
      { email: 'author@peerreview.local', firstName: 'Research', lastName: 'Author', firstNameFa: 'نویسنده', lastNameFa: 'پژوهشگر', role: 'AUTHOR', global: false },
    ];

    for (const acc of devAccounts) {
      const user = await prisma.user.upsert({
        where: { email: acc.email },
        update: { isActive: true, isEmailVerified: true },
        create: {
          email: acc.email,
          passwordHash: devPasswordHash,
          firstName: acc.firstName,
          lastName: acc.lastName,
          firstNameFa: acc.firstNameFa,
          lastNameFa: acc.lastNameFa,
          university: 'Shiraz University of Medical Sciences',
          discipline: 'Medical Informatics & mHealth',
          researchFields: ['telemedicine', 'digital health', 'systematic review'],
          isActive: true,
          isEmailVerified: true,
        },
      });

      await prisma.membership.upsert({
        where: { userId_tenantId: { userId: user.id, tenantId: tenant.id } },
        update: { isActive: true },
        create: { userId: user.id, tenantId: tenant.id, isActive: true },
      });

      const roleId = roleMap.get(acc.role)!;
      const scopeTenant = acc.global ? null : tenant.id;
      const existingRole = await prisma.userRole.findFirst({
        where: { userId: user.id, roleId, tenantId: scopeTenant },
      });
      if (!existingRole) {
        await prisma.userRole.create({
          data: { userId: user.id, roleId, tenantId: scopeTenant },
        });
      }
    }
    console.log('Seeded development accounts (password: PeerReview@2026!)');
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
