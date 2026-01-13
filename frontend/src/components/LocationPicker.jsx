import { useGeolocation } from '../hooks/useGeolocation';
import { Icons } from './Icons';

export function LocationPicker({ onLocationSelect, compact = false }) {
  const { location, error, loading, getCurrentLocation } = useGeolocation();

  const handleRefresh = async () => {
    try {
      const loc = await getCurrentLocation();
      if (onLocationSelect) {
        onLocationSelect(loc);
      }
    } catch (err) {
      console.error('Location error:', err);
    }
  };

  if (compact) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-2)',
        padding: 'var(--space-2) var(--space-3)',
        background: location ? 'var(--color-success-light)' : 'var(--color-bg-secondary)',
        borderRadius: 'var(--radius-lg)',
        fontSize: 'var(--text-sm)'
      }}>
        <Icons.MapPin style={{
          width: '16px',
          height: '16px',
          color: location ? 'var(--color-success)' : 'var(--color-text-muted)'
        }} />
        {location ? (
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)' }}>
            {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
          </span>
        ) : (
          <span style={{ color: 'var(--color-text-muted)' }}>
            {loading ? 'Getting location...' : 'Location unavailable'}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="card">
      <div className="card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <Icons.MapPin style={{ width: '20px', height: '20px', color: 'var(--color-info)' }} />
          <h3 style={{ margin: 0, fontSize: 'var(--text-base)', fontWeight: 600 }}>
            Your Location
          </h3>
        </div>
        <button
          onClick={handleRefresh}
          disabled={loading}
          className="btn btn-sm btn-outline"
        >
          {loading ? (
            <div className="spinner" style={{ width: '14px', height: '14px' }} />
          ) : (
            <Icons.Refresh style={{ width: '14px', height: '14px' }} />
          )}
          <span>{loading ? 'Getting...' : 'Refresh'}</span>
        </button>
      </div>

      <div className="card-body">
        {error && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            padding: 'var(--space-3)',
            background: 'var(--color-danger-light)',
            borderRadius: 'var(--radius-lg)',
            color: 'var(--color-danger-dark)',
            fontSize: 'var(--text-sm)',
            marginBottom: 'var(--space-4)'
          }}>
            <Icons.AlertTriangle style={{ width: '16px', height: '16px', flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {location ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 'var(--space-3)'
            }}>
              <div style={{
                padding: 'var(--space-3)',
                background: 'var(--color-bg-secondary)',
                borderRadius: 'var(--radius-lg)'
              }}>
                <div style={{
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-text-muted)',
                  marginBottom: 'var(--space-1)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em'
                }}>
                  Latitude
                </div>
                <div style={{
                  fontSize: 'var(--text-sm)',
                  fontWeight: 600,
                  fontFamily: 'var(--font-mono)'
                }}>
                  {location.latitude.toFixed(6)}
                </div>
              </div>

              <div style={{
                padding: 'var(--space-3)',
                background: 'var(--color-bg-secondary)',
                borderRadius: 'var(--radius-lg)'
              }}>
                <div style={{
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-text-muted)',
                  marginBottom: 'var(--space-1)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em'
                }}>
                  Longitude
                </div>
                <div style={{
                  fontSize: 'var(--text-sm)',
                  fontWeight: 600,
                  fontFamily: 'var(--font-mono)'
                }}>
                  {location.longitude.toFixed(6)}
                </div>
              </div>
            </div>

            {location.accuracy && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 'var(--space-2)',
                padding: 'var(--space-2)',
                background: 'var(--color-success-light)',
                borderRadius: 'var(--radius-md)',
                fontSize: 'var(--text-xs)',
                color: 'var(--color-success-dark)'
              }}>
                <Icons.Check style={{ width: '14px', height: '14px' }} />
                <span>Accuracy: ~{Math.round(location.accuracy)}m</span>
              </div>
            )}

            <a
              href={`https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}&zoom=16`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary btn-block"
            >
              <Icons.ExternalLink style={{ width: '16px', height: '16px' }} />
              <span>View on Map</span>
            </a>
          </div>
        ) : (
          <div className="empty-state" style={{ padding: 'var(--space-6)' }}>
            {loading ? (
              <>
                <div className="spinner spinner-lg" style={{ marginBottom: 'var(--space-4)' }} />
                <p>Getting your location...</p>
              </>
            ) : (
              <>
                <Icons.MapPin style={{
                  width: '48px',
                  height: '48px',
                  color: 'var(--color-text-muted)',
                  marginBottom: 'var(--space-3)'
                }} />
                <p style={{ marginBottom: 'var(--space-4)' }}>Location not available</p>
                <button onClick={handleRefresh} className="btn btn-primary">
                  Enable Location
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default LocationPicker;
