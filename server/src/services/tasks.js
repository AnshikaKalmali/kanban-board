import { z } from 'zod';
import { prisma } from '../prisma.js';
import { HttpError } from '../utils/http.js';

const STATUSES = ['Pending', 'Processing', 'Done'];

const taskInclude = {
  assignee: { select: { id: true, email: true, name: true } },
  subtasks: { orderBy: { order: 'asc' } },
  comments: {
    include: { user: { select: { id: true, email: true, name: true } } },
    orderBy: { createdAt: 'asc' },
  },
};

const createSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  status: z.enum(STATUSES).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
});

export async function createTaskInWorkspace(workspaceId, body) {
  const data = createSchema.parse(body);
  const status = data.status || 'Pending';

  // New task goes to the bottom of its column.
  const count = await prisma.task.count({ where: { workspaceId, status } });

  const task = await prisma.task.create({
    data: {
      workspaceId,
      title: data.title,
      description: data.description ?? null,
      status,
      priority: data.priority || 'MEDIUM',
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
      assigneeId: data.assigneeId ?? null,
      order: count,
    },
    include: taskInclude,
  });
  return task;
}

const updateSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  status: z.enum(STATUSES).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  order: z.number().int().min(0).optional(),
});

/**
 * Update a task. When status and/or order change (a drag-and-drop move), we
 * reindex the affected column(s) inside a transaction so order values stay
 * contiguous and unique even when two clients move tasks at the same time.
 */
export async function updateTask(taskId, body) {
  const data = updateSchema.parse(body);

  return prisma.$transaction(async (tx) => {
    const task = await tx.task.findUnique({ where: { id: taskId } });
    if (!task) throw new HttpError(404, 'Task not found');

    const scalarFields = {};
    if (data.title !== undefined) scalarFields.title = data.title;
    if (data.description !== undefined) scalarFields.description = data.description;
    if (data.priority !== undefined) scalarFields.priority = data.priority;
    if (data.assigneeId !== undefined) scalarFields.assigneeId = data.assigneeId;
    if (data.dueDate !== undefined)
      scalarFields.dueDate = data.dueDate ? new Date(data.dueDate) : null;

    const movingColumns =
      data.status !== undefined && data.status !== task.status;
    const movingWithinColumn =
      !movingColumns && data.order !== undefined && data.order !== task.order;

    if (!movingColumns && !movingWithinColumn) {
      // Simple field update, no reordering needed.
      await tx.task.update({ where: { id: taskId }, data: scalarFields });
      return tx.task.findUnique({ where: { id: taskId }, include: taskInclude });
    }

    const destStatus = data.status ?? task.status;

    // All tasks currently in the destination column, excluding the moving task.
    const destTasks = (
      await tx.task.findMany({
        where: { workspaceId: task.workspaceId, status: destStatus, id: { not: taskId } },
        orderBy: { order: 'asc' },
      })
    );

    const targetIndex = clamp(
      data.order ?? destTasks.length,
      0,
      destTasks.length
    );
    destTasks.splice(targetIndex, 0, { id: taskId });

    // Reindex destination column 0..n and apply the moved task's new fields.
    for (let i = 0; i < destTasks.length; i++) {
      if (destTasks[i].id === taskId) {
        await tx.task.update({
          where: { id: taskId },
          data: { ...scalarFields, status: destStatus, order: i },
        });
      } else {
        await tx.task.update({ where: { id: destTasks[i].id }, data: { order: i } });
      }
    }

    // If the task left its original column, reindex that column too.
    if (movingColumns) {
      const sourceTasks = await tx.task.findMany({
        where: { workspaceId: task.workspaceId, status: task.status, id: { not: taskId } },
        orderBy: { order: 'asc' },
      });
      for (let i = 0; i < sourceTasks.length; i++) {
        await tx.task.update({ where: { id: sourceTasks[i].id }, data: { order: i } });
      }
    }

    return tx.task.findUnique({ where: { id: taskId }, include: taskInclude });
  });
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export { taskInclude };
