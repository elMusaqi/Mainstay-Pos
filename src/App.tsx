import GlobalHeader from './components/GlobalHeader';
import { useStore } from './store';
import { useSyncFirebase } from './hooks/useFirebase';
import CustomerView from './views/CustomerView';
import OwnerView from './views/OwnerView';
import KasirView from './views/KasirView';
import SwipeableToast from './components/mobile/SwipeableToast';
import { useEffect } from 'react';

export default function App() {
  useSyncFirebase();
  const view = useStore((state) => state.view);
  const setView = useStore((state) => state.setView);
  const setActiveTable = useStore((state) => state.setActiveTable);
  const toastMessage = useStore((state) => state.toastMessage);
  const dismissToast = useStore((state) => state.dismissToast);

  // Automatically detect table & session parameters from URL upon QR scan
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tableParam = params.get('table');
      const sessionParam = params.get('session');
      const viewParam = params.get('view');

      if (tableParam) {
        setActiveTable(tableParam, sessionParam || undefined);
        setView('customer');
      } else if (viewParam === 'customer' || viewParam === 'kasir' || viewParam === 'owner') {
        setView(viewParam);
      }
    }
  }, [setActiveTable, setView]);

  return (
    <div className="min-h-screen cafe-canvas-bg relative">
      <GlobalHeader />
      <main className="max-w-7xl mx-auto">
        {view === 'customer' && <CustomerView />}
        {view === 'kasir' && <KasirView />}
        {view === 'owner' && <OwnerView />}
      </main>

      {/* Native Swipe-to-Dismiss Toast Notification */}
      {toastMessage && (
        <SwipeableToast
          message={toastMessage}
          onDismiss={dismissToast}
          hasBottomNav={view === 'customer' || view === 'owner'}
        />
      )}
    </div>
  );
}
