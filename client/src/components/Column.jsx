import { Droppable, Draggable } from '@hello-pangea/dnd';
import { useSelector } from 'react-redux';
import { selectTasksByStatus } from '../store/tasksSlice.js';
import TaskCard from './TaskCard.jsx';

const DOT = {
  Pending: 'bg-slate-400',
  Processing: 'bg-blue-500',
  Done: 'bg-green-500',
};

export default function Column({ status, label, onAdd, onOpenTask }) {
  const tasks = useSelector(selectTasksByStatus(status));

  return (
    <div className="flex flex-col rounded-xl bg-slate-100/70 p-3">
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${DOT[status]}`} />
          <h2 className="text-sm font-semibold text-slate-700">{label}</h2>
          <span className="rounded-full bg-white px-2 py-0.5 text-xs text-slate-500">
            {tasks.length}
          </span>
        </div>
        <button
          onClick={onAdd}
          className="text-lg leading-none text-slate-400 hover:text-blue-600"
          title="Add task"
        >
          +
        </button>
      </div>

      <Droppable droppableId={status}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`min-h-[120px] flex-1 space-y-2 rounded-lg p-1 transition-colors ${
              snapshot.isDraggingOver ? 'bg-blue-50' : ''
            }`}
          >
            {tasks.map((task, index) => (
              <Draggable key={task.id} draggableId={task.id} index={index}>
                {(prov, snap) => (
                  <div
                    ref={prov.innerRef}
                    {...prov.draggableProps}
                    {...prov.dragHandleProps}
                    style={prov.draggableProps.style}
                  >
                    <TaskCard
                      task={task}
                      dragging={snap.isDragging}
                      onOpen={() => onOpenTask(task.id)}
                    />
                  </div>
                )}
              </Draggable>
            ))}
            {provided.placeholder}
            {tasks.length === 0 && !snapshot.isDraggingOver && (
              <p className="px-1 py-6 text-center text-xs text-slate-400">
                No tasks
              </p>
            )}
          </div>
        )}
      </Droppable>
    </div>
  );
}
