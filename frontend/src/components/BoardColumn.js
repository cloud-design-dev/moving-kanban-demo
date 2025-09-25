import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import TaskCard from './TaskCard';

const BoardColumn = ({ board, tasks, onAddTask, onEditTask, onDeleteTask, onCompleteTask }) => {
  const { setNodeRef } = useDroppable({
    id: `board-${board.id}`,
  });

  return (
    <div className="board-column" ref={setNodeRef}>
      <div className="board-header">
        <div className="board-title">
          <div
            className="board-color"
            style={{ backgroundColor: board.color }}
          />
          {board.name}
        </div>
        <div className="task-count">
          {tasks.length}
        </div>
      </div>

      <div className="task-list">
        {tasks
          .sort((a, b) => a.position - b.position)
          .map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onEdit={() => onEditTask(task)}
              onDelete={() => onDeleteTask(task.id)}
              onComplete={() => onCompleteTask(task.id)}
            />
          ))}
      </div>

      <button
        className="add-task-btn"
        onClick={onAddTask}
      >
        + Add a task
      </button>
    </div>
  );
};

export default BoardColumn;