import { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { Icons } from './Icons';

// Toast Context
const ToastContext = createContext(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

// Toast Provider
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((toast) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { ...toast, id }]);

    // Auto-remove after duration
    setTimeout(() => {
      removeToast(id);
    }, toast.duration || 4000);

    return id;
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.map(t =>
      t.id === id ? { ...t, exiting: true } : t
    ));

    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 200);
  }, []);

  const toast = {
    success: (title, message) => addToast({ type: 'success', title, message }),
    error: (title, message) => addToast({ type: 'error', title, message }),
    warning: (title, message) => addToast({ type: 'warning', title, message }),
    info: (title, message) => addToast({ type: 'info', title, message }),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <ToastContainer toasts={toasts} onClose={removeToast} />
    </ToastContext.Provider>
  );
}

// Toast Container
function ToastContainer({ toasts, onClose }) {
  if (toasts.length === 0) return null;

  return (
    <div className="admin-toast-container">
      {toasts.map(toast => (
        <Toast key={toast.id} toast={toast} onClose={() => onClose(toast.id)} />
      ))}
    </div>
  );
}

// Individual Toast
function Toast({ toast, onClose }) {
  const icons = {
    success: Icons.CheckCircle,
    error: Icons.AlertTriangle,
    warning: Icons.AlertTriangle,
    info: Icons.Bell
  };

  const Icon = icons[toast.type] || icons.info;

  return (
    <div className={`admin-toast ${toast.type} ${toast.exiting ? 'exiting' : ''}`}>
      <div className="admin-toast-icon">
        <Icon />
      </div>
      <div className="admin-toast-content">
        <div className="admin-toast-title">{toast.title}</div>
        {toast.message && (
          <div className="admin-toast-message">{toast.message}</div>
        )}
      </div>
      <button className="admin-toast-close" onClick={onClose}>
        <Icons.X style={{ width: 14, height: 14 }} />
      </button>
    </div>
  );
}

export default ToastProvider;
