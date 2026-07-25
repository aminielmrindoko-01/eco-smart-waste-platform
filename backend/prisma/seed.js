const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const roles = [
  {
    code: 'citizen',
    nameEn: 'Citizen',
    nameSw: 'Mwananchi',
    description: 'Residents who request waste pickup',
  },
  {
    code: 'collector',
    nameEn: 'Waste Collector',
    nameSw: 'Mkusanyaji Taka',
    description: 'Formal or informal waste collectors',
  },
  {
    code: 'municipal_admin',
    nameEn: 'Municipal Administrator',
    nameSw: 'Msimamizi wa Manispaa',
    description: 'Municipality-level administration (API role: admin)',
  },
  {
    code: 'supervisor',
    nameEn: 'Supervisor',
    nameSw: 'Msimamizi',
    description: 'Oversees collectors and zone operations',
  },
  {
    code: 'recycling_company',
    nameEn: 'Recycling Company',
    nameSw: 'Kampuni ya Kurejesha',
    description: 'Recycling facility operators',
  },
];

async function upsertRole(role) {
  return prisma.role.upsert({
    where: { code: role.code },
    update: {
      nameEn: role.nameEn,
      nameSw: role.nameSw,
      description: role.description,
    },
    create: role,
  });
}

async function upsertDemoUser({
  roleCode,
  phone,
  email,
  fullName,
  password,
  profile,
}) {
  const role = await prisma.role.findUnique({ where: { code: roleCode } });
  if (!role) throw new Error(`Missing role ${roleCode}`);

  const passwordHash = await bcrypt.hash(password, 10);
  const existing = await prisma.user.findUnique({ where: { phone } });

  let user;
  if (existing) {
    user = await prisma.user.update({
      where: { phone },
      data: {
        email,
        fullName,
        passwordHash,
        status: 'active',
        roleId: role.id,
      },
    });
  } else {
    user = await prisma.user.create({
      data: {
        roleId: role.id,
        phone,
        email,
        fullName,
        passwordHash,
        preferredLang: 'en',
        status: 'active',
      },
    });
  }

  if (profile === 'citizen') {
    await prisma.citizen.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id },
    });
  }

  if (profile === 'collector') {
    await prisma.collector.upsert({
      where: { userId: user.id },
      update: { availability: 'available', isVerified: true, zoneCode: 'KINONDONI' },
      create: {
        userId: user.id,
        collectorType: 'formal',
        employeeCode: 'COL-001',
        zoneCode: 'KINONDONI',
        availability: 'available',
        isVerified: true,
      },
    });
  }

  return user;
}

async function main() {
  for (const role of roles) {
    await upsertRole(role);
  }

  await upsertDemoUser({
    roleCode: 'citizen',
    phone: '+255700000001',
    email: 'citizen@ecosmart.tz',
    fullName: 'Amina Citizen',
    password: 'Password123!',
    profile: 'citizen',
  });

  await upsertDemoUser({
    roleCode: 'collector',
    phone: '+255700000002',
    email: 'collector@ecosmart.tz',
    fullName: 'Juma Collector',
    password: 'Password123!',
    profile: 'collector',
  });

  await upsertDemoUser({
    roleCode: 'municipal_admin',
    phone: '+255700000003',
    email: 'admin@ecosmart.tz',
    fullName: 'Neema Admin',
    password: 'Password123!',
  });

  console.log('Seed complete.');
  console.log('Demo users (password: Password123!):');
  console.log('  citizen@ecosmart.tz  / +255700000001');
  console.log('  collector@ecosmart.tz / +255700000002');
  console.log('  admin@ecosmart.tz    / +255700000003');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
