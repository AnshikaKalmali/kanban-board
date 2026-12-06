import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import {
  requireAuth,
  requireWorkspaceMember,
  requireWorkspaceAdmin,
} from '../middleware/auth.js';
import { emitToWorkspace } from '../socket.js';
import { buildAnalytics } from '../services/analytics.js';
import { createTaskInWorkspace } from '../services/tasks.js';

const router = Router();

router.use(requireAuth);

const createWorkspaceSchema = z.object({ name: z.string().min(1) });
const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(['ADMIN', 'MEMBER']).optional(),
});

// POST /api/workspaces -> create a workspace; creator becomes its ADMIN member.
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { name } = createWorkspaceSchema.parse(req.body);
    const workspace = await prisma.workspace.create({
      data: {
        name,
        ownerId: req.user.id,
        members: { create: { userId: req.user.id, role: 'ADMIN' } },
      },
      include: { members: { include: { user: { select: userSelect } } } },
    });
    res.status(201).json(workspace);
  })
);

// GET /api/workspaces -> workspaces the caller belongs to.
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const memberships = await prisma.workspaceMember.findMany({
      where: { userId: req.user.id },
      include: {
        workspace: {
          include: { _count: { select: { tasks: true, members: true } } },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });
    res.json(
      memberships.map((m) => ({ ...m.workspace, myRole: m.role }))
    );
  })
);

// GET /api/workspaces/:id -> single workspace with members (member-only).
router.get(
  '/:id',
  requireWorkspaceMember('id'),
  asyncHandler(async (req, res) => {
    const workspace = await prisma.workspace.findUnique({
      where: { id: req.params.id },
      include: { members: { include: { user: { select: userSelect } } } },
    });
    res.json({ ...workspace, myRole: req.membership.role });
  })
);

// GET /api/workspaces/:id/members (member-only)
router.get(
  '/:id/members',
  requireWorkspaceMember('id'),
  asyncHandler(async (req, res) => {
    const members = await prisma.workspaceMember.findMany({
      where: { workspaceId: req.params.id },
      include: { user: { select: userSelect } },
    });
    res.json(members);
  })
);

// POST /api/workspaces/:id/invite (admin-only) -> add an existing user by email.
router.post(
  '/:id/invite',
  requireWorkspaceMember('id'),
  requireWorkspaceAdmin,
  asyncHandler(async (req, res) => {
    const { email, role } = inviteSchema.parse(req.body);
    const invitee = await prisma.user.findUnique({ where: { email } });
    if (!invitee) throw new HttpError(404, 'No user with that email');

    const existing = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: { workspaceId: req.params.id, userId: invitee.id },
      },
    });
    if (existing) throw new HttpError(409, 'User is already a member');

    const member = await prisma.workspaceMember.create({
      data: {
        workspaceId: req.params.id,
        userId: invitee.id,
        role: role || 'MEMBER',
      },
      include: { user: { select: userSelect } },
    });
    res.status(201).json(member);
  })
);

// PUT /api/workspaces/:id/members/:userId (admin-only) -> change a member's role.
router.put(
  '/:id/members/:userId',
  requireWorkspaceMember('id'),
  requireWorkspaceAdmin,
  asyncHandler(async (req, res) => {
    const { role } = z.object({ role: z.enum(['ADMIN', 'MEMBER']) }).parse(req.body);
    const member = await prisma.workspaceMember.update({
      where: {
        workspaceId_userId: {
          workspaceId: req.params.id,
          userId: req.params.userId,
        },
      },
      data: { role },
      include: { user: { select: userSelect } },
    });
    res.json(member);
  })
);

// GET /api/workspaces/:id/tasks -> all tasks for the workspace (member-only).
router.get(
  '/:id/tasks',
  requireWorkspaceMember('id'),
  asyncHandler(async (req, res) => {
    const tasks = await prisma.task.findMany({
      where: { workspaceId: req.params.id },
      orderBy: [{ status: 'asc' }, { order: 'asc' }],
      include: taskInclude,
    });
    res.json(tasks);
  })
);

// POST /api/workspaces/:id/tasks -> create a task (member-only); emits task_created.
router.post(
  '/:id/tasks',
  requireWorkspaceMember('id'),
  asyncHandler(async (req, res) => {
    const task = await createTaskInWorkspace(req.params.id, req.body);
    emitToWorkspace(req.params.id, 'task_created', task);
    res.status(201).json(task);
  })
);

// GET /api/workspaces/:id/analytics -> aggregated statistics (member-only).
router.get(
  '/:id/analytics',
  requireWorkspaceMember('id'),
  asyncHandler(async (req, res) => {
    res.json(await buildAnalytics(req.params.id));
  })
);

export const userSelect = { id: true, email: true, name: true };

export const taskInclude = {
  assignee: { select: userSelect },
  subtasks: { orderBy: { order: 'asc' } },
  comments: {
    include: { user: { select: userSelect } },
    orderBy: { createdAt: 'asc' },
  },
};

export default router;
