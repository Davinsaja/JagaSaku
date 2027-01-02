import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useStore } from '../store';
import { PortalModal } from '../components/PortalModal';
import { PortalToast } from '../components/PortalToast';
import { ExpenseCategory, Transaction } from '../types';
import {
  calculateCycleSummary,
  evaluateSurvivalStatus,
  isIncomeTransaction,
  toSafeAmount,
} from '../lib/cycleUtils';
import {
  AlertTriangle,
  Info,
  X,
  ArrowRight,
  Flame,
  Loader2,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  RotateCcw,
  TrendingUp,
  TrendingDown,
  Clock,
  Calendar,
  ChevronRight,
} from 'lucide-react';
import { BackButton } from '../components/BackButton';
import {
  formatIDR,
  formatNumberWithDots,
  parseNumberFromDots,
  formatTxTime,
  formatTxDateShort,
  toLocalDateInputValue,
  toLocalTimeInputValue,
  combineLocalDateAndTimeToISO,
  cn,
} from '../lib/utils';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';

const COMMON_TAGS = ['Makan', 'Jajan', 'Transport', 'Kos', 'Listrik/Air', 'Belanja', 'Hiburan', 'Sakit', 'Lainnya'];
const INCOME_TAGS = ['Gaji', 'Transfer Ortu', 'Sampingan', 'Beasiswa', 'Kembalian', 'Lainnya'];
const QUICK_AMOUNTS = [10000, 25000, 50000, 100000];

const POS_LABELS: Record<string, string> = {
  wajib: 'Pos Wajib',
  fleksibel: 'Pos Fleksibel',
  darurat: 'Pos Darurat',
  pemasukan: 'Pemasukan',
};

type PageTab = 'catat' | 'riwayat';
type HistoryTypeFilter = 'all' | 'expense' | 'income';
type HistoryPosFilter = 'all' | 'wajib' | 'fleksibel' | 'darurat';

type ToastFeedback = {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
  undoTx?: Transaction;
};

