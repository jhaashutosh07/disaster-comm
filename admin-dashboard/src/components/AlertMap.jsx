import { useState, useEffect } from 'react';
import { Icons } from './Icons';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const severityColors = {
  critical: '#dc2626',
  high: '#f97316',
  medium: '#eab308',
  low: '#22c55e'
};

export function AlertMap({ selectedAlert, onAlertClick }) {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        const res = await fetch(`${API_URL}/api/sos`);
        const data = await res.json();
        setAlerts(data);
      } catch (error) {
        console.error('Failed to fetch alerts:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchAlerts();
    const interval = setInterval(fetchAlerts, 30000);
    return () => clearInterval(interval);
  }, []);

  const activeAlerts = alerts.filter(a => a.status !== 'resolved');
  const pendingCount = alerts.filter(a => a.status === 'pending').length;

  return (
    <div className="admin-card">
      {/* Header */}
      <div className="admin-card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--admin-space-3)' }}>
          <Icons.Map style={{ width: 20, height: 20, color: 'var(--admin-primary)' }} />
          <div>
            <h2 style={{ margin: 0 }}>Alert Map</h2>
            <div style={{
              fontSize: 'var(--admin-text-xs)',
              color: 'var(--admin-text-muted)',
              marginTop: 2
            }}>
              {activeAlerts.length} active location{activeAlerts.length !== 1 ? 's' : ''}
            </div>
          </div>
        </div>
        {selectedAlert && (
          <a
            href={`https://www.openstreetmap.org/?mlat=${selectedAlert.latitude}&mlon=${selectedAlert.longitude}&zoom=15`}
            target="_blank"
            rel="noopener noreferrer"
            className="admin-btn admin-btn-primary admin-btn-sm"
          >
            <Icons.ExternalLink style={{ width: 12, height: 12 }} />
            Open in Maps
          </a>
        )}
      </div>

      {/* Map Container */}
      <div className="admin-map-container">
        {loading ? (
          <div className="admin-loading" style={{ height: '100%' }}>
            <div className="admin-spinner"></div>
            <span>Loading map...</span>
          </div>
        ) : (
          <>
            {/* Map placeholder message */}
            <div style={{
              position: 'absolute',
              top: 'var(--admin-space-3)',
              left: 'var(--admin-space-3)',
              padding: 'var(--admin-space-2) var(--admin-space-3)',
              background: 'rgba(255,255,255,0.95)',
              borderRadius: 'var(--admin-radius-md)',
              fontSize: 'var(--admin-text-xs)',
              color: 'var(--admin-text-muted)',
              boxShadow: 'var(--admin-shadow-sm)',
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--admin-space-2)'
            }}>
              <Icons.Map style={{ width: 14, height: 14 }} />
              Integrate Leaflet/Mapbox for production
            </div>

            {/* Alert markers */}
            {alerts.map((alert, index) => {
              const isSelected = selectedAlert?.id === alert.id;
              const color = severityColors[alert.severity] || severityColors.medium;
              const isPending = alert.status === 'pending';

              // Distribute markers in a grid pattern for demo
              const cols = 4;
              const row = Math.floor(index / cols);
              const col = index % cols;
              const left = 60 + col * 130 + (row % 2) * 40;
              const top = 60 + row * 90;

              return (
                <div
                  key={alert.id}
                  className={`admin-map-marker ${isSelected ? 'selected' : ''}`}
                  onClick={() => onAlertClick?.(alert)}
                  style={{
                    left: `${left}px`,
                    top: `${top}px`,
                    zIndex: isSelected ? 100 : 10
                  }}
                >
                  {/* Marker dot */}
                  <div
                    className={`admin-map-marker-dot ${isPending ? 'admin-pulse' : ''}`}
                    style={{ background: color }}
                  />

                  {/* Tooltip on select */}
                  {isSelected && (
                    <div className="admin-slide-in" style={{
                      position: 'absolute',
                      bottom: '100%',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      marginBottom: 'var(--admin-space-2)',
                      padding: 'var(--admin-space-2) var(--admin-space-3)',
                      background: 'white',
                      borderRadius: 'var(--admin-radius-md)',
                      boxShadow: 'var(--admin-shadow-md)',
                      whiteSpace: 'nowrap',
                      fontSize: 'var(--admin-text-xs)',
                      minWidth: 120
                    }}>
                      <div style={{
                        fontWeight: 600,
                        marginBottom: 'var(--admin-space-1)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 'var(--admin-space-2)'
                      }}>
                        <span style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          background: color
                        }}></span>
                        {alert.severity.toUpperCase()}
                      </div>
                      <div style={{
                        color: 'var(--admin-text-muted)',
                        maxWidth: 150,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}>
                        {alert.message?.substring(0, 30) || 'Emergency SOS'}
                      </div>
                      {/* Triangle pointer */}
                      <div style={{
                        position: 'absolute',
                        bottom: -6,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: 0,
                        height: 0,
                        borderLeft: '6px solid transparent',
                        borderRight: '6px solid transparent',
                        borderTop: '6px solid white'
                      }}></div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Legend */}
            <div className="admin-map-legend">
              <div className="admin-map-legend-title">Severity</div>
              {Object.entries(severityColors).map(([level, color]) => (
                <div key={level} className="admin-map-legend-item">
                  <div className="admin-map-legend-dot" style={{ background: color }}></div>
                  <span style={{ textTransform: 'capitalize' }}>{level}</span>
                </div>
              ))}
            </div>

            {/* Empty state */}
            {alerts.length === 0 && (
              <div style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                textAlign: 'center',
                color: 'var(--admin-text-muted)'
              }}>
                <Icons.MapPin style={{
                  width: 48,
                  height: 48,
                  marginBottom: 'var(--admin-space-3)',
                  opacity: 0.3
                }} />
                <div style={{ fontWeight: 500 }}>No alerts to display</div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Selected Alert Info */}
      {selectedAlert && (
        <div style={{
          padding: 'var(--admin-space-4) var(--admin-space-5)',
          borderTop: '1px solid var(--admin-border)',
          background: 'var(--admin-bg)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <div style={{
              fontWeight: 500,
              marginBottom: 'var(--admin-space-1)',
              color: 'var(--admin-text)'
            }}>
              Selected Alert
            </div>
            <div style={{
              fontSize: 'var(--admin-text-sm)',
              color: 'var(--admin-text-muted)',
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--admin-space-2)'
            }}>
              <Icons.MapPin style={{ width: 12, height: 12 }} />
              <span style={{ fontFamily: 'monospace' }}>
                {selectedAlert.latitude?.toFixed(6)}, {selectedAlert.longitude?.toFixed(6)}
              </span>
            </div>
          </div>
          <div style={{
            display: 'flex',
            gap: 'var(--admin-space-2)'
          }}>
            <button
              onClick={() => {
                const url = `https://www.google.com/maps/dir/?api=1&destination=${selectedAlert.latitude},${selectedAlert.longitude}`;
                window.open(url, '_blank');
              }}
              className="admin-btn admin-btn-outline admin-btn-sm"
            >
              <Icons.Truck style={{ width: 12, height: 12 }} />
              Get Directions
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default AlertMap;
