import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useEffect } from 'react';
import { Home } from './pages/Home';
import { Messages } from './pages/Messages';
import { Settings } from './pages/Settings';
import { ToastProvider } from './components/Toast';
import { syncService } from './services/syncService';

function App() {
  // Start periodic sync and heartbeat
  useEffect(() => {
    // Sync every 2 minutes when online
    const stopSync = syncService.startPeriodicSync(120000);

    // Listen for sync events
    const unsubscribe = syncService.addListener((event) => {
      if (event.type === 'sync_complete') {
        console.log('Sync complete:', event.result);
      } else if (event.type === 'sync_error') {
        console.error('Sync error:', event.error);
      }
    });

    return () => {
      stopSync();
      unsubscribe();
    };
  }, []);

  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
