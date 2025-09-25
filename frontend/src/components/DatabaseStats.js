import React, { useState, useEffect } from 'react';
import * as api from '../api';

const DatabaseStats = ({ isOpen, onClose }) => {
  const [health, setHealth] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const loadDatabaseStats = async () => {
    try {
      setLoading(true);
      setError(null);
      const [healthRes, summaryRes] = await Promise.all([
        api.getDatabaseHealth(),
        api.getDatabaseSummary(),
      ]);
      setHealth(healthRes.data);
      setSummary(summaryRes.data);
    } catch (err) {
      setError(err.message || 'Failed to load database stats');
      // Try to get what we can even if one fails
      try {
        const healthRes = await api.getDatabaseHealth();
        setHealth(healthRes.data);
      } catch (healthErr) {
        setHealth({ status: 'error', error: healthErr.message });
      }
      try {
        const summaryRes = await api.getDatabaseSummary();
        setSummary(summaryRes.data);
      } catch (summaryErr) {
        setSummary({ status: 'error', error: summaryErr.message });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadDatabaseStats();
    }
  }, [isOpen]);

  useEffect(() => {
    if (autoRefresh && isOpen) {
      const interval = setInterval(loadDatabaseStats, 5000); // Refresh every 5 seconds
      return () => clearInterval(interval);
    }
  }, [autoRefresh, isOpen]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'healthy':
        return '#10b981'; // green
      case 'unhealthy':
      case 'error':
        return '#ef4444'; // red
      default:
        return '#f59e0b'; // yellow
    }
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleString();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '800px' }}>
        <div className="modal-header">
          <h2 className="modal-title">🔍 Database Stats & Health</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem' }}>
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
              />
              Auto-refresh (5s)
            </label>
            <button
              className="btn-secondary"
              onClick={loadDatabaseStats}
              disabled={loading}
              style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}
            >
              {loading ? '🔄' : '↻'} Refresh
            </button>
            <button className="close-btn" onClick={onClose}>
              ×
            </button>
          </div>
        </div>

        {error && (
          <div style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#dc2626',
            padding: '0.75rem',
            borderRadius: '8px',
            marginBottom: '1rem',
            fontSize: '0.875rem'
          }}>
            ⚠️ {error}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
          {/* Database Health */}
          <div style={{
            background: 'var(--bg-tertiary)',
            padding: '1.5rem',
            borderRadius: '12px',
            border: '1px solid var(--border-primary)'
          }}>
            <h3 style={{
              margin: '0 0 1rem 0',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              color: 'var(--text-primary)'
            }}>
              <div
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '50%',
                  backgroundColor: health ? getStatusColor(health.status) : '#94a3b8'
                }}
              />
              Database Health
            </h3>

            {health ? (
              <div style={{ fontSize: '0.875rem', lineHeight: '1.6' }}>
                <div><strong>Status:</strong> {health.status}</div>
                <div><strong>Connection:</strong> {health.connection || 'unknown'}</div>
                {health.server_time && (
                  <div><strong>Server Time:</strong> {formatTimestamp(health.server_time)}</div>
                )}
                {health.postgres_version && (
                  <div style={{ marginTop: '0.5rem', fontSize: '0.75rem', opacity: 0.8 }}>
                    {health.postgres_version}
                  </div>
                )}
                {health.tables && (
                  <div style={{ marginTop: '1rem' }}>
                    <strong>Tables:</strong>
                    <div style={{ marginTop: '0.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.25rem', fontSize: '0.75rem' }}>
                      {health.tables.map((table) => (
                        <div key={table.table_name} style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>{table.table_name}:</span>
                          <span style={{ fontWeight: 'bold' }}>{table.row_count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {health.error && (
                  <div style={{ color: '#dc2626', marginTop: '0.5rem', fontSize: '0.75rem' }}>
                    Error: {health.error}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                {loading ? 'Loading...' : 'No data available'}
              </div>
            )}
          </div>

          {/* Database Summary */}
          <div style={{
            background: 'var(--bg-tertiary)',
            padding: '1.5rem',
            borderRadius: '12px',
            border: '1px solid var(--border-primary)'
          }}>
            <h3 style={{
              margin: '0 0 1rem 0',
              color: 'var(--text-primary)'
            }}>
              📊 Database Summary
            </h3>

            {summary?.summary ? (
              <div style={{ fontSize: '0.875rem', lineHeight: '1.6' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <div><strong>Boards:</strong> {summary.summary.total_boards}</div>
                  <div><strong>Users:</strong> {summary.summary.total_users}</div>
                  <div><strong>Total Tasks:</strong> {summary.summary.total_tasks}</div>
                  <div><strong>Tags:</strong> {summary.summary.total_tags}</div>
                  <div><strong>Completed:</strong> {summary.summary.completed_tasks}</div>
                  <div><strong>Pending:</strong> {summary.summary.pending_tasks}</div>
                </div>

                {summary.board_distribution && (
                  <div style={{ marginTop: '1rem' }}>
                    <strong>Tasks per Board:</strong>
                    <div style={{ marginTop: '0.5rem', fontSize: '0.75rem' }}>
                      {summary.board_distribution.map((board) => (
                        <div key={board.board_id} style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '0.25rem 0',
                          borderBottom: '1px solid var(--border-primary)'
                        }}>
                          <span>{board.board_name}:</span>
                          <span style={{ fontWeight: 'bold' }}>
                            {board.task_count} ({board.completed_count} done)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{
                  marginTop: '1rem',
                  fontSize: '0.75rem',
                  color: 'var(--text-muted)'
                }}>
                  Last updated: {formatTimestamp(summary.timestamp)}
                </div>
              </div>
            ) : (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                {loading ? 'Loading...' : summary?.error ? `Error: ${summary.error}` : 'No data available'}
              </div>
            )}
          </div>
        </div>

        <div style={{
          marginTop: '1.5rem',
          padding: '1rem',
          background: 'var(--bg-primary)',
          borderRadius: '8px',
          fontSize: '0.75rem',
          color: 'var(--text-muted)'
        }}>
          💡 <strong>Demo Tip:</strong> Use this panel to monitor database state before/after Kasten backup and restore operations.
          Auto-refresh helps track real-time changes during the demo.
        </div>
      </div>
    </div>
  );
};

export default DatabaseStats;