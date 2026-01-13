import { useNavigate } from 'react-router-dom';
import { MessageList } from '../components/MessageList';
import { Navigation, Header } from '../components/Navigation';
import { useOfflineQueue } from '../hooks/useOfflineQueue';
import { Icons } from '../components/Icons';

export function Messages() {
  const navigate = useNavigate();
  const { syncNow, syncing, pendingCount } = useOfflineQueue();

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--color-bg)'
    }}>
      {/* Header */}
      <Header
        title="Messages"
        showBack
        onBack={() => navigate('/')}
        rightElement={
          pendingCount > 0 && (
            <button
              onClick={syncNow}
              disabled={syncing}
              className="btn btn-sm btn-outline"
              style={{ gap: 'var(--space-1)' }}
            >
              {syncing ? (
                <div className="spinner" style={{ width: '14px', height: '14px' }} />
              ) : (
                <Icons.Sync style={{ width: '14px', height: '14px' }} />
              )}
              <span>Sync</span>
            </button>
          )
        }
      />

      {/* Messages Section */}
      <main style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        padding: 'var(--space-4)',
        paddingBottom: '100px',
        maxWidth: '700px',
        width: '100%',
        margin: '0 auto'
      }}>
        <div style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column'
        }}>
          <MessageList />
        </div>
      </main>

      {/* Info Footer */}
      <div style={{
        position: 'fixed',
        bottom: '70px',
        left: 0,
        right: 0,
        padding: 'var(--space-2) var(--space-4)',
        background: 'var(--color-bg-secondary)',
        borderTop: '1px solid var(--color-border)',
        textAlign: 'center',
        fontSize: 'var(--text-xs)',
        color: 'var(--color-text-muted)'
      }}>
        <Icons.Shield style={{
          width: '12px',
          height: '12px',
          display: 'inline-block',
          marginRight: 'var(--space-1)',
          verticalAlign: 'middle'
        }} />
        Messages are encrypted and stored locally
      </div>

      {/* Bottom Navigation */}
      <Navigation />
    </div>
  );
}

export default Messages;
