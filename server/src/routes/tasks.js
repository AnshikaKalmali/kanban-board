import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { requireAuth } from '../middleware/auth.js';
import { emitToWorkspace } from '../socket.js';
import { updateTask, taskInclude } from '../services/tasks.js';

const router = Router();
router.use(requireAuth);

// Loads the task behind :id (or :taskId) and verifies the caller is a member
// of its workspace. 403 otherwise. Attaches req.task + req.workspaceId.
function requireTaskAccess(paramName = 'id') {
  return asyncHandler(async (req, _res, next) => {
    const task = await prisma.task.findUnique({
      where: { id: req.params[paramName] },
      include: taskInclude,
    });
    if (!task) throw new HttpError(404, 'Task not found');

    const member = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: task.workspaceId,
          userId: req.user.id,
        },
      },
    });
    if (!member) throw new HttpError(403, 'You do not have access to this task');

    req.task = task;
    req.workspaceId = task.workspaceId;
    next();
  });
}

// GET /api/tasks/:id
router.get(
  '/:id',
  requireTaskAccess('id'),
  asyncHandler(async (req, res) => res.json(req.task))
);

// PUT /api/tasks/:id -> update fields and/or move (status + order). Emits task_updated.
router.put(
  '/:id',
  requireTaskAccess('id'),
  asyncHandler(async (req, res) => {
    const updated = await updateTask(req.params.id, req.body);
    emitToWorkspace(req.workspaceId, 'task_updated', updated);
    res.json(updated);
  })
);

// DELETE /api/tasks/:id -> delete and reindex its column. Emits task_deleted.
router.delete(
  '/:id',
  requireTaskAccess('id'),
  asyncHandler(async (req, res) => {
    const { workspaceId, status } = req.task;
    await prisma.$transaction(async (tx) => {
      await tx.task.delete({ where: { id: req.params.id } });
      const remaining = await tx.task.findMany({
        where: { workspaceId, status },
        orderBy: { order: 'asc' },
      });
      for (let i = 0; i < remaining.length; i++) {
        await tx.task.update({ where: { id: remaining[i].id }, data: { order: i } });
      }
    });
    emitToWorkspace(workspaceId, 'task_deleted', { id: req.params.id, workspaceId });
    res.json({ id: req.params.id, deleted: true });
  })
);

/* ---------------------------- Subtasks ---------------------------- */

const subtaskSchema = z.object({ title: z.string().min(1) });

// POST /api/tasks/:id/subtasks
router.post(
  '/:id/subtasks',
  requireTaskAccess('id'),
  asyncHandler(async (req, res) => {
    const { title } = subtaskSchema.parse(req.body);
    const count = await prisma.subtask.count({ where: { taskId: req.params.id } });
    await prisma.subtask.create({
      data: { title, taskId: req.params.id, order: count },
    });
    const task = await reloadAndBroadcast(req.params.id, req.workspaceId);
    res.status(201).json(task);
  })
);

// PUT /api/tasks/:taskId/subtasks/:subtaskId -> toggle completion / rename
router.put(
  '/:taskId/subtasks/:subtaskId',
  requireTaskAccess('taskId'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      title: z.string().min(1).optional(),
      isCompleted: z.boolean().optional(),
    });
    const data = schema.parse(req.body);
    await prisma.subtask.update({ where: { id: req.params.subtaskId }, data });
    const task = await reloadAndBroadcast(req.params.taskId, req.workspaceId);
    res.json(task);
  })
);

// DELETE /api/tasks/:taskId/subtasks/:subtaskId
router.delete(
  '/:taskId/subtasks/:subtaskId',
  requireTaskAccess('taskId'),
  asyncHandler(async (req, res) => {
    await prisma.subtask.delete({ where: { id: req.params.subtaskId } });
    const task = await reloadAndBroadcast(req.params.taskId, req.workspaceId);
    res.json(task);
  })
);

/* ---------------------------- Comments ---------------------------- */

const commentSchema = z.object({ content: z.string().min(1) });

// POST /api/tasks/:id/comments
router.post(
  '/:id/comments',
  requireTaskAccess('id'),
  asyncHandler(async (req, res) => {
    const { content } = commentSchema.parse(req.body);
    await prisma.comment.create({
      data: { content, taskId: req.params.id, userId: req.user.id },
    });
    const task = await reloadAndBroadcast(req.params.id, req.workspaceId);
    res.status(201).json(task);
  })
);

// DELETE /api/tasks/:taskId/comments/:commentId (author only)
router.delete(
  '/:taskId/comments/:commentId',
  requireTaskAccess('taskId'),
  asyncHandler(async (req, res) => {
    const comment = await prisma.comment.findUnique({
      where: { id: req.params.commentId },
    });
    if (!comment || comment.taskId !== req.params.taskId) {
      throw new HttpError(404, 'Comment not found');
    }
    if (comment.userId !== req.user.id) {
      throw new HttpError(403, 'You can only delete your own comments');
    }
    await prisma.comment.delete({ where: { id: req.params.commentId } });
    const task = await reloadAndBroadcast(req.params.taskId, req.workspaceId);
    res.json(task);
  })
);

// Reload a task with relations and broadcast a task_updated event.
async function reloadAndBroadcast(taskId, workspaceId) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: taskInclude,
  });
  emitToWorkspace(workspaceId, 'task_updated', task);
  return task;
}

export default router;
