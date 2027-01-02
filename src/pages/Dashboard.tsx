import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { useStore } from '../store';
import { PortalModal } from '../components/PortalModal';
import { PortalToast } from '../components/PortalToast';
import {
  calculateCycleSummary,
  evaluateSurvivalStatus,
  isIncomeTransaction,
  toSafeAmount,
} from '../lib/cycleUtils';
import { formatIDR, formatTxDateShort, formatTxTime, cn } from '../lib/utils';
import { getBillDueInfo } from '../lib/billUtils';
import { formatPct, getEffectiveAllocations } from '../lib/allocationUtils';
import {
  AlertTriangle,
  TrendingDown,
  TrendingUp,
  Target,
  Bell,
  Coins,
  Calendar,
  ChevronRight,
  Plus,
  Minus,
  SlidersHorizontal,
  FileText,
  HelpCircle,
  X,
  Trash2,
  Check,
  CheckCircle2,
  RotateCcw,
  Flame,
  Loader2,
} from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Transaction } from '../types';
import { BannerCarousel } from '../components/BannerCarousel';

type ToastState = {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
  undoTx?: Transaction;
};

type FilterMode = 'all' | 'income' | 'expense';

const HIDE_ONBOARDING_KEY = 'jagasaku_hide_onboarding';

export function Dashboard() {
  const { state, addTransaction, removeTransaction } = useStore();
  const { settings, transactions } = state;
  const location = useLocation();
  const navigate = useNavigate();

  const [hideOnboarding, setHideOnboarding] = useState(() => {
    try {
      return localStorage.getItem(HIDE_ONBOARDING_KEY) === '1';
    } catch (_) {
      return false;
    }
  });
  const [confirmHideOnboarding, setConfirmHideOnboarding] = useState(false);
  const [txFilter, setTxFilter] = useState<FilterMode>('all');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [deleteTargetTx, setDeleteTargetTx] = useState<Transaction | null>(null);
  const [isDeletingTx, setIsDeletingTx] = useState(false);
  const [highlightedTxId, setHighlightedTxId] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const targetId = searchParams.get('highlightTx');
    if (!targetId) return;
    if (!transactions.some((t) => t.id === targetId)) return;

    setTxFilter('all');
    setHighlightedTxId(targetId);

    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(`tx-row-${targetId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('highlightTx');
    setSearchParams(nextParams, { replace: true });

    const clearTimer = window.setTimeout(() => {
      setHighlightedTxId((curr) => (curr === targetId ? null : curr));
    }, 4500);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [searchParams, setSearchParams, transactions]);

  useEffect(() => {
    if (!deleteTargetTx) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeletingTx) {
        setDeleteTargetTx(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTargetTx, isDeletingTx]);

  useEffect(() => {
    if (!deleteTargetTx) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [deleteTargetTx]);

  const triggerToast = useCallback((next: Omit<ToastState, 'id'>) => {
    setToast({ ...next, id: Date.now() });
  }, []);

  const handleConfirmDismissOnboarding = () => {
    setHideOnboarding(true);
    setConfirmHideOnboarding(false);
    try {
      localStorage.setItem(HIDE_ONBOARDING_KEY, '1');
    } catch (_) {}
    triggerToast({
      message: 'Langkah Awal disembunyikan. Kamu bisa buka halaman Panduan kapan saja.',
      tone: 'info',
    });
  };

  useEffect(() => {
    const locState = location.state as { toast?: { message: string; tone?: 'success' | 'info' } } | null;
    if (locState?.toast?.message) {
      triggerToast({
        message: locState.toast.message,
        tone: locState.toast.tone || 'success',
      });
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, navigate, triggerToast]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => {
      setToast((curr) => (curr?.id === toast.id ? null : curr));
    }, toast.undoTx ? 6000 : 4500);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const {
    cycle,
    currentTxs,
    allowanceAmount,
    totalIncome,
    totalSpent,
    totalAvailable,
    remaining,
    dailySafeBudget,
  } = useMemo(
    () => calculateCycleSummary(settings.allowanceAmount, transactions, settings.cycleStartDate),
    [settings.allowanceAmount, transactions, settings.cycleStartDate]
  );

  const survival = useMemo(
    () =>
      evaluateSurvivalStatus({
        allowanceAmount,
        totalIncome,
        totalSpent,
        remaining,
        survivalThreshold: settings.survivalThreshold,
      }),
    [allowanceAmount, totalIncome, totalSpent, remaining, settings.survivalThreshold]
  );
  const { isNeedsSetup, isDeficit, isConfigWarning, isCriticalSurvival } = survival;
  const isAlertHero = survival.isAlertMode;
  const hasTopStrip = isAlertHero || isConfigWarning;

  const usagePercent = useMemo(() => {
    if (totalAvailable <= 0) return totalSpent > 0 ? 100 : 0;
    return Math.min(100, Math.max(0, Math.round((totalSpent / totalAvailable) * 100)));
  }, [totalAvailable, totalSpent]);

  const cycleDateLabel = useMemo(() => {
    const startStr = cycle.start.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    const endStr = cycle.end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    return `${startStr} – ${endStr}`;
  }, [cycle.start, cycle.end]);

  const nextPaydayLabel = useMemo(
    () => cycle.end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
    [cycle.end]
  );

  const hasIncomeTx = useMemo(() => currentTxs.some((t) => isIncomeTransaction(t)), [currentTxs]);
  const hasExpenseTx = useMemo(() => currentTxs.some((t) => !isIncomeTransaction(t)), [currentTxs]);
  const isAllowanceSet = allowanceAmount > 0;
  const onboardingStepsDone =
    (isAllowanceSet ? 1 : 0) + (hasIncomeTx ? 1 : 0) + (hasExpenseTx ? 1 : 0);
  const allOnboardingDone = onboardingStepsDone === 3;

  const filteredTxs = useMemo(() => {
    if (txFilter === 'income') return currentTxs.filter((t) => isIncomeTransaction(t));
    if (txFilter === 'expense') return currentTxs.filter((t) => !isIncomeTransaction(t));
    return currentTxs;
  }, [currentTxs, txFilter]);

  const visibleTxs = useMemo(() => {
    const topRecent = filteredTxs.slice(0, 3);
    if (!highlightedTxId) return topRecent;
    if (topRecent.some((t) => t.id === highlightedTxId)) return topRecent;
    const found = transactions.find((t) => t.id === highlightedTxId);
    return found ? [found, ...topRecent] : topRecent;
  }, [filteredTxs, highlightedTxId, transactions]);

  const totalsByCategory = useMemo(
    () =>
      currentTxs
        .filter((t) => !isIncomeTransaction(t))
        .reduce((acc, t) => {
          const cat = (t.category || '').trim().toLowerCase();
          acc[cat] = (acc[cat] || 0) + toSafeAmount(t.amount);
          return acc;
        }, {} as Record<string, number>),
    [currentTxs]
  );

  const activeSavings = useMemo(() => {
    return (state.savingsTargets || []).filter((s) => s.currentAmount < s.targetAmount);
  }, [state.savingsTargets]);

  const upcomingAgenda = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setDate(today.getDate() + 14);
    end.setHours(23, 59, 59, 999);

    const events = (state.calendarEvents || []).filter((e) => {
      try {
        const evDate = new Date(e.date);
        return evDate >= today && evDate <= end;
      } catch (_) {
        return false;
      }
    });

    const billsDueSoon = (state.bills || [])
      .map((b) => ({ bill: b, info: getBillDueInfo(b, today) }))
      .filter(({ info }) => !info.isPaidThisMonth && info.daysDiff <= 7)
      .sort((a, b) => a.info.daysDiff - b.info.daysDiff)
      .map(({ bill, info }) => ({ ...bill, dueInfo: info }));

    return {
      events: events.slice(0, 4),
      bills: billsDueSoon.slice(0, 3),
    };
  }, [state.calendarEvents, state.bills]);

  const handleConfirmDeleteTx = async () => {
    if (!deleteTargetTx || isDeletingTx) return;
    const tx = deleteTargetTx;
    setIsDeletingTx(true);
    try {
      await removeTransaction(tx.id);
      setDeleteTargetTx(null);
      triggerToast({
        message: `Transaksi "${tx.description}" berhasil dihapus.`,
        tone: 'info',
        undoTx: tx,
      });
    } catch {
      setDeleteTargetTx(null);
      triggerToast({
        message: 'Gagal menghapus transaksi. Silakan coba lagi.',
        tone: 'error',
      });
    } finally {
      setIsDeletingTx(false);
    }
  };

  const handleUndoDelete = async () => {
    if (!toast?.undoTx) return;
    const restored = toast.undoTx;
    setToast(null);
    try {
      await addTransaction(restored);
      triggerToast({
        message: `Transaksi "${restored.description}" dipulihkan.`,
        tone: 'success',
      });
    } catch {
      triggerToast({
        message: 'Gagal memulihkan transaksi.',
        tone: 'error',
      });
    }
  };

  const effectiveAllocations = useMemo(() => getEffectiveAllocations(settings), [settings]);

  const buckets = useMemo(
    () => [
      {
        id: 'wajib',
        title: 'Wajib',
        desc: 'Sewa kos, listrik, makan pokok',
        pct: effectiveAllocations.percentages.wajib,
        allocated: effectiveAllocations.amounts.wajib,
      },
      {
        id: 'fleksibel',
        title: 'Fleksibel',
        desc: 'Jajan, kopi, hiburan',
        pct: effectiveAllocations.percentages.fleksibel,
        allocated: effectiveAllocations.amounts.fleksibel,
      },
      {
        id: 'darurat',
        title: 'Darurat',
        desc: 'Sakit & keperluan mendadak',
        pct: effectiveAllocations.percentages.darurat,
        allocated: effectiveAllocations.amounts.darurat,
      },
    ],
    [effectiveAllocations]
  );

  const bucketStates = useMemo(() => {
    const rawById: Record<string, { allocated: number; spent: number; rawLeft: number }> = {};
    for (const b of buckets) {
      const allocated = b.allocated;
      const spent = totalsByCategory[b.id] || 0;
      rawById[b.id] = { allocated, spent, rawLeft: allocated - spent };
    }

    const totalPositiveRawLeft = buckets.reduce(
      (sum, b) => sum + Math.max(0, rawById[b.id].rawLeft),
      0
    );
    const realWalletRemaining = Math.max(0, remaining);
    const isConstrainedByBalance =
      allowanceAmount > 0 && (realWalletRemaining < totalPositiveRawLeft || isAlertHero);

    let pool = realWalletRemaining;
    const effectiveLeftById: Record<string, number> = {
      wajib: Math.max(0, rawById.wajib?.rawLeft ?? 0),
      fleksibel: Math.max(0, rawById.fleksibel?.rawLeft ?? 0),
      darurat: Math.max(0, rawById.darurat?.rawLeft ?? 0),
    };

    if (isConstrainedByBalance) {
      // During tight balance / Mode Survival, prioritize essential Wajib -> Darurat -> Fleksibel
      const priorityOrder: Array<'wajib' | 'darurat' | 'fleksibel'> = ['wajib', 'darurat', 'fleksibel'];
      for (const id of priorityOrder) {
        const wanted = Math.max(0, rawById[id]?.rawLeft ?? 0);
        const granted = Math.min(wanted, pool);
        effectiveLeftById[id] = granted;
        pool = Math.max(0, pool - granted);
      }
    }

    return buckets.map((b) => {
      const { allocated, spent, rawLeft } = rawById[b.id];
      const isOver = rawLeft < 0;
      const effectiveLeft = isOver ? rawLeft : effectiveLeftById[b.id];
      const absorbedByOther = !isOver ? Math.max(0, rawLeft - effectiveLeft) : 0;
      const isBlockedByDeficit = !isOver && isDeficit && rawLeft >= 0;
      const isDepletedByOther = !isOver && !isDeficit && absorbedByOther > 0 && effectiveLeft === 0;
      const isCappedByOther = !isOver && !isDeficit && absorbedByOther > 0 && effectiveLeft > 0;
      const percentSpent =
        allocated > 0
          ? Math.min(100, Math.max(0, Math.round((spent / allocated) * 100)))
          : spent > 0
          ? 100
          : 0;

      let statusLabel = 'Aman';
      let statusColor = 'text-[#10B981]';
      if (allowanceAmount <= 0 || allocated <= 0) {
        statusLabel = 'Belum diatur';
        statusColor = 'text-stone-400';
      } else if (isOver) {
        statusLabel = 'Melebihi';
        statusColor = isAlertHero ? 'text-[#DC2626]' : 'text-[#FF6B6B]';
      } else if (isBlockedByDeficit || isDepletedByOther) {
        statusLabel = isAlertHero || isBlockedByDeficit ? 'Ditahan' : 'Terserap';
        statusColor = 'text-[#DC2626]';
      } else if (effectiveLeft === 0) {
        statusLabel = 'Habis';
        statusColor = isAlertHero ? 'text-[#DC2626]' : 'text-[#D97706]';
      } else if (isAlertHero && b.id === 'fleksibel') {
        statusLabel = 'Tahan Jajan';
        statusColor = 'text-[#B91C1C]';
      } else if (isAlertHero || isCappedByOther || percentSpent >= 80) {
        statusLabel = isAlertHero ? 'Prioritas' : isCappedByOther ? 'Terbatas' : 'Hampir habis';
        statusColor = isAlertHero ? 'text-[#B91C1C]' : 'text-[#D97706]';
      }

      const dailyFlexEstimate =
        b.id === 'fleksibel' &&
        !isAlertHero &&
        !isCappedByOther &&
        allocated > 0 &&
        effectiveLeft > 0 &&
        cycle.daysRemaining > 0
          ? Math.floor(effectiveLeft / cycle.daysRemaining)
          : 0;

      let survivalNote = '';
      if (isBlockedByDeficit && rawLeft > 0) {
        survivalNote = 'Saldo minus — tahan pengeluaran pos ini';
      } else if (isDepletedByOther) {
        survivalNote = isAlertHero
          ? 'Terpakai pos lain · tahan pengeluaran saat Mode Survival'
          : 'Sisa jatah terserap untuk menutup pos lain';
      } else if (isCappedByOther) {
        survivalNote = 'Sisa riil terbatas karena sebagian terpakai pos lain';
      } else if (isAlertHero && !isOver && effectiveLeft > 0) {
        survivalNote =
          b.id === 'fleksibel'
            ? 'Mode Survival: tunda jajan, utamakan kebutuhan pokok'
            : `Maks ${formatIDR(dailySafeBudget)}/hr dari total sisa saldo`;
      }

      return {
        ...b,
        allocated,
        spent,
        rawLeft,
        effectiveLeft,
        isOver,
        absorbedByOther,
        percentSpent,
        statusLabel,
        statusColor,
        dailyFlexEstimate,
        survivalNote,
      };
    });
  }, [buckets, totalsByCategory, remaining, allowanceAmount, isAlertHero, isDeficit, cycle.daysRemaining, dailySafeBudget]);

  // Shared button style classes for strict consistency across Beranda
  const btnBase =
    'inline-flex items-center justify-center gap-1.5 brutal-border shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold uppercase tracking-wider transition-transform hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap shrink-0';

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Page Header — Desktop full header, Mobile subtle cycle date only (no duplicate Beranda / forced buttons) */}
      <div className="flex items-center justify-between gap-3">
        <div className="hidden md:block">
          <h1 className="text-2xl font-display font-bold text-[#1A1A1A] tracking-tight">Beranda</h1>
          <p className="text-xs font-semibold text-stone-500 mt-0.5 tabular-nums">
            Siklus aktif {cycleDateLabel}
          </p>
        </div>
        <p className="md:hidden text-[11px] font-bold text-stone-500 tabular-nums">
          Siklus {cycleDateLabel}
        </p>

        <div className="hidden md:flex items-center gap-2">
          <Link to="/laporan" className={cn(btnBase, 'h-9 px-3 bg-white text-[#1A1A1A] hover:bg-stone-50')}>
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span>Laporan</span>
          </Link>
          <Link to="/panduan" className={cn(btnBase, 'h-9 px-3 bg-white text-[#1A1A1A] hover:bg-stone-50')}>
            <HelpCircle className="h-3.5 w-3.5 shrink-0" />
            <span>Panduan</span>
          </Link>
        </div>
      </div>

      {/* Floating Confirmation / Undo Toast (always fixed viewport above mobile nav) */}
      {toast && (
        <PortalToast>
          <div
            key={toast.id}
            role="status"
            className={cn(
              'w-full border-2 border-[#1A1A1A] shadow-[4px_4px_0px_#1A1A1A] px-4 py-3 flex items-center justify-between gap-3 text-xs font-bold',
              toast.tone === 'success'
                ? 'bg-[#10B981] text-white'
                : toast.tone === 'error'
                  ? 'bg-[#FF6B6B] text-white'
                  : 'bg-[#1A1A1A] text-white'
            )}
          >
            <div className="flex items-center gap-2 min-w-0">
              {toast.tone === 'error' ? (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span className="leading-snug break-words">{toast.message}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {toast.undoTx && (
                <button
                  type="button"
                  onClick={handleUndoDelete}
                  className={cn(btnBase, 'min-h-[36px] px-3 bg-[#FFE66D] text-[#1A1A1A] text-[11px] cursor-pointer hover:bg-white')}
                >
                  <RotateCcw className="h-3 w-3 shrink-0" />
                  <span>Urungkan</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Tutup notifikasi"
                className="p-1 hover:opacity-75 transition-opacity cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </PortalToast>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-6 items-start">
        {/* Left Column: Hero Card, Swipeable Banner, Onboarding, Buckets, Savings */}
        <div className="xl:col-span-2 space-y-4 sm:space-y-6">
          {/* Hero Balance Card — Calm white body + bold top strip for Survival/Config Warning */}
          <div
            className={cn(
              'brutal-border brutal-shadow overflow-hidden text-[#1A1A1A]',
              hasTopStrip ? 'bg-white' : 'bg-[#FFE66D]'
            )}
          >
            {hasTopStrip && (
              <div
                className={cn(
                  'px-3 sm:px-6 py-2 sm:py-2.5 border-b-2 border-[#1A1A1A] flex items-center justify-between gap-2',
                  isAlertHero ? 'bg-[#DC2626] text-white' : 'bg-[#FFE66D] text-[#1A1A1A]'
                )}
              >
                <span
                  className={cn(
                    'px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 border-2 border-[#1A1A1A] shrink-0 whitespace-nowrap',
                    isAlertHero ? 'bg-[#FFE66D] text-[#1A1A1A]' : 'bg-[#1A1A1A] text-white'
                  )}
                >
                  {isConfigWarning ? (
                    <AlertTriangle className="h-3 w-3 text-[#FFE66D] shrink-0" />
                  ) : (
                    <Flame className="h-3 w-3 text-[#DC2626] shrink-0" />
                  )}
                  <span>{survival.badgeLabel}</span>
                </span>

                <div className="bg-white text-[#1A1A1A] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] px-1.5 sm:px-2.5 py-0.5 inline-flex items-center gap-1 sm:gap-1.5 tabular-nums shrink-0">
                  <Calendar className="h-3 w-3 shrink-0 text-[#1A1A1A]" />
                  <span className="text-[10px] sm:text-[11px] font-bold whitespace-nowrap">
                    <span className="hidden sm:inline">Kiriman </span>
                    {nextPaydayLabel}
                  </span>
                  <span
                    className={cn(
                      'text-[9px] sm:text-[10px] font-bold px-1 sm:px-1.5 py-0.5 uppercase tracking-wide whitespace-nowrap',
                      isAlertHero ? 'bg-[#DC2626] text-white' : 'bg-[#1A1A1A] text-white'
                    )}
                  >
                    {cycle.daysRemaining} hr<span className="hidden sm:inline"> lagi</span>
                  </span>
                </div>
              </div>
            )}

            <div className="p-4 sm:p-6 md:p-7 space-y-3.5 sm:space-y-5">
              {/* Normal State Top Row */}
              {!hasTopStrip && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 border-2 border-[#1A1A1A] bg-[#1A1A1A] text-white">
                    {survival.badgeLabel}
                  </span>

                  <div className="bg-white text-[#1A1A1A] brutal-border shadow-[2px_2px_0px_#1A1A1A] px-2 sm:px-3 py-1 inline-flex items-center gap-1.5 sm:gap-2 tabular-nums">
                    <Calendar className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-[#1A1A1A]" />
                    <span className="text-[10px] sm:text-[11px] font-bold whitespace-nowrap">
                      Kiriman {nextPaydayLabel}
                    </span>
                    <span className="text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 uppercase tracking-wide whitespace-nowrap bg-[#1A1A1A] text-white">
                      {cycle.daysRemaining} hr lagi
                    </span>
                  </div>
                </div>
              )}

              {/* Main Balance Figure + Concise Status Note */}
              <div className="space-y-2">
                <h2 className="text-3xl sm:text-5xl font-display font-bold tracking-tighter tabular-nums leading-none break-words text-[#1A1A1A]">
                  {formatIDR(remaining)}
                </h2>

                {isConfigWarning && (
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFBEB] border-2 border-[#1A1A1A] px-3 py-2">
                    <p className="text-xs font-bold text-[#1A1A1A] leading-snug">
                      Ambang disetel ≥ uang bulanan.
                    </p>
                    <Link
                      to="/pengaturan#survival"
                      className={cn(
                        btnBase,
                        'min-h-[34px] px-2.5 py-1 bg-[#FFE66D] text-[#1A1A1A] hover:bg-[#ffdf4d] text-[11px]'
                      )}
                    >
                      <SlidersHorizontal className="h-3 w-3 shrink-0" />
                      <span>Ubah Ambang</span>
                    </Link>
                  </div>
                )}

                {isDeficit && (
                  <p className="text-xs font-bold text-[#DC2626] tabular-nums">
                    Kurang {formatIDR(Math.abs(remaining))} — tahan jajan dulu.
                  </p>
                )}

                {isCriticalSurvival && (
                  <p className="text-xs font-bold text-[#DC2626] tabular-nums">
                    Maks {formatIDR(dailySafeBudget)}/hari sampai {nextPaydayLabel}.
                  </p>
                )}
              </div>

              {/* Clean 3-Stat Breakdown — 2+1 on small phones so Rupiah values never truncate */}
              <div
                className={cn(
                  'grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4 pt-3 sm:pt-4 border-t-2 tabular-nums items-center',
                  hasTopStrip ? 'border-stone-200' : 'border-[#1A1A1A]/15'
                )}
              >
                <div className="min-w-0">
                  <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider block text-stone-600">
                    Masuk
                  </span>
                  <span className="text-xs sm:text-base font-display font-bold block mt-0.5 break-words text-[#1A1A1A]">
                    {formatIDR(totalAvailable)}
                  </span>
                  {totalIncome > 0 && (
                    <span className="text-[9px] sm:text-[10px] font-semibold block break-words text-stone-500">
                      +{formatIDR(totalIncome)}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider block text-stone-600">
                    Keluar
                  </span>
                  <span className="text-xs sm:text-base font-display font-bold block mt-0.5 break-words text-[#1A1A1A]">
                    {formatIDR(totalSpent)}
                  </span>
                </div>
                <div
                  className={cn(
                    'col-span-2 sm:col-span-1 min-w-0',
                    isAlertHero &&
                      'bg-[#FFF1F2] text-[#1A1A1A] border-2 border-[#DC2626] px-2.5 py-1.5 sm:px-3 sm:py-2',
                    isConfigWarning &&
                      'bg-[#FFFBEB] text-[#1A1A1A] border-2 border-[#1A1A1A] px-2.5 py-1.5 sm:px-3 sm:py-2'
                  )}
                >
                  <span
                    className={cn(
                      'text-[9px] sm:text-[10px] font-bold uppercase tracking-wider block',
                      isAlertHero
                        ? 'text-[#DC2626]'
                        : isConfigWarning
                        ? 'text-[#92400E]'
                        : 'text-[#1A1A1A]/70'
                    )}
                  >
                    {hasTopStrip ? 'Batas/Hari' : 'Aman/Hari'}
                  </span>
                  <span className="text-xs sm:text-base font-display font-bold block mt-0.5 break-words text-[#1A1A1A]">
                    {formatIDR(dailySafeBudget)}
                  </span>
                </div>
              </div>

              {/* Slim Usage Progress Bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-[9px] sm:text-[10px] font-bold uppercase tracking-wider tabular-nums text-[#1A1A1A]/80">
                  <span>Anggaran Terpakai</span>
                  <span>{usagePercent}%</span>
                </div>
                <div
                  className={cn(
                    'h-2.5 w-full border-2 border-[#1A1A1A] overflow-hidden',
                    hasTopStrip ? 'bg-stone-100' : 'bg-white'
                  )}
                >
                  <div
                    className={cn(
                      'h-full transition-all duration-300',
                      isAlertHero
                        ? 'bg-[#DC2626]'
                        : isConfigWarning
                        ? 'bg-[#F59E0B]'
                        : usagePercent > 85
                        ? 'bg-[#FF6B6B]'
                        : 'bg-[#1A1A1A]'
                    )}
                    style={{ width: `${usagePercent}%` }}
                  />
                </div>
              </div>

              {/* Calm Setup Guidance */}
              {isNeedsSetup && (
                <p className="bg-white border-2 border-[#1A1A1A] px-3 py-2 text-[11px] sm:text-xs font-semibold text-[#1A1A1A] leading-snug">
                  Saldo awal <strong>Rp 0</strong>. Tekan <strong>Atur Kiriman</strong> atau <strong>Isi Pemasukan</strong> untuk mulai.
                </p>
              )}

              {/* Primary Integrated Action Row — 2+1 compact on mobile, 3 equal on desktop */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-2.5 pt-0.5">
                <Link
                  to="/catat?tipe=pemasukan"
                  className={cn(btnBase, 'min-h-[44px] h-11 px-2.5 sm:px-4 text-[11px] sm:text-xs bg-[#10B981] text-white')}
                >
                  <Plus className="h-4 w-4 shrink-0 stroke-[2.5]" />
                  <span>Isi Pemasukan</span>
                </Link>
                <Link
                  to="/catat?tipe=pengeluaran"
                  className={cn(
                    btnBase,
                    'min-h-[44px] h-11 px-2.5 sm:px-4 text-[11px] sm:text-xs',
                    isAlertHero ? 'bg-[#DC2626] text-white hover:bg-[#b91c1c]' : 'bg-[#FF6B6B] text-white'
                  )}
                >
                  <Minus className="h-4 w-4 shrink-0 stroke-[2.5]" />
                  <span>Catat Keluar</span>
                </Link>
                <Link
                  to="/pengaturan"
                  className={cn(btnBase, 'col-span-2 sm:col-span-1 min-h-[44px] h-11 px-3 sm:px-4 text-[11px] sm:text-xs bg-[#1A1A1A] text-white')}
                >
                  <SlidersHorizontal className="h-4 w-4 shrink-0" />
                  <span>Atur Kiriman</span>
                </Link>
              </div>
            </div>
          </div>

          {/* 3-Slide Swipeable Feature Banner */}
          <BannerCarousel />

          {/* Dismissible 3-Step Onboarding Card (stays visible until all 3 steps are done or dismissed) */}
          {!hideOnboarding && !allOnboardingDone && (
            <div className="bg-white brutal-border shadow-[2px_2px_0px_#1A1A1A] p-4 sm:p-5 space-y-3">
              {confirmHideOnboarding ? (
                <div className="bg-[#FFE66D]/35 border-2 border-[#1A1A1A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-bold text-[#1A1A1A]">
                      Yakin sudah paham alurnya dan ingin menutup Langkah Awal?
                    </p>
                    <p className="text-xs font-medium text-stone-700 leading-relaxed">
                      Untuk cara pemakaian lengkap, kamu bisa buka halaman{' '}
                      <Link to="/panduan" className="underline font-bold text-[#1A1A1A]">
                        Panduan
                      </Link>{' '}
                      kapan saja dari Beranda atau menu samping.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleConfirmDismissOnboarding}
                      aria-label="Ya, sudah paham dan tutup Langkah Awal"
                      title="Ya, tutup"
                      className={cn(btnBase, 'min-h-[40px] px-3 bg-[#10B981] text-white')}
                    >
                      <Check className="h-4 w-4 shrink-0 stroke-[2.5]" />
                      <span>Ya, Tutup</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmHideOnboarding(false)}
                      aria-label="Batal menutup Langkah Awal"
                      title="Batal"
                      className={cn(btnBase, 'min-h-[40px] px-3 bg-white text-[#1A1A1A] hover:bg-stone-100')}
                    >
                      <X className="h-4 w-4 shrink-0 stroke-[2.5]" />
                      <span>Batal</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                        <h3 className="text-xs font-display font-bold uppercase tracking-wider text-[#1A1A1A]">
                          Langkah Awal
                        </h3>
                        <span className="text-[10px] font-bold uppercase tracking-wide text-[#065F46] bg-[#10B981]/15 border border-[#1A1A1A] px-1.5 py-0.5">
                          {onboardingStepsDone}/3 selesai
                        </span>
                        <Link
                          to="/panduan"
                          className="text-[11px] font-bold text-stone-600 hover:text-[#1A1A1A] underline"
                        >
                          Lihat panduan lengkap
                        </Link>
                      </div>
                      <p className="text-[11px] font-medium text-stone-500 mt-0.5">
                        Urutan singkat untuk mulai mengatur uang siklus ini.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmHideOnboarding(true)}
                      aria-label="Tutup langkah awal"
                      title="Tutup"
                      className="p-1 text-stone-500 hover:text-[#1A1A1A] hover:bg-stone-100 border border-transparent hover:border-[#1A1A1A] transition-colors shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <Link
                  to="/pengaturan"
                  className={cn(
                    'border-2 border-[#1A1A1A] transition-colors p-3 flex items-center justify-between gap-2',
                    isAllowanceSet ? 'bg-[#10B981]/10 hover:bg-[#10B981]/20' : 'bg-stone-50 hover:bg-[#FFE66D]/40'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={cn(
                        'h-6 w-6 shrink-0 text-white text-[11px] font-bold flex items-center justify-center',
                        isAllowanceSet ? 'bg-[#10B981]' : 'bg-[#1A1A1A]'
                      )}
                    >
                      {isAllowanceSet ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : '1'}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1A1A1A] leading-tight">Atur Kiriman</p>
                      <p
                        className={cn(
                          'text-[11px] leading-tight mt-0.5',
                          isAllowanceSet ? 'font-bold text-[#065F46]' : 'font-medium text-stone-500'
                        )}
                      >
                        {isAllowanceSet ? 'Sudah diatur' : 'Nominal & tanggal'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-stone-500" />
                </Link>

                <Link
                  to="/catat?tipe=pemasukan"
                  className={cn(
                    'border-2 border-[#1A1A1A] transition-colors p-3 flex items-center justify-between gap-2',
                    hasIncomeTx ? 'bg-[#10B981]/10 hover:bg-[#10B981]/20' : 'bg-stone-50 hover:bg-[#10B981]/15'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-6 w-6 shrink-0 bg-[#10B981] text-white text-[11px] font-bold flex items-center justify-center">
                      {hasIncomeTx ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : '2'}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1A1A1A] leading-tight">Isi Pemasukan</p>
                      <p
                        className={cn(
                          'text-[11px] leading-tight mt-0.5',
                          hasIncomeTx ? 'font-bold text-[#065F46]' : 'font-medium text-stone-500'
                        )}
                      >
                        {hasIncomeTx ? 'Sudah dicatat' : 'Uang tambahan'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-stone-500" />
                </Link>

                <Link
                  to="/catat?tipe=pengeluaran"
                  className={cn(
                    'border-2 border-[#1A1A1A] transition-colors p-3 flex items-center justify-between gap-2',
                    hasExpenseTx ? 'bg-[#10B981]/10 hover:bg-[#10B981]/20' : 'bg-stone-50 hover:bg-[#FF6B6B]/15'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={cn(
                        'h-6 w-6 shrink-0 text-white text-[11px] font-bold flex items-center justify-center',
                        hasExpenseTx ? 'bg-[#10B981]' : 'bg-[#FF6B6B]'
                      )}
                    >
                      {hasExpenseTx ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : '3'}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1A1A1A] leading-tight">Catat Keluar</p>
                      <p
                        className={cn(
                          'text-[11px] leading-tight mt-0.5',
                          hasExpenseTx ? 'font-bold text-[#065F46]' : 'font-medium text-stone-500'
                        )}
                      >
                        {hasExpenseTx ? 'Sudah dicatat' : 'Belanja hari ini'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-stone-500" />
                </Link>
              </div>
                </>
              )}
            </div>
          )}

          {/* Budget Buckets — Pembagian Kiriman */}
          <div className="space-y-3">
            <div className="flex items-start sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xs font-display font-bold uppercase tracking-wider text-[#1A1A1A]">
                    Pembagian Kiriman
                  </h3>
                  {isAlertHero && (
                    <span className="bg-[#DC2626] text-white border border-[#1A1A1A] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider">
                      Prioritas Hemat
                    </span>
                  )}
                </div>
                <p
                  className={cn(
                    'text-[11px] mt-0.5',
                    isAlertHero ? 'font-semibold text-[#991B1B]' : 'font-medium text-stone-500'
                  )}
                >
                  {allowanceAmount === 0
                    ? 'Isi kiriman bulanan dulu untuk lihat jatah tiap pos secara otomatis.'
                    : isDeficit
                    ? 'Saldo sudah minus: semua sisa jatah pos ditahan sampai ada pemasukan baru.'
                    : isAlertHero
                    ? 'Mode Survival aktif: sisa saldo nyata diprioritaskan untuk pos Wajib & Darurat, jajan ditahan.'
                    : 'Uang bulanan dibagi jadi 3 pos dan otomatis berkurang saat kamu catat keluar.'}
                </p>
              </div>
              <Link
                to="/pengaturan#pembagian"
                className={cn(
                  'text-[11px] font-bold hover:underline whitespace-nowrap shrink-0 mt-0.5 sm:mt-0',
                  isAlertHero ? 'text-[#991B1B]' : 'text-[#1A1A1A]'
                )}
              >
                Hitung / Atur
              </Link>
            </div>

            {allowanceAmount === 0 && (
              <div className="bg-[#FFE66D]/25 brutal-border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs font-medium text-[#1A1A1A] leading-relaxed">
                  Bingung bagi persen? Cukup tulis biaya kos, makan, dan dana darurat dalam Rupiah—sistem yang hitungkan otomatis.
                </p>
                <Link
                  to="/pengaturan#pembagian"
                  className={cn(btnBase, 'h-9 px-3 bg-[#FFE66D] text-[#1A1A1A] hover:bg-[#ffdf4d] text-[11px]')}
                >
                  Bantu Hitung Pembagian
                </Link>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {bucketStates.map((b) => {
                const {
                  allocated,
                  spent,
                  effectiveLeft,
                  isOver,
                  absorbedByOther,
                  percentSpent,
                  statusLabel,
                  statusColor,
                  dailyFlexEstimate,
                  survivalNote,
                } = b;

                const stripeColor =
                  b.id === 'wajib' ? 'bg-[#FFE66D]' : b.id === 'fleksibel' ? 'bg-[#4ECDC4]' : 'bg-[#FF6B6B]';
                const effectiveStripeColor = isAlertHero
                  ? isOver || effectiveLeft === 0
                    ? 'bg-[#DC2626]'
                    : 'bg-[#EF4444]'
                  : stripeColor;
                const badgeClass =
                  b.id === 'wajib'
                    ? 'bg-[#FFE66D] text-[#1A1A1A]'
                    : b.id === 'fleksibel'
                    ? 'bg-[#4ECDC4] text-[#1A1A1A]'
                    : 'bg-[#FF6B6B] text-white';

                return (
                  <div
                    key={b.id}
                    className={cn(
                      'text-[#1A1A1A] brutal-border shadow-[3px_3px_0px_#1A1A1A] overflow-hidden flex flex-col justify-between',
                      isAlertHero
                        ? isOver || effectiveLeft === 0
                          ? 'bg-[#FFF5F5] survival-card-accent'
                          : 'bg-white survival-card-accent'
                        : 'bg-white'
                    )}
                  >
                    {/* Top stripe: red Survival strip during Mode Survival, bucket color in normal mode */}
                    <div
                      className={cn(
                        'h-2 w-full border-b-2',
                        isAlertHero ? 'border-[#991B1B]' : 'border-[#1A1A1A]',
                        effectiveStripeColor
                      )}
                    />

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex justify-between items-center gap-2 mb-1.5">
                          <span
                            className={cn(
                              'px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border border-[#1A1A1A]',
                              badgeClass
                            )}
                          >
                            {b.title}
                          </span>
                          {isAlertHero && allowanceAmount > 0 && allocated > 0 ? (
                            <span
                              className={cn(
                                'px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide whitespace-nowrap border',
                                isOver
                                  ? 'bg-[#DC2626] text-white border-[#1A1A1A]'
                                  : 'bg-[#FFE4E6] text-[#B91C1C] border-[#DC2626]'
                              )}
                            >
                              {statusLabel}
                            </span>
                          ) : (
                            <span className={cn('text-[11px] font-bold whitespace-nowrap', statusColor)}>
                              {statusLabel}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-500 font-medium">{b.desc}</p>
                      </div>

                      <div className="pt-1 tabular-nums">
                        <p
                          className={cn(
                            'text-[10px] font-bold uppercase tracking-wider',
                            isOver
                              ? isAlertHero
                                ? 'text-[#DC2626]'
                                : 'text-[#FF6B6B]'
                              : isAlertHero
                              ? 'text-[#991B1B]'
                              : 'text-stone-500'
                          )}
                        >
                          {isOver
                            ? 'Melebihi jatah'
                            : absorbedByOther > 0
                            ? 'Sisa saldo nyata'
                            : 'Sisa jatah'}
                        </p>
                        <p
                          className={cn(
                            'text-xl font-display font-bold leading-tight mt-0.5',
                            isOver
                              ? isAlertHero
                                ? 'text-[#DC2626]'
                                : 'text-[#FF6B6B]'
                              : effectiveLeft === 0 && (isAlertHero || absorbedByOther > 0)
                              ? isAlertHero
                                ? 'text-[#991B1B]'
                                : 'text-stone-500'
                              : 'text-[#1A1A1A]'
                          )}
                        >
                          {formatIDR(effectiveLeft)}
                        </p>
                        <p className="text-[11px] font-medium text-stone-500 mt-0.5">
                          dari {formatIDR(allocated)} ({formatPct(b.pct)})
                        </p>
                        {survivalNote ? (
                          <p
                            className={cn(
                              'text-[11px] font-bold mt-2 leading-snug px-2.5 py-1.5 border',
                              isAlertHero
                                ? 'bg-[#FFE4E6]/85 border-[#DC2626] text-[#991B1B]'
                                : 'bg-[#FFFBEB] border-[#D97706] text-[#92400E]'
                            )}
                          >
                            {survivalNote}
                          </p>
                        ) : dailyFlexEstimate > 0 ? (
                          <p className="text-[11px] font-bold text-[#0F766E] mt-1">
                            ≈ {formatIDR(dailyFlexEstimate)}/hr untuk jajan
                          </p>
                        ) : null}
                      </div>

                      <div className="space-y-1.5">
                        <div
                          className={cn(
                            'h-2 w-full border overflow-hidden',
                            isAlertHero ? 'bg-[#FFE4E6] border-[#DC2626]' : 'bg-stone-100 border-[#1A1A1A]'
                          )}
                        >
                          <div
                            className={cn(
                              'h-full transition-all duration-300',
                              isAlertHero
                                ? 'bg-[#DC2626]'
                                : isOver
                                ? 'bg-[#FF6B6B]'
                                : stripeColor
                            )}
                            style={{ width: `${percentSpent}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between text-[11px] font-semibold text-stone-500 tabular-nums gap-x-2 gap-y-0.5">
                          <span>Terpakai {formatIDR(spent)}</span>
                          <span className="font-bold text-[#1A1A1A] shrink-0">{percentSpent}%</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Savings Targets Widget */}
          <div className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-5">
            <div className="flex justify-between items-center gap-2 border-b-2 border-[#1A1A1A] pb-3 mb-4">
              <span className="text-xs font-bold uppercase tracking-widest text-[#1A1A1A] flex items-center gap-1.5 font-display">
                <Coins className="h-4 w-4 text-[#D97706] shrink-0" /> Celengan Target
              </span>
              <Link
                to="/celengan"
                className={cn(btnBase, 'min-h-[38px] px-3 bg-white text-[#1A1A1A] hover:bg-[#FFE66D] text-[11px]')}
              >
                Kelola
                <ChevronRight className="h-3.5 w-3.5 shrink-0" />
              </Link>
            </div>

            {activeSavings.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 py-2">
                <p className="text-stone-500 text-xs font-medium">
                  Belum ada target celengan aktif.
                </p>
                <Link
                  to="/celengan"
                  className={cn(btnBase, 'h-9 px-3 bg-[#FFE66D] text-[#1A1A1A]')}
                >
                  <Plus className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
                  <span>Buat Celengan</span>
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {activeSavings.slice(0, 2).map((s) => {
                  const percent = Math.min(100, Math.round((s.currentAmount / s.targetAmount) * 100));
                  return (
                    <div key={s.id} className="bg-stone-50 border-2 border-[#1A1A1A] p-3.5 space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <h4 className="font-bold text-xs uppercase text-[#1A1A1A] leading-tight break-words">
                          {s.title}
                        </h4>
                        <span className="text-[10px] font-bold text-[#1A1A1A] bg-[#FFE66D] px-1.5 py-0.5 border border-[#1A1A1A] tabular-nums shrink-0">
                          {percent}%
                        </span>
                      </div>

                      <div className="w-full h-2 bg-stone-200 border border-[#1A1A1A]/30 overflow-hidden">
                        <div className="h-full bg-[#10B981]" style={{ width: `${percent}%` }} />
                      </div>

                      <div className="flex justify-between text-[10px] font-bold text-stone-500 tabular-nums">
                        <span>{formatIDR(s.currentAmount)}</span>
                        <span>Target {formatIDR(s.targetAmount)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Clean Recent Activity & Agenda */}
        <div className="xl:col-span-1 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-4 sm:gap-6 items-start">
          <div className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-5">
            <div className="flex justify-between items-center gap-2 border-b-2 border-[#1A1A1A] pb-2.5 mb-3">
              <h3 className="font-display font-bold text-xs uppercase tracking-widest">Transaksi Terakhir</h3>
              <Link
                to="/catat"
                className={cn(
                  btnBase,
                  'min-h-[38px] px-3 bg-[#FFE66D] text-[#1A1A1A] hover:bg-[#ffdf4d] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none text-[11px]'
                )}
              >
                <Plus className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
                <span>Catat</span>
              </Link>
            </div>

            {/* Filter Segmented Tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-stone-100 border-2 border-[#1A1A1A] mb-4">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'income', label: 'Masuk' },
                  { id: 'expense', label: 'Keluar' },
                ] as { id: FilterMode; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTxFilter(tab.id)}
                  className={cn(
                    'py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0',
                    txFilter === tab.id ? 'bg-[#1A1A1A] text-white' : 'text-stone-600 hover:bg-white'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {visibleTxs.length === 0 ? (
              <div className="text-center py-8 px-2 space-y-1">
                <p className="text-stone-600 font-bold text-xs">
                  {currentTxs.length === 0
                    ? 'Belum ada transaksi siklus ini.'
                    : `Belum ada transaksi ${txFilter === 'income' ? 'pemasukan' : 'pengeluaran'}.`}
                </p>
                <p className="text-[11px] text-stone-400 font-medium">
                  Gunakan tombol Isi Pemasukan atau Catat Keluar di kartu saldo.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleTxs.map((t) => {
                  const isIncome = isIncomeTransaction(t);
                  const isHighlighted = highlightedTxId === t.id;
                  const timeStr = formatTxTime(t.date);
                  const dateStr = formatTxDateShort(t.date);
                  const posLabel =
                    t.category === 'wajib'
                      ? 'Pos Wajib'
                      : t.category === 'fleksibel'
                      ? 'Pos Fleksibel'
                      : t.category === 'darurat'
                      ? 'Pos Darurat'
                      : 'Pemasukan';
                  const tagDiffers =
                    t.tag && t.tag.trim().toLowerCase() !== t.description.trim().toLowerCase();

                  return (
                    <div
                      key={t.id}
                      id={`tx-row-${t.id}`}
                      className={cn(
                        'flex justify-between items-center gap-2 p-2.5 border-2 border-[#1A1A1A] bg-white transition-all duration-300',
                        isHighlighted && 'ring-4 ring-[#FFE66D] bg-[#FFE66D]/25 shadow-[3px_3px_0px_#1A1A1A]'
                      )}
                    >
                      <div className="flex items-center min-w-0">
                        <div
                          className={cn(
                            'h-8 w-8 border-2 border-[#1A1A1A] flex justify-center items-center mr-2.5 shrink-0',
                            isIncome ? 'bg-[#10B981] text-white' : 'bg-[#FFE66D] text-[#1A1A1A]'
                          )}
                        >
                          {isIncome ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-xs text-[#1A1A1A] leading-snug break-words">{t.description}</p>
                          <p className="text-[10px] text-stone-500 uppercase font-semibold break-words">
                            {tagDiffers ? t.tag : posLabel}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <div className="text-right tabular-nums">
                          <p
                            className={cn(
                              'font-display font-bold text-xs',
                              isIncome ? 'text-[#10B981]' : 'text-[#FF6B6B]'
                            )}
                          >
                            {isIncome ? '+' : '-'}
                            {formatIDR(t.amount)}
                          </p>
                          <p className="text-[10px] text-stone-500 font-semibold">
                            {dateStr}
                            {timeStr ? ` · ${timeStr}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetTx(t)}
                          aria-label={`Hapus transaksi ${t.description}`}
                          title="Hapus transaksi"
                          className="h-9 w-9 flex items-center justify-center bg-transparent text-[#DC2626] border border-transparent hover:border-[#1A1A1A] hover:bg-[#FF6B6B]/15 active:scale-90 active:bg-[#FF6B6B]/25 transition-all shrink-0 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {transactions.length > 0 && (
              <div className="mt-3.5 pt-3 border-t border-stone-200 flex justify-end">
                <Link
                  to="/catat?tab=riwayat"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#1A1A1A] hover:text-stone-600 underline underline-offset-4 whitespace-nowrap"
                >
                  <span>Lihat semua ({transactions.length})</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                </Link>
              </div>
            )}
          </div>

          {/* Upcoming Agenda & Bills Widget */}
          <div className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-5">
            <div className="flex justify-between items-center gap-2 border-b-2 border-[#1A1A1A] pb-2.5 mb-4">
              <h3 className="font-display font-bold text-xs uppercase tracking-widest flex items-center gap-1.5">
                <Calendar className="h-4 w-4 shrink-0" /> Agenda & Tagihan
              </h3>
              <Link
                to="/kalender"
                className={cn(btnBase, 'min-h-[36px] px-3 bg-white text-[#1A1A1A] hover:bg-[#FFE66D] text-[11px]')}
              >
                <span>Kalender</span>
                <ChevronRight className="h-3 w-3 shrink-0" />
              </Link>
            </div>

            {upcomingAgenda.events.length === 0 && upcomingAgenda.bills.length === 0 ? (
              <div className="text-center py-5 space-y-3">
                <p className="text-stone-500 font-medium text-xs">
                  Belum ada tagihan atau jadwal dalam 7–14 hari.
                </p>
                <Link
                  to="/tagihan"
                  className={cn(btnBase, 'h-9 px-3.5 bg-white text-[#1A1A1A] hover:bg-[#FFE66D]')}
                >
                  <Plus className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
                  <span>Tambah Tagihan</span>
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {upcomingAgenda.bills.map((b) => (
                  <div
                    key={`soon-bill-${b.id}`}
                    className="bg-[#4ECDC4]/15 border-2 border-[#1A1A1A] p-3 flex justify-between items-center gap-2"
                  >
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold uppercase text-[#1A1A1A] leading-snug break-words">{b.name}</h4>
                      <p className="text-[10px] font-bold text-teal-800 mt-0.5 tabular-nums">
                        {b.dueInfo.nextDateLabel} · {b.dueInfo.statusLabel}
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-[#1A1A1A] bg-white border border-[#1A1A1A] px-2 py-1 tabular-nums shrink-0">
                      {formatIDR(b.amount)}
                    </span>
                  </div>
                ))}

                {upcomingAgenda.events.map((e) => {
                  let formattedDate = e.date;
                  try {
                    const d = new Date(e.date);
                    formattedDate = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
                  } catch (_) {}

                  return (
                    <div
                      key={`soon-event-${e.id}`}
                      className="bg-stone-50 border-2 border-[#1A1A1A]/25 p-3 flex justify-between items-center gap-2"
                    >
                      <div className="min-w-0 flex gap-2 items-start">
                        <div className="p-1 bg-[#FFE66D] border border-[#1A1A1A] shrink-0 text-[#1A1A1A] mt-0.5">
                          {e.type === 'reminder' ? (
                            <Bell className="h-3 w-3" />
                          ) : e.type === 'target' ? (
                            <Target className="h-3 w-3" />
                          ) : (
                            <Calendar className="h-3 w-3" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold uppercase text-[#1A1A1A] leading-snug break-words">{e.title}</h4>
                          <p className="text-[10px] font-semibold text-stone-500 uppercase mt-0.5">
                            {formattedDate}
                          </p>
                        </div>
                      </div>
                      {e.amount && (
                        <span className="text-[10px] font-bold text-[#1A1A1A] tabular-nums shrink-0">
                          {formatIDR(e.amount)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete Transaction Confirmation Modal */}
      <PortalModal
        isOpen={Boolean(deleteTargetTx)}
        onClose={() => !isDeletingTx && setDeleteTargetTx(null)}
        ariaLabelledBy="delete-tx-title"
      >
        {deleteTargetTx && (
          <div className="bg-white border-2 border-[#1A1A1A] shadow-[4px_4px_0px_#1A1A1A] max-w-sm w-full p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 bg-[#FF6B6B] border-2 border-[#1A1A1A] flex items-center justify-center shrink-0">
                <Trash2 className="h-4 w-4 text-white" />
              </div>
              <div className="min-w-0">
                <h2 id="delete-tx-title" className="font-display font-bold text-sm text-[#1A1A1A]">
                  Hapus transaksi ini?
                </h2>
                <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                  Catatan <strong>"{deleteTargetTx.description}"</strong> (
                  <strong className="tabular-nums">
                    {isIncomeTransaction(deleteTargetTx) ? '+' : '-'}
                    {formatIDR(deleteTargetTx.amount)}
                  </strong>
                  ) akan dihapus dan saldo otomatis disesuaikan.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTargetTx(null)}
                disabled={isDeletingTx}
                className="min-h-[44px] px-3 bg-white text-[#1A1A1A] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold hover:bg-stone-100 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteTx}
                disabled={isDeletingTx}
                className="min-h-[44px] px-3 bg-[#FF6B6B] text-white border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold hover:bg-[#ef4444] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isDeletingTx && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
                <span>{isDeletingTx ? 'Menghapus...' : 'Ya, Hapus'}</span>
              </button>
            </div>
          </div>
        )}
      </PortalModal>

    </div>
  );
}
