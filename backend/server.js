const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const pool = require('./db');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Get all boards
app.get('/api/boards', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM boards ORDER BY position');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all tasks with associated data
app.get('/api/tasks', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        t.*,
        u.name as assigned_user_name,
        u.avatar_color as assigned_user_color,
        COALESCE(
          json_agg(
            json_build_object('id', tag.id, 'name', tag.name, 'color', tag.color)
          ) FILTER (WHERE tag.id IS NOT NULL),
          '[]'
        ) as tags
      FROM tasks t
      LEFT JOIN users u ON t.assigned_user_id = u.id
      LEFT JOIN task_tags tt ON t.id = tt.task_id
      LEFT JOIN tags tag ON tt.tag_id = tag.id
      GROUP BY t.id, u.name, u.avatar_color
      ORDER BY t.board_id, t.position
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create new task
app.post('/api/tasks', async (req, res) => {
  const { title, description, board_id, assigned_user_id, priority, due_date } = req.body;
  try {
    // Get next position for the board
    const positionResult = await pool.query(
      'SELECT COALESCE(MAX(position), 0) + 1 as next_position FROM tasks WHERE board_id = $1',
      [board_id]
    );
    const position = positionResult.rows[0].next_position;

    const result = await pool.query(
      `INSERT INTO tasks (title, description, board_id, assigned_user_id, position, priority, due_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [title, description, board_id, assigned_user_id, position, priority, due_date]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update task positions (for drag and drop) - MUST come before /:id routes
app.put('/api/tasks/reorder', async (req, res) => {
  const { tasks } = req.body;

  if (!tasks || !Array.isArray(tasks)) {
    return res.status(400).json({ error: 'Tasks array is required' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const task of tasks) {
      const taskId = Number(task.id);
      const position = Number(task.position);
      const boardId = Number(task.board_id);

      if (!taskId || !position || !boardId) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Invalid task data' });
      }

      const result = await client.query(
        'UPDATE tasks SET position = $1, board_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3 RETURNING id',
        [position, boardId, taskId]
      );

      if (result.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: `Task ${taskId} not found` });
      }
    }

    await client.query('COMMIT');
    res.json({ success: true });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Reorder error:', err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
});

// Update task
app.put('/api/tasks/:id', async (req, res) => {
  const { id } = req.params;
  const { title, description, board_id, assigned_user_id, priority, due_date, completed } = req.body;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Get current task to preserve position if not changing boards
    const currentTask = await client.query('SELECT * FROM tasks WHERE id = $1', [id]);
    if (currentTask.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Task not found' });
    }

    let finalBoardId = board_id || currentTask.rows[0].board_id;
    let finalPosition = currentTask.rows[0].position;

    // If task is being marked as completed, move to Done board
    if (completed && !currentTask.rows[0].completed) {
      const doneBoard = await client.query('SELECT id FROM boards WHERE name = $1', ['Done']);
      if (doneBoard.rows.length > 0) {
        finalBoardId = doneBoard.rows[0].id;
        // Get next position in Done board
        const positionResult = await client.query(
          'SELECT COALESCE(MAX(position), 0) + 1 as next_position FROM tasks WHERE board_id = $1',
          [finalBoardId]
        );
        finalPosition = positionResult.rows[0].next_position;
      }
    } else if (board_id && board_id !== currentTask.rows[0].board_id) {
      // If moving to a different board (but not completing), get next position
      const positionResult = await client.query(
        'SELECT COALESCE(MAX(position), 0) + 1 as next_position FROM tasks WHERE board_id = $1',
        [finalBoardId]
      );
      finalPosition = positionResult.rows[0].next_position;
    }

    const result = await client.query(
      `UPDATE tasks
       SET title = $1, description = $2, board_id = $3, assigned_user_id = $4,
           position = $5, priority = $6, due_date = $7, completed = $8, updated_at = CURRENT_TIMESTAMP
       WHERE id = $9 RETURNING *`,
      [title, description, finalBoardId, assigned_user_id, finalPosition, priority, due_date, completed || false, id]
    );

    await client.query('COMMIT');
    res.json(result.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
});

// Mark task as complete and move to Done board
app.put('/api/tasks/:id/complete', async (req, res) => {
  const { id } = req.params;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Get the Done board ID
    const doneBoard = await client.query('SELECT id FROM boards WHERE name = $1', ['Done']);
    if (doneBoard.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(500).json({ error: 'Done board not found' });
    }

    const doneBoardId = doneBoard.rows[0].id;

    // Get next position in Done board
    const positionResult = await client.query(
      'SELECT COALESCE(MAX(position), 0) + 1 as next_position FROM tasks WHERE board_id = $1',
      [doneBoardId]
    );
    const nextPosition = positionResult.rows[0].next_position;

    // Update task to completed and move to Done board
    const result = await client.query(
      `UPDATE tasks
       SET completed = true, board_id = $1, position = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3 RETURNING *`,
      [doneBoardId, nextPosition, id]
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Task not found' });
    }

    await client.query('COMMIT');
    res.json(result.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
});


// Delete task
app.delete('/api/tasks/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('DELETE FROM tasks WHERE id = $1 RETURNING *', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }
    res.json({ message: 'Task deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all users
app.get('/api/users', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM users ORDER BY name');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create new user
app.post('/api/users', async (req, res) => {
  const { name, email, avatar_color } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO users (name, email, avatar_color) VALUES ($1, $2, $3) RETURNING *',
      [name, email, avatar_color]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    if (err.code === '23505') {
      res.status(400).json({ error: 'Email already exists' });
    } else {
      res.status(500).json({ error: 'Server error' });
    }
  }
});

// Get all tags
app.get('/api/tags', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM tags ORDER BY name');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create new tag
app.post('/api/tags', async (req, res) => {
  const { name, color } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO tags (name, color) VALUES ($1, $2) RETURNING *',
      [name, color]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    if (err.code === '23505') {
      res.status(400).json({ error: 'Tag name already exists' });
    } else {
      res.status(500).json({ error: 'Server error' });
    }
  }
});

// Add tag to task
app.post('/api/tasks/:taskId/tags/:tagId', async (req, res) => {
  const { taskId, tagId } = req.params;
  try {
    await pool.query(
      'INSERT INTO task_tags (task_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [taskId, tagId]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Remove tag from task
app.delete('/api/tasks/:taskId/tags/:tagId', async (req, res) => {
  const { taskId, tagId } = req.params;
  try {
    await pool.query(
      'DELETE FROM task_tags WHERE task_id = $1 AND tag_id = $2',
      [taskId, tagId]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Database Details API - Perfect for Veeam Kasten Demo
app.get('/api/database/details', async (req, res) => {
  try {
    const [boardsRes, tasksRes, usersRes, tagsRes, taskTagsRes] = await Promise.all([
      pool.query('SELECT * FROM boards ORDER BY position'),
      pool.query(`
        SELECT
          t.*,
          u.name as assigned_user_name,
          u.email as assigned_user_email,
          u.avatar_color as assigned_user_color
        FROM tasks t
        LEFT JOIN users u ON t.assigned_user_id = u.id
        ORDER BY t.board_id, t.position
      `),
      pool.query('SELECT * FROM users ORDER BY name'),
      pool.query('SELECT * FROM tags ORDER BY name'),
      pool.query(`
        SELECT
          tt.task_id,
          tt.tag_id,
          t.title as task_title,
          tag.name as tag_name
        FROM task_tags tt
        JOIN tasks t ON tt.task_id = t.id
        JOIN tags tag ON tt.tag_id = tag.id
        ORDER BY tt.task_id, tag.name
      `)
    ]);

    // Get database statistics
    const statsRes = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM boards) as total_boards,
        (SELECT COUNT(*) FROM tasks) as total_tasks,
        (SELECT COUNT(*) FROM tasks WHERE completed = true) as completed_tasks,
        (SELECT COUNT(*) FROM tasks WHERE completed = false) as pending_tasks,
        (SELECT COUNT(*) FROM users) as total_users,
        (SELECT COUNT(*) FROM tags) as total_tags,
        (SELECT COUNT(*) FROM task_tags) as total_task_tags,
        (SELECT COUNT(*) FROM tasks WHERE assigned_user_id IS NOT NULL) as assigned_tasks,
        (SELECT COUNT(*) FROM tasks WHERE assigned_user_id IS NULL) as unassigned_tasks
    `);

    const dbDetails = {
      timestamp: new Date().toISOString(),
      database_name: 'moving_kanban',
      statistics: statsRes.rows[0],
      boards: boardsRes.rows,
      tasks: tasksRes.rows,
      users: usersRes.rows,
      tags: tagsRes.rows,
      task_tag_relationships: taskTagsRes.rows,
      summary: {
        boards_count: boardsRes.rows.length,
        tasks_per_board: boardsRes.rows.map(board => ({
          board_name: board.name,
          board_id: board.id,
          task_count: tasksRes.rows.filter(task => task.board_id === board.id).length
        })),
        users_with_tasks: usersRes.rows.map(user => ({
          user_name: user.name,
          user_id: user.id,
          assigned_tasks: tasksRes.rows.filter(task => task.assigned_user_id === user.id).length
        }))
      }
    };

    res.json(dbDetails);
  } catch (err) {
    console.error('Database details error:', err);
    res.status(500).json({ error: 'Failed to retrieve database details' });
  }
});

// Database Summary API - Compact view for quick status
app.get('/api/database/summary', async (req, res) => {
  try {
    const summary = await pool.query(`
      SELECT
        'Database Status' as metric,
        json_build_object(
          'total_boards', (SELECT COUNT(*) FROM boards),
          'total_tasks', (SELECT COUNT(*) FROM tasks),
          'completed_tasks', (SELECT COUNT(*) FROM tasks WHERE completed = true),
          'pending_tasks', (SELECT COUNT(*) FROM tasks WHERE completed = false),
          'total_users', (SELECT COUNT(*) FROM users),
          'total_tags', (SELECT COUNT(*) FROM tags),
          'database_name', 'moving_kanban',
          'timestamp', NOW()
        ) as data
    `);

    // Get board distribution
    const boardDistribution = await pool.query(`
      SELECT
        b.name as board_name,
        b.id as board_id,
        COUNT(t.id) as task_count,
        COUNT(CASE WHEN t.completed = true THEN 1 END) as completed_count
      FROM boards b
      LEFT JOIN tasks t ON b.id = t.board_id
      GROUP BY b.id, b.name, b.position
      ORDER BY b.position
    `);

    res.json({
      timestamp: new Date().toISOString(),
      database_name: 'moving_kanban',
      status: 'healthy',
      summary: summary.rows[0].data,
      board_distribution: boardDistribution.rows
    });
  } catch (err) {
    console.error('Database summary error:', err);
    res.json({
      timestamp: new Date().toISOString(),
      database_name: 'moving_kanban',
      status: 'error',
      error: err.message
    });
  }
});

// Database Health Check - Simple connectivity test
app.get('/api/database/health', async (req, res) => {
  try {
    const healthCheck = await pool.query('SELECT NOW() as current_time, version() as postgres_version');
    const tableCheck = await pool.query(`
      SELECT
        table_name,
        (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I', table_name), false, true, '')))[1]::text::int as row_count
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);

    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      database_name: 'moving_kanban',
      connection: 'active',
      server_time: healthCheck.rows[0].current_time,
      postgres_version: healthCheck.rows[0].postgres_version,
      tables: tableCheck.rows
    });
  } catch (err) {
    console.error('Database health check error:', err);
    res.status(500).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      database_name: 'moving_kanban',
      error: err.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});