import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useOfflineQueue } from '../hooks/useOfflineQueue';
import { Icons } from './Icons';

export function StatusIndicator({ compact = false }) {
  const { isOnline, offlineDuration } = useNetworkStatus();
  const { pendingCount, syncing } = useOfflineQueue();

  if (compact) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
      }}>
        <div
          className={`status-dot ${isOnline ? 'online' : 'offline'} ${syncing ? 'syncing' : ''}`}
        />
        {pendingCount > 0 && (
          <span style={{
            fontSize: 'var(--text-xs)',
            color: 'var(--color-warning)',
            fontWeight: 600
          }}>
            {pendingCount}
          </span>
        )}
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--space-3)',
      padding: 'var(--space-3) var(--space-4)',
      background: isOnline ? 'var(--color-success-light)' : 'var(--color-danger-light)',
      borderRadius: 'var(--radius-full)',
      fontSize: 'var(--text-sm)',
      transition: 'all var(--transition-normal)'
    }}>
      {/* Connection Status */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-2)'
      }}>
        <div style={{
          width: '20px',
          height: '20px',
          color: isOnline ? 'var(--color-success)' : 'var(--color-danger)'
        }}>
          {isOnline ? <Icons.Wifi /> : <Icons.WifiOff />}
        </div>
        <span style={{
          fontWeight: 600,
          color: isOnline ? 'var(--color-success-dark)' : 'var(--color-danger-dark)'
        }}>
          {isOnline ? 'Connected' : 'Offline'}
        </span>
      </div>

      {/* Offline Duration */}
      {!isOnline && offlineDuration > 0 && (
        <span style={{
          color: 'var(--color-danger-dark)',
          opacity: 0.8
        }}>
          • {offlineDuration}m
        </span>
      )}

      {/* Pending Sync Count */}
      {pendingCount > 0 && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-1)',
          padding: 'var(--space-1) var(--space-2)',
          background: syncing ? 'var(--color-info)' : 'var(--color-warning)',
          color: 'white',
          borderRadius: 'var(--radius-full)',
          fontSize: 'var(--text-xs)',
          fontWeight: 600
        }}>
          {syncing && (
            <div style={{ width: '12px', height: '12px' }}>
              <Icons.Sync style={{ animation: 'spin 1s linear infinite' }} />
            </div>
          )}
          <span>{pendingCount} pending</span>
        </div>
      )}

      {/* SMS Fallback Warning */}
      {!isOnline && offlineDuration >= 5 && pendingCount > 0 && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-1)',
          padding: 'var(--space-1) var(--space-2)',
          background: 'var(--color-warning)',
          color: 'white',
          borderRadius: 'var(--radius-full)',
          fontSize: 'var(--text-xs)',
          fontWeight: 600
        }}>
          <Icons.Phone style={{ width: '12px', height: '12px' }} />
          <span>SMS Ready</span>
        </div>
      )}
    </div>
  );
}

export default StatusIndicator;
