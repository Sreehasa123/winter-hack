import { getCurrentUser } from 'aws-amplify/auth';
import { useEffect } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { ElfTour } from './components/layout/ElfTour';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { ExchangeJourneyBar, ExchangeStepFooter } from './components/layout/ExchangeJourneyBar';
import { Navbar } from './components/layout/Navbar';
import { Toaster } from './components/ui/toast';
import { configureAmplifyClient } from './lib/amplifyClient';
import { mockEngine } from './lib/mockEngine';
import { AppRoutes } from './routes/AppRoutes';
import { useAppStore } from './store/useAppStore';

function AppShell() {
  const location = useLocation();
  const isLanding = location.pathname === '/';

  return (
    <div className="min-h-screen">
      {!isLanding && <Navbar />}
      {!isLanding && <ExchangeJourneyBar />}
      <AppRoutes />
      {!isLanding && <ExchangeStepFooter />}
      <ElfTour />
      <Toaster />
    </div>
  );
}

export default function App() {
  const setUser = useAppStore((s) => s.setUser);
  const setTourOpen = useAppStore((s) => s.setTourOpen);

  useEffect(() => {
    const { hasLiveBackend } = configureAmplifyClient();

    if (!hasLiveBackend) {
      const demo = mockEngine.getCurrentUser();
      setUser({
        userId: demo.userId,
        email: demo.email,
        displayName: demo.displayName,
      });
    } else {
      void getCurrentUser()
        .then((u) => {
          setUser({
            userId: u.userId,
            email: u.signInDetails?.loginId ?? '',
            displayName: u.signInDetails?.loginId?.split('@')[0] ?? 'Friend',
          });
        })
        .catch(() => setUser(null));
    }

    const seenTour = localStorage.getItem('secret_santa_tour_seen');
    if (!seenTour) {
      localStorage.setItem('secret_santa_tour_seen', '1');
      setTourOpen(true);
    }
  }, [setTourOpen, setUser]);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
