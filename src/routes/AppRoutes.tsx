import { AnimatePresence } from 'framer-motion';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Auth from '../pages/Auth';
import CreateExchange from '../pages/CreateExchange';
import Dashboard from '../pages/Dashboard';
import ExchangeAdmin from '../pages/ExchangeAdmin';
import Join from '../pages/Join';
import Landing from '../pages/Landing';
import MyDraw from '../pages/MyDraw';
import Wishlist from '../pages/Wishlist';
import { useAppStore } from '../store/useAppStore';

function RequireAuth({ children }: { children: JSX.Element }) {
  const user = useAppStore((s) => s.user);
  if (!user) return <Navigate to="/auth" replace />;
  return children;
}

export function AppRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<Landing />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/join" element={<Join />} />
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <Dashboard />
            </RequireAuth>
          }
        />
        <Route
          path="/create"
          element={
            <RequireAuth>
              <CreateExchange />
            </RequireAuth>
          }
        />
        <Route
          path="/exchange/:exchangeId/admin"
          element={
            <RequireAuth>
              <ExchangeAdmin />
            </RequireAuth>
          }
        />
        <Route
          path="/exchange/:exchangeId/wishlist"
          element={
            <RequireAuth>
              <Wishlist />
            </RequireAuth>
          }
        />
        <Route
          path="/exchange/:exchangeId/draw"
          element={
            <RequireAuth>
              <MyDraw />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}
