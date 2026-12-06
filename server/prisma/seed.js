import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@kanban.dev' },
    update: {},
    create: {
      email: 'admin@kanban.dev',
      name: 'Admin User',
      passwordHash,
      role: 'ADMIN',
    },
  });

  const member = await prisma.user.upsert({
    where: { email: 'member@kanban.dev' },
    update: {},
    create: {
      email: 'member@kanban.dev',
      name: 'Team Member',
      passwordHash,
      role: 'MEMBER',
    },
  });

  // Fresh demo workspace each run.
  const workspace = await prisma.workspace.create({
    data: {
      name: 'Demo Workspace',
      ownerId: admin.id,
      members: {
        create: [
          { userId: admin.id, role: 'ADMIN' },
          { userId: member.id, role: 'MEMBER' },
        ],
      },
    },
  });

  const now = new Date();
  const inDays = (d) => new Date(now.getTime() + d * 86400000);

  const samples = [
    { title: 'Set up database', status: 'Done', priority: 'HIGH', order: 0, assigneeId: admin.id },
    { title: 'Design board UI', status: 'Done', priority: 'MEDIUM', order: 1, assigneeId: member.id },
    { title: 'Implement drag and drop', status: 'Processing', priority: 'HIGH', order: 0, assigneeId: admin.id, dueDate: inDays(2) },
    { title: 'Wire up Socket.io events', status: 'Processing', priority: 'URGENT', order: 1, assigneeId: member.id, dueDate: inDays(-1) },
    { title: 'Build analytics dashboard', status: 'Pending', priority: 'MEDIUM', order: 0, assigneeId: admin.id, dueDate: inDays(5) },
    { title: 'Write README', status: 'Pending', priority: 'LOW', order: 1 },
    { title: 'Overdue: ship v1', status: 'Pending', priority: 'URGENT', order: 2, dueDate: inDays(-3) },
  ];

  for (const s of samples) {
    await prisma.task.create({
      data: {
        workspaceId: workspace.id,
        description: `<p>Auto-generated sample task.</p>`,
        ...s,
      },
    });
  }

  // eslint-disable-next-line no-console
  console.log('Seed complete.');
  console.log('  Admin  : admin@kanban.dev  / password123');
  console.log('  Member : member@kanban.dev / password123');
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
