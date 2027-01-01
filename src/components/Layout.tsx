import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, Link, Outlet, useLocation } from 'react-router-dom';
import { cn, formatIDR } from '../lib/utils';
import { useStore } from '../store';
import { getUrgentBills } from '../lib/billUtils';
import { calculateCycleSummary, evaluateSurvivalStatus } from '../lib/cycleUtils';
import {
  Home,
  ReceiptText,
  Users,
  FileText,
  Settings,
  PlusCircle,
  Calendar,
  Coins,
  Menu as MenuIcon,
  X,
  HelpCircle,
  BellRing,
  Flame,
  AlertTriangle,
  Search,
} from 'lucide-react';
import {
  GlobalSearchModal,
  GlobalSearchProvider,
  GlobalSearchTrigger,
} from './GlobalSearchModal';

interface NavItem {
  name: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Utama',
    items: [
      { name: 'Beranda', path: '/dashboard', icon: Home },
      { name: 'Catat Transaksi', path: '/catat', icon: PlusCircle },
    ],
  },
  {
    label: 'Perencanaan',
    items: [
      { name: 'Tagihan', path: '/tagihan', icon: ReceiptText },
      { name: 'Celengan', path: '/celengan', icon: Coins },
      { name: 'Patungan', path: '/patungan', icon: Users },
      { name: 'Kalender', path: '/kalender', icon: Calendar },
    ],
  },
  {
    label: 'Ringkasan',
    items: [
      { name: 'Laporan', path: '/laporan', icon: FileText },
      { name: 'Pengaturan', path: '/pengaturan', icon: Settings },
      { name: 'Panduan', path: '/panduan', icon: HelpCircle },
    ],
  },
];

const mobileNavItems: NavItem[] = [
  { name: 'Beranda', path: '/dashboard', icon: Home },
  { name: 'Tagihan', path: '/tagihan', icon: ReceiptText },
  { name: 'Catat', path: '/catat', icon: PlusCircle },
  { name: 'Celengan', path: '/celengan', icon: Coins },
];

const routeTitles: Record<string, string> = {
  '/dashboard': 'Beranda',
  '/catat': 'Catat Transaksi',
  '/tagihan': 'Tagihan',
  '/celengan': 'Celengan',
  '/patungan': 'Patungan',
  '/kalender': 'Kalender',
  '/laporan': 'Laporan',
  '/pengaturan': 'Pengaturan',
  '/panduan': 'Panduan',
};

