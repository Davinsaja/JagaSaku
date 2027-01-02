import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  Plus,
  Minus,
  ReceiptText,
  Coins,
  Home,
  Users,
  Calendar,
  FileText,
  Settings,
  HelpCircle,
  SlidersHorizontal,
  Flame,
  TrendingUp,
  TrendingDown,
  ChevronRight,
  Target,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useStore } from '../store';
import { getBillDueInfo } from '../lib/billUtils';
import { isIncomeTransaction, toSafeAmount } from '../lib/cycleUtils';
import { cn, formatIDR, formatTxTime } from '../lib/utils';

interface GlobalSearchContextValue {
  openSearch: () => void;
  closeSearch: () => void;
  isSearchOpen: boolean;
}

const GlobalSearchContext = createContext<GlobalSearchContextValue>({
  openSearch: () => {},
  closeSearch: () => {},
  isSearchOpen: false,
});

export function useGlobalSearch() {
  return useContext(GlobalSearchContext);
}

export function GlobalSearchProvider({
  children,
  value,
}: {
  children: React.ReactNode;
  value: GlobalSearchContextValue;
}) {
  return <GlobalSearchContext.Provider value={value}>{children}</GlobalSearchContext.Provider>;
}

export function GlobalSearchTrigger({
  className,
  size = 'md',
}: {
  className?: string;
  size?: 'sm' | 'md';
}) {
  const { openSearch } = useGlobalSearch();
  return (
    <button
      type="button"
      onClick={openSearch}
      aria-label="Cari menu, tagihan, transaksi, atau celengan"
      title="Cari (Ctrl+K)"
      className={cn(
        'inline-flex items-center justify-center brutal-border shadow-[2px_2px_0px_#1A1A1A] bg-white hover:bg-[#FFE66D] text-[#1A1A1A] transition-transform hover:-translate-y-0.5 active:translate-y-0 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A]',
        size === 'sm' ? 'h-9 w-9' : 'h-10 w-10',
        className
      )}
    >
      <Search className="h-4 w-4 shrink-0" />
    </button>
  );
}

