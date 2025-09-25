import React, { useState, useEffect } from 'react';
import { DndContext, DragOverlay, closestCorners } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import BoardColumn from './components/BoardColumn';
import TaskCard from './components/TaskCard';
import TaskModal from './components/TaskModal';
import DatabaseStats from './components/DatabaseStats';
import * as api from './api';

function App() {
  const [boards, setBoards] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [tags, setTags] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [selectedBoard, setSelectedBoard] = useState(null);
  const [editingTask, setEditingTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('theme') || 'light';
  });
  const [isDatabaseStatsOpen, setIsDatabaseStatsOpen] = useState(false);
  const [dbHealth, setDbHealth] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    loadData();
    checkDatabaseHealth();
    // Check health every 30 seconds
    const healthInterval = setInterval(checkDatabaseHealth, 30000);
    return () => clearInterval(healthInterval);
  }, []);

  const checkDatabaseHealth = async () => {
    try {
      const healthRes = await api.getDatabaseHealth();
      setDbHealth(healthRes.data);
    } catch (err) {
      setDbHealth({ status: 'error', error: err.message });
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [boardsRes, tasksRes, usersRes, tagsRes] = await Promise.all([
        api.getBoards(),
        api.getTasks(),
        api.getUsers(),
        api.getTags(),
      ]);
      setBoards(boardsRes.data);
      setTasks(tasksRes.data);
      setUsers(usersRes.data);
      setTags(tagsRes.data);
    } catch (err) {
      setError('Failed to load data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  const handleDragStart = (event) => {
    setActiveId(event.active.id);
  };

  const handleDragEnd = async (event) => {
    const { active, over } = event;
    setActiveId(null);

    if (!over) return;

    const activeTaskId = parseInt(active.id);
    const activeTask = tasks.find(task => task.id === activeTaskId);
    if (!activeTask) return;

    let newBoardId = activeTask.board_id;
    let newPosition = activeTask.position;
    let targetPosition = activeTask.position;

    // Determine the target board and position
    if (over.id.toString().startsWith('board-')) {
      // Dropped on a board column
      newBoardId = parseInt(over.id.replace('board-', ''));
      const boardTasks = tasks.filter(task => task.board_id === newBoardId && task.id !== activeTaskId);
      newPosition = boardTasks.length + 1;
    } else {
      // Dropped on another task
      const overTaskId = parseInt(over.id);
      const overTask = tasks.find(task => task.id === overTaskId);
      if (overTask && overTask.id !== activeTaskId) {
        newBoardId = overTask.board_id;
        targetPosition = overTask.position;
      }
    }

    // Only proceed if something actually changed
    if (newBoardId !== activeTask.board_id || targetPosition !== activeTask.position) {
      // Optimistically update UI
      const updatedTasks = [...tasks];
      const activeTaskIndex = updatedTasks.findIndex(task => task.id === activeTaskId);

      // Remove task from current position
      updatedTasks[activeTaskIndex] = { ...activeTask, board_id: newBoardId };

      // Get all tasks in the target board (excluding the moving task)
      const boardTasks = updatedTasks.filter(task =>
        task.board_id === newBoardId && task.id !== activeTaskId
      ).sort((a, b) => a.position - b.position);

      // Insert the task at the target position
      if (over.id.toString().startsWith('board-')) {
        // Append to end of board
        boardTasks.push(updatedTasks[activeTaskIndex]);
      } else {
        // Insert before the target task
        const insertIndex = boardTasks.findIndex(task => task.id === parseInt(over.id));
        if (insertIndex >= 0) {
          boardTasks.splice(insertIndex, 0, updatedTasks[activeTaskIndex]);
        } else {
          boardTasks.push(updatedTasks[activeTaskIndex]);
        }
      }

      // Reassign positions
      boardTasks.forEach((task, index) => {
        task.position = index + 1;
      });

      // Update the task in the main array
      updatedTasks[activeTaskIndex] = boardTasks.find(task => task.id === activeTaskId);

      setTasks(updatedTasks);

      try {
        // Send the reordered tasks to the backend
        await api.reorderTasks(boardTasks);
      } catch (err) {
        console.error('Failed to reorder tasks:', err);
        // Reload data on error to sync with backend
        await loadData();
      }
    }
  };

  const handleAddTask = (boardId) => {
    setSelectedBoard(boardId);
    setEditingTask(null);
    setIsTaskModalOpen(true);
  };

  const handleEditTask = (task) => {
    setEditingTask(task);
    setSelectedBoard(task.board_id);
    setIsTaskModalOpen(true);
  };

  const handleSaveTask = async (taskData) => {
    try {
      let savedTask;
      if (editingTask) {
        // For editing, preserve the current board_id unless explicitly changed
        const updateData = {
          ...taskData,
          board_id: taskData.board_id || editingTask.board_id
        };
        savedTask = await api.updateTask(editingTask.id, updateData);

        // Handle tag updates separately if tags were provided
        if (taskData.tags && taskData.tags.length >= 0) {
          // Remove existing tags and add new ones
          // This is a simplified approach - in production you might want more granular tag management
        }
      } else {
        savedTask = await api.createTask({ ...taskData, board_id: selectedBoard });
      }

      setIsTaskModalOpen(false);
      setEditingTask(null);
      setSelectedBoard(null);
      await loadData(); // Reload to get fresh data
    } catch (err) {
      console.error('Failed to save task:', err);
      alert('Failed to save task. Please try again.');
    }
  };

  const handleDeleteTask = async (taskId) => {
    try {
      await api.deleteTask(taskId);
      loadData();
    } catch (err) {
      console.error('Failed to delete task:', err);
    }
  };

  const handleCompleteTask = async (taskId) => {
    try {
      await api.completeTask(taskId);
      loadData();
    } catch (err) {
      console.error('Failed to complete task:', err);
    }
  };

  const activeTask = activeId ? tasks.find(task => task.id === parseInt(activeId)) : null;

  if (loading) {
    return <div className="loading">Loading your moving board...</div>;
  }

  if (error) {
    return <div className="error">{error}</div>;
  }

  return (
    <div className="app">
      <header className="header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <h1>🏠 Moving Kanban Board</h1>
          {dbHealth && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.25rem 0.5rem',
                borderRadius: '20px',
                background: dbHealth.status === 'healthy' ? '#dcfce7' : '#fef2f2',
                border: `1px solid ${dbHealth.status === 'healthy' ? '#22c55e' : '#ef4444'}`,
                fontSize: '0.75rem',
                cursor: 'pointer'
              }}
              onClick={() => setIsDatabaseStatsOpen(true)}
              title="Click to view database details"
            >
              <div
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: dbHealth.status === 'healthy' ? '#22c55e' : '#ef4444'
                }}
              />
              <span style={{ color: dbHealth.status === 'healthy' ? '#16a34a' : '#dc2626' }}>
                DB: {dbHealth.status}
              </span>
            </div>
          )}
        </div>
        <div className="header-actions">
          <button
            className="btn-secondary"
            onClick={() => setIsDatabaseStatsOpen(true)}
            style={{ fontSize: '0.875rem' }}
          >
            📊 DB Stats
          </button>
          <button className="theme-toggle" onClick={toggleTheme}>
            {theme === 'light' ? '🌙' : '☀️'}
          </button>
          <button className="btn" onClick={() => handleAddTask(1)}>
            + Add Task
          </button>
        </div>
      </header>

      <DndContext
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        collisionDetection={closestCorners}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="kanban-board">
          {boards.map((board) => {
            const boardTasks = tasks.filter(task => task.board_id === board.id);
            return (
              <SortableContext
                key={board.id}
                id={`board-${board.id}`}
                items={boardTasks.map(task => task.id.toString())}
                strategy={verticalListSortingStrategy}
              >
                <BoardColumn
                  board={board}
                  tasks={boardTasks}
                  onAddTask={() => handleAddTask(board.id)}
                  onEditTask={handleEditTask}
                  onDeleteTask={handleDeleteTask}
                  onCompleteTask={handleCompleteTask}
                />
              </SortableContext>
            );
          })}
        </div>

        <DragOverlay>
          {activeTask ? (
            <TaskCard
              task={activeTask}
              isDragging={true}
            />
          ) : null}
        </DragOverlay>
      </DndContext>

      {isTaskModalOpen && (
        <TaskModal
          isOpen={isTaskModalOpen}
          onClose={() => setIsTaskModalOpen(false)}
          onSave={handleSaveTask}
          task={editingTask}
          users={users}
          tags={tags}
        />
      )}

      <DatabaseStats
        isOpen={isDatabaseStatsOpen}
        onClose={() => setIsDatabaseStatsOpen(false)}
      />
    </div>
  );
}

export default App;