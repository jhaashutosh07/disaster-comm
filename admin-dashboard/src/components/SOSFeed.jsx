import { useState, useEffect } from 'react';
import { Icons } from './Icons';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const severityConfig = {
  critical: { color: '#dc2626', bg: '#fef2f2', label: 'Critical' },
  high: { color: '#f97316', bg: '#fff7ed', label: 'High' },
  medium: { color: '#eab308', bg: '#fefce8', label: 'Medium' },
  low: { color: '#22c55e', bg: '#f0fdf4', label: 'Low' }
};

const statusConfig = {
  pending: { color: '#f59e0b', label: 'Pending' },
  acknowledged: { color: '#3b82f6', label: 'Acknowledged' },
  responding: { color: '#8b5cf6', label: 'Responding' },
  resolved: { color: '#22c55e', label: 'Resolved' }
};

export function SOSFeed({ onSelectAlert, selectedAlertId, refreshKey = 0 }) {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  const fetchAlerts = async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    try {
      const params = filter !== 'all' ? `?status=${filter}` : '';
      const res = await fetch(`${API_URL}/api/sos${params}`);
      const data = await res.json();
      setAlerts(data);
    } catch (error) {
      console.error('Failed to fetch alerts:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 10000);
    return () => clearInterval(interval);
  }, [filter]);

  // Refresh when parent triggers via refreshKey
  useEffect(() => {
    if (refreshKey > 0) {
      fetchAlerts();
    }
  }, [refreshKey]);

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = (now - date) / 1000 / 60;

    if (diff < 1) return 'Just now';
    if (diff < 60) return `${Math.round(diff)}m ago`;
    if (diff < 1440) return `${Math.round(diff / 60)}h ago`;
    return date.toLocaleDateString();
  };

  const pendingCount = alerts.filter(a => a.status === 'pending').length;
  const criticalCount = alerts.filter(a => a.severity === 'critical').length;

  return (
    <div className="admin-card" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div className="admin-card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--admin-space-3)' }}>
          <Icons.AlertTriangle style={{
            width: 20,
            height: 20,
            color: pendingCount > 0 ? 'var(--admin-danger)' : 'var(--admin-text-muted)'
          }} />
          <div>
            <h2 style={{ margin: 0 }}>SOS Alerts</h2>
            <div style={{
              fontSize: 'var(--admin-text-xs)',
              color: 'var(--admin-text-muted)',
              marginTop: 2
            }}>
              {pendingCount > 0 && (
                <span style={{ color: 'var(--admin-danger)', fontWeight: 600 }}>
                  {pendingCount} pending
                </span>
              )}
              {pendingCount > 0 && criticalCount > 0 && ' · '}
              {criticalCount > 0 && (
                <span style={{ color: '#dc2626' }}>{criticalCount} critical</span>
              )}
            </div>
          </div>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="admin-select"
          style={{ width: 'auto', padding: '6px 10px', fontSize: 'var(--admin-text-xs)' }}
        >
          <option value="all">All</option>
          <option value="pending">Pending</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="responding">Responding</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      {/* Alert List */}
      <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
        {loading ? (
          <div className="admin-loading">
            <div className="admin-spinner"></div>
            <span>Loading alerts...</span>
          </div>
        ) : alerts.length === 0 ? (
          <div className="admin-empty">
            <Icons.CheckCircle className="admin-empty-icon" style={{ width: 48, height: 48 }} />
            <div className="admin-empty-title">No alerts found</div>
            <div className="admin-empty-text">
              {filter === 'all'
                ? 'No emergency alerts at this time'
                : `No ${filter} alerts`}
            </div>
          </div>
        ) : (
          alerts.map((alert) => {
            const severity = severityConfig[alert.severity] || severityConfig.medium;
            const status = statusConfig[alert.status] || statusConfig.pending;
            const isSelected = selectedAlertId === alert.id;
            const isPending = alert.status === 'pending';

            return (
              <div
                key={alert.id}
                onClick={() => onSelectAlert?.(alert)}
                className={`admin-alert-item ${isSelected ? 'selected' : ''} severity-${alert.severity}`}
                style={{
                  background: isSelected ? 'rgba(59, 130, 246, 0.05)' : severity.bg,
                  borderLeftColor: severity.color
                }}
              >
                {/* Header Row */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: 'var(--admin-space-2)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--admin-space-2)' }}>
                    <span
                      className="admin-badge"
                      style={{ background: severity.color, color: 'white' }}
                    >
                      {isPending && alert.severity === 'critical' && (
                        <span className="admin-pulse" style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: 'white',
                          marginRight: 4
                        }}></span>
                      )}
                      {alert.severity}
                    </span>
                    <span
                      className="admin-badge"
                      style={{ background: status.color, color: 'white' }}
                    >
                      {alert.status}
                    </span>
                  </div>
                  <span style={{
                    fontSize: 'var(--admin-text-xs)',
                    color: 'var(--admin-text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4
                  }}>
                    <Icons.Clock style={{ width: 12, height: 12 }} />
                    {formatTime(alert.created_at)}
                  </span>
                </div>

                {/* Message */}
                <p style={{
                  margin: '0 0 var(--admin-space-2) 0',
                  fontSize: 'var(--admin-text-sm)',
                  fontWeight: 500,
                  color: 'var(--admin-text)',
                  lineHeight: 1.4
                }}>
                  {alert.message || 'Emergency SOS'}
                </p>

                {/* Location */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--admin-space-2)',
                  fontSize: 'var(--admin-text-xs)',
                  color: 'var(--admin-text-muted)'
                }}>
                  <Icons.MapPin style={{ width: 12, height: 12 }} />
                  <span style={{ fontFamily: 'monospace' }}>
                    {alert.latitude?.toFixed(4)}, {alert.longitude?.toFixed(4)}
                  </span>
                  {alert.source === 'sms' && (
                    <span className="admin-badge admin-badge-outline" style={{
                      fontSize: 9,
                      padding: '1px 4px',
                      color: 'var(--admin-text-muted)'
                    }}>
                      SMS
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div style={{
        padding: 'var(--admin-space-3) var(--admin-space-5)',
        borderTop: '1px solid var(--admin-border)',
        background: 'var(--admin-bg)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <span style={{ fontSize: 'var(--admin-text-xs)', color: 'var(--admin-text-muted)' }}>
          {alerts.length} alert{alerts.length !== 1 ? 's' : ''}
        </span>
        <button
          onClick={() => fetchAlerts(true)}
          disabled={refreshing}
          className="admin-btn admin-btn-primary admin-btn-sm"
          style={{ gap: 'var(--admin-space-1)' }}
        >
          <Icons.RefreshCw style={{
            width: 12,
            height: 12,
            animation: refreshing ? 'admin-spin 1s linear infinite' : 'none'
          }} />
          {refreshing ? 'Refreshing' : 'Refresh'}
        </button>
      </div>
    </div>
  );
}

export default SOSFeed;
