import { useState, useEffect, useCallback } from 'react';
import { SOSFeed } from '../components/SOSFeed';
import { AlertMap } from '../components/AlertMap';
import { ResponderPanel } from '../components/ResponderPanel';
import { Analytics } from '../components/Analytics';
import { Icons } from '../components/Icons';
import { useToast } from '../components/Toast';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export function Dashboard() {
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [dashboardData, setDashboardData] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [alertRefreshKey, setAlertRefreshKey] = useState(0);
  const [actionLoading, setActionLoading] = useState(null);
  const toast = useToast();

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await fetch(`${API_URL}/api/admin/dashboard`);
        const data = await res.json();
        setDashboardData(data);
      } catch (error) {
        console.error('Failed to fetch dashboard:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
    const interval = setInterval(fetchDashboard, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleSelectAlert = (alert) => {
    setSelectedAlert(alert);
  };

  const handleUpdateAlert = async (alertId, status) => {
    setActionLoading(status);
    try {
      const res = await fetch(`${API_URL}/api/sos/${alertId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });

      if (res.ok) {
        const updatedAlert = await res.json();
        // Update the selected alert with new status
        setSelectedAlert(prev => prev ? { ...prev, status } : null);
        // Trigger refresh of SOSFeed
        setAlertRefreshKey(k => k + 1);

        // Show success toast
        const messages = {
          acknowledged: { title: 'Alert Acknowledged', msg: 'You have acknowledged this emergency alert.' },
          responding: { title: 'Response Initiated', msg: 'Responders have been notified.' },
          resolved: { title: 'Alert Resolved', msg: 'This emergency has been marked as resolved.' }
        };
        const toastMsg = messages[status] || { title: 'Status Updated', msg: `Alert status changed to ${status}` };
        toast.success(toastMsg.title, toastMsg.msg);
      } else {
        toast.error('Update Failed', 'Could not update the alert status. Please try again.');
      }
    } catch (error) {
      console.error('Failed to update alert:', error);
      toast.error('Connection Error', 'Failed to connect to the server.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeselectAlert = useCallback(() => {
    setSelectedAlert(null);
  }, []);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: Icons.Map },
    { id: 'analytics', label: 'Analytics', icon: Icons.BarChart },
    { id: 'responders', label: 'Responders', icon: Icons.Users }
  ];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--admin-bg)' }}>
      {/* Header */}
      <header className="admin-header">
        <div className="admin-header-inner">
          <div className="admin-logo">
            <div className="admin-logo-icon">
              <Icons.Shield style={{ width: 22, height: 22 }} />
            </div>
            <div className="admin-logo-text">
              <h1>Disaster Response Center</h1>
              <p>NGO Admin Dashboard</p>
            </div>
          </div>

          {/* Quick Stats */}
          {dashboardData && (
            <div className="admin-quick-stats">
              <div className="admin-quick-stat">
                <div className="admin-quick-stat-value" style={{ color: 'var(--admin-danger)' }}>
                  {dashboardData.alerts?.pending || 0}
                </div>
                <div className="admin-quick-stat-label">Pending</div>
              </div>
              <div className="admin-quick-stat">
                <div className="admin-quick-stat-value" style={{ color: 'var(--admin-purple)' }}>
                  {dashboardData.alerts?.active || 0}
                </div>
                <div className="admin-quick-stat-label">Active</div>
              </div>
              <div className="admin-quick-stat">
                <div className="admin-quick-stat-value" style={{ color: 'var(--admin-success)' }}>
                  {dashboardData.responders?.available || 0}
                </div>
                <div className="admin-quick-stat-label">Available</div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--admin-space-3)' }}>
            <button className="admin-icon-btn admin-notification-badge" data-count={dashboardData?.alerts?.pending || 0}>
              <Icons.Bell />
            </button>
            <button className="admin-btn admin-btn-primary admin-btn-sm">
              <Icons.Radio style={{ width: 14, height: 14 }} />
              Broadcast Alert
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ maxWidth: '1600px', margin: 'var(--admin-space-4) auto 0' }}>
          <div className="admin-tabs">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`admin-tab ${activeTab === tab.id ? 'active' : ''}`}
                >
                  <Icon style={{ width: 16, height: 16, marginRight: 6, verticalAlign: 'middle' }} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="admin-main">
        {activeTab === 'overview' && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: '380px 1fr 340px',
            gap: 'var(--admin-space-6)'
          }}>
            {/* Left: SOS Feed */}
            <div>
              <SOSFeed
                onSelectAlert={handleSelectAlert}
                selectedAlertId={selectedAlert?.id}
                refreshKey={alertRefreshKey}
              />
            </div>

            {/* Center: Map & Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--admin-space-4)' }}>
              <AlertMap
                selectedAlert={selectedAlert}
                onAlertClick={handleSelectAlert}
              />

              {/* Selected Alert Actions */}
              {selectedAlert && (
                <div className="admin-card admin-slide-in">
                  <div className="admin-card-header">
                    <h2>Alert Actions</h2>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--admin-space-2)' }}>
                      <span
                        className={`admin-badge admin-badge-${
                          selectedAlert.severity === 'critical' ? 'danger' :
                          selectedAlert.severity === 'high' ? 'warning' :
                          selectedAlert.severity === 'medium' ? 'warning' : 'success'
                        }`}
                      >
                        {selectedAlert.severity}
                      </span>
                      <span className={`admin-badge admin-badge-${
                        selectedAlert.status === 'pending' ? 'warning' :
                        selectedAlert.status === 'responding' ? 'purple' :
                        selectedAlert.status === 'resolved' ? 'success' : 'primary'
                      }`}>
                        {selectedAlert.status}
                      </span>
                    </div>
                  </div>
                  <div className="admin-card-body">
                    <div style={{ marginBottom: 'var(--admin-space-4)' }}>
                      <p style={{ margin: 0, fontWeight: 500, marginBottom: 'var(--admin-space-2)' }}>
                        {selectedAlert.message || 'Emergency SOS'}
                      </p>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 'var(--admin-space-2)',
                        fontSize: 'var(--admin-text-sm)',
                        color: 'var(--admin-text-muted)'
                      }}>
                        <Icons.MapPin style={{ width: 14, height: 14 }} />
                        <span style={{ fontFamily: 'monospace' }}>
                          {selectedAlert.latitude?.toFixed(6)}, {selectedAlert.longitude?.toFixed(6)}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--admin-space-2)' }}>
                      <button
                        onClick={() => handleUpdateAlert(selectedAlert.id, 'acknowledged')}
                        disabled={selectedAlert.status !== 'pending' || actionLoading !== null}
                        className="admin-btn admin-btn-primary"
                        style={{ opacity: selectedAlert.status !== 'pending' ? 0.5 : 1 }}
                      >
                        {actionLoading === 'acknowledged' ? (
                          <span className="admin-spinner" style={{ width: 14, height: 14 }}></span>
                        ) : (
                          <Icons.Eye style={{ width: 14, height: 14 }} />
                        )}
                        {actionLoading === 'acknowledged' ? 'Updating...' : 'Acknowledge'}
                      </button>
                      <button
                        onClick={() => handleUpdateAlert(selectedAlert.id, 'responding')}
                        disabled={selectedAlert.status === 'resolved' || actionLoading !== null}
                        className="admin-btn"
                        style={{
                          background: 'var(--admin-purple)',
                          color: 'white',
                          opacity: selectedAlert.status === 'resolved' ? 0.5 : 1
                        }}
                      >
                        {actionLoading === 'responding' ? (
                          <span className="admin-spinner" style={{ width: 14, height: 14 }}></span>
                        ) : (
                          <Icons.Truck style={{ width: 14, height: 14 }} />
                        )}
                        {actionLoading === 'responding' ? 'Updating...' : 'Responding'}
                      </button>
                      <button
                        onClick={() => handleUpdateAlert(selectedAlert.id, 'resolved')}
                        disabled={selectedAlert.status === 'resolved' || actionLoading !== null}
                        className="admin-btn admin-btn-success"
                        style={{ opacity: selectedAlert.status === 'resolved' ? 0.5 : 1 }}
                      >
                        {actionLoading === 'resolved' ? (
                          <span className="admin-spinner" style={{ width: 14, height: 14 }}></span>
                        ) : (
                          <Icons.CheckCircle style={{ width: 14, height: 14 }} />
                        )}
                        {actionLoading === 'resolved' ? 'Updating...' : 'Resolve'}
                      </button>
                      <button
                        onClick={handleDeselectAlert}
                        disabled={actionLoading !== null}
                        className="admin-btn admin-btn-outline"
                      >
                        <Icons.X style={{ width: 14, height: 14 }} />
                        Deselect
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Responders */}
            <div>
              <ResponderPanel selectedAlert={selectedAlert} />
            </div>
          </div>
        )}

        {activeTab === 'analytics' && (
          <Analytics />
        )}

        {activeTab === 'responders' && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 'var(--admin-space-6)'
          }}>
            <ResponderPanel selectedAlert={selectedAlert} showFullList />
            <div className="admin-card">
              <div className="admin-card-header">
                <h2>Responder Management</h2>
              </div>
              <div className="admin-card-body">
                <div style={{
                  padding: 'var(--admin-space-6)',
                  textAlign: 'center',
                  color: 'var(--admin-text-muted)'
                }}>
                  <Icons.Users style={{
                    width: 48,
                    height: 48,
                    marginBottom: 'var(--admin-space-4)',
                    opacity: 0.3
                  }} />
                  <h3 style={{
                    margin: '0 0 var(--admin-space-2) 0',
                    fontSize: 'var(--admin-text-lg)',
                    fontWeight: 600,
                    color: 'var(--admin-text-secondary)'
                  }}>
                    Manage Your Team
                  </h3>
                  <p style={{ fontSize: 'var(--admin-text-sm)', margin: 0 }}>
                    Select an alert from the Overview tab, then assign responders from the panel on the left.
                  </p>
                </div>
                <div style={{
                  borderTop: '1px solid var(--admin-border)',
                  paddingTop: 'var(--admin-space-4)',
                  marginTop: 'var(--admin-space-4)'
                }}>
                  <h4 style={{
                    margin: '0 0 var(--admin-space-3) 0',
                    fontSize: 'var(--admin-text-sm)',
                    fontWeight: 600,
                    color: 'var(--admin-text-secondary)'
                  }}>
                    Quick Actions
                  </h4>
                  <ul style={{
                    margin: 0,
                    paddingLeft: 'var(--admin-space-5)',
                    color: 'var(--admin-text-secondary)',
                    fontSize: 'var(--admin-text-sm)'
                  }}>
                    <li style={{ marginBottom: 'var(--admin-space-2)' }}>Add new responders using the "+ Add" button</li>
                    <li style={{ marginBottom: 'var(--admin-space-2)' }}>Assign available responders to pending alerts</li>
                    <li style={{ marginBottom: 'var(--admin-space-2)' }}>Track responder locations and availability</li>
                    <li>Manage responder specialties (Medical, Rescue, Logistics)</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Connection Status */}
      <div style={{
        position: 'fixed',
        bottom: 'var(--admin-space-4)',
        right: 'var(--admin-space-4)',
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--admin-space-2)',
        padding: 'var(--admin-space-2) var(--admin-space-3)',
        background: 'var(--admin-surface)',
        borderRadius: 'var(--admin-radius-full)',
        boxShadow: 'var(--admin-shadow-md)',
        fontSize: 'var(--admin-text-xs)'
      }}>
        <span className="admin-status-dot online"></span>
        <span style={{ color: 'var(--admin-text-secondary)' }}>Live Updates Active</span>
      </div>
    </div>
  );
}

export default Dashboard;
