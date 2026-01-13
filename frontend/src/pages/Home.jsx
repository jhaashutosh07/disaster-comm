import { Link } from 'react-router-dom';
import { SOSButton } from '../components/SOSButton';
import { StatusIndicator } from '../components/StatusIndicator';
import { LocationPicker } from '../components/LocationPicker';
import { Navigation } from '../components/Navigation';
import { Icons } from '../components/Icons';
import { useOfflineQueue } from '../hooks/useOfflineQueue';

export function Home() {
  const { pendingCount } = useOfflineQueue();

  return (
    <div style={{
      minHeight: '100vh',
      paddingBottom: '80px',
      background: 'var(--color-bg)'
    }}>
      {/* Header */}
      <header style={{
        background: 'linear-gradient(135deg, var(--color-danger), #b91c1c)',
        color: 'white',
        padding: 'var(--space-6) var(--space-4)',
        paddingTop: 'calc(var(--space-6) + env(safe-area-inset-top, 0))'
      }}>
        <div style={{
          maxWidth: '500px',
          margin: '0 auto',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <h1 style={{
              margin: 0,
              fontSize: 'var(--text-xl)',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-2)'
            }}>
              <Icons.Shield style={{ width: '24px', height: '24px' }} />
              DisasterComm
            </h1>
            <p style={{
              margin: 0,
              marginTop: 'var(--space-1)',
              fontSize: 'var(--text-sm)',
              opacity: 0.9
            }}>
              Emergency Communication
            </p>
          </div>
          <StatusIndicator />
        </div>
      </header>

      {/* Main Content */}
      <main style={{
        maxWidth: '500px',
        margin: '0 auto',
        padding: 'var(--space-5) var(--space-4)'
      }}>
        {/* SOS Section */}
        <section style={{
          marginBottom: 'var(--space-6)',
          padding: 'var(--space-8) var(--space-4)',
          background: 'var(--color-surface)',
          borderRadius: 'var(--radius-2xl)',
          boxShadow: 'var(--shadow-lg)'
        }}>
          <SOSButton />
        </section>

        {/* Quick Actions */}
        <section style={{ marginBottom: 'var(--space-5)' }}>
          <h2 style={{
            fontSize: 'var(--text-sm)',
            fontWeight: 600,
            color: 'var(--color-text-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            marginBottom: 'var(--space-3)'
          }}>
            Quick Actions
          </h2>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 'var(--space-3)'
          }}>
            <Link
              to="/messages"
              className="card"
              style={{
                padding: 'var(--space-4)',
                textDecoration: 'none',
                color: 'var(--color-text)',
                transition: 'all var(--transition-fast)'
              }}
            >
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-lg)',
                background: 'var(--color-info-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 'var(--space-3)'
              }}>
                <Icons.Message style={{ width: '20px', height: '20px', color: 'var(--color-info)' }} />
              </div>
              <div style={{ fontWeight: 600, marginBottom: 'var(--space-1)' }}>Messages</div>
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                Communicate with responders
              </div>
              {pendingCount > 0 && (
                <div style={{
                  position: 'absolute',
                  top: 'var(--space-2)',
                  right: 'var(--space-2)',
                  width: '20px',
                  height: '20px',
                  borderRadius: '50%',
                  background: 'var(--color-warning)',
                  color: 'white',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {pendingCount}
                </div>
              )}
            </Link>

            <Link
              to="/settings"
              className="card"
              style={{
                padding: 'var(--space-4)',
                textDecoration: 'none',
                color: 'var(--color-text)',
                transition: 'all var(--transition-fast)'
              }}
            >
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-lg)',
                background: 'var(--color-bg-secondary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 'var(--space-3)'
              }}>
                <Icons.Settings style={{ width: '20px', height: '20px', color: 'var(--color-text-secondary)' }} />
              </div>
              <div style={{ fontWeight: 600, marginBottom: 'var(--space-1)' }}>Settings</div>
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                Profile & preferences
              </div>
            </Link>
          </div>
        </section>

        {/* Location Card */}
        <section style={{ marginBottom: 'var(--space-5)' }}>
          <LocationPicker />
        </section>

        {/* Safety Tips */}
        <section className="card" style={{ overflow: 'visible' }}>
          <div className="card-header" style={{
            background: 'var(--color-warning-light)',
            borderBottom: 'none'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <Icons.Info style={{ width: '18px', height: '18px', color: 'var(--color-warning-dark)' }} />
              <h3 style={{
                margin: 0,
                fontSize: 'var(--text-sm)',
                fontWeight: 600,
                color: 'var(--color-warning-dark)'
              }}>
                Safety Tips
              </h3>
            </div>
          </div>
          <div className="card-body" style={{ padding: 'var(--space-4)' }}>
            <ul style={{
              margin: 0,
              paddingLeft: 'var(--space-5)',
              fontSize: 'var(--text-sm)',
              color: 'var(--color-text-secondary)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-2)'
            }}>
              <li>Keep your phone charged during emergencies</li>
              <li>Enable location services for accurate help</li>
              <li>SOS works offline - syncs when connected</li>
              <li>After 5 min offline, SMS fallback activates</li>
            </ul>
          </div>
        </section>
      </main>

      {/* Bottom Navigation */}
      <Navigation />
    </div>
  );
}

export default Home;
