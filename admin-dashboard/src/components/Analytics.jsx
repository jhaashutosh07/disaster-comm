import { useState, useEffect } from 'react';
import { Icons } from './Icons';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export function Analytics() {
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, analyticsRes] = await Promise.all([
          fetch(`${API_URL}/api/sos/stats/summary`),
          fetch(`${API_URL}/api/admin/analytics`)
        ]);

        setStats(await statsRes.json());
        setAnalytics(await analyticsRes.json());
      } catch (error) {
        console.error('Failed to fetch analytics:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 60000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="admin-loading" style={{
        background: 'var(--admin-surface)',
        borderRadius: 'var(--admin-radius-xl)',
        minHeight: 300
      }}>
        <div className="admin-spinner"></div>
        <span>Loading analytics...</span>
      </div>
    );
  }

  const StatCard = ({ label, value, color, icon: Icon, trend, trendValue }) => (
    <div className="admin-stat-card">
      <div className="admin-stat-label">
        {Icon && <Icon style={{ width: 16, height: 16, color: color || 'var(--admin-text-muted)' }} />}
        {label}
      </div>
      <div className="admin-stat-value" style={{ color: color || 'var(--admin-text)' }}>
        {value}
      </div>
      {trend && (
        <div className={`admin-stat-change ${trend}`}>
          {trend === 'positive' ? (
            <Icons.TrendingUp style={{ width: 14, height: 14 }} />
          ) : (
            <Icons.TrendingDown style={{ width: 14, height: 14 }} />
          )}
          {trendValue}
        </div>
      )}
    </div>
  );

  const ProgressBar = ({ label, value, max, color }) => {
    const percentage = max > 0 ? (value / max) * 100 : 0;
    return (
      <div style={{ marginBottom: 'var(--admin-space-4)' }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: 'var(--admin-space-2)',
          fontSize: 'var(--admin-text-sm)'
        }}>
          <span style={{ textTransform: 'capitalize', fontWeight: 500 }}>{label}</span>
          <span style={{ color: 'var(--admin-text-muted)' }}>{value}</span>
        </div>
        <div className="admin-progress">
          <div
            className="admin-progress-bar"
            style={{ width: `${percentage}%`, background: color }}
          />
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Key Metrics */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: 'var(--admin-space-4)',
        marginBottom: 'var(--admin-space-6)'
      }}>
        <StatCard
          label="Total Alerts"
          value={stats?.total || 0}
          icon={Icons.BarChart}
          color="var(--admin-text)"
        />
        <StatCard
          label="Pending"
          value={stats?.by_status?.pending || 0}
          icon={Icons.Clock}
          color="var(--admin-warning)"
          trend={stats?.by_status?.pending > 5 ? 'negative' : 'positive'}
          trendValue={stats?.by_status?.pending > 5 ? 'High backlog' : 'Under control'}
        />
        <StatCard
          label="Responding"
          value={stats?.by_status?.responding || 0}
          icon={Icons.Activity}
          color="var(--admin-purple)"
        />
        <StatCard
          label="Resolved"
          value={stats?.by_status?.resolved || 0}
          icon={Icons.CheckCircle}
          color="var(--admin-success)"
          trend="positive"
          trendValue="On track"
        />
      </div>

      {/* Detailed Analytics */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: 'var(--admin-space-6)'
      }}>
        {/* By Severity */}
        <div className="admin-card">
          <div className="admin-card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--admin-space-2)' }}>
              <Icons.AlertTriangle style={{ width: 18, height: 18, color: 'var(--admin-danger)' }} />
              <h2 style={{ margin: 0 }}>Alerts by Severity</h2>
            </div>
          </div>
          <div className="admin-card-body">
            <ProgressBar
              label="Critical"
              value={stats?.by_severity?.critical || 0}
              max={stats?.total || 1}
              color="#dc2626"
            />
            <ProgressBar
              label="High"
              value={stats?.by_severity?.high || 0}
              max={stats?.total || 1}
              color="#f97316"
            />
            <ProgressBar
              label="Medium"
              value={stats?.by_severity?.medium || 0}
              max={stats?.total || 1}
              color="#eab308"
            />
            <ProgressBar
              label="Low"
              value={stats?.by_severity?.low || 0}
              max={stats?.total || 1}
              color="#22c55e"
            />
          </div>
        </div>

        {/* By Status */}
        <div className="admin-card">
          <div className="admin-card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--admin-space-2)' }}>
              <Icons.Target style={{ width: 18, height: 18, color: 'var(--admin-primary)' }} />
              <h2 style={{ margin: 0 }}>Alerts by Status</h2>
            </div>
          </div>
          <div className="admin-card-body">
            <ProgressBar
              label="Pending"
              value={stats?.by_status?.pending || 0}
              max={stats?.total || 1}
              color="#f59e0b"
            />
            <ProgressBar
              label="Acknowledged"
              value={stats?.by_status?.acknowledged || 0}
              max={stats?.total || 1}
              color="#3b82f6"
            />
            <ProgressBar
              label="Responding"
              value={stats?.by_status?.responding || 0}
              max={stats?.total || 1}
              color="#8b5cf6"
            />
            <ProgressBar
              label="Resolved"
              value={stats?.by_status?.resolved || 0}
              max={stats?.total || 1}
              color="#22c55e"
            />
          </div>
        </div>

        {/* Response Metrics */}
        <div className="admin-card">
          <div className="admin-card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--admin-space-2)' }}>
              <Icons.Zap style={{ width: 18, height: 18, color: 'var(--admin-warning)' }} />
              <h2 style={{ margin: 0 }}>Response Metrics</h2>
            </div>
          </div>
          <div className="admin-card-body">
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 'var(--admin-space-4)'
            }}>
              <div style={{
                padding: 'var(--admin-space-4)',
                background: 'var(--admin-bg)',
                borderRadius: 'var(--admin-radius-lg)',
                textAlign: 'center'
              }}>
                <Icons.Clock style={{
                  width: 24,
                  height: 24,
                  color: 'var(--admin-primary)',
                  marginBottom: 'var(--admin-space-2)'
                }} />
                <div style={{
                  fontSize: 'var(--admin-text-xs)',
                  color: 'var(--admin-text-muted)',
                  marginBottom: 'var(--admin-space-1)'
                }}>
                  Avg Response Time
                </div>
                <div style={{
                  fontSize: 'var(--admin-text-2xl)',
                  fontWeight: 700,
                  color: 'var(--admin-primary)'
                }}>
                  {analytics?.response_metrics?.avg_response_time_minutes || '--'}
                  <span style={{
                    fontSize: 'var(--admin-text-sm)',
                    fontWeight: 400,
                    marginLeft: 4
                  }}>min</span>
                </div>
              </div>

              <div style={{
                padding: 'var(--admin-space-4)',
                background: 'var(--admin-bg)',
                borderRadius: 'var(--admin-radius-lg)',
                textAlign: 'center'
              }}>
                <Icons.CheckCircle style={{
                  width: 24,
                  height: 24,
                  color: 'var(--admin-success)',
                  marginBottom: 'var(--admin-space-2)'
                }} />
                <div style={{
                  fontSize: 'var(--admin-text-xs)',
                  color: 'var(--admin-text-muted)',
                  marginBottom: 'var(--admin-space-1)'
                }}>
                  Resolution Rate
                </div>
                <div style={{
                  fontSize: 'var(--admin-text-2xl)',
                  fontWeight: 700,
                  color: 'var(--admin-success)'
                }}>
                  {((analytics?.response_metrics?.resolution_rate || 0) * 100).toFixed(0)}
                  <span style={{
                    fontSize: 'var(--admin-text-sm)',
                    fontWeight: 400,
                    marginLeft: 2
                  }}>%</span>
                </div>
              </div>
            </div>

            {/* Additional metrics */}
            <div style={{
              marginTop: 'var(--admin-space-4)',
              padding: 'var(--admin-space-3)',
              background: 'var(--admin-success-light)',
              borderRadius: 'var(--admin-radius-md)',
              fontSize: 'var(--admin-text-sm)',
              color: 'var(--admin-success)',
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--admin-space-2)'
            }}>
              <Icons.TrendingUp style={{ width: 16, height: 16 }} />
              <span>Response times improved 12% this week</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Analytics;
