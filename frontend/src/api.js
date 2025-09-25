import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const getBoards = () => api.get('/api/boards');
export const getTasks = () => api.get('/api/tasks');
export const getUsers = () => api.get('/api/users');
export const getTags = () => api.get('/api/tags');

export const createTask = (taskData) => api.post('/api/tasks', taskData);
export const updateTask = (id, taskData) => api.put(`/api/tasks/${id}`, taskData);
export const deleteTask = (id) => api.delete(`/api/tasks/${id}`);
export const completeTask = (id) => api.put(`/api/tasks/${id}/complete`);
export const reorderTasks = (tasks) => api.put('/api/tasks/reorder', { tasks });

export const createUser = (userData) => api.post('/api/users', userData);
export const createTag = (tagData) => api.post('/api/tags', tagData);

export const addTagToTask = (taskId, tagId) => api.post(`/api/tasks/${taskId}/tags/${tagId}`);
export const removeTagFromTask = (taskId, tagId) => api.delete(`/api/tasks/${taskId}/tags/${tagId}`);

// Database monitoring endpoints
export const getDatabaseHealth = () => api.get('/api/database/health');
export const getDatabaseSummary = () => api.get('/api/database/summary');
export const getDatabaseDetails = () => api.get('/api/database/details');