export function AddTransaction() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { state, addTransaction, removeTransaction } = useStore();

  const resolveTabFromParam = (tabParam: string | null): PageTab =>
    tabParam === 'riwayat' ? 'riwayat' : 'catat';

  const resolveTypeFromParam = (param: string | null): 'expense' | 'income' => {
    if (param === 'pemasukan' || param === 'income') return 'income';
    return 'expense';
  };

  const resolveBucketFromParam = (param: string | null): ExpenseCategory => {
    if (param === 'fleksibel' || param === 'darurat' || param === 'wajib') return param;
    return 'wajib';
  };

  const initialTab = resolveTabFromParam(searchParams.get('tab'));
  const initialType = resolveTypeFromParam(searchParams.get('tipe'));
  const initialPos = resolveBucketFromParam(searchParams.get('pos'));

  const [activeTab, setActiveTab] = useState<PageTab>(initialTab);
  const [txType, setTxType] = useState<'expense' | 'income'>(initialType);
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>(initialType === 'income' ? 'pemasukan' : initialPos);
  const [tag, setTag] = useState<string>(initialType === 'income' ? 'Gaji' : 'Makan');
  const [dateInput, setDateInput] = useState(() => toLocalDateInputValue());
  const [timeInput, setTimeInput] = useState(() => toLocalTimeInputValue());
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ amount?: string; date?: string }>({});
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastFeedback | null>(null);

  // Full history search & filters
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyTypeFilter, setHistoryTypeFilter] = useState<HistoryTypeFilter>('all');
  const [historyPosFilter, setHistoryPosFilter] = useState<HistoryPosFilter>('all');
  const [deleteTargetTx, setDeleteTargetTx] = useState<Transaction | null>(null);
  const [isDeletingTx, setIsDeletingTx] = useState(false);

  const amountRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const hasSubmittedRef = useRef(false);

  const hasUnsavedInput =
    (amount.trim() !== '' || desc.trim() !== '' || editingTx !== null) && !isSubmitting;
  const unsavedGuard = useUnsavedChangesGuard(hasUnsavedInput, hasSubmittedRef);

  const triggerToast = (next: Omit<ToastFeedback, 'id'>) => {
    setToast({ id: Date.now(), ...next });
  };

  useEffect(() => {
    if (!toast) return;
    const ms = toast.undoTx ? 5500 : 4000;
    const timer = window.setTimeout(() => setToast(null), ms);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Sync tab/type when URL query param changes
  useEffect(() => {
    const paramTab = resolveTabFromParam(searchParams.get('tab'));
    const paramType = searchParams.get('tipe');
    const paramPos = searchParams.get('pos');

    setActiveTab(paramTab);

    if (paramType !== null && !editingTx) {
      const resolved = resolveTypeFromParam(paramType);
      setTxType(resolved);
      setErrors({});
      setSubmitNotice(null);
      if (resolved === 'income') {
        setCategory('pemasukan');
        setTag((prev) => (INCOME_TAGS.includes(prev) ? prev : 'Gaji'));
      } else {
        if (paramPos === 'wajib' || paramPos === 'fleksibel' || paramPos === 'darurat') {
          setCategory(paramPos);
        } else {
          setCategory((prev) => (prev === 'pemasukan' ? 'wajib' : prev));
        }
        setTag((prev) => (COMMON_TAGS.includes(prev) ? prev : 'Makan'));
      }
    }
  }, [searchParams, editingTx]);

  const handleSwitchTab = (nextTab: PageTab) => {
    setActiveTab(nextTab);
    const nextParams = new URLSearchParams(searchParams);
    if (nextTab === 'riwayat') {
      nextParams.set('tab', 'riwayat');
    } else {
      nextParams.delete('tab');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const activeTags = useMemo(() => {
    return txType === 'income' ? INCOME_TAGS : COMMON_TAGS;
  }, [txType]);

  const handleTypeChange = (newType: 'expense' | 'income') => {
    setTxType(newType);
    setErrors({});
    setSubmitNotice(null);
    if (!editingTx) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('tipe', newType === 'income' ? 'pemasukan' : 'pengeluaran');
      setSearchParams(nextParams, { replace: true });
    }
    if (newType === 'income') {
      setCategory('pemasukan');
      setTag((prev) => (INCOME_TAGS.includes(prev) ? prev : 'Gaji'));
    } else {
      setCategory((prev) => (prev === 'pemasukan' ? 'wajib' : prev));
      setTag((prev) => (COMMON_TAGS.includes(prev) ? prev : 'Makan'));
    }
  };

  const parsedAmount = useMemo(() => parseNumberFromDots(amount), [amount]);

  const cycleSummary = useMemo(
    () =>
      calculateCycleSummary(
        state.settings.allowanceAmount,
        state.transactions,
        state.settings.cycleStartDate
      ),
    [state.settings.allowanceAmount, state.transactions, state.settings.cycleStartDate]
  );

  // When editing, adjust baseline balance by removing the old transaction's effect first
  const baselineRemaining = useMemo(() => {
    if (!editingTx) return cycleSummary.remaining;
    const oldIsIncome = isIncomeTransaction(editingTx);
    const oldAmt = toSafeAmount(editingTx.amount);
    return oldIsIncome ? cycleSummary.remaining - oldAmt : cycleSummary.remaining + oldAmt;
  }, [cycleSummary.remaining, editingTx]);

  const projectedRemaining = useMemo(() => {
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return baselineRemaining;
    return txType === 'income' ? baselineRemaining + parsedAmount : baselineRemaining - parsedAmount;
  }, [baselineRemaining, parsedAmount, txType]);

  const projectedSurvival = useMemo(() => {
    const validDelta = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;
    const oldAmt = editingTx ? toSafeAmount(editingTx.amount) : 0;
    const oldIncomeAdj = editingTx && isIncomeTransaction(editingTx) ? oldAmt : 0;
    const oldSpentAdj = editingTx && !isIncomeTransaction(editingTx) ? oldAmt : 0;

    const projectedIncome =
      txType === 'income'
        ? Math.max(0, cycleSummary.totalIncome - oldIncomeAdj + validDelta)
        : Math.max(0, cycleSummary.totalIncome - oldIncomeAdj);
    const projectedSpent =
      txType === 'expense'
        ? Math.max(0, cycleSummary.totalSpent - oldSpentAdj + validDelta)
        : Math.max(0, cycleSummary.totalSpent - oldSpentAdj);

    return evaluateSurvivalStatus({
      allowanceAmount: cycleSummary.allowanceAmount,
      totalIncome: projectedIncome,
      totalSpent: projectedSpent,
      remaining: projectedRemaining,
      survivalThreshold: state.settings.survivalThreshold,
    });
  }, [
    parsedAmount,
    txType,
    editingTx,
    cycleSummary.allowanceAmount,
    cycleSummary.totalIncome,
    cycleSummary.totalSpent,
    projectedRemaining,
    state.settings.survivalThreshold,
  ]);

  const projectedDailyBudget = useMemo(
    () => Math.floor(Math.max(0, projectedRemaining) / cycleSummary.effectiveDaysRemaining),
    [projectedRemaining, cycleSummary.effectiveDaysRemaining]
  );

  const isExceedingBalance =
    txType === 'expense' &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    parsedAmount > baselineRemaining &&
    projectedRemaining < 0;

  const excessOverRemaining = isExceedingBalance
    ? Math.max(1, parsedAmount - Math.max(0, baselineRemaining))
    : 0;
  const projectedDeficitAbs = isExceedingBalance ? Math.abs(projectedRemaining) : 0;

  const sortedAllTxs = useMemo(() => {
    return [...(state.transactions || [])].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }, [state.transactions]);

  const todayTxs = useMemo(() => {
    const todayStr = new Date().toDateString();
    return sortedAllTxs.filter((t) => new Date(t.date).toDateString() === todayStr);
  }, [sortedAllTxs]);

  const filteredHistoryTxs = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    const numericQ = q.replace(/[^\d]/g, '');

    return sortedAllTxs.filter((t) => {
      const isIncome = isIncomeTransaction(t);
      if (historyTypeFilter === 'income' && !isIncome) return false;
      if (historyTypeFilter === 'expense' && isIncome) return false;

      if (historyPosFilter !== 'all' && t.category !== historyPosFilter) return false;

      if (!q) return true;

      const dateStr = formatTxDateShort(t.date, true).toLowerCase();
      const timeStr = formatTxTime(t.date).toLowerCase();
      const haystack = [
        t.description,
        t.tag || '',
        POS_LABELS[t.category] || t.category,
        isIncome ? 'pemasukan' : 'pengeluaran',
        dateStr,
        timeStr,
      ]
        .join(' ')
        .toLowerCase();

      const textMatch = haystack.includes(q);
      const amountMatch = numericQ.length > 0 && String(Math.round(toSafeAmount(t.amount))).includes(numericQ);
      return textMatch || amountMatch;
    });
  }, [sortedAllTxs, historyQuery, historyTypeFilter, historyPosFilter]);

  const historySummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of filteredHistoryTxs) {
      const amt = toSafeAmount(t.amount);
      if (isIncomeTransaction(t)) income += amt;
      else expense += amt;
    }
    return { income, expense };
  }, [filteredHistoryTxs]);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatNumberWithDots(e.target.value);
    setAmount(formatted);
    if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
    if (submitNotice) setSubmitNotice(null);
  };

  const handleQuickAdd = (delta: number) => {
    const current = parseNumberFromDots(amount);
    const next = Math.min(Number.MAX_SAFE_INTEGER, current + delta);
    setAmount(formatNumberWithDots(next));
    if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
    if (submitNotice) setSubmitNotice(null);
  };

  const handleResetAmount = () => {
    setAmount('');
    if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
  };

  const focusField = (el: HTMLInputElement | null) => {
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      el.focus({ preventScroll: true });
    }, 220);
  };

  const resetFormToCreate = (preserveType = true) => {
    setEditingTx(null);
    setAmount('');
    setDesc('');
    setDateInput(toLocalDateInputValue());
    setTimeInput(toLocalTimeInputValue());
    setErrors({});
    setSubmitNotice(null);
    if (!preserveType) {
      setTxType('expense');
      setCategory('wajib');
      setTag('Makan');
    }
  };

  const handleStartEdit = (tx: Transaction) => {
    const isIncome = isIncomeTransaction(tx);
    const parsedDate = new Date(tx.date);
    const validDate = !Number.isNaN(parsedDate.getTime()) ? parsedDate : new Date();

    setEditingTx(tx);
    setTxType(isIncome ? 'income' : 'expense');
    setAmount(formatNumberWithDots(tx.amount));
    const txTag = (tx.tag || '').trim();
    const isAutoFallbackDesc =
      txTag.length > 0 && tx.description.trim().toLowerCase() === txTag.toLowerCase();
    setDesc(isAutoFallbackDesc ? '' : tx.description);
    setCategory(tx.category);
    setTag(
      txTag ||
        (isIncome ? 'Gaji' : 'Makan')
    );
    setDateInput(toLocalDateInputValue(validDate));
    setTimeInput(tx.date.includes('T') ? toLocalTimeInputValue(validDate) : '12:00');
    setErrors({});
    setSubmitNotice(null);

    if (activeTab !== 'catat') {
      handleSwitchTab('catat');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors: { amount?: string; date?: string } = {};
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = 'Nominal wajib diisi lebih dari Rp 0.';
    }
    if (!dateInput) {
      nextErrors.date = 'Tanggal wajib dipilih untuk hitungan harian & mingguan.';
    }

    if (nextErrors.amount || nextErrors.date) {
      setErrors(nextErrors);
      const missingLabels = [
        nextErrors.amount ? 'Nominal' : null,
        nextErrors.date ? 'Tanggal' : null,
      ].filter(Boolean);
      setSubmitNotice(`Lengkapi ${missingLabels.join(' & ')} bertanda * terlebih dahulu.`);
      if (nextErrors.amount) {
        focusField(amountRef.current);
      } else {
        focusField(dateRef.current);
      }
      return;
    }

    const trimmedDesc = desc.trim();
    const finalDescription = trimmedDesc || tag || (txType === 'income' ? 'Pemasukan' : 'Pengeluaran');
    const finalIsoDate = combineLocalDateAndTimeToISO(dateInput, timeInput);
    const wasEditing = editingTx;

    setSubmitNotice(null);
    setIsSubmitting(true);
    try {
      await addTransaction({
        id: wasEditing ? wasEditing.id : `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        amount: parsedAmount,
        description: finalDescription,
        category: txType === 'income' ? 'pemasukan' : category,
        tag,
        date: finalIsoDate,
      });

      hasSubmittedRef.current = true;
      resetFormToCreate(true);

      triggerToast({
        message: wasEditing
          ? `Perubahan "${finalDescription}" (${formatIDR(parsedAmount)}) disimpan.`
          : txType === 'income'
          ? `Pemasukan ${formatIDR(parsedAmount)} berhasil dicatat.`
          : `Pengeluaran ${formatIDR(parsedAmount)} berhasil dicatat.`,
        tone: 'success',
      });
    } catch {
      setSubmitNotice('Gagal menyimpan transaksi. Periksa koneksi internet lalu coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDeleteTx = async () => {
    if (!deleteTargetTx || isDeletingTx) return;
    const tx = deleteTargetTx;
    setIsDeletingTx(true);
    try {
      await removeTransaction(tx.id);
      if (editingTx?.id === tx.id) {
        resetFormToCreate(false);
      }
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

  const renderTxRow = (t: Transaction, showFullDate: boolean) => {
    const isIncome = isIncomeTransaction(t);
    const timeStr = formatTxTime(t.date);
    const dateStr = formatTxDateShort(t.date, showFullDate);
    const posLabel = POS_LABELS[t.category] || t.category;
    const tagDiffers = t.tag && t.tag.trim().toLowerCase() !== t.description.trim().toLowerCase();
    const isBeingEdited = editingTx?.id === t.id;

    return (
      <div
        key={t.id}
        className={cn(
          'p-2.5 sm:p-3 border-2 border-[#1A1A1A] bg-white flex items-center justify-between gap-2 transition-colors',
          isBeingEdited && 'bg-[#FFE66D]/30 ring-2 ring-[#1A1A1A]'
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={cn(
              'h-8 w-8 border-2 border-[#1A1A1A] flex items-center justify-center shrink-0',
              isIncome ? 'bg-[#10B981] text-white' : 'bg-[#FFE66D] text-[#1A1A1A]'
            )}
          >
            {isIncome ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
          </div>
          <div className="min-w-0">
            <p className="font-bold text-xs sm:text-sm text-[#1A1A1A] leading-snug break-words">
              {t.description}
            </p>
            <p className="text-[11px] text-stone-500 font-semibold leading-snug break-words tabular-nums">
              {tagDiffers ? `${t.tag} · ${posLabel}` : posLabel}
              {showFullDate && dateStr ? ` · ${dateStr}` : ''}
              {timeStr ? ` · ${timeStr}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <div className="text-right tabular-nums mr-0.5">
            <p
              className={cn(
                'font-display font-bold text-xs sm:text-sm',
                isIncome ? 'text-[#059669]' : 'text-[#DC2626]'
              )}
            >
              {isIncome ? '+' : '-'}
              {formatIDR(t.amount)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleStartEdit(t)}
            aria-label={`Edit transaksi ${t.description}`}
            title="Edit transaksi"
            className="h-8 w-8 flex items-center justify-center text-stone-700 border border-transparent hover:border-[#1A1A1A] hover:bg-[#FFE66D]/60 transition-colors cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTargetTx(t)}
            aria-label={`Hapus transaksi ${t.description}`}
            title="Hapus transaksi"
            className="h-8 w-8 flex items-center justify-center text-[#DC2626] border border-transparent hover:border-[#1A1A1A] hover:bg-[#FF6B6B]/15 transition-colors cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-4 sm:space-y-5 pb-4 lg:pb-0">
      {/* Desktop Header */}
      <div className="hidden md:flex items-center justify-between gap-3 border-b-2 border-[#1A1A1A] pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <BackButton fallbackTo="/dashboard" />
          <div className="min-w-0">
            <h1 className="text-2xl font-display font-bold text-[#1A1A1A] tracking-tight leading-tight">
              {activeTab === 'riwayat'
                ? 'Riwayat Transaksi'
                : editingTx
                ? 'Edit Transaksi'
                : txType === 'income'
                ? 'Isi Pemasukan'
                : 'Catat Pengeluaran'}
            </h1>
            <p className="text-xs font-medium text-stone-500 mt-0.5">
              {activeTab === 'riwayat'
                ? 'Cari, filter, ubah, atau hapus catatan pemasukan & pengeluaran.'
                : 'Cukup isi nominal, jenis, dan kategori. Catatan tambahan bersifat opsional.'}
            </p>
          </div>
        </div>

        {/* Small Clean Tab Switcher (Desktop) */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 border-2 border-[#1A1A1A] shrink-0">
          <button
            type="button"
            onClick={() => handleSwitchTab('catat')}
            className={cn(
              'px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer',
              activeTab === 'catat' ? 'bg-[#FFE66D] text-[#1A1A1A] border border-[#1A1A1A]' : 'text-stone-600 hover:bg-white'
            )}
          >
            {editingTx ? 'Edit Catatan' : 'Catat Baru'}
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab('riwayat')}
            className={cn(
              'px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap tabular-nums cursor-pointer',
              activeTab === 'riwayat' ? 'bg-[#FFE66D] text-[#1A1A1A] border border-[#1A1A1A]' : 'text-stone-600 hover:bg-white'
            )}
          >
            Riwayat ({sortedAllTxs.length})
          </button>
        </div>
      </div>

      {/* Mobile Sub-bar + Small Tabs */}
      <div className="flex md:hidden items-center justify-between gap-2">
        <BackButton fallbackTo="/dashboard" label="Kembali" />
        <div className="grid grid-cols-2 gap-1 p-0.5 bg-stone-100 border-2 border-[#1A1A1A]">
          <button
            type="button"
            onClick={() => handleSwitchTab('catat')}
            className={cn(
              'px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer',
              activeTab === 'catat' ? 'bg-[#FFE66D] text-[#1A1A1A] border border-[#1A1A1A]' : 'text-stone-600'
            )}
          >
            {editingTx ? 'Edit' : 'Catat'}
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab('riwayat')}
            className={cn(
              'px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap tabular-nums cursor-pointer',
              activeTab === 'riwayat' ? 'bg-[#FFE66D] text-[#1A1A1A] border border-[#1A1A1A]' : 'text-stone-600'
            )}
          >
            Riwayat ({sortedAllTxs.length})
          </button>
        </div>
      </div>

      {/* Feedback Toast */}
      {toast && (
        <PortalToast>
          <div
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
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span className="leading-snug break-words">{toast.message}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {toast.undoTx ? (
                <button
                  type="button"
                  onClick={handleUndoDelete}
                  className="min-h-[34px] px-2.5 bg-[#FFE66D] text-[#1A1A1A] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] hover:bg-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Urungkan</span>
                </button>
              ) : (
                <Link
                  to="/dashboard"
                  className="underline underline-offset-2 font-bold whitespace-nowrap text-white hover:text-[#FFE66D]"
                >
                  Ke Beranda
                </Link>
              )}
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Tutup pemberitahuan"
                className="p-1 hover:opacity-75 transition-opacity cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </PortalToast>
      )}

      {activeTab === 'catat' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5 items-start animate-step-enter">
          {/* Main Input Form */}
          <div className="lg:col-span-2">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="bg-white brutal-border brutal-shadow p-4 sm:p-6 space-y-4"
            >
              {editingTx && (
                <div className="bg-[#FFE66D] border-2 border-[#1A1A1A] px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold text-[#1A1A1A]">
                  <span>Sedang mengedit catatan transaksi</span>
                  <button
                    type="button"
                    onClick={() => resetFormToCreate(false)}
                    className="underline underline-offset-2 hover:text-stone-700 cursor-pointer whitespace-nowrap"
                  >
                    Batal Edit
                  </button>
                </div>
              )}

              {/* Segmented Type Switcher */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-stone-100 border-2 border-[#1A1A1A]">
                <button
                  type="button"
                  onClick={() => handleTypeChange('expense')}
                  className={cn(
                    'h-10 sm:h-11 font-display font-bold text-xs sm:text-sm uppercase tracking-wider transition-all duration-150 text-center whitespace-nowrap cursor-pointer',
                    txType === 'expense'
                      ? 'bg-[#FF6B6B] text-white border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A]'
                      : 'bg-transparent text-stone-600 hover:bg-white hover:text-[#1A1A1A]'
                  )}
                >
                  Pengeluaran
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('income')}
                  className={cn(
                    'h-10 sm:h-11 font-display font-bold text-xs sm:text-sm uppercase tracking-wider transition-all duration-150 text-center whitespace-nowrap cursor-pointer',
                    txType === 'income'
                      ? 'bg-[#10B981] text-white border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A]'
                      : 'bg-transparent text-stone-600 hover:bg-white hover:text-[#1A1A1A]'
                  )}
                >
                  Pemasukan
                </button>
              </div>

              {txType === 'income' && (
                <div className="bg-[#10B981]/10 border-2 border-[#10B981] px-3 py-2 flex items-start gap-2 text-[11px] sm:text-xs font-medium text-stone-700 leading-snug">
                  <Info className="h-3.5 w-3.5 text-[#059669] shrink-0 mt-0.5" />
                  <p>
                    Khusus <strong>uang tambahan</strong>. Ubah kiriman rutin bulanan di{' '}
                    <Link to="/pengaturan" className="underline font-bold text-[#1A1A1A]">
                      Pengaturan
                    </Link>
                    .
                  </p>
                </div>
              )}

              {/* 1. Nominal Input (Required) */}
              <div className="space-y-1.5">
                <label htmlFor="tx-amount" className="block text-xs font-bold text-[#1A1A1A]">
                  Nominal <span className="text-[#DC2626]" aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 font-bold text-sm select-none">
                    Rp
                  </span>
                  <input
                    ref={amountRef}
                    id="tx-amount"
                    type="text"
                    inputMode="numeric"
                    required
                    value={amount}
                    onChange={handleAmountChange}
                    aria-invalid={Boolean(errors.amount)}
                    className={cn(
                      'w-full h-12 sm:h-14 bg-white border-2 border-[#1A1A1A] pl-10 pr-10 text-lg sm:text-2xl font-display font-bold text-[#1A1A1A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FFE66D] transition-all',
                      errors.amount
                        ? 'border-[#DC2626] bg-[#FF6B6B]/5 focus:ring-[#FF6B6B]'
                        : isExceedingBalance && 'border-[#DC2626] bg-[#FFFBEB] focus:ring-[#FFE66D]'
                    )}
                    placeholder="0"
                  />
                  {amount && (
                    <button
                      type="button"
                      onClick={handleResetAmount}
                      aria-label="Hapus nominal"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center text-stone-500 hover:text-[#1A1A1A] hover:bg-stone-100 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {errors.amount && (
                  <p role="alert" className="text-[11px] font-bold text-[#DC2626] flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>{errors.amount}</span>
                  </p>
                )}

                {!errors.amount && isExceedingBalance && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="bg-[#FFE66D] border-2 border-[#DC2626] shadow-[2px_2px_0px_#1A1A1A] px-3 py-2 flex items-start gap-2 text-xs font-bold text-[#1A1A1A] leading-snug tabular-nums"
                  >
                    <AlertTriangle className="h-4 w-4 text-[#DC2626] shrink-0 mt-0.5" />
                    <span>
                      Pengeluaran ini melebihi sisa saldo sebesar Rp{formatNumberWithDots(excessOverRemaining)}. Saldo kamu akan menjadi{' '}
                      <span className="text-[#DC2626]">-Rp{formatNumberWithDots(projectedDeficitAbs)}</span>.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                  {QUICK_AMOUNTS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => handleQuickAdd(val)}
                      className="min-h-[38px] px-1 text-xs font-bold bg-stone-50 border-2 border-[#1A1A1A] hover:bg-[#FFE66D] active:translate-y-px transition-colors tabular-nums whitespace-nowrap cursor-pointer"
                    >
                      +{val / 1000}rb
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Kategori (Required) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#1A1A1A]">
                  Kategori <span className="text-[#DC2626]" aria-hidden="true">*</span>
                </label>
                <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
                  {activeTags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTag(t)}
                      className={cn(
                        'min-h-[38px] px-2 sm:px-3.5 py-1.5 text-xs font-bold border-2 border-[#1A1A1A] transition-colors whitespace-nowrap cursor-pointer',
                        tag === t ? 'bg-[#1A1A1A] text-white' : 'bg-white text-[#1A1A1A] hover:bg-stone-50'
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Pos Anggaran (Expense only) */}
              {txType === 'expense' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#1A1A1A]">
                    Masuk Pos Mana?
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'wajib', label: 'Wajib', desc: 'Kos & makan', color: 'bg-[#FFE66D]' },
                      { id: 'fleksibel', label: 'Fleksibel', desc: 'Jajan & main', color: 'bg-[#4ECDC4]' },
                      { id: 'darurat', label: 'Darurat', desc: 'Mendadak', color: 'bg-[#FF6B6B] text-white' },
                    ].map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCategory(c.id as ExpenseCategory)}
                        className={cn(
                          'py-2 px-1.5 sm:p-2.5 border-2 border-[#1A1A1A] text-center transition-all active:scale-[0.97] flex flex-col justify-center items-center cursor-pointer',
                          category === c.id
                            ? `${c.color} shadow-[2px_2px_0px_#1A1A1A]`
                            : 'bg-white hover:bg-stone-50'
                        )}
                      >
                        <span
                          className={cn(
                            'font-bold text-xs leading-tight',
                            category === c.id && c.id === 'darurat' ? 'text-white' : 'text-[#1A1A1A]'
                          )}
                        >
                          {c.label}
                        </span>
                        <span
                          className={cn(
                            'text-[10px] mt-0.5 leading-tight font-medium opacity-80 text-center',
                            category === c.id && c.id === 'darurat' ? 'text-white' : 'text-[#1A1A1A]'
                          )}
                        >
                          {c.desc}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Catatan Tambahan (Opsional) */}
              <div className="space-y-1.5">
                <label htmlFor="tx-desc" className="block text-xs font-bold text-[#1A1A1A]">
                  Catatan Tambahan <span className="text-stone-400 font-medium">(Opsional)</span>
                </label>
                <input
                  id="tx-desc"
                  type="text"
                  maxLength={200}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  className="w-full h-11 bg-white border-2 border-[#1A1A1A] px-3.5 text-sm text-[#1A1A1A] font-semibold placeholder:font-normal placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FFE66D] transition-all"
                  placeholder={
                    txType === 'income'
                      ? 'Contoh: Bonus lembur / transfer tambahan'
                      : 'Contoh: Nasi padang depan kos / parkir'
                  }
                />
              </div>

              {/* 5. Tanggal (Wajib) & Jam (Otomatis, bisa diubah) */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="tx-date" className="text-xs font-bold text-[#1A1A1A] flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-stone-600 shrink-0" />
                    <span>
                      Tanggal <span className="text-[#DC2626]" aria-hidden="true">*</span>
                    </span>
                  </label>
                  <input
                    ref={dateRef}
                    id="tx-date"
                    type="date"
                    required
                    value={dateInput}
                    onChange={(e) => {
                      setDateInput(e.target.value);
                      if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
                    }}
                    className={cn(
                      'w-full h-10 bg-white border-2 border-[#1A1A1A] px-2.5 text-xs sm:text-sm font-bold text-[#1A1A1A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FFE66D]',
                      errors.date && 'border-[#DC2626]'
                    )}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="tx-time" className="text-xs font-bold text-[#1A1A1A] flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-stone-600 shrink-0" />
                    <span>Jam</span>
                  </label>
                  <input
                    id="tx-time"
                    type="time"
                    value={timeInput}
                    onChange={(e) => setTimeInput(e.target.value)}
                    className="w-full h-10 bg-white border-2 border-[#1A1A1A] px-2.5 text-xs sm:text-sm font-bold text-[#1A1A1A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FFE66D]"
                  />
                </div>
              </div>
              {errors.date && (
                <p role="alert" className="text-[11px] font-bold text-[#DC2626] flex items-center gap-1">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{errors.date}</span>
                </p>
              )}

              {/* Compact Live Balance Preview */}
              <div
                className={cn(
                  'border-2 px-3 py-2.5 space-y-1.5 transition-colors',
                  txType === 'expense' && projectedSurvival.isAlertMode
                    ? 'bg-[#FFE4E6] border-[#DC2626] shadow-[3px_3px_0px_#DC2626]'
                    : txType === 'expense' && projectedSurvival.isConfigWarning
                    ? 'bg-[#FFFBEB] border-[#1A1A1A] shadow-[3px_3px_0px_#FFE66D]'
                    : 'bg-stone-50 border-[#1A1A1A]'
                )}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold tabular-nums">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-stone-600 whitespace-nowrap">Estimasi saldo</span>
                    {txType === 'expense' && projectedSurvival.isAlertMode && (
                      <span className="inline-flex items-center gap-1 bg-[#DC2626] text-white border border-[#1A1A1A] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider shrink-0">
                        <Flame className="h-2.5 w-2.5 text-[#FFE66D] shrink-0" />
                        <span>{projectedSurvival.shortLabel}</span>
                      </span>
                    )}
                    {txType === 'expense' && projectedSurvival.isConfigWarning && (
                      <span className="inline-flex items-center gap-1 bg-[#FFE66D] text-[#1A1A1A] border border-[#1A1A1A] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider shrink-0">
                        <AlertTriangle className="h-2.5 w-2.5 text-[#1A1A1A] shrink-0" />
                        <span>Cek Ambang</span>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-stone-500 font-semibold hidden sm:inline">
                      {formatIDR(baselineRemaining)}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-stone-400 shrink-0 hidden sm:inline" />
                    <span
                      className={cn(
                        'font-display font-bold text-sm break-words',
                        txType === 'expense' && projectedSurvival.isAlertMode
                          ? 'text-[#DC2626]'
                          : txType === 'income'
                          ? 'text-[#059669]'
                          : 'text-[#1A1A1A]'
                      )}
                    >
                      {formatIDR(projectedRemaining)}
                    </span>
                  </div>
                </div>
                {parsedAmount > 0 && (
                  <p className="text-[11px] font-semibold text-stone-600 tabular-nums">
                    {projectedSurvival.isAlertMode || projectedSurvival.isConfigWarning
                      ? 'Batas harian baru: '
                      : 'Estimasi harian baru: '}
                    <strong className="text-[#1A1A1A]">{formatIDR(projectedDailyBudget)}/hr</strong>
                  </p>
                )}
                {txType === 'expense' && parsedAmount > 0 && projectedSurvival.isAlertMode && (
                  <p className="text-[11px] font-bold text-[#991B1B] flex items-start gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-[#DC2626] shrink-0 mt-0.5" />
                    <span>
                      {projectedSurvival.isDeficit
                        ? 'Saldo siklus akan menjadi minus.'
                        : 'Saldo akan masuk Mode Survival — utamakan kebutuhan pokok.'}
                    </span>
                  </p>
                )}
              </div>

              {submitNotice && (
                <div
                  role="alert"
                  className="bg-[#FF6B6B] text-white border-2 border-[#1A1A1A] px-3 py-2 flex items-center gap-2 text-xs font-bold leading-snug"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{submitNotice}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className={cn(
                  'w-full min-h-[48px] sm:min-h-[52px] py-3 font-bold text-sm sm:text-base uppercase tracking-wider brutal-border active:scale-[0.99] transition-all shadow-[3px_3px_0px_#FFE66D] disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 cursor-pointer',
                  isExceedingBalance
                    ? 'bg-[#DC2626] text-white hover:bg-[#b91c1c]'
                    : 'bg-[#1A1A1A] text-white hover:bg-black'
                )}
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
                <span>
                  {isSubmitting
                    ? 'Menyimpan...'
                    : editingTx
                    ? 'Simpan Perubahan'
                    : txType === 'income'
                    ? 'Simpan Pemasukan'
                    : isExceedingBalance
                    ? 'Tetap Simpan'
                    : 'Simpan Pengeluaran'}
                </span>
              </button>
            </form>
          </div>

          {/* Right/Bottom Panel: Today's Transactions + Link to Full History */}
          <div className="lg:col-span-1">
            <div className="bg-white brutal-border p-4 sm:p-5 space-y-3">
              <div className="border-b-2 border-[#1A1A1A] pb-2 flex items-baseline justify-between gap-2">
                <h2 className="font-bold text-xs uppercase tracking-wider text-[#1A1A1A]">
                  Transaksi Hari Ini
                </h2>
                <span className="text-[11px] font-semibold text-stone-500 tabular-nums">
                  {todayTxs.length} catatan
                </span>
              </div>

              {todayTxs.length === 0 ? (
                <div className="py-5 sm:py-7 text-center text-stone-500">
                  <p className="font-bold text-xs text-stone-700">Belum ada catatan hari ini</p>
                  <p className="text-[11px] font-medium mt-1">
                    Transaksi yang baru disimpan langsung muncul di sini untuk dicek, diubah, atau dihapus.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
                  {todayTxs.map((t) => renderTxRow(t, false))}
                </div>
              )}

              {sortedAllTxs.length > 0 && (
                <div className="pt-2 border-t border-stone-200 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleSwitchTab('riwayat')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1A1A1A] hover:text-stone-600 underline underline-offset-4 cursor-pointer"
                  >
                    <span>Buka Riwayat Lengkap ({sortedAllTxs.length})</span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Tab 2: Full Searchable & Filterable Transaction History */
        <div className="bg-white brutal-border brutal-shadow p-4 sm:p-6 space-y-4 animate-step-enter">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b-2 border-[#1A1A1A] pb-3">
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg text-[#1A1A1A]">
                Riwayat Lengkap
              </h2>
              <p className="text-xs text-stone-500 font-medium tabular-nums">
                {filteredHistoryTxs.length} dari {sortedAllTxs.length} catatan ditampilkan
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSwitchTab('catat')}
              className="min-h-[38px] px-3.5 bg-[#FFE66D] text-[#1A1A1A] brutal-border shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold hover:bg-[#ffdf4d] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer self-start sm:self-auto"
            >
              <span>+ Catat Transaksi Baru</span>
            </button>
          </div>

          {/* Search & Filters */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="md:col-span-5 relative">
              <Search className="h-4 w-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Cari catatan, kategori, nominal..."
                aria-label="Cari di riwayat transaksi"
                className="w-full h-10 bg-white border-2 border-[#1A1A1A] pl-9 pr-9 text-xs sm:text-sm font-semibold text-[#1A1A1A] placeholder:font-normal placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FFE66D]"
              />
              {historyQuery && (
                <button
                  type="button"
                  onClick={() => setHistoryQuery('')}
                  aria-label="Bersihkan pencarian"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center text-stone-500 hover:text-[#1A1A1A] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="md:col-span-4 grid grid-cols-3 gap-1 p-1 bg-stone-100 border-2 border-[#1A1A1A] h-10">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'expense', label: 'Keluar' },
                  { id: 'income', label: 'Masuk' },
                ] as { id: HistoryTypeFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setHistoryTypeFilter(tab.id);
                    if (tab.id === 'income') setHistoryPosFilter('all');
                  }}
                  className={cn(
                    'text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer',
                    historyTypeFilter === tab.id ? 'bg-[#1A1A1A] text-white' : 'text-stone-600 hover:bg-white'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="md:col-span-3">
              <select
                value={historyPosFilter}
                disabled={historyTypeFilter === 'income'}
                onChange={(e) => setHistoryPosFilter(e.target.value as HistoryPosFilter)}
                aria-label="Filter berdasarkan pos"
                className="w-full h-10 bg-white border-2 border-[#1A1A1A] px-3 text-xs font-bold text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#FFE66D] disabled:opacity-50 cursor-pointer"
              >
                <option value="all">Semua Pos</option>
                <option value="wajib">Pos Wajib</option>
                <option value="fleksibel">Pos Fleksibel</option>
                <option value="darurat">Pos Darurat</option>
              </select>
            </div>
          </div>

          {/* Summary Strip */}
          {filteredHistoryTxs.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5 bg-stone-50 border border-stone-300 p-2.5 text-xs tabular-nums">
              <div>
                <span className="text-[11px] font-semibold text-stone-500 block">Total Keluar (hasil filter)</span>
                <span className="font-display font-bold text-[#DC2626]">
                  -{formatIDR(historySummary.expense)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-semibold text-stone-500 block">Total Masuk (hasil filter)</span>
                <span className="font-display font-bold text-[#059669]">
                  +{formatIDR(historySummary.income)}
                </span>
              </div>
            </div>
          )}

          {/* Full List */}
          {filteredHistoryTxs.length === 0 ? (
            <div className="py-10 text-center space-y-2 border-2 border-dashed border-stone-300">
              <p className="text-sm font-bold text-[#1A1A1A]">
                {sortedAllTxs.length === 0
                  ? 'Belum ada transaksi yang tercatat'
                  : 'Tidak ada transaksi yang cocok'}
              </p>
              <p className="text-xs text-stone-500 font-medium">
                {sortedAllTxs.length === 0
                  ? 'Mulai catat pengeluaran atau pemasukan pertamamu di tab Catat.'
                  : 'Coba ubah kata kunci pencarian atau pilih filter lainnya.'}
              </p>
              {(historyQuery || historyTypeFilter !== 'all' || historyPosFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setHistoryQuery('');
                    setHistoryTypeFilter('all');
                    setHistoryPosFilter('all');
                  }}
                  className="mt-2 inline-flex items-center px-3 py-1.5 bg-[#FFE66D] border-2 border-[#1A1A1A] text-xs font-bold text-[#1A1A1A] cursor-pointer"
                >
                  Reset Filter
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredHistoryTxs.map((t) => renderTxRow(t, true))}
            </div>
          )}
        </div>
      )}

      {/* Delete Transaction Confirmation Modal */}
      <PortalModal
        isOpen={Boolean(deleteTargetTx)}
        onClose={() => !isDeletingTx && setDeleteTargetTx(null)}
        ariaLabelledBy="catat-delete-tx-title"
      >
        {deleteTargetTx && (
          <div className="bg-white border-2 border-[#1A1A1A] shadow-[4px_4px_0px_#1A1A1A] max-w-sm w-full p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 bg-[#FF6B6B] border-2 border-[#1A1A1A] flex items-center justify-center shrink-0">
                <Trash2 className="h-4 w-4 text-white" />
              </div>
              <div className="min-w-0">
                <h2 id="catat-delete-tx-title" className="font-display font-bold text-sm text-[#1A1A1A]">
                  Hapus transaksi ini?
                </h2>
                <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                  Catatan <strong>&ldquo;{deleteTargetTx.description}&rdquo;</strong> (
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
                className="min-h-[44px] px-3 bg-white text-[#1A1A1A] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold hover:bg-stone-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteTx}
                disabled={isDeletingTx}
                className="min-h-[44px] px-3 bg-[#FF6B6B] text-white border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold hover:bg-[#ef4444] disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isDeletingTx && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
                <span>{isDeletingTx ? 'Menghapus...' : 'Ya, Hapus'}</span>
              </button>
            </div>
          </div>
        )}
      </PortalModal>

      <UnsavedChangesDialog
        open={unsavedGuard.isBlocked}
        onStay={unsavedGuard.stay}
        onLeave={unsavedGuard.leave}
        message="Catatan transaksi yang sudah kamu ketik belum disimpan. Kalau pindah halaman sekarang, isian tersebut akan hilang."
      />
    </div>
  );
}
