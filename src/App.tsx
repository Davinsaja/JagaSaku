import React, { Suspense, lazy } from 'react';
import { createBrowserRouter, RouterProvider, Navigate, useRouteError } from 'react-router-dom';
import { StoreProvider, useStore } from './store';
import { Loader2, RefreshCw } from 'lucide-react';
import { Layout } from './components/Layout';

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    const reloadKey = 'jagasaku_chunk_reload_at';
    try {
      const mod = await factory();
      try {
        sessionStorage.removeItem(reloadKey);
      } catch {
        // ignore storage errors
      }
      return mod;
    } catch (firstError) {
      try {
        await new Promise((resolve) => window.setTimeout(resolve, 250));
        return await factory();
      } catch (secondError) {
        const message =
          secondError instanceof Error ? secondError.message : String(secondError || '');
        const isChunkError =
          message.includes('Failed to fetch dynamically imported module') ||
          message.includes('Importing a module script failed') ||
          message.includes('Loading chunk');

        if (isChunkError) {
          try {
            const lastReload = Number(sessionStorage.getItem(reloadKey) || '0');
            if (!lastReload || Date.now() - lastReload > 15000) {
              sessionStorage.setItem(reloadKey, String(Date.now()));
              window.location.reload();
              return await new Promise<{ default: T }>(() => {});
            }
          } catch {
            // ignore storage errors
          }
        }
        throw firstError;
      }
    }
  });
}

const loadLanding = () => import('./pages/Landing').then((m) => ({ default: m.Landing }));
const loadWelcome = () => import('./pages/Welcome').then((m) => ({ default: m.Welcome }));
const loadLogin = () => import('./pages/Login').then((m) => ({ default: m.Login }));
const loadDashboard = () => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard }));

const Landing = lazyWithRetry(loadLanding);
const Welcome = lazyWithRetry(loadWelcome);
const Login = lazyWithRetry(loadLogin);
const Dashboard = lazyWithRetry(loadDashboard);
const AddTransaction = lazyWithRetry(() =>
  import('./pages/AddTransaction').then((m) => ({ default: m.AddTransaction }))
);
const Bills = lazyWithRetry(() => import('./pages/Bills').then((m) => ({ default: m.Bills })));
const SplitBill = lazyWithRetry(() =>
  import('./pages/SplitBill').then((m) => ({ default: m.SplitBill }))
);
const SplitBillDetail = lazyWithRetry(() =>
  import('./pages/SplitBillDetail').then((m) => ({ default: m.SplitBillDetail }))
);
const Reports = lazyWithRetry(() =>
  import('./pages/Reports').then((m) => ({ default: m.Reports }))
);
const Settings = lazyWithRetry(() =>
  import('./pages/Settings').then((m) => ({ default: m.Settings }))
);
const Calendar = lazyWithRetry(() =>
  import('./pages/Calendar').then((m) => ({ default: m.Calendar }))
);
const Savings = lazyWithRetry(() =>
  import('./pages/Savings').then((m) => ({ default: m.Savings }))
);
const Guide = lazyWithRetry(() => import('./pages/Guide').then((m) => ({ default: m.Guide })));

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

function RouteErrorFallback() {
  const error = useRouteError();
  const detail = error instanceof Error ? error.message : '';
  const isModuleFetchError =
    detail.includes('Failed to fetch dynamically imported module') ||
    detail.includes('Importing a module script failed') ||
    detail.includes('Loading chunk');

  return (
    <div className="min-h-dvh bg-[#FDFCF8] text-[#1A1A1A] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border-2 border-[#1A1A1A] shadow-[6px_6px_0px_#1A1A1A] p-6 space-y-4">
        <div className="inline-flex items-center gap-2">
          <img
            src="/favicon.svg?v=2"
            alt=""
            width={28}
            height={28}
            className="h-7 w-7 border-2 border-[#1A1A1A] bg-white shadow-[2px_2px_0px_#1A1A1A]"
          />
          <span className="text-sm font-display font-bold text-[#1A1A1A]">
            JagaSaku
          </span>
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-display font-bold text-[#1A1A1A]">
            {isModuleFetchError ? 'Halaman perlu dimuat ulang' : 'Terjadi kendala saat membuka halaman'}
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 font-medium leading-relaxed">
            {isModuleFetchError
              ? 'Ada pembaruan aplikasi atau koneksi terputus sementara saat memuat modul halaman.'
              : 'Coba muat ulang halaman agar aplikasi kembali normal.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="w-full min-h-[44px] bg-[#FFE66D] hover:bg-[#ffdf4d] border-2 border-[#1A1A1A] shadow-[3px_3px_0px_#1A1A1A] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#1A1A1A] inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <RefreshCw className="h-4 w-4 shrink-0" />
          <span>Muat Ulang Halaman</span>
        </button>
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
      void loadLogin();
      void loadLanding();
    } else if (!authLoading && user && !state.isConfigured) {
      void loadLanding();
      void loadDashboard();
    } else if (!authLoading && user) {
      void loadDashboard();
    }
  }, [authLoading, user, state.isConfigured]);

  if (authLoading || isDeletingAccount) {
    return <NeoBrutalLoader message={isDeletingAccount ? 'Menghapus akun...' : 'Memuat...'} />;
  }

  if (!user) {
    if (!showLogin) {
      return (
        <Suspense fallback={<NeoBrutalLoader />}>
          <div key="welcome-view" className="animate-page-enter">
            <Welcome onGetStarted={() => setShowLogin(true)} />
          </div>
        </Suspense>
      );
    }
    return (
      <Suspense fallback={<NeoBrutalLoader />}>
        <div key="login-view" className="animate-page-enter">
          <Login onBack={() => setShowLogin(false)} />
        </div>
      </Suspense>
    );
  }

  if (!state.isConfigured) {
    return (
      <Suspense fallback={<NeoBrutalLoader />}>
        <div key="setup-view" className="animate-page-enter">
          <Landing />
        </div>
      </Suspense>
    );
  }

  return <Layout />;
}

function LazyPage({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<NeoBrutalLoader message="Membuka halaman..." />}>{children}</Suspense>;
}

const router = createBrowserRouter([
  {
    element: <AuthGuard />,
    errorElement: <RouteErrorFallback />,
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
