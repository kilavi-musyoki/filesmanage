import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create default Super Admin
  const passwordHash = await bcrypt.hash('SuperAdmin@12345', 12);


  const superAdmin = await prisma.user.upsert({
    where: { email: 'admin@sfms.local' },
    update: {},
    create: {
      name: 'System Administrator',
      email: 'admin@sfms.local',
      passwordHash,
      role: 'super_admin',
      status: 1,
      canUpload: 1,
      mustChangePw: 1,
    },
  });

  console.log(`✅ Super Admin created: ${superAdmin.email}`);
  console.log(`   Temporary password: SuperAdmin@12345`);
  console.log(`   (Must be changed on first login)`);

  // Create a sample Admin
  const adminHash = await bcrypt.hash('AdminUser@12345', 12);
  const admin = await prisma.user.upsert({
    where: { email: 'admin.user@sfms.local' },
    update: {},
    create: {
      name: 'Admin User',
      email: 'admin.user@sfms.local',
      passwordHash: adminHash,
      role: 'admin',
      status: 1,
      canUpload: 1,
      mustChangePw: 1,
    },
  });
  console.log(`✅ Admin created: ${admin.email}`);

  // Create a sample Regular User
  const userHash = await bcrypt.hash('RegularUser@1234', 12);
  const regularUser = await prisma.user.upsert({
    where: { email: 'user@sfms.local' },
    update: {},
    create: {
      name: 'Regular User',
      email: 'user@sfms.local',
      passwordHash: userHash,
      role: 'user',
      status: 1,
      canUpload: 0,
      mustChangePw: 1,
    },
  });
  console.log(`✅ Regular User created: ${regularUser.email}`);

  // Create sample folders
  const contracts = await prisma.folder.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      name: 'Contracts',
      createdBy: superAdmin.id,
    },
  });

  const reports = await prisma.folder.upsert({
    where: { id: '00000000-0000-0000-0000-000000000002' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000002',
      name: 'Reports',
      createdBy: superAdmin.id,
    },
  });

  console.log(`✅ Folders created: ${contracts.name}, ${reports.name}`);
  console.log('\n🎉 Seed complete!');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
