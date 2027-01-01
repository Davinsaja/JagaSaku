import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useStore } from '../store';
import { ExpenseCategory } from '../types';
import { calculateCycleSummary, evaluateSurvivalStatus } from '../lib/cycleUtils';
import { AlertTriangle, Info, X, ArrowRight, Flame, Loader2 } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { formatIDR, formatNumberWithDots, parseNumberFromDots, cn } from '../lib/utils';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';

const COMMON_TAGS = ['Makan', 'Jajan', 'Transport', 'Kos', 'Listrik/Air', 'Belanja', 'Hiburan', 'Sakit', 'Lainnya'];
const INCOME_TAGS = ['Gaji', 'Transfer Ortu', 'Sampingan', 'Beasiswa', 'Kembalian', 'Lainnya'];
const QUICK_AMOUNTS = [10000, 25000, 50000, 100000];

export function AddTransaction() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { state, addTransaction } = useStore();

  const resolveTypeFromParam = (param: string | null): 'expense' | 'income' => {
    if (param === 'pemasukan' || param === 'income') return 'income';
    return 'expense';
  };

  const resolveBucketFromParam = (param: string | null): ExpenseCategory => {
    if (param === 'fleksibel' || param === 'darurat' || param === 'wajib') return param;
    return 'wajib';
  };

  const initialType = resolveTypeFromParam(searchParams.get('tipe'));
  const initialPos = resolveBucketFromParam(searchParams.get('pos'));
  const [txType, setTxType] = useState<'expense' | 'income'>(initialType);
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>(initialType === 'income' ? 'pemasukan' : initialPos);
  const [tag, setTag] = useState<string>(initialType === 'income' ? 'Gaji' : 'Makan');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ amount?: string; desc?: string }>({});
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);

  const amountRef = useRef<HTMLInputElement>(null);
  const descRef = useRef<HTMLInputElement>(null);
  const hasSubmittedRef = useRef(false);

  const hasUnsavedInput = (amount.trim() !== '' || desc.trim() !== '') && !isSubmitting;
  const unsavedGuard = useUnsavedChangesGuard(hasUnsavedInput, hasSubmittedRef);

  // Sync tab when URL query param changes (e.g., clicking shortcut while already on /catat)
  useEffect(() => {
    const paramType = resolveTypeFromParam(searchParams.get('tipe'));
    const paramPos = searchParams.get('pos');
    setTxType(paramType);
    setErrors({});
    setSubmitNotice(null);
    if (paramType === 'income') {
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
  }, [searchParams]);

  const activeTags = useMemo(() => {
    return txType === 'income' ? INCOME_TAGS : COMMON_TAGS;
  }, [txType]);

  const handleTypeChange = (newType: 'expense' | 'income') => {
    setTxType(newType);
    setErrors({});
    setSubmitNotice(null);
    setSearchParams({ tipe: newType === 'income' ? 'pemasukan' : 'pengeluaran' }, { replace: true });
    if (newType === 'income') {
      setCategory('pemasukan');
      setTag('Gaji');
    } else {
      setCategory('wajib');
      setTag('Makan');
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

  const projectedRemaining = useMemo(() => {
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return cycleSummary.remaining;
    return txType === 'income'
      ? cycleSummary.remaining + parsedAmount
      : cycleSummary.remaining - parsedAmount;
  }, [cycleSummary.remaining, parsedAmount, txType]);

  const projectedSurvival = useMemo(() => {
    const validDelta = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;
    const projectedIncome =
      txType === 'income' ? cycleSummary.totalIncome + validDelta : cycleSummary.totalIncome;
    const projectedSpent =
      txType === 'expense' ? cycleSummary.totalSpent + validDelta : cycleSummary.totalSpent;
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
    parsedAmount > cycleSummary.remaining &&
    projectedRemaining < 0;

  const excessOverRemaining = isExceedingBalance
    ? Math.max(1, parsedAmount - Math.max(0, cycleSummary.remaining))
    : 0;
  const projectedDeficitAbs = isExceedingBalance ? Math.abs(projectedRemaining) : 0;

  const todayTxs = useMemo(() => {
    const todayStr = new Date().toDateString();
    return state.transactions.filter((t) => new Date(t.date).toDateString() === todayStr);
  }, [state.transactions]);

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
    }, 280);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors: { amount?: string; desc?: string } = {};
    const trimmedDesc = desc.trim();

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = 'Nominal wajib diisi lebih dari Rp 0.';
    }
    if (!trimmedDesc) {
      nextErrors.desc =
        txType === 'income'
          ? 'Sumber pemasukan wajib diisi (misal: Bonus / Transfer ekstra).'
          : 'Keterangan pengeluaran wajib diisi (misal: Makan siang).';
    }

    if (nextErrors.amount || nextErrors.desc) {
      setErrors(nextErrors);
      const missingLabels = [
        nextErrors.amount ? 'Nominal' : null,
        nextErrors.desc ? (txType === 'income' ? 'Sumber pemasukan' : 'Keterangan') : null,
      ].filter(Boolean);
      setSubmitNotice(`Belum bisa disimpan — lengkapi ${missingLabels.join(' & ')} bertanda *.`);
      if (nextErrors.amount) {
        focusField(amountRef.current);
      } else {
        focusField(descRef.current);
      }
      return;
    }

    setSubmitNotice(null);
    setIsSubmitting(true);
    try {
      await addTransaction({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        amount: parsedAmount,
        description: trimmedDesc,
        category,
        tag,
        date: new Date().toISOString(),
      });
      hasSubmittedRef.current = true;
      navigate('/dashboard', {
        state: {
          toast: {
            message:
              txType === 'income'
                ? `Pemasukan ${formatIDR(parsedAmount)} berhasil dicatat.`
                : `Pengeluaran ${formatIDR(parsedAmount)} berhasil dicatat.`,
            tone: 'success',
          },
        },
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-4 sm:space-y-6 pb-4 lg:pb-0">
      {/* Desktop Header */}
      <div className="hidden md:flex items-center justify-between gap-3 border-b-2 border-[#1A1A1A] pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <BackButton fallbackTo="/dashboard" />
          <div className="min-w-0">
            <h1 className="text-2xl font-display font-bold text-[#1A1A1A] tracking-tight leading-tight">
              {txType === 'income' ? 'Isi Pemasukan' : 'Catat Pengeluaran'}
            </h1>
            <p className="text-xs font-medium text-stone-500 mt-0.5">
              {txType === 'income'
                ? 'Catat uang masuk tambahan di siklus berjalan. Kolom bertanda * wajib diisi.'
                : 'Catat setiap pengeluaran agar sisa saldo tetap akurat. Kolom bertanda * wajib diisi.'}
            </p>
          </div>
        </div>
      </div>

      {/* Compact Mobile Sub-bar */}
      <div className="flex md:hidden items-center justify-between gap-2">
        <BackButton fallbackTo="/dashboard" label="Kembali" />
        <span className="text-[11px] font-semibold text-stone-500 whitespace-nowrap">
          <span className="text-[#DC2626] font-bold">*</span> wajib diisi
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5 items-start">
        {/* Panel Kiri: Form Input */}
        <div className="lg:col-span-2">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="animate-fade-in bg-white brutal-border brutal-shadow p-3.5 sm:p-6 space-y-3.5 sm:space-y-5"
          >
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

            {/* Compact Income Helper Notice */}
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

            {/* Nominal Input + Quick Chips */}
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

              {/* Balanced 4-col Quick Nominal Buttons */}
              <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                {QUICK_AMOUNTS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleQuickAdd(val)}
                    className="min-h-[40px] px-1 text-xs font-bold bg-stone-50 border-2 border-[#1A1A1A] hover:bg-[#FFE66D] active:translate-y-px transition-colors tabular-nums whitespace-nowrap cursor-pointer"
                  >
                    +{val / 1000}rb
                  </button>
                ))}
              </div>
            </div>

            {/* Description Input */}
            <div className="space-y-1.5">
              <label htmlFor="tx-desc" className="block text-xs font-bold text-[#1A1A1A]">
                {txType === 'income' ? 'Sumber Pemasukan' : 'Keterangan Pengeluaran'}{' '}
                <span className="text-[#DC2626]" aria-hidden="true">*</span>
              </label>
              <input
                ref={descRef}
                id="tx-desc"
                type="text"
                required
                value={desc}
                onChange={(e) => {
                  setDesc(e.target.value);
                  if (errors.desc) setErrors((prev) => ({ ...prev, desc: undefined }));
                  if (submitNotice) setSubmitNotice(null);
                }}
                aria-invalid={Boolean(errors.desc)}
                className={cn(
                  'w-full h-11 sm:h-12 bg-white border-2 border-[#1A1A1A] px-3.5 text-sm text-[#1A1A1A] font-semibold placeholder:font-normal placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FFE66D] transition-all',
                  errors.desc && 'border-[#DC2626] bg-[#FF6B6B]/5 focus:ring-[#FF6B6B]'
                )}
                placeholder={
                  txType === 'income'
                    ? 'Contoh: Bonus / transfer ekstra'
                    : 'Contoh: Makan siang / parkir'
                }
              />
              {errors.desc && (
                <p role="alert" className="text-[11px] font-bold text-[#DC2626] flex items-center gap-1">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{errors.desc}</span>
                </p>
              )}
            </div>

            {/* Bucket Selector (Expense only) */}
            {txType === 'expense' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#1A1A1A]">
                  Masuk Keranjang Mana?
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

            {/* Tag Selector (Balanced 3-col grid on mobile, inline flex on desktop) */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#1A1A1A]">
                Kategori
              </label>
              <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
                {activeTags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTag(t)}
                    className={cn(
                      'min-h-[40px] px-2 sm:px-3.5 py-1.5 text-xs font-bold border-2 border-[#1A1A1A] transition-colors whitespace-nowrap cursor-pointer',
                      tag === t ? 'bg-[#1A1A1A] text-white' : 'bg-white text-[#1A1A1A] hover:bg-stone-50'
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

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
                    {formatIDR(cycleSummary.remaining)}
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
              {txType === 'expense' && parsedAmount > 0 && projectedSurvival.isConfigWarning && (
                <p className="text-[11px] font-bold text-[#92400E] flex items-start gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-[#D97706] shrink-0 mt-0.5" />
                  <span>Ambang survival disetel ≥ uang bulanan.</span>
                </p>
              )}
            </div>

            {/* Submit Notice (always visible right above Save button when missing fields) */}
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
                'w-full min-h-[48px] sm:min-h-[54px] py-3 font-bold text-sm sm:text-base uppercase tracking-wider brutal-border active:scale-[0.99] transition-all shadow-[3px_3px_0px_#FFE66D] disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100 inline-flex items-center justify-center gap-2 cursor-pointer',
                isExceedingBalance
                  ? 'bg-[#DC2626] text-white hover:bg-[#b91c1c]'
                  : 'bg-[#1A1A1A] text-white hover:bg-black'
              )}
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
              <span>
                {isSubmitting
                  ? 'Menyimpan...'
                  : txType === 'income'
                  ? 'Simpan Pemasukan'
                  : isExceedingBalance
                  ? 'Tetap Simpan'
                  : 'Simpan Pengeluaran'}
              </span>
            </button>
          </form>
        </div>

        {/* Panel Kanan: Riwayat Transaksi Hari Ini */}
        <div className="lg:col-span-1">
          <div className="bg-white brutal-border p-4 sm:p-5">
            <div className="border-b-2 border-[#1A1A1A] pb-2 mb-3 flex items-baseline justify-between gap-2">
              <h3 className="font-bold text-xs uppercase tracking-wider text-[#1A1A1A]">
                Transaksi Hari Ini
              </h3>
              <span className="text-[11px] font-semibold text-stone-500 tabular-nums">
                {todayTxs.length} catatan
              </span>
            </div>
            {todayTxs.length === 0 ? (
              <div className="py-5 sm:py-8 text-center text-stone-500">
                <p className="font-bold text-xs text-stone-700">Belum ada catatan hari ini</p>
                <p className="text-[11px] font-medium mt-1">
                  Transaksi yang baru disimpan langsung muncul di sini.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                {todayTxs.map((t) => {
                  const isIncome = t.category === 'pemasukan';
                  return (
                    <div
                      key={t.id}
                      className="p-2.5 border-2 border-[#1A1A1A] bg-white flex justify-between items-center text-xs gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#1A1A1A] leading-snug break-words">{t.description}</p>
                        <p className="text-[10px] text-stone-500 font-semibold break-words">
                          {isIncome ? t.tag || 'Pemasukan' : t.tag || t.category}
                        </p>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p
                          className={cn(
                            'font-display font-bold text-xs',
                            isIncome ? 'text-[#059669]' : 'text-[#DC2626]'
                          )}
                        >
                          {isIncome ? '+' : '-'}
                          {formatIDR(t.amount)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <UnsavedChangesDialog
        open={unsavedGuard.isBlocked}
        onStay={unsavedGuard.stay}
        onLeave={unsavedGuard.leave}
        message="Catatan transaksi yang sudah kamu ketik belum disimpan. Kalau pindah halaman sekarang, isian tersebut akan hilang."
      />
    </div>
  );
}
