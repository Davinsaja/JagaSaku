import React, { Suspense, lazy } from 'react';
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import { StoreProvider, useStore } from './store';
import { Loader2 } from 'lucide-react';

const Layout = lazy(() => import('./components/Layout').then((m) => ({ default: m.Layout })));
const Landing = lazy(() => import('./pages/Landing').then((m) => ({ default: m.Landing })));
const Welcome = lazy(() => import('./pages/Welcome').then((m) => ({ default: m.Welcome })));
const Login = lazy(() => import('./pages/Login').then((m) => ({ default: m.Login })));
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const AddTransaction = lazy(() =>
  import('./pages/AddTransaction').then((m) => ({ default: m.AddTransaction }))
);
const Bills = lazy(() => import('./pages/Bills').then((m) => ({ default: m.Bills })));
const SplitBill = lazy(() => import('./pages/SplitBill').then((m) => ({ default: m.SplitBill })));
const SplitBillDetail = lazy(() =>
  import('./pages/SplitBillDetail').then((m) => ({ default: m.SplitBillDetail }))
);
const Reports = lazy(() => import('./pages/Reports').then((m) => ({ default: m.Reports })));
const Settings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })));
const Calendar = lazy(() => import('./pages/Calendar').then((m) => ({ default: m.Calendar })));
const Savings = lazy(() => import('./pages/Savings').then((m) => ({ default: m.Savings })));
const Guide = lazy(() => import('./pages/Guide').then((m) => ({ default: m.Guide })));

export function NeoBrutalLoader({ message = 'Memuat...' }: { message?: string }) {
  return (
    <div className="min-h-dvh bg-[#FDFCF8] text-[#1A1A1A] flex items-center justify-center p-4">
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-2.5 bg-white border-2 border-[#1A1A1A] shadow-[3px_3px_0px_#1A1A1A] px-4 py-3 text-xs sm:text-sm font-bold text-[#1A1A1A]"
      >
        <Loader2 className="h-4 w-4 animate-spin shrink-0 text-[#1A1A1A]" />
        <span>{message}</span>
      </div>
    </div>
  );
}

function AuthGuard() {
  const { user, authLoading, isDeletingAccount, state } = useStore();
  const [showLogin, setShowLogin] = React.useState(false);

  React.useEffect(() => {
    if (!authLoading && !user) {
      setShowLogin(false);
      if (window.location.pathname !== '/' || window.location.search || window.location.hash) {
        window.history.replaceState(null, '', '/');
      }
    }
  }, [authLoading, user]);

  if (authLoading || isDeletingAccount) {
    return <NeoBrutalLoader message={isDeletingAccount ? 'Menghapus akun...' : 'Memuat...'} />;
  }

  if (!user) {
    if (!showLogin) {
      return (
        <Suspense fallback={<NeoBrutalLoader />}>
          <Welcome onGetStarted={() => setShowLogin(true)} />
        </Suspense>
      );
    }
    return (
      <Suspense fallback={<NeoBrutalLoader />}>
        <Login onBack={() => setShowLogin(false)} />
      </Suspense>
    );
  }

  if (!state.isConfigured) {
    return (
      <Suspense fallback={<NeoBrutalLoader />}>
        <Landing />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<NeoBrutalLoader />}>
      <Layout />
    </Suspense>
  );
}

function LazyPage({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<NeoBrutalLoader message="Membuka halaman..." />}>{children}</Suspense>;
}

const router = createBrowserRouter([
  {
    element: <AuthGuard />,
    children: [
      { path: '/dashboard', element: <LazyPage><Dashboard /></LazyPage> },
      { path: '/kalender', element: <LazyPage><Calendar /></LazyPage> },
      { path: '/celengan', element: <LazyPage><Savings /></LazyPage> },
      { path: '/catat', element: <LazyPage><AddTransaction /></LazyPage> },
      { path: '/tagihan', element: <LazyPage><Bills /></LazyPage> },
      { path: '/patungan', element: <LazyPage><SplitBill /></LazyPage> },
      { path: '/patungan/:id', element: <LazyPage><SplitBillDetail /></LazyPage> },
      { path: '/laporan', element: <LazyPage><Reports /></LazyPage> },
      { path: '/pengaturan', element: <LazyPage><Settings /></LazyPage> },
      { path: '/panduan', element: <LazyPage><Guide /></LazyPage> },
      { path: '*', element: <Navigate to="/dashboard" replace /> },
    ],
  },
]);

export default function App() {
  return (
    <StoreProvider>
      <RouterProvider router={router} />
    </StoreProvider>
  );
}