export function Layout() {
  const location = useLocation();
  const { state } = useStore();
  const isBillsPage = location.pathname === '/tagihan';
  const isDashboardPage = location.pathname === '/dashboard';
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [dismissBillNotice, setDismissBillNotice] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const urgentBills = useMemo(() => getUrgentBills(state.bills), [state.bills]);
  const urgentCount = urgentBills.length;

  const { allowanceAmount, totalIncome, totalSpent, remaining, dailySafeBudget } = useMemo(
    () =>
      calculateCycleSummary(
        state.settings.allowanceAmount,
        state.transactions,
        state.settings.cycleStartDate
      ),
    [state.settings.allowanceAmount, state.transactions, state.settings.cycleStartDate]
  );

  const survival = useMemo(
    () =>
      evaluateSurvivalStatus({
        allowanceAmount,
        totalIncome,
        totalSpent,
        remaining,
        survivalThreshold: state.settings.survivalThreshold,
      }),
    [allowanceAmount, totalIncome, totalSpent, remaining, state.settings.survivalThreshold]
  );
  const { isDeficit, isAlertMode, isConfigWarning } = survival;

  const currentPageTitle =
    routeTitles[location.pathname] ||
    (location.pathname.startsWith('/patungan/') ? 'Detail Patungan' : 'JagaSaku');

  // Close mobile menu drawer and scroll back to top whenever route or query changes
  useEffect(() => {
    setShowMobileMenu(false);
    setIsSearchOpen(false);
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [location.pathname, location.search]);

  // Global Ctrl+K / Cmd+K shortcut to open/toggle Global Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowMobileMenu(false);
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <GlobalSearchProvider
      value={{
        openSearch: () => {
          setShowMobileMenu(false);
          setIsSearchOpen(true);
        },
        closeSearch: () => setIsSearchOpen(false),
        isSearchOpen,
      }}
    >
      <div
        className={cn(
          'min-h-dvh text-[#1A1A1A] font-sans pb-24 md:pb-0 md:pl-60 lg:pl-64 flex flex-col',
          isAlertMode ? 'bg-[#FFF1F2]' : 'bg-[#FDFCF8]'
        )}
      >
      {/* Mobile Sticky Header (minimalist, single-line) */}
      <header
        className={cn(
          'md:hidden flex justify-between items-center px-3.5 h-14 border-b-2 sticky top-0 z-30',
          isAlertMode
            ? 'bg-[#FFE4E6] border-[#DC2626]'
            : 'bg-white border-[#1A1A1A]'
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <NavLink
            to="/dashboard"
            className={cn(
              'text-xs font-display font-bold tracking-tight px-2.5 py-1 brutal-border whitespace-nowrap shrink-0',
              isAlertMode ? 'bg-[#DC2626] text-white' : 'bg-[#FFE66D] text-[#1A1A1A]'
            )}
          >
            JagaSaku
          </NavLink>
          <span className="text-xs font-bold text-stone-700 leading-tight truncate">
            {currentPageTitle}
          </span>
          {(isAlertMode || isConfigWarning) &&
            (isConfigWarning ? (
              <Link
                to="/pengaturan#survival"
                title="Ambang survival disetel >= uang bulanan"
                className="inline-flex items-center gap-1 bg-[#FFE66D] text-[#1A1A1A] border border-[#1A1A1A] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide shrink-0 whitespace-nowrap"
              >
                <AlertTriangle className="h-2.5 w-2.5 text-[#1A1A1A] shrink-0" />
                <span>Cek Ambang</span>
              </Link>
            ) : (
              <span
                title={survival.badgeLabel}
                className="inline-flex items-center gap-1 bg-[#DC2626] text-white border border-[#1A1A1A] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide shrink-0 whitespace-nowrap"
              >
                <Flame className="h-2.5 w-2.5 text-[#FFE66D] shrink-0" />
                <span>{survival.shortLabel}</span>
              </span>
            ))}
        </div>
        <div className="flex items-center shrink-0">
          <GlobalSearchTrigger />
        </div>
      </header>

      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden md:flex flex-col w-60 lg:w-64 fixed inset-y-0 left-0 border-r-2 z-40 transition-colors',
          isAlertMode ? 'bg-[#FFF5F5] border-[#DC2626]' : 'bg-white border-[#1A1A1A]'
        )}
      >
        <div
          className={cn(
            'px-5 py-4 border-b-2',
            isAlertMode ? 'border-[#DC2626]' : 'border-[#1A1A1A]'
          )}
        >
          <NavLink to="/dashboard" className="block">
            <h1 className="text-2xl font-display font-bold tracking-tight text-[#1A1A1A]">
              JagaSaku
            </h1>
            <p className="text-xs text-stone-500 mt-0.5 font-medium">
              Pengatur Uang Anak Kos
            </p>
          </NavLink>
        </div>

        <div className="px-4 pt-3">
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="w-full h-10 px-3 bg-[#FDFCF8] hover:bg-[#FFE66D]/40 brutal-border shadow-[2px_2px_0px_#1A1A1A] flex items-center justify-between gap-2 text-xs font-bold text-stone-600 hover:text-[#1A1A1A] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 text-[#1A1A1A] shrink-0" />
              <span className="truncate">Cari cepat...</span>
            </span>
            <kbd className="text-[10px] font-bold bg-white border border-[#1A1A1A] px-1.5 py-0.5 text-[#1A1A1A] shrink-0">
              Ctrl K
            </kbd>
          </button>
        </div>

        {(isAlertMode || isConfigWarning) && (
          <div className="px-4 pt-4">
            {isConfigWarning ? (
              <Link
                to="/pengaturan#survival"
                className="block bg-[#FFE66D] text-[#1A1A1A] border-2 border-[#1A1A1A] shadow-[3px_3px_0px_#1A1A1A] px-3 py-2.5 hover:bg-[#ffdf4d] transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-[#1A1A1A] shrink-0" />
                    <span>Cek Ambang</span>
                  </span>
                  <span className="underline underline-offset-2 font-display">Ubah</span>
                </div>
              </Link>
            ) : (
              <Link
                to="/dashboard"
                className="block bg-[#DC2626] text-white border-2 border-[#1A1A1A] shadow-[3px_3px_0px_#1A1A1A] px-3 py-2.5 tabular-nums hover:bg-[#b91c1c] transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5 text-[#FFE66D] shrink-0" />
                    <span>{survival.badgeLabel}</span>
                  </span>
                  <span className="text-[#FFE66D] font-display">
                    {isDeficit ? 'Batas Rp 0/hr' : `Maks ${formatIDR(dailySafeBudget)}/hr`}
                  </span>
                </div>
              </Link>
            )}
          </div>
        )}

        <nav aria-label="Navigasi utama" className="flex-1 px-4 py-4 space-y-4 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-1 text-[11px] font-bold text-stone-500 tracking-wide">
                {group.label}
              </p>
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center px-3 py-2 text-sm font-bold border-2 transition-all whitespace-nowrap',
                      isActive
                        ? isAlertMode
                          ? 'bg-[#DC2626] text-white border-[#1A1A1A] translate-x-0.5 shadow-[2px_2px_0px_#1A1A1A]'
                          : 'bg-[#FFE66D] border-[#1A1A1A] translate-x-0.5 shadow-[2px_2px_0px_#1A1A1A]'
                        : isAlertMode
                        ? 'bg-white border-transparent hover:border-[#DC2626] hover:bg-[#FFE4E6]/50'
                        : 'bg-white border-transparent hover:border-[#1A1A1A] hover:bg-stone-50'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon
                        className={cn(
                          'mr-2.5 h-4 w-4 shrink-0',
                          isActive && isAlertMode ? 'text-[#FFE66D]' : 'text-[#1A1A1A]'
                        )}
                      />
                      <span className="flex-1">{item.name}</span>
                      {item.path === '/tagihan' && urgentCount > 0 && (
                        <span
                          aria-label={`${urgentCount} tagihan segera jatuh tempo`}
                          className="ml-2 min-w-[20px] h-5 px-1.5 bg-[#FF6B6B] text-white border border-[#1A1A1A] text-[10px] font-bold flex items-center justify-center tabular-nums"
                        >
                          {urgentCount}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col max-w-7xl w-full mx-auto p-3 sm:p-5 md:p-6 lg:p-8 overflow-x-clip">
        {(isAlertMode || isConfigWarning) && !isDashboardPage &&
          (isConfigWarning ? (
            <Link
              to="/pengaturan#survival"
              role="status"
              className="mb-3.5 sm:mb-4 bg-[#FFE66D] text-[#1A1A1A] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold hover:bg-[#ffdf4d] transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <AlertTriangle className="h-3.5 w-3.5 text-[#1A1A1A] shrink-0" />
                <span className="truncate">Ambang disetel ≥ uang bulanan</span>
              </span>
              <span className="underline underline-offset-2 whitespace-nowrap shrink-0">
                Ubah Ambang
              </span>
            </Link>
          ) : (
            <Link
              to="/dashboard"
              role="status"
              className="mb-3.5 sm:mb-4 bg-[#DC2626] text-white border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold tabular-nums hover:bg-[#b91c1c] transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Flame className="h-3.5 w-3.5 text-[#FFE66D] shrink-0" />
                <span>{isDeficit ? `Minus ${formatIDR(Math.abs(remaining))}` : 'Mode Survival'}</span>
              </span>
              <span className="text-[#FFE66D] whitespace-nowrap shrink-0">
                {isDeficit ? 'Batas Rp 0/hr' : `Maks ${formatIDR(dailySafeBudget)}/hr`}
              </span>
            </Link>
          ))}
        {urgentCount > 0 && !isBillsPage && !dismissBillNotice && (
          <div
            role="alert"
            className="mb-3.5 sm:mb-4 bg-[#FFE66D]/45 border-2 border-[#1A1A1A] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs font-bold text-[#1A1A1A]"
          >
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              <BellRing className="h-4 w-4 text-[#DC2626] shrink-0 mt-0.5 sm:mt-0" />
              <span className="leading-snug">
                {urgentCount === 1
                  ? `${urgentBills[0].bill.name} ${urgentBills[0].info.statusLabel.toLowerCase()}.`
                  : `${urgentCount} tagihan mendekati / lewat jatuh tempo.`}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/tagihan"
                className="underline underline-offset-2 font-bold text-[#1A1A1A] whitespace-nowrap"
              >
                Lihat
              </Link>
              <button
                type="button"
                onClick={() => setDismissBillNotice(true)}
                aria-label="Tutup pemberitahuan tagihan"
                className="p-0.5 hover:opacity-70 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
        <div key={location.pathname} className="flex-1 flex flex-col h-full w-full">
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Nav (5 items, >=44px touch targets) */}
      <nav
        aria-label="Navigasi bawah"
        className={cn(
          'md:hidden fixed bottom-0 inset-x-0 border-t-2 z-30 pb-safe transition-colors',
          isAlertMode ? 'bg-[#FFF5F5] border-[#DC2626]' : 'bg-white border-[#1A1A1A]'
        )}
      >
        <div className="grid grid-cols-5 items-center h-16">
          {mobileNavItems.map((item) => {
            const isCatat = item.path === '/catat';
            if (isCatat) {
              return (
                <div key={item.path} className="relative flex flex-col items-center justify-center h-full">
                  <NavLink
                    to={item.path}
                    aria-label="Catat Transaksi"
                    className={({ isActive }) =>
                      cn(
                        'absolute -top-5 flex items-center justify-center h-12 w-12 rounded-full brutal-border shadow-[2px_2px_0px_#1A1A1A] transition-transform',
                        isActive
                          ? 'scale-105 bg-[#10B981] text-white'
                          : isAlertMode
                          ? 'bg-[#DC2626] text-white ring-2 ring-[#FFE66D] hover:scale-105 active:scale-95'
                          : 'bg-[#FFE66D] hover:scale-105 active:scale-95 text-[#1A1A1A]'
                      )
                    }
                  >
                    <PlusCircle className="h-6 w-6 stroke-[2.25px]" />
                  </NavLink>
                  <span className="text-[10px] font-bold tracking-tight text-[#1A1A1A] mt-7 pointer-events-none">
                    {item.name}
                  </span>
                </div>
              );
            }
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center justify-center h-full min-h-[44px] gap-1 transition-colors',
                    isActive
                      ? isAlertMode
                        ? 'text-[#DC2626] bg-[#DC2626]/10'
                        : 'text-[#1A1A1A] bg-[#FFE66D]/25'
                      : 'text-stone-500 hover:text-[#1A1A1A]'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="relative">
                      <item.icon className={cn('h-5 w-5', isActive ? 'stroke-[2.5px] text-[#1A1A1A]' : 'stroke-2')} />
                      {item.path === '/tagihan' && urgentCount > 0 && (
                        <span
                          aria-label={`${urgentCount} tagihan segera jatuh tempo`}
                          className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 bg-[#FF6B6B] text-white border border-[#1A1A1A] text-[9px] font-bold flex items-center justify-center tabular-nums leading-none"
                        >
                          {urgentCount}
                        </span>
                      )}
                    </span>
                    <span className={cn('text-[10px] font-bold tracking-tight whitespace-nowrap px-0.5', isActive ? 'text-[#1A1A1A]' : '')}>
                      {item.name}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => setShowMobileMenu(true)}
            className="flex flex-col items-center justify-center h-full min-h-[44px] gap-1 text-stone-500 hover:text-[#1A1A1A] focus-visible:outline-none"
          >
            <MenuIcon className="h-5 w-5 stroke-2" />
            <span className="text-[10px] font-bold tracking-tight">Menu</span>
          </button>
        </div>
      </nav>

      {/* Slide-Up Bottom Drawer Menu for Extra Nav Options */}
      {showMobileMenu && (
        <div className="fixed inset-0 z-[60] md:hidden pointer-events-auto">
          <div
            onClick={() => setShowMobileMenu(false)}
            className="absolute inset-0 bg-neutral-900/55 animate-fade-in"
          />
          <div className="absolute bottom-0 inset-x-0 bg-white border-t-4 border-[#1A1A1A] p-5 space-y-4 pb-8 animate-slide-up">
              <div className="w-10 h-1 bg-[#1A1A1A] mx-auto -mt-1" />
              <div className="flex justify-between items-center border-b-2 border-[#1A1A1A] pb-2.5">
                <span className="font-display font-bold text-sm text-[#1A1A1A]">
                  Menu JagaSaku
                </span>
                <button
                  type="button"
                  onClick={() => setShowMobileMenu(false)}
                  aria-label="Tutup menu"
                  className="h-10 w-10 flex items-center justify-center brutal-border bg-[#FFE66D] hover:bg-white text-[#1A1A1A]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <NavLink
                  to="/patungan"
                  onClick={() => setShowMobileMenu(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center justify-center p-4 brutal-border font-bold text-xs text-center gap-2 transition-colors',
                      isActive ? 'bg-[#FFE66D] shadow-[2px_2px_0px_#1A1A1A]' : 'bg-stone-50 hover:bg-stone-100'
                    )
                  }
                >
                  <Users className="h-5 w-5 text-[#1A1A1A]" />
                  <span>Patungan</span>
                </NavLink>

                <NavLink
                  to="/kalender"
                  onClick={() => setShowMobileMenu(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center justify-center p-4 brutal-border font-bold text-xs text-center gap-2 transition-colors',
                      isActive ? 'bg-[#FFE66D] shadow-[2px_2px_0px_#1A1A1A]' : 'bg-stone-50 hover:bg-stone-100'
                    )
                  }
                >
                  <Calendar className="h-5 w-5 text-[#1A1A1A]" />
                  <span>Kalender</span>
                </NavLink>

                <NavLink
                  to="/laporan"
                  onClick={() => setShowMobileMenu(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center justify-center p-4 brutal-border font-bold text-xs text-center gap-2 transition-colors',
                      isActive ? 'bg-[#FFE66D] shadow-[2px_2px_0px_#1A1A1A]' : 'bg-stone-50 hover:bg-stone-100'
                    )
                  }
                >
                  <FileText className="h-5 w-5 text-[#1A1A1A]" />
                  <span>Laporan</span>
                </NavLink>

                <NavLink
                  to="/pengaturan"
                  onClick={() => setShowMobileMenu(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center justify-center p-4 brutal-border font-bold text-xs text-center gap-2 transition-colors',
                      isActive ? 'bg-[#FFE66D] shadow-[2px_2px_0px_#1A1A1A]' : 'bg-stone-50 hover:bg-stone-100'
                    )
                  }
                >
                  <Settings className="h-5 w-5 text-[#1A1A1A]" />
                  <span>Pengaturan</span>
                </NavLink>

                <NavLink
                  to="/panduan"
                  onClick={() => setShowMobileMenu(false)}
                  className={({ isActive }) =>
                    cn(
                      'col-span-2 flex items-center justify-center p-3.5 brutal-border font-bold text-xs text-center gap-2 transition-colors',
                      isActive ? 'bg-[#FFE66D] shadow-[2px_2px_0px_#1A1A1A]' : 'bg-stone-50 hover:bg-stone-100'
                    )
                  }
                >
                  <HelpCircle className="h-4 w-4 text-[#1A1A1A]" />
                  <span>Panduan Penggunaan</span>
                </NavLink>
              </div>
          </div>
        </div>
      )}

      <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
      </div>
    </GlobalSearchProvider>
  );
}
