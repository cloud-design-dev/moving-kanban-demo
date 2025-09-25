-- Create database tables for the Moving Kanban Board

-- Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    avatar_color VARCHAR(7) DEFAULT '#3B82F6',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Boards table (predefined moving boards)
CREATE TABLE boards (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    position INTEGER NOT NULL,
    color VARCHAR(7) DEFAULT '#6B7280',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tasks table
CREATE TABLE tasks (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    board_id INTEGER REFERENCES boards(id) ON DELETE CASCADE,
    assigned_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    position INTEGER NOT NULL DEFAULT 0,
    priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    due_date DATE,
    completed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tags table
CREATE TABLE tags (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    color VARCHAR(7) DEFAULT '#10B981',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Task tags many-to-many relationship
CREATE TABLE task_tags (
    task_id INTEGER REFERENCES tasks(id) ON DELETE CASCADE,
    tag_id INTEGER REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (task_id, tag_id)
);

-- Insert default boards for moving
INSERT INTO boards (name, position, color) VALUES
    ('To Do', 1, '#6B7280'),
    ('Moving Information', 2, '#3B82F6'),
    ('To Pack', 3, '#F59E0B'),
    ('To Donate', 4, '#10B981'),
    ('To Recycle/Trash', 5, '#EF4444'),
    ('Done', 6, '#059669');

-- Insert sample users
INSERT INTO users (name, email, avatar_color) VALUES
    ('John Doe', 'john@example.com', '#3B82F6'),
    ('Jane Smith', 'jane@example.com', '#10B981'),
    ('Mike Johnson', 'mike@example.com', '#F59E0B'),
    ('Sarah Wilson', 'sarah@example.com', '#EF4444');

-- Insert common moving tags
INSERT INTO tags (name, color) VALUES
    ('Fragile', '#EF4444'),
    ('Heavy', '#F59E0B'),
    ('Important', '#3B82F6'),
    ('Kitchen', '#10B981'),
    ('Bedroom', '#8B5CF6'),
    ('Living Room', '#06B6D4'),
    ('Bathroom', '#EC4899'),
    ('Office', '#6B7280'),
    ('Garage', '#84CC16'),
    ('Urgent', '#DC2626');

-- Sample tasks
INSERT INTO tasks (title, description, board_id, assigned_user_id, position, priority) VALUES
    ('Research moving companies', 'Get quotes from at least 3 moving companies', 1, 1, 1, 'high'),
    ('Create inventory list', 'List all items to be moved', 1, 2, 2, 'high'),
    ('Update address everywhere', 'Bank, insurance, utilities, etc.', 2, 1, 1, 'medium'),
    ('Pack kitchen dishes', 'Wrap carefully and label boxes', 3, 3, 1, 'medium'),
    ('Donate old clothes', 'Go through closets and donate unused items', 4, 4, 1, 'low');

-- Add some task-tag relationships
INSERT INTO task_tags (task_id, tag_id) VALUES
    (4, 1), -- Pack kitchen dishes - Fragile
    (4, 4), -- Pack kitchen dishes - Kitchen
    (5, 6), -- Donate old clothes - Living Room
    (1, 3), -- Research moving companies - Important
    (3, 3); -- Update address - Important

-- Create indexes for better performance
CREATE INDEX idx_tasks_board_id ON tasks(board_id);
CREATE INDEX idx_tasks_assigned_user_id ON tasks(assigned_user_id);
CREATE INDEX idx_tasks_position ON tasks(position);
CREATE INDEX idx_task_tags_task_id ON task_tags(task_id);
CREATE INDEX idx_task_tags_tag_id ON task_tags(tag_id);