interface MenuSearchItem {
  id: string;
  title: string;
  subtitle: string;
  path: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

const MENU_SEARCH_ITEMS: MenuSearchItem[] = [
  {
    id: 'dashboard',
    title: 'Beranda',
    subtitle: 'Ringkasan saldo, batas harian, riwayat & pembagian pos',
    path: '/dashboard',
    keywords: 'beranda home dashboard saldo batas harian sisa uang ringkasan riwayat transaksi terakhir',
    icon: Home,
    accentClass: 'bg-[#FFE66D] text-[#1A1A1A]',
  },
  {
    id: 'income',
    title: 'Isi Pemasukan',
    subtitle: 'Catat uang tambahan di luar kiriman rutin',
    path: '/catat?tipe=pemasukan',
    keywords: 'isi pemasukan tambah uang masuk gaji bonus side job catat',
    icon: Plus,
    accentClass: 'bg-[#10B981] text-white',
  },
  {
    id: 'expense',
    title: 'Catat Keluar',
    subtitle: 'Catat pengeluaran harian & pilih pos',
    path: '/catat?tipe=pengeluaran',
    keywords: 'catat keluar pengeluaran belanja makan jajan transaksi baru',
    icon: Minus,
    accentClass: 'bg-[#FF6B6B] text-white',
  },
  {
    id: 'history',
    title: 'Riwayat Lengkap Transaksi',
    subtitle: 'Cari, filter, ubah, atau hapus catatan transaksi',
    path: '/catat?tab=riwayat',
    keywords: 'riwayat lengkap transaksi edit ubah hapus daftar catatan cari',
    icon: Clock,
    accentClass: 'bg-[#FFE66D] text-[#1A1A1A]',
  },
  {
    id: 'bills',
    title: 'Tagihan',
    subtitle: 'Kelola kos, listrik, wifi & jatuh tempo rutin',
    path: '/tagihan',
    keywords: 'tagihan rutin bayar kos wifi listrik air jatuh tempo',
    icon: ReceiptText,
    accentClass: 'bg-[#FFE66D] text-[#1A1A1A]',
  },
  {
    id: 'savings',
    title: 'Celengan',
    subtitle: 'Target tabungan terpisah dari saldo harian',
    path: '/celengan',
    keywords: 'celengan target tabungan dana cadangan nabung',
    icon: Coins,
    accentClass: 'bg-[#4ECDC4] text-[#1A1A1A]',
  },
  {
    id: 'split',
    title: 'Patungan',
    subtitle: 'Hitung bagi tagihan merata bersama teman',
    path: '/patungan',
    keywords: 'patungan split bill bagi tagihan teman galon makan bareng',
    icon: Users,
    accentClass: 'bg-white text-[#1A1A1A]',
  },
  {
    id: 'calendar',
    title: 'Kalender Kos',
    subtitle: 'Jadwal tagihan, riwayat transaksi & tanggal merah',
    path: '/kalender',
    keywords: 'kalender jadwal agenda tanggal merah libur pengingat riwayat',
    icon: Calendar,
    accentClass: 'bg-white text-[#1A1A1A]',
  },
  {
    id: 'reports',
    title: 'Laporan Keuangan',
    subtitle: 'Ringkasan siklus, riwayat & unduh file PDF / CSV',
    path: '/laporan',
    keywords: 'laporan keuangan unduh download pdf csv ekspor grafik ringkasan riwayat',
    icon: FileText,
    accentClass: 'bg-white text-[#1A1A1A]',
  },
  {
    id: 'settings-allowance',
    title: 'Atur Kiriman & Uang Bulanan',
    subtitle: 'Ubah nominal bulanan & tanggal masuk siklus',
    path: '/pengaturan',
    keywords: 'atur kiriman uang bulanan tanggal masuk gajian siklus',
    icon: SlidersHorizontal,
    accentClass: 'bg-[#1A1A1A] text-white',
  },
  {
    id: 'settings-survival',
    title: 'Pengaturan Mode Survival',
    subtitle: 'Atur ambang pengingat uang tipis',
    path: '/pengaturan#survival',
    keywords: 'mode survival ambang uang tipis pengingat hemat batas',
    icon: Flame,
    accentClass: 'bg-[#DC2626] text-white',
  },
  {
    id: 'settings-main',
    title: 'Menu & Pengaturan Akun',
    subtitle: 'Bagi jatah pos, profil, reset data & akun',
    path: '/pengaturan',
    keywords: 'pengaturan menu profil keluar logout reset data hapus akun bagi jatah alokasi wajib fleksibel darurat',
    icon: Settings,
    accentClass: 'bg-white text-[#1A1A1A]',
  },
  {
    id: 'guide',
    title: 'Panduan Penggunaan',
    subtitle: 'Cara memakai JagaSaku & tanya jawab singkat',
    path: '/panduan',
    keywords: 'panduan bantuan cara pakai faq langkah awal',
    icon: HelpCircle,
    accentClass: 'bg-white text-[#1A1A1A]',
  },
];

const QUICK_ACTIONS: {
  id: string;
  label: string;
  hint: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeClass: string;
}[] = [
  {
    id: 'quick-income',
    label: 'Isi Pemasukan',
    hint: 'Uang tambahan',
    path: '/catat?tipe=pemasukan',
    icon: Plus,
    badgeClass: 'bg-[#10B981] text-white',
  },
  {
    id: 'quick-expense',
    label: 'Catat Keluar',
    hint: 'Belanja hari ini',
    path: '/catat?tipe=pengeluaran',
    icon: Minus,
    badgeClass: 'bg-[#FF6B6B] text-white',
  },
  {
    id: 'quick-bills',
    label: 'Tagihan',
    hint: 'Cek jatuh tempo',
    path: '/tagihan',
    icon: ReceiptText,
    badgeClass: 'bg-[#FFE66D] text-[#1A1A1A]',
  },
  {
    id: 'quick-savings',
    label: 'Celengan',
    hint: 'Target tabungan',
    path: '/celengan',
    icon: Coins,
    badgeClass: 'bg-[#4ECDC4] text-[#1A1A1A]',
  },
];

const CATEGORY_LABELS: Record<string, string> = {
  wajib: 'Pos Wajib',
  fleksibel: 'Pos Fleksibel',
  darurat: 'Pos Darurat',
  pemasukan: 'Pemasukan',
};

const SEARCH_HISTORY_KEY = 'jagasaku_recent_searches';
const MAX_RECENT_SEARCHES = 5;

function loadRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export function GlobalSearchModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { state } = useStore();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsContainerRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());

  // Reset state & auto-focus input on open; lock body scroll while modal is visible
  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }

    setRecentSearches(loadRecentSearches());

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  // Close modal on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const trimmedQuery = query.trim();
  const normalizedQuery = trimmedQuery.toLowerCase();
  const tokens = useMemo(
    () => normalizedQuery.split(/\s+/).filter(Boolean),
    [normalizedQuery]
  );
  const numericQuery = normalizedQuery.replace(/[^\d]/g, '');

  const matchedMenus = useMemo(() => {
    if (tokens.length === 0) return [];
    return MENU_SEARCH_ITEMS.filter((item) => {
      const haystack = `${item.title} ${item.subtitle} ${item.keywords}`.toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });
  }, [tokens]);

  const matchedBills = useMemo(() => {
    if (tokens.length === 0) return [];
    const now = new Date();
    const order = { overdue: 0, today: 1, soon: 2, upcoming: 3, paid: 4 };

    return (state.bills || [])
      .map((bill) => ({ bill, info: getBillDueInfo(bill, now) }))
      .filter(({ bill, info }) => {
        const safeAmount = Math.round(toSafeAmount(bill.amount));
        const amountStr = String(safeAmount);
        const formattedAmount = formatIDR(safeAmount).toLowerCase();
        const cycleWords = info.is30DayCycle
          ? 'per 30 hari bulanan rutin'
          : `tiap tanggal ${bill.dueDate} tgl ${bill.dueDate} bulanan rutin`;
        const statusWords = info.isPaidThisMonth
          ? 'lunas sudah dibayar'
          : `belum lunas tagihan ${info.statusLabel}`;

        const haystack = [
          'tagihan',
          bill.name,
          formattedAmount,
          amountStr,
          info.nextDateLabel,
          info.statusLabel,
          cycleWords,
          statusWords,
        ]
          .join(' ')
          .toLowerCase();

        const tokenMatch = tokens.every((tok) => haystack.includes(tok));
        const numMatch = numericQuery.length > 0 && amountStr.includes(numericQuery);
        return tokenMatch || (tokens.length === 1 && numMatch);
      })
      .sort((a, b) => {
        if (order[a.info.status] !== order[b.info.status]) {
          return order[a.info.status] - order[b.info.status];
        }
        return a.info.daysDiff - b.info.daysDiff;
      });
  }, [state.bills, tokens, numericQuery]);

  const matchedTransactions = useMemo(() => {
    if (tokens.length === 0) return [];
    const sorted = [...(state.transactions || [])].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    return sorted.filter((t) => {
      const isIncome = isIncomeTransaction(t);
      const catKey = (t.category || '').trim().toLowerCase();
      const catLabel = CATEGORY_LABELS[catKey] || catKey;
      const safeAmount = Math.round(toSafeAmount(t.amount));
      const amountStr = String(safeAmount);
      const formattedAmount = formatIDR(safeAmount).toLowerCase();
      const dateStr = (() => {
        try {
          return new Date(t.date)
            .toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              monthLong: undefined,
              year: 'numeric',
            } as Intl.DateTimeFormatOptions)
            .toLowerCase();
        } catch {
          return '';
        }
      })();
      const fullMonthStr = (() => {
        try {
          return new Date(t.date)
            .toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
            .toLowerCase();
        } catch {
          return '';
        }
      })();

      const haystack = [
        'transaksi riwayat',
        isIncome ? 'pemasukan uang masuk' : 'pengeluaran uang keluar',
        t.description,
        catKey,
        catLabel,
        t.tag || '',
        formattedAmount,
        amountStr,
        dateStr,
        fullMonthStr,
      ]
        .join(' ')
        .toLowerCase();

      const tokenMatch = tokens.every((tok) => haystack.includes(tok));
      const numMatch = numericQuery.length > 0 && amountStr.includes(numericQuery);
      return tokenMatch || (tokens.length === 1 && numMatch);
    });
  }, [state.transactions, tokens, numericQuery]);

  const matchedSavings = useMemo(() => {
    if (tokens.length === 0) return [];
    return (state.savingsTargets || []).filter((target) => {
      const targetAmt = Math.round(toSafeAmount(target.targetAmount));
      const currentAmt = Math.round(toSafeAmount(target.currentAmount));
      const isCompleted = targetAmt > 0 && currentAmt >= targetAmt;
      const dueStr = (() => {
        if (!target.dueDate) return 'tanpa batas waktu';
        const d = new Date(`${target.dueDate}T00:00:00`);
        if (Number.isNaN(d.getTime())) return target.dueDate;
        return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
      })();

      const haystack = [
        'celengan target tabungan',
        target.title,
        isCompleted ? 'tercapai selesai lunas' : 'aktif belum tercapai',
        formatIDR(targetAmt),
        String(targetAmt),
        formatIDR(currentAmt),
        String(currentAmt),
        dueStr,
      ]
        .join(' ')
        .toLowerCase();

      const tokenMatch = tokens.every((tok) => haystack.includes(tok));
      const numMatch =
        numericQuery.length > 0 &&
        (String(targetAmt).includes(numericQuery) || String(currentAmt).includes(numericQuery));
      return tokenMatch || (tokens.length === 1 && numMatch);
    });
  }, [state.savingsTargets, tokens, numericQuery]);

  const hasAnyResults =
    matchedMenus.length > 0 ||
    matchedBills.length > 0 ||
    matchedTransactions.length > 0 ||
    matchedSavings.length > 0;

  const persistRecentSearches = (nextList: string[]) => {
    setRecentSearches(nextList);
    try {
      localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(nextList));
    } catch {
      // ignore storage errors
    }
  };

  const saveRecentSearch = (rawTerm: string) => {
    const clean = rawTerm.trim();
    if (!clean) return;
    const next = [
      clean,
      ...recentSearches.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
    ].slice(0, MAX_RECENT_SEARCHES);
    persistRecentSearches(next);
  };

  const handleClearAllRecent = () => {
    persistRecentSearches([]);
    inputRef.current?.focus();
  };

  const handleRemoveRecentItem = (termToRemove: string) => {
    const next = recentSearches.filter((item) => item !== termToRemove);
    persistRecentSearches(next);
    inputRef.current?.focus();
  };

  const handleNavigate = (path: string, saveQuery = false) => {
    if (saveQuery && trimmedQuery) {
      saveRecentSearch(trimmedQuery);
    }
    onClose();
    navigate(path);
  };

  const focusSearchResults = (shouldSaveRecent = true) => {
    if (shouldSaveRecent && trimmedQuery) {
      saveRecentSearch(trimmedQuery);
    }

    // Dismiss virtual keyboard on mobile so results are clearly visible
    inputRef.current?.blur();

    const container = resultsContainerRef.current;
    if (!container) return;

    container.scrollTo({ top: 0, behavior: 'smooth' });

    window.requestAnimationFrame(() => {
      const firstResult = container.querySelector<HTMLButtonElement>('[data-search-result="true"]');
      if (firstResult) {
        firstResult.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        firstResult.focus({ preventScroll: true });
      }
    });
  };

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!trimmedQuery) return;
    focusSearchResults(true);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (!trimmedQuery) return;
      focusSearchResults(true);
      return;
    }

    if (e.key === 'ArrowDown' && trimmedQuery) {
      const firstResult = resultsContainerRef.current?.querySelector<HTMLButtonElement>(
        '[data-search-result="true"]'
      );
      if (firstResult) {
        e.preventDefault();
        firstResult.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        firstResult.focus({ preventScroll: true });
      }
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian Menyeluruh JagaSaku"
      className="fixed inset-0 z-[70] bg-white flex items-start justify-center p-0 sm:p-4 md:pt-12"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full h-full sm:h-auto sm:max-h-[84dvh] sm:max-w-2xl bg-white sm:border-2 sm:border-[#1A1A1A] sm:shadow-[6px_6px_0px_#1A1A1A] flex flex-col overflow-hidden animate-pop-in">
        {/* Top Search Input Bar */}
        <div className="bg-white border-b-2 border-[#1A1A1A] px-3.5 sm:px-4 py-3 flex items-center gap-2.5 shrink-0">
          <form onSubmit={handleSearchSubmit} role="search" className="relative flex-1 min-w-0">
            <Search className="h-4 w-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              enterKeyHint="search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Cari menu, tagihan, transaksi, atau celengan..."
              autoFocus
              aria-label="Cari menu, tagihan, transaksi, atau celengan"
              className="w-full h-11 bg-white border-2 border-[#1A1A1A] pl-9 pr-10 text-sm font-semibold text-[#1A1A1A] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FFE66D]"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Bersihkan kata kunci"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center text-stone-500 hover:text-[#1A1A1A] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </form>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pencarian"
            title="Tutup (Esc)"
            className="h-11 w-11 shrink-0 brutal-border shadow-[2px_2px_0px_#1A1A1A] bg-[#FFE66D] hover:bg-white text-[#1A1A1A] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div ref={resultsContainerRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {!trimmedQuery ? (
            /* Empty State: Recent Searches + Quick Actions */
            <div className="space-y-5">
              {recentSearches.length > 0 && (
                <section aria-label="Pencarian Terakhir" className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 border-b-2 border-[#1A1A1A] pb-1.5">
                    <h2 className="text-xs font-display font-bold uppercase tracking-wider text-[#1A1A1A]">
                      Pencarian Terakhir
                    </h2>
                    <button
                      type="button"
                      onClick={handleClearAllRecent}
                      className="text-[11px] font-bold text-[#DC2626] hover:underline underline-offset-2 px-1.5 py-0.5 cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((term) => (
                      <div
                        key={term}
                        className="inline-flex items-center bg-white brutal-border shadow-[2px_2px_0px_#1A1A1A] max-w-full"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setQuery(term);
                            inputRef.current?.focus();
                          }}
                          className="inline-flex items-center gap-1.5 min-h-[38px] pl-3 pr-2 text-xs font-bold text-[#1A1A1A] hover:bg-[#FFE66D]/40 transition-colors cursor-pointer min-w-0"
                        >
                          <Clock className="h-3.5 w-3.5 text-stone-500 shrink-0" />
                          <span className="truncate max-w-[180px] sm:max-w-[260px]">{term}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveRecentItem(term)}
                          aria-label={`Hapus riwayat ${term}`}
                          title="Hapus"
                          className="h-[38px] w-8 border-l-2 border-[#1A1A1A] flex items-center justify-center text-stone-500 hover:bg-[#FF6B6B] hover:text-white transition-colors shrink-0 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-display font-bold uppercase tracking-wider text-[#1A1A1A]">
                    Pintasan Cepat
                  </h2>
                  <span className="text-[11px] font-semibold text-stone-500 text-right">
                    Cari menu, tagihan, transaksi, atau celengan
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {QUICK_ACTIONS.map((action) => (
                    <button
                      key={action.id}
                      type="button"
                      onClick={() => handleNavigate(action.path)}
                      className="w-full min-h-[56px] p-3 bg-white brutal-border shadow-[2px_2px_0px_#1A1A1A] hover:bg-[#FFE66D]/35 active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={cn(
                            'h-9 w-9 brutal-border flex items-center justify-center shrink-0',
                            action.badgeClass
                          )}
                        >
                          <action.icon className="h-4 w-4 stroke-[2.5]" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[#1A1A1A] leading-tight">
                            {action.label}
                          </p>
                          <p className="text-[11px] font-medium text-stone-500 leading-tight mt-0.5">
                            {action.hint}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-stone-500 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : !hasAnyResults ? (
            /* No Results State */
            <div className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-6 text-center space-y-3">
              <div className="h-11 w-11 mx-auto bg-stone-100 brutal-border flex items-center justify-center">
                <Search className="h-5 w-5 text-stone-500" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#1A1A1A] break-words">
                  Tidak ditemukan hasil untuk &ldquo;{trimmedQuery}&rdquo;
                </p>
                <p className="text-xs font-medium text-stone-500">
                  Coba cari nama menu, tagihan (misal: kos, wifi), catatan transaksi, atau target celengan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="inline-flex items-center justify-center min-h-[40px] px-4 bg-[#FFE66D] brutal-border shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold text-[#1A1A1A] hover:-translate-y-0.5 transition-transform cursor-pointer"
              >
                Reset Pencarian
              </button>
            </div>
          ) : (
            /* Grouped Real-Time Results */
            <div className="space-y-5">
              {matchedMenus.length > 0 && (
                <section aria-label="Menu dan Halaman" className="space-y-2.5">
                  <div className="flex items-center justify-between border-b-2 border-[#1A1A1A] pb-1.5">
                    <h2 className="text-xs font-display font-bold uppercase tracking-wider text-[#1A1A1A]">
                      Menu &amp; Halaman
                    </h2>
                    <span className="text-[11px] font-bold text-stone-500 tabular-nums">
                      {matchedMenus.length} hasil
                    </span>
                  </div>
                  <div className="space-y-2">
                    {matchedMenus.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        data-search-result="true"
                        onClick={() => handleNavigate(item.path, true)}
                        className="w-full min-h-[52px] p-2.5 sm:p-3 bg-white brutal-border shadow-[2px_2px_0px_#1A1A1A] hover:bg-[#FFE66D]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A] focus-visible:bg-[#FFE66D]/45 active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={cn(
                              'h-8 w-8 brutal-border flex items-center justify-center shrink-0',
                              item.accentClass
                            )}
                          >
                            <item.icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-[#1A1A1A] leading-tight truncate">
                              {item.title}
                            </p>
                            <p className="text-[11px] font-medium text-stone-500 leading-tight mt-0.5 truncate">
                              {item.subtitle}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 text-stone-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {matchedBills.length > 0 && (
                <section aria-label="Tagihan" className="space-y-2.5">
                  <div className="flex items-center justify-between border-b-2 border-[#1A1A1A] pb-1.5">
                    <h2 className="text-xs font-display font-bold uppercase tracking-wider text-[#1A1A1A]">
                      Tagihan
                    </h2>
                    <span className="text-[11px] font-bold text-stone-500 tabular-nums">
                      {matchedBills.length} ditemukan
                    </span>
                  </div>
                  <div className="space-y-2">
                    {matchedBills.slice(0, 12).map(({ bill, info }) => {
                      const isUrgent = info.status === 'overdue' || info.status === 'today';
                      return (
                        <button
                          key={bill.id}
                          type="button"
                          data-search-result="true"
                          onClick={() =>
                            handleNavigate(`/tagihan?highlight=${encodeURIComponent(bill.id)}`, true)
                          }
                          className="w-full min-h-[54px] p-2.5 sm:p-3 bg-white brutal-border shadow-[2px_2px_0px_#1A1A1A] hover:bg-[#FFE66D]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A] focus-visible:bg-[#FFE66D]/45 active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={cn(
                                'h-8 w-8 brutal-border flex items-center justify-center shrink-0',
                                info.isPaidThisMonth
                                  ? 'bg-[#10B981] text-white'
                                  : isUrgent
                                    ? 'bg-[#FF6B6B] text-white'
                                    : 'bg-[#FFE66D] text-[#1A1A1A]'
                              )}
                            >
                              {info.isPaidThisMonth ? (
                                <CheckCircle2 className="h-4 w-4" />
                              ) : (
                                <ReceiptText className="h-4 w-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-[#1A1A1A] leading-snug truncate">
                                {bill.name}
                              </p>
                              <p className="text-[11px] font-medium text-stone-500 leading-snug truncate tabular-nums">
                                <span>{info.nextDateLabel}</span>
                                <span aria-hidden="true"> · </span>
                                <span
                                  className={cn(
                                    'font-bold',
                                    info.isPaidThisMonth
                                      ? 'text-[#059669]'
                                      : isUrgent
                                        ? 'text-[#DC2626]'
                                        : 'text-stone-700'
                                  )}
                                >
                                  {info.statusLabel}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-display font-bold text-xs sm:text-sm text-[#1A1A1A] tabular-nums">
                              {formatIDR(toSafeAmount(bill.amount))}
                            </span>
                            <ChevronRight className="h-4 w-4 text-stone-400 shrink-0" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {matchedTransactions.length > 0 && (
                <section aria-label="Transaksi" className="space-y-2.5">
                  <div className="flex items-center justify-between border-b-2 border-[#1A1A1A] pb-1.5">
                    <h2 className="text-xs font-display font-bold uppercase tracking-wider text-[#1A1A1A]">
                      Transaksi
                    </h2>
                    <span className="text-[11px] font-bold text-stone-500 tabular-nums">
                      {matchedTransactions.length} ditemukan
                    </span>
                  </div>
                  <div className="space-y-2">
                    {matchedTransactions.slice(0, 15).map((tx) => {
                      const isIncome = isIncomeTransaction(tx);
                      const catKey = (tx.category || '').trim().toLowerCase();
                      const catLabel = CATEGORY_LABELS[catKey] || tx.category;
                      const formattedDate = (() => {
                        try {
                          return new Date(tx.date).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          });
                        } catch {
                          return '';
                        }
                      })();
                      const formattedTime = formatTxTime(tx.date);

                      return (
                        <button
                          key={tx.id}
                          type="button"
                          data-search-result="true"
                          onClick={() =>
                            handleNavigate(`/dashboard?highlightTx=${encodeURIComponent(tx.id)}`, true)
                          }
                          className="w-full min-h-[54px] p-2.5 sm:p-3 bg-white brutal-border shadow-[2px_2px_0px_#1A1A1A] hover:bg-[#FFE66D]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A] focus-visible:bg-[#FFE66D]/45 active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={cn(
                                'h-8 w-8 brutal-border flex items-center justify-center shrink-0',
                                isIncome ? 'bg-[#10B981] text-white' : 'bg-[#FFE66D] text-[#1A1A1A]'
                              )}
                            >
                              {isIncome ? (
                                <TrendingUp className="h-4 w-4" />
                              ) : (
                                <TrendingDown className="h-4 w-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-[#1A1A1A] leading-snug truncate">
                                {tx.description}
                              </p>
                              <p className="text-[11px] font-medium text-stone-500 leading-snug truncate">
                                <span>{catLabel}</span>
                                {tx.tag && tx.tag.trim().toLowerCase() !== tx.description.trim().toLowerCase() ? (
                                  <>
                                    <span aria-hidden="true"> · </span>
                                    <span>{tx.tag}</span>
                                  </>
                                ) : null}
                                {formattedDate ? (
                                  <>
                                    <span aria-hidden="true"> · </span>
                                    <span className="tabular-nums">
                                      {formattedDate}
                                      {formattedTime ? ` ${formattedTime}` : ''}
                                    </span>
                                  </>
                                ) : null}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={cn(
                                'font-display font-bold text-xs sm:text-sm tabular-nums',
                                isIncome ? 'text-[#059669]' : 'text-[#DC2626]'
                              )}
                            >
                              {isIncome ? '+' : '-'}
                              {formatIDR(toSafeAmount(tx.amount))}
                            </span>
                            <ChevronRight className="h-4 w-4 text-stone-400 shrink-0" />
                          </div>
                        </button>
                      );
                    })}
                    {matchedTransactions.length > 15 && (
                      <p className="text-[11px] font-semibold text-stone-500 text-center pt-1">
                        Menampilkan 15 dari {matchedTransactions.length} transaksi. Persempit kata kunci untuk hasil lebih spesifik.
                      </p>
                    )}
                  </div>
                </section>
              )}

              {matchedSavings.length > 0 && (
                <section aria-label="Celengan" className="space-y-2.5">
                  <div className="flex items-center justify-between border-b-2 border-[#1A1A1A] pb-1.5">
                    <h2 className="text-xs font-display font-bold uppercase tracking-wider text-[#1A1A1A]">
                      Celengan
                    </h2>
                    <span className="text-[11px] font-bold text-stone-500 tabular-nums">
                      {matchedSavings.length} ditemukan
                    </span>
                  </div>
                  <div className="space-y-2">
                    {matchedSavings.slice(0, 12).map((target) => {
                      const targetAmt = toSafeAmount(target.targetAmount);
                      const currentAmt = toSafeAmount(target.currentAmount);
                      const percent =
                        targetAmt > 0 ? Math.min(100, Math.round((currentAmt / targetAmt) * 100)) : 0;
                      const isCompleted = targetAmt > 0 && currentAmt >= targetAmt;

                      return (
                        <button
                          key={target.id}
                          type="button"
                          data-search-result="true"
                          onClick={() =>
                            handleNavigate(`/celengan?highlight=${encodeURIComponent(target.id)}`, true)
                          }
                          className="w-full min-h-[54px] p-2.5 sm:p-3 bg-white brutal-border shadow-[2px_2px_0px_#1A1A1A] hover:bg-[#FFE66D]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A] focus-visible:bg-[#FFE66D]/45 active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={cn(
                                'h-8 w-8 brutal-border flex items-center justify-center shrink-0',
                                isCompleted ? 'bg-[#10B981] text-white' : 'bg-[#4ECDC4] text-[#1A1A1A]'
                              )}
                            >
                              {isCompleted ? (
                                <CheckCircle2 className="h-4 w-4" />
                              ) : (
                                <Target className="h-4 w-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-[#1A1A1A] leading-snug truncate">
                                {target.title}
                              </p>
                              <p className="text-[11px] font-medium text-stone-500 leading-snug truncate tabular-nums">
                                <span>{percent}% terkumpul</span>
                                <span aria-hidden="true"> · </span>
                                <span
                                  className={cn(
                                    'font-bold',
                                    isCompleted ? 'text-[#059669]' : 'text-stone-700'
                                  )}
                                >
                                  {isCompleted ? 'Tercapai' : 'Aktif'}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 text-right tabular-nums">
                            <div>
                              <p className="font-display font-bold text-xs sm:text-sm text-[#1A1A1A] leading-tight">
                                {formatIDR(currentAmt)}
                              </p>
                              <p className="text-[10px] font-medium text-stone-500 leading-tight">
                                dari {formatIDR(targetAmt)}
                              </p>
                            </div>
                            <ChevronRight className="h-4 w-4 text-stone-400 shrink-0" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>

        {/* Desktop Keyboard Shortcut Footer */}
        <div className="hidden sm:flex items-center justify-between bg-white border-t-2 border-[#1A1A1A] px-4 py-2 text-[11px] font-semibold text-stone-500 shrink-0">
          <span>Pilih hasil untuk langsung membuka halaman &amp; menyorot data terkait</span>
          <span>Enter ke hasil · Esc untuk tutup · Ctrl+K</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
