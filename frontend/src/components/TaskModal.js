import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';

const TaskModal = ({ isOpen, onClose, onSave, task, users, tags }) => {
  const [selectedTags, setSelectedTags] = useState([]);
  const { register, handleSubmit, reset, setValue, watch } = useForm();

  useEffect(() => {
    if (task) {
      setValue('title', task.title || '');
      setValue('description', task.description || '');
      setValue('assigned_user_id', task.assigned_user_id || '');
      setValue('priority', task.priority || 'medium');
      setValue('due_date', task.due_date ? task.due_date.split('T')[0] : '');
      setValue('completed', task.completed || false);
      setSelectedTags(task.tags || []);
    } else {
      reset();
      setSelectedTags([]);
    }
  }, [task, setValue, reset]);

  const handleTagToggle = (tag) => {
    setSelectedTags(prev => {
      const isSelected = prev.some(t => t.id === tag.id);
      if (isSelected) {
        return prev.filter(t => t.id !== tag.id);
      } else {
        return [...prev, tag];
      }
    });
  };

  const onSubmit = (data) => {
    try {
      const taskData = {
        ...data,
        assigned_user_id: data.assigned_user_id ? parseInt(data.assigned_user_id) : null,
        due_date: data.due_date || null,
        tags: selectedTags,
      };
      onSave(taskData);
    } catch (error) {
      console.error('Error submitting task:', error);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            {task ? 'Edit Task' : 'Create New Task'}
          </h2>
          <button className="close-btn" onClick={onClose}>
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="form-group">
            <label className="form-label" htmlFor="title">
              Task Title *
            </label>
            <input
              {...register('title', { required: 'Title is required' })}
              className="form-input"
              placeholder="Enter task title"
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="description">
              Description
            </label>
            <textarea
              {...register('description')}
              className="form-textarea"
              placeholder="Enter task description"
              rows={3}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="assigned_user_id">
              Assign to
            </label>
            <select
              {...register('assigned_user_id')}
              className="form-select"
            >
              <option value="">Unassigned</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Priority</label>
            <select
              {...register('priority')}
              className="form-select"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="due_date">
              Due Date
            </label>
            <input
              {...register('due_date')}
              type="date"
              className="form-input"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Tags</label>
            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginTop: '0.5rem'
            }}>
              {tags.map((tag) => {
                const isSelected = selectedTags.some(t => t.id === tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => handleTagToggle(tag)}
                    style={{
                      padding: '0.25rem 0.75rem',
                      borderRadius: '20px',
                      border: '2px solid',
                      background: isSelected ? tag.color : 'transparent',
                      color: isSelected ? 'white' : tag.color,
                      borderColor: tag.color,
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    {tag.name}
                  </button>
                );
              })}
            </div>
          </div>

          {task && (
            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  {...register('completed')}
                  type="checkbox"
                />
                <span className="form-label" style={{ margin: 0 }}>
                  Mark as completed
                </span>
              </label>
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="btn">
              {task ? 'Update Task' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TaskModal;