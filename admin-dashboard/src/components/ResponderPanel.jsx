import { useState, useEffect } from 'react';
import { Icons } from './Icons';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const specialtyConfig = {
  medical: { icon: Icons.Heart, color: '#dc2626', label: 'Medical' },
  rescue: { icon: Icons.Shield, color: '#f97316', label: 'Rescue' },
  logistics: { icon: Icons.Package, color: '#3b82f6', label: 'Logistics' }
};

export function ResponderPanel({ selectedAlert, showFullList }) {
  const [responders, setResponders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newResponder, setNewResponder] = useState({
    organization: '',
    specialty: 'rescue',
    user_id: ''
  });

  const fetchResponders = async () => {
    try {
      const res = await fetch(`${API_URL}/api/admin/responders`);
      const data = await res.json();
      setResponders(data);
    } catch (error) {
      console.error('Failed to fetch responders:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResponders();
    const interval = setInterval(fetchResponders, 30000);
    return () => clearInterval(interval);
  }, []);

  const assignResponder = async (responderId) => {
    if (!selectedAlert) return;

    setAssigning(responderId);
    try {
      const res = await fetch(`${API_URL}/api/admin/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sos_alert_id: selectedAlert.id,
          responder_id: responderId
        })
      });

      if (res.ok) {
        fetchResponders();
      }
    } catch (error) {
      console.error('Assignment error:', error);
    } finally {
      setAssigning(null);
    }
  };

  const addResponder = async () => {
    if (!newResponder.organization || !newResponder.user_id) return;

    try {
      const res = await fetch(`${API_URL}/api/admin/responders?user_id=${newResponder.user_id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organization: newResponder.organization,
          specialty: newResponder.specialty
        })
      });

      if (res.ok) {
        setShowAddForm(false);
        setNewResponder({ organization: '', specialty: 'rescue', user_id: '' });
        fetchResponders();
      }
    } catch (error) {
      console.error('Add responder error:', error);
    }
  };

  const availableResponders = responders.filter(r => r.available);
  const busyResponders = responders.filter(r => !r.available);

  const ResponderItem = ({ responder, canAssign }) => {
    const specialty = specialtyConfig[responder.specialty] || specialtyConfig.rescue;
    const Icon = specialty.icon;
    const isAssigning = assigning === responder.id;

    return (
      <div style={{
        padding: 'var(--admin-space-3) var(--admin-space-4)',
        borderBottom: '1px solid var(--admin-border)',
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--admin-space-3)',
        opacity: responder.available ? 1 : 0.6
      }}>
        <div style={{
          width: 40,
          height: 40,
          borderRadius: 'var(--admin-radius-lg)',
          background: `${specialty.color}15`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}>
          <Icon style={{ width: 20, height: 20, color: specialty.color }} />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontWeight: 500,
            fontSize: 'var(--admin-text-sm)',
            marginBottom: 2
          }}>
            {responder.organization}
          </div>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--admin-space-2)',
            fontSize: 'var(--admin-text-xs)',
            color: 'var(--admin-text-muted)'
          }}>
            <span style={{ textTransform: 'capitalize' }}>{responder.specialty}</span>
            {!responder.available && (
              <>
                <span>·</span>
                <span style={{ color: 'var(--admin-warning)' }}>On Mission</span>
              </>
            )}
          </div>
        </div>

        {canAssign && responder.available && (
          <button
            onClick={() => assignResponder(responder.id)}
            disabled={!selectedAlert || isAssigning}
            className={`admin-btn admin-btn-sm ${selectedAlert ? 'admin-btn-primary' : 'admin-btn-outline'}`}
            style={{ flexShrink: 0 }}
          >
            {isAssigning ? (
              <div className="admin-spinner" style={{ width: 12, height: 12 }}></div>
            ) : (
              <>
                <Icons.Plus style={{ width: 12, height: 12 }} />
                Assign
              </>
            )}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="admin-card" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div className="admin-card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--admin-space-3)' }}>
          <Icons.Users style={{ width: 20, height: 20, color: 'var(--admin-primary)' }} />
          <div>
            <h2 style={{ margin: 0 }}>Responders</h2>
            <div style={{
              fontSize: 'var(--admin-text-xs)',
              color: 'var(--admin-text-muted)',
              marginTop: 2
            }}>
              <span style={{ color: 'var(--admin-success)' }}>
                {availableResponders.length} available
              </span>
              {busyResponders.length > 0 && (
                <> · {busyResponders.length} on mission</>
              )}
            </div>
          </div>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className={`admin-btn admin-btn-sm ${showAddForm ? 'admin-btn-outline' : 'admin-btn-success'}`}
        >
          {showAddForm ? (
            <>
              <Icons.X style={{ width: 12, height: 12 }} />
              Cancel
            </>
          ) : (
            <>
              <Icons.Plus style={{ width: 12, height: 12 }} />
              Add
            </>
          )}
        </button>
      </div>

      {/* Add Responder Form */}
      {showAddForm && (
        <div className="admin-slide-in" style={{
          padding: 'var(--admin-space-4)',
          background: 'var(--admin-bg)',
          borderBottom: '1px solid var(--admin-border)'
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--admin-space-3)' }}>
            <input
              type="text"
              placeholder="User ID"
              value={newResponder.user_id}
              onChange={(e) => setNewResponder({ ...newResponder, user_id: e.target.value })}
              className="admin-input"
            />
            <input
              type="text"
              placeholder="Organization Name"
              value={newResponder.organization}
              onChange={(e) => setNewResponder({ ...newResponder, organization: e.target.value })}
              className="admin-input"
            />
            <select
              value={newResponder.specialty}
              onChange={(e) => setNewResponder({ ...newResponder, specialty: e.target.value })}
              className="admin-select"
            >
              <option value="medical">Medical</option>
              <option value="rescue">Rescue</option>
              <option value="logistics">Logistics</option>
            </select>
            <button
              onClick={addResponder}
              disabled={!newResponder.organization || !newResponder.user_id}
              className="admin-btn admin-btn-primary"
            >
              <Icons.Plus style={{ width: 14, height: 14 }} />
              Add Responder
            </button>
          </div>
        </div>
      )}

      {/* Selected Alert Info */}
      {selectedAlert && (
        <div style={{
          padding: 'var(--admin-space-3) var(--admin-space-4)',
          background: 'var(--admin-warning-light)',
          borderBottom: '1px solid var(--admin-border)',
          fontSize: 'var(--admin-text-xs)',
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--admin-space-2)'
        }}>
          <Icons.Target style={{ width: 14, height: 14, color: 'var(--admin-warning)' }} />
          <span>
            <strong>Assigning to:</strong>{' '}
            {selectedAlert.message?.substring(0, 40) || 'Emergency SOS'}
          </span>
        </div>
      )}

      {/* Responder List */}
      <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
        {loading ? (
          <div className="admin-loading">
            <div className="admin-spinner"></div>
            <span>Loading responders...</span>
          </div>
        ) : responders.length === 0 ? (
          <div className="admin-empty">
            <Icons.Users className="admin-empty-icon" style={{ width: 48, height: 48 }} />
            <div className="admin-empty-title">No responders</div>
            <div className="admin-empty-text">Add responders to get started</div>
          </div>
        ) : (
          <>
            {/* Available Section */}
            {availableResponders.length > 0 && (
              <>
                <div style={{
                  padding: 'var(--admin-space-2) var(--admin-space-4)',
                  background: 'var(--admin-success-light)',
                  fontSize: 'var(--admin-text-xs)',
                  fontWeight: 600,
                  color: 'var(--admin-success)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--admin-space-2)'
                }}>
                  <span className="admin-status-dot online"></span>
                  Available ({availableResponders.length})
                </div>
                {availableResponders.map((responder) => (
                  <ResponderItem key={responder.id} responder={responder} canAssign />
                ))}
              </>
            )}

            {/* Busy Section */}
            {busyResponders.length > 0 && (
              <>
                <div style={{
                  padding: 'var(--admin-space-2) var(--admin-space-4)',
                  background: 'var(--admin-warning-light)',
                  fontSize: 'var(--admin-text-xs)',
                  fontWeight: 600,
                  color: 'var(--admin-warning)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--admin-space-2)'
                }}>
                  <span className="admin-status-dot busy"></span>
                  On Mission ({busyResponders.length})
                </div>
                {busyResponders.map((responder) => (
                  <ResponderItem key={responder.id} responder={responder} canAssign={false} />
                ))}
              </>
            )}
          </>
        )}
      </div>

      {/* Footer with summary */}
      <div style={{
        padding: 'var(--admin-space-3) var(--admin-space-4)',
        borderTop: '1px solid var(--admin-border)',
        background: 'var(--admin-bg)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontSize: 'var(--admin-text-xs)',
        color: 'var(--admin-text-muted)'
      }}>
        <span>{responders.length} total responders</span>
        <button
          onClick={fetchResponders}
          className="admin-icon-btn"
          style={{ width: 24, height: 24 }}
        >
          <Icons.RefreshCw style={{ width: 12, height: 12 }} />
        </button>
      </div>
    </div>
  );
}

export default ResponderPanel;
