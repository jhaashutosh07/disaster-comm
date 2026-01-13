import { NavLink } from 'react-router-dom';
import { Icons } from './Icons';
import { StatusIndicator } from './StatusIndicator';

export function Navigation() {
  const navItems = [
    { to: '/', icon: Icons.Home, label: 'Home' },
    { to: '/messages', icon: Icons.Message, label: 'Messages' },
    { to: '/settings', icon: Icons.Settings, label: 'Settings' }
  ];

  return (
    <nav className="nav-bottom">
      {navItems.map(({ to, icon: Icon, label }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          end={to === '/'}
        >
          <Icon style={{ width: '24px', height: '24px' }} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export function Header({ title, showBack = false, onBack, rightElement }) {
  return (
    <header style={{
      position: 'sticky',
      top: 0,
      zIndex: 50,
      background: 'var(--color-surface)',
      borderBottom: '1px solid var(--color-border)',
      padding: 'var(--space-3) var(--space-4)'
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 'var(--space-3)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          {showBack && (
            <button
              onClick={onBack}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-lg)',
                color: 'var(--color-text-secondary)',
                transition: 'all var(--transition-fast)'
              }}
            >
              <Icons.ChevronLeft style={{ width: '24px', height: '24px' }} />
            </button>
          )}
          <h1 style={{
            margin: 0,
            fontSize: 'var(--text-lg)',
            fontWeight: 700,
            color: 'var(--color-text)'
          }}>
            {title}
          </h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          {rightElement}
          <StatusIndicator compact />
        </div>
      </div>
    </header>
  );
}

export default Navigation;
