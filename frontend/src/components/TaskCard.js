import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const TaskCard = ({ task, onEdit, onDelete, onComplete, isDragging = false }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging,
  } = useSortable({
    id: task.id.toString(),
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const getInitials = (name) => {
    if (!name) return '?';
    return name
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase();
  };

  const getPriorityClass = (priority) => {
    switch (priority) {
      case 'high':
        return 'priority-high';
      case 'medium':
        return 'priority-medium';
      case 'low':
        return 'priority-low';
      default:
        return 'priority-medium';
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return null;
    return new Date(dateString).toLocaleDateString();
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`task-card ${isSortableDragging || isDragging ? 'dragging' : ''} ${task.completed ? 'completed' : ''}`}
      {...attributes}
    >
      <div className="task-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
        <div
          className="task-title"
          style={{
            textDecoration: task.completed ? 'line-through' : 'none',
            opacity: task.completed ? 0.7 : 1,
            cursor: task.completed ? 'default' : 'pointer',
            flex: 1
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (!task.completed) {
              onEdit && onEdit();
            }
          }}
        >
          {task.title}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          {!task.completed && (
            <button
              className="complete-btn"
              onClick={(e) => {
                e.stopPropagation();
                onComplete && onComplete();
              }}
              style={{
                background: 'var(--accent-green)',
                color: 'white',
                border: 'none',
                borderRadius: '50%',
                width: '20px',
                height: '20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '12px',
                cursor: 'pointer',
                flexShrink: 0
              }}
              title="Mark as complete"
            >
              ✓
            </button>
          )}
          <div
            className="drag-handle"
            style={{
              cursor: 'grab',
              padding: '4px',
              color: 'var(--text-muted)',
              fontSize: '16px',
              userSelect: 'none',
              minWidth: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            {...listeners}
            title="Drag to move"
            onMouseDown={(e) => e.stopPropagation()}
          >
            ⋮⋮
          </div>
        </div>
      </div>

      {task.description && (
        <div className="task-description" style={{ opacity: task.completed ? 0.7 : 1 }}>
          {task.description}
        </div>
      )}

      {task.tags && task.tags.length > 0 && (
        <div className="task-tags">
          {task.tags.map((tag) => (
            <span
              key={tag.id}
              className="task-tag"
              style={{
                backgroundColor: task.completed ? '#94a3b8' : tag.color,
                opacity: task.completed ? 0.7 : 1
              }}
            >
              {tag.name}
            </span>
          ))}
        </div>
      )}

      <div className="task-meta">
        <div className="task-assignee">
          {task.assigned_user_name && (
            <>
              <div
                className="avatar"
                style={{
                  backgroundColor: task.completed ? '#94a3b8' : (task.assigned_user_color || '#6b7280'),
                  opacity: task.completed ? 0.7 : 1
                }}
              >
                {getInitials(task.assigned_user_name)}
              </div>
              <span className="assignee-name" style={{ opacity: task.completed ? 0.7 : 1 }}>
                {task.assigned_user_name}
              </span>
            </>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {task.due_date && (
            <span className="due-date" style={{
              fontSize: '0.75rem',
              color: 'var(--text-muted)',
              opacity: task.completed ? 0.7 : 1
            }}>
              {formatDate(task.due_date)}
            </span>
          )}
          <div className={`priority-indicator ${getPriorityClass(task.priority)}`} style={{ opacity: task.completed ? 0.5 : 1 }} />
        </div>
      </div>

      {!task.completed && (
        <div className="task-actions" style={{
          marginTop: '0.5rem',
          display: 'flex',
          gap: '0.5rem',
          opacity: 0,
          transition: 'opacity 0.2s'
        }}>
          <button
            className="btn-secondary"
            style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
            onClick={(e) => {
              e.stopPropagation();
              onEdit && onEdit();
            }}
          >
            Edit
          </button>
          <button
            className="btn-secondary"
            style={{
              padding: '0.25rem 0.5rem',
              fontSize: '0.75rem',
              backgroundColor: 'var(--accent-red)',
              color: 'white',
              border: 'none'
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (window.confirm('Are you sure you want to delete this task?')) {
                onDelete && onDelete();
              }
            }}
          >
            Delete
          </button>
        </div>
      )}

      <style jsx>{`
        .task-card:hover .task-actions {
          opacity: 1 !important;
        }
      `}</style>
    </div>
  );
};

export default TaskCard;