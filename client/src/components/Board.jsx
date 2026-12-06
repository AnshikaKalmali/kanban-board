import { useState } from 'react';
import { DragDropContext } from '@hello-pangea/dnd';
import { useDispatch, useSelector } from 'react-redux';
import { STATUSES, moveTaskLocal, updateTask, createTask } from '../store/tasksSlice.js';
import { fetchAnalytics } from '../store/analyticsSlice.js';
import Column from './Column.jsx';
import TaskModal from './TaskModal.jsx';

const LABELS = { Pending: 'Pending', Processing: 'In Progress', Done: 'Completed' };

export default function Board() {
  const dispatch = useDispatch();
  const activeId = useSelector((s) => s.workspaces.activeId);
  const status = useSelector((s) => s.tasks.status);
  const [openTaskId, setOpenTaskId] = useState(null);

  const onDragEnd = (result) => {
    const { source, destination, draggableId } = result;
    if (!destination) return;
    if (
      source.droppableId === destination.droppableId &&
      source.index === destination.index
    ) {
      return;
    }

    // 1) Optimistic local reorder for an instant UI response.
    dispatch(
      moveTaskLocal({
        taskId: draggableId,
        destStatus: destination.droppableId,
        destIndex: destination.index,
      })
    );

    // 2) Persist the move; server reindexes and broadcasts task_updated.
    dispatch(
      updateTask({
        taskId: draggableId,
        changes: { status: destination.droppableId, order: destination.index },
      })
    ).then(() => dispatch(fetchAnalytics(activeId)));
  };

  const quickAdd = (columnStatus) => {
    const title = prompt(`New task in "${LABELS[columnStatus]}":`);
    if (!title?.trim()) return;
    dispatch(
      createTask({ workspaceId: activeId, title: title.trim(), status: columnStatus })
    ).then(() => dispatch(fetchAnalytics(activeId)));
  };

  return (
    <>
      {status === 'loading' && (
        <p className="mb-3 text-sm text-slate-400">Loading tasks…</p>
      )}
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {STATUSES.map((s) => (
            <Column
              key={s}
              status={s}
              label={LABELS[s]}
              onAdd={() => quickAdd(s)}
              onOpenTask={setOpenTaskId}
            />
          ))}
        </div>
      </DragDropContext>

      {openTaskId && (
        <TaskModal taskId={openTaskId} onClose={() => setOpenTaskId(null)} />
      )}
    </>
  );
}
