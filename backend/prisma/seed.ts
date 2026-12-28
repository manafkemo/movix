import { PrismaClient, RoleCode } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEFAULT_ROLES: Array<{
  code: RoleCode;
  nameAr: string;
  nameEn: string;
  description: string;
}> = [
  {
    code: RoleCode.SUPER_ADMIN,
    nameAr: 'المدير الأعلى',
    nameEn: 'Super Administrator',
    description: 'صلاحيات كاملة لإدارة النظام والمستخدمين والأدوار وسجل التدقيق.',
  },
  {
    code: RoleCode.OPERATIONS_MANAGER,
    nameAr: 'مدير العمليات',
    nameEn: 'Operations Manager',
    description: 'إدارة العمليات اليومية ومتابعة الطلبات والسائقين عند تفعيل الوحدات.',
  },
  {
    code: RoleCode.ORDER_ENTRY,
    nameAr: 'موظف إدخال الطلبات',
    nameEn: 'Order Entry Employee',
    description: 'تسجيل الطلبات الجديدة وتحديث البيانات المسموح بها.',
  },
  {
    code: RoleCode.ACCOUNTANT,
    nameAr: 'المحاسب',
    nameEn: 'Accountant',
    description: 'مراجعة العمليات المالية والتسويات وأرصدة السائقين.',
  },
];

async function seedRoles() {
  for (const role of DEFAULT_ROLES) {
    await prisma.role.upsert({
      where: { code: role.code },
      update: {
        nameAr: role.nameAr,
        nameEn: role.nameEn,
        description: role.description,
      },
      create: role,
    });
  }
  console.log('Seeded 4 MOVIX roles.');
}

async function seedLocalDevAdmin() {
  const isProduction = process.env.NODE_ENV === 'production';
  const allowDevSeed = process.env.ALLOW_DEV_SEED === 'true';

  if (isProduction) {
    console.log('Skipping dev admin seed in production environment.');
    return;
  }

  if (!allowDevSeed) {
    console.log('Skipping dev admin seed (set ALLOW_DEV_SEED=true to enable locally).');
    return;
  }

  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const fullName = process.env.SEED_ADMIN_FULL_NAME?.trim() || 'مدير النظام المحلي';
  const phone = process.env.SEED_ADMIN_PHONE?.trim() || null;

  if (!email || !password) {
    throw new Error(
      'Missing SEED_ADMIN_EMAIL or SEED_ADMIN_PASSWORD. Set both in backend/.env for local dev seeding.',
    );
  }

  if (password.length < 10) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 10 characters long.');
  }

  const superAdminRole = await prisma.role.findUniqueOrThrow({
    where: { code: RoleCode.SUPER_ADMIN },
  });

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Dev admin already exists (${email}). Skipping creation.`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.user.create({
    data: {
      fullName,
      email,
      phone,
      passwordHash,
      isActive: true,
      roleId: superAdminRole.id,
    },
  });

  console.log(`Seeded local development Super Administrator (${email}).`);
}

async function seedDefaultSettings() {
  await prisma.systemSetting.upsert({
    where: { key: 'default' },
    update: {},
    create: {
      key: 'default',
      currency: 'YER',
      defaultDeliveryFee: 1000,
      defaultDriverCommission: 700,
      defaultCompanyCommission: 300,
    },
  });
  console.log('Ensured default SystemSetting (YER: 1000 / 700 / 300).');
}

async function main() {
  await seedRoles();
  await seedDefaultSettings();
  await seedLocalDevAdmin();
}

main()
  .catch((error) => {
    console.error('Seed failed:', error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
