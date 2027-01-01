import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { Bill, BillCycleType } from '../types';
import { formatIDR, cn, formatNumberWithDots, parseNumberFromDots } from '../lib/utils';
import {
  getBillDueInfo,
  getUrgentBills,
  getNextDueDatePreview,
  getDatePreviewFromDateKey,
  toLocalDateKey,
  addLocalDays,
  parseLocalDateKey,
} from '../lib/billUtils';
import {
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  BellRing,
  CalendarDays,
  AlertTriangle,
  X,
  Minus,
  Search,
  Check,
  CheckSquare,
  Square,
  ReceiptText,
  Loader2,
} from 'lucide-react';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'neutral';
}

type BillFilter = 'all' | 'unpaid' | 'paid';

export function Bills() {
  const { state, addBill, toggleBillPaid, removeBill } = useStore();
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [billingCycle, setBillingCycle] = useState<BillCycleType>('monthly');
  const [dueDate, setDueDate] = useState('5');
  const [anchorDate, setAnchorDate] = useState(() => toLocalDateKey(addLocalDays(new Date(), 30)));
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<BillFilter>('all');
  const [errors, setErrors] = useState<{ name?: string; amount?: string }>({});
  const [toast, setToast] = useState<ToastState | null>(null);
  const [now, setNow] = useState(() => new Date());

  // Multi-select state
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Delete confirmation popup card (replaces delete toast)
  const [deleteTarget, setDeleteTarget] = useState<Bill[] | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [highlightedBillId, setHighlightedBillId] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const nameRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  // Highlight and scroll to a specific bill when opened from Global Search
  useEffect(() => {
    const targetId = searchParams.get('highlight');
    if (!targetId) return;
    if (!state.bills.some((b) => b.id === targetId)) return;

    setFilter('all');
    setSearchQuery('');
    setHighlightedBillId(targetId);

    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(`bill-card-${targetId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('highlight');
    setSearchParams(nextParams, { replace: true });

    const clearTimer = window.setTimeout(() => {
      setHighlightedBillId((curr) => (curr === targetId ? null : curr));
    }, 3600);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [searchParams, setSearchParams, state.bills]);

  // Real-time clock refresh every 60s + when tab regains focus so due labels flip cleanly at midnight
  useEffect(() => {
    const updateNow = () => setNow(new Date());
    const interval = window.setInterval(updateNow, 60000);
    window.addEventListener('focus', updateNow);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', updateNow);
    };
  }, []);

  // Close delete modal on Escape
  useEffect(() => {
    if (!deleteTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) setDeleteTarget(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deleteTarget, isDeleting]);

  // Keep selectedIds synced if bills list changes
  useEffect(() => {
    const existingIds = new Set(state.bills.map((b) => b.id));
    setSelectedIds((prev) => prev.filter((id) => existingIds.has(id)));
  }, [state.bills]);

  const showToast = (message: string, tone: ToastState['tone'] = 'success') => {
    setToast({ id: Date.now(), message, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const urgentBills = useMemo(() => getUrgentBills(state.bills, now), [state.bills, now]);
  const urgentTotal = useMemo(
    () => urgentBills.reduce((sum, item) => sum + item.bill.amount, 0),
    [urgentBills]
  );

  const totalMonthlyBills = useMemo(
    () => state.bills.reduce((sum, b) => sum + b.amount, 0),
    [state.bills]
  );

  const billItemsWithInfo = useMemo(
    () => state.bills.map((bill) => ({ bill, info: getBillDueInfo(bill, now) })),
    [state.bills, now]
  );

  const unpaidBills = useMemo(
    () => billItemsWithInfo.filter((x) => !x.info.isPaidThisMonth),
    [billItemsWithInfo]
  );
  const unpaidCount = unpaidBills.length;
  const unpaidTotal = useMemo(
    () => unpaidBills.reduce((sum, item) => sum + item.bill.amount, 0),
    [unpaidBills]
  );
  const paidCount = useMemo(
    () => billItemsWithInfo.filter((x) => x.info.isPaidThisMonth).length,
    [billItemsWithInfo]
  );

  const filteredBills = useMemo(() => {
    const order = { overdue: 0, today: 1, soon: 2, upcoming: 3, paid: 4 };
    const q = searchQuery.trim().toLowerCase();
    return billItemsWithInfo
      .filter(({ bill, info }) => {
        if (filter === 'paid' && !info.isPaidThisMonth) return false;
        if (filter === 'unpaid' && info.isPaidThisMonth) return false;
        if (q && !bill.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (order[a.info.status] !== order[b.info.status]) {
          return order[a.info.status] - order[b.info.status];
        }
        return a.info.daysDiff - b.info.daysDiff;
      });
  }, [billItemsWithInfo, searchQuery, filter]);

  const duePreview = useMemo(
    () =>
      billingCycle === 'every30days'
        ? getDatePreviewFromDateKey(anchorDate, now)
        : getNextDueDatePreview(Number(dueDate) || 1, now),
    [billingCycle, anchorDate, dueDate, now]
  );

  const selectedBills = useMemo(
    () => billItemsWithInfo.filter((x) => selectedIds.includes(x.bill.id)),
    [billItemsWithInfo, selectedIds]
  );
  const selectedUnpaidBills = useMemo(
    () => selectedBills.filter((x) => !x.info.isPaidThisMonth),
    [selectedBills]
  );
  const allVisibleSelected =
    filteredBills.length > 0 && filteredBills.every((x) => selectedIds.includes(x.bill.id));

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAmount(formatNumberWithDots(e.target.value));
    if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
  };

  const handleStepDueDate = (delta: number) => {
    const current = Math.min(31, Math.max(1, Math.floor(Number(dueDate) || 1)));
    const next = Math.min(31, Math.max(1, current + delta));
    setDueDate(String(next));
  };

  const handleOpenAdd = () => {
    setErrors({});
    setSelectMode(false);
    setSelectedIds([]);
    setIsAdding((prev) => !prev);
  };

  const handleToggleSelectMode = () => {
    setIsAdding(false);
    setSelectedIds([]);
    setSelectMode((prev) => !prev);
  };

  const toggleSelectBill = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleIds = new Set(filteredBills.map((x) => x.bill.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...filteredBills.map((x) => x.bill.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const handleMarkSelectedPaid = async () => {
    if (selectedUnpaidBills.length === 0) return;
    await Promise.all(selectedUnpaidBills.map((x) => toggleBillPaid(x.bill.id, x.info.cycleKey)));
    const count = selectedUnpaidBills.length;
    setSelectedIds([]);
    setSelectMode(false);
    showToast(`${count} tagihan ditandai lunas.`, 'success');
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const parsedAmount = parseNumberFromDots(amount);
    const nextErrors: { name?: string; amount?: string } = {};

    if (!trimmedName) {
      nextErrors.name = 'Nama tagihan wajib diisi (misal: Sewa Kos atau Wi-Fi).';
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = 'Nominal wajib diisi lebih dari Rp 0.';
    }

    if (nextErrors.name || nextErrors.amount) {
      setErrors(nextErrors);
      const target = nextErrors.name ? nameRef.current : amountRef.current;
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => target?.focus({ preventScroll: true }), 220);
      return;
    }

    const parsedAnchor = billingCycle === 'every30days' ? parseLocalDateKey(anchorDate) : null;
    const safeDueDate =
      billingCycle === 'every30days' && parsedAnchor
        ? parsedAnchor.getDate()
        : Math.min(31, Math.max(1, Math.floor(Number(dueDate) || 1)));
    const safeAnchorDate =
      billingCycle === 'every30days'
        ? parsedAnchor
          ? toLocalDateKey(parsedAnchor)
          : toLocalDateKey(addLocalDays(new Date(), 30))
        : undefined;

    addBill({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName,
      amount: parsedAmount,
      dueDate: safeDueDate,
      billingCycle,
      ...(safeAnchorDate ? { anchorDate: safeAnchorDate } : {}),
      isPaid: false,
    });

    const preview =
      billingCycle === 'every30days' && safeAnchorDate
        ? getDatePreviewFromDateKey(safeAnchorDate, new Date())
        : getNextDueDatePreview(safeDueDate, new Date());
    setIsAdding(false);
    setName('');
    setAmount('');
    setBillingCycle('monthly');
    setDueDate('5');
    setAnchorDate(toLocalDateKey(addLocalDays(new Date(), 30)));
    setErrors({});
    showToast(`Tagihan "${trimmedName}" disimpan (${preview.dateLabel} · ${preview.daysLabel}).`, 'success');
  };

  const handleTogglePaid = (bill: Bill, currentlyPaid: boolean, cycleKey: string) => {
    toggleBillPaid(bill.id, cycleKey);
    if (currentlyPaid) {
      showToast(`"${bill.name}" ditandai belum lunas.`, 'neutral');
    } else {
      showToast(
        bill.billingCycle === 'every30days'
          ? `"${bill.name}" ditandai lunas untuk siklus 30 hari ini.`
          : `"${bill.name}" ditandai lunas bulan ini.`,
        'success'
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      await Promise.all(deleteTarget.map((b) => removeBill(b.id)));
      setDeleteTarget(null);
      setSelectedIds([]);
      setSelectMode(false);
    } finally {
      setIsDeleting(false);
    }
  };

  const statusStyles = {
    overdue: { stripe: 'bg-[#FF6B6B]', text: 'text-[#DC2626]' },
    today: { stripe: 'bg-[#FF6B6B]', text: 'text-[#DC2626]' },
    soon: { stripe: 'bg-[#FFE66D]', text: 'text-[#B45309]' },
    upcoming: { stripe: 'bg-[#4ECDC4]', text: 'text-stone-600' },
    paid: { stripe: 'bg-[#10B981]', text: 'text-[#059669]' },
  };

  const hasSelected = selectedIds.length > 0;
  const canMarkPaid = selectedUnpaidBills.length > 0;

  return (
    <div className="space-y-3 sm:space-y-4 max-w-6xl mx-auto w-full pb-8">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-3 border-b-2 border-[#1A1A1A] pb-2.5 sm:pb-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="hidden md:flex h-10 w-10 items-center justify-center bg-[#FFE66D] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] shrink-0">
            <ReceiptText className="h-5 w-5 text-[#1A1A1A]" />
          </div>
          <div className="min-w-0">
            <h1 className="hidden md:block text-2xl font-display font-bold text-[#1A1A1A] tracking-tight leading-tight">
              Tagihan Rutin
            </h1>
            <p className="text-xs font-bold text-[#1A1A1A] tabular-nums md:mt-0.5 break-words">
              {state.bills.length === 0 ? (
                <span className="font-medium text-stone-500">Belum ada tagihan rutin</span>
              ) : (
                <>
                  <span className="font-medium text-stone-500">Total </span>
                  {formatIDR(totalMonthlyBills)}
                  <span className="font-medium text-stone-500">/bln</span>
                </>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenAdd}
            className={cn(
              'min-h-[42px] px-4 border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold inline-flex items-center gap-1.5 active:translate-y-px transition-colors whitespace-nowrap shrink-0 cursor-pointer',
              isAdding
                ? 'bg-white text-[#1A1A1A] hover:bg-stone-100'
                : 'bg-[#FFE66D] text-[#1A1A1A] hover:bg-[#ffd93b]'
            )}
          >
            {isAdding ? <X className="h-4 w-4 shrink-0" /> : <Plus className="h-4 w-4 shrink-0" />}
            <span>{isAdding ? 'Tutup' : 'Tambah'}</span>
          </button>
        </div>
      </div>

      {/* Compact Urgent / Unpaid Bills Notification */}
      {urgentBills.length > 0 ? (
        <div
          role="alert"
          className="bg-[#FF6B6B]/15 border-2 border-[#FF6B6B] shadow-[2px_2px_0px_#1A1A1A] px-3 py-2.5 flex items-center gap-2.5"
        >
          <div className="h-8 w-8 bg-[#FF6B6B] border-2 border-[#1A1A1A] flex items-center justify-center shrink-0">
            <BellRing className="h-4 w-4 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display font-bold text-xs sm:text-sm text-[#1A1A1A] leading-snug">
                {urgentBills.length} perlu segera dibayar
                {unpaidCount > urgentBills.length && (
                  <span className="font-semibold text-stone-600">
                    {' '}({unpaidCount} total belum lunas)
                  </span>
                )}
              </h2>
              <span className="text-xs font-display font-bold text-[#DC2626] tabular-nums whitespace-nowrap shrink-0">
                {formatIDR(urgentTotal)}
              </span>
            </div>
            <p className="text-[11px] font-medium text-stone-700 leading-snug break-words mt-0.5">
              {urgentBills.map((item, idx) => (
                <React.Fragment key={item.bill.id}>
                  {idx > 0 && <span className="mx-1 text-stone-400">·</span>}
                  <span className="font-bold text-[#1A1A1A]">{item.bill.name}</span>{' '}
                  <span className="text-[#DC2626] font-semibold tabular-nums">
                    ({item.info.nextDateLabel} · {item.info.statusLabel.toLowerCase()})
                  </span>
                </React.Fragment>
              ))}
            </p>
          </div>
        </div>
      ) : unpaidCount > 0 ? (
        <div
          role="status"
          className="bg-[#FFE66D]/35 border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] px-3 py-2.5 flex items-center gap-2.5"
        >
          <div className="h-8 w-8 bg-[#FFE66D] border-2 border-[#1A1A1A] flex items-center justify-center shrink-0">
            <BellRing className="h-4 w-4 text-[#1A1A1A]" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display font-bold text-xs sm:text-sm text-[#1A1A1A] leading-snug">
                {unpaidCount} tagihan belum lunas
              </h2>
              <span className="text-xs font-display font-bold text-[#1A1A1A] tabular-nums whitespace-nowrap shrink-0">
                {formatIDR(unpaidTotal)}
              </span>
            </div>
            <p className="text-[11px] font-medium text-stone-700 leading-snug break-words mt-0.5">
              {unpaidBills.slice(0, 3).map((item, idx) => (
                <React.Fragment key={item.bill.id}>
                  {idx > 0 && <span className="mx-1 text-stone-400">·</span>}
                  <span className="font-bold text-[#1A1A1A]">{item.bill.name}</span>{' '}
                  <span className="text-stone-600 font-semibold tabular-nums">
                    ({item.info.nextDateLabel} · {item.info.statusLabel.toLowerCase()})
                  </span>
                </React.Fragment>
              ))}
              {unpaidBills.length > 3 && (
                <span className="text-stone-600 font-semibold"> +{unpaidBills.length - 3} lainnya</span>
              )}
            </p>
          </div>
        </div>
      ) : null}

      {/* Add Bill Form */}
      {isAdding && (
        <form
          onSubmit={handleAdd}
          noValidate
          className="animate-pop-in bg-white p-3.5 sm:p-5 brutal-border shadow-[3px_3px_0px_#1A1A1A] space-y-3.5"
        >
            <div className="flex items-center justify-between gap-3 border-b border-stone-200 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 bg-[#FFE66D] border-2 border-[#1A1A1A] flex items-center justify-center shrink-0">
                  <Plus className="h-4 w-4 text-[#1A1A1A]" />
                </div>
                <h2 className="font-display font-bold text-sm sm:text-base text-[#1A1A1A] leading-snug">
                  Tambah Tagihan Rutin
                </h2>
              </div>
              <span className="text-[11px] font-medium text-stone-500 whitespace-nowrap shrink-0">
                <span className="text-[#DC2626] font-bold">*</span> wajib
              </span>
            </div>

            <div className="space-y-3.5">
              {/* Name */}
              <div className="space-y-1">
                <label htmlFor="bill-name" className="block text-xs font-bold text-[#1A1A1A]">
                  Nama tagihan <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  ref={nameRef}
                  id="bill-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  placeholder="Contoh: Sewa Kos, Wi-Fi, Listrik"
                  aria-invalid={Boolean(errors.name)}
                  className={cn(
                    'w-full h-10 bg-white border-2 border-[#1A1A1A] px-3 text-sm font-semibold text-[#1A1A1A] placeholder:font-normal placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FFE66D]',
                    errors.name && 'border-[#DC2626] bg-[#FF6B6B]/5 focus:ring-[#FF6B6B]'
                  )}
                />
                {errors.name && (
                  <p role="alert" className="text-[11px] font-bold text-[#DC2626] flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>{errors.name}</span>
                  </p>
                )}
              </div>

              {/* Billing Cycle Switch */}
              <div className="space-y-1">
                <span className="block text-xs font-bold text-[#1A1A1A]">Siklus tagihan</span>
                <div className="grid grid-cols-2 border-2 border-[#1A1A1A] divide-x-2 divide-[#1A1A1A] bg-white">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('monthly')}
                    className={cn(
                      'h-9 px-1.5 sm:px-2 text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap cursor-pointer',
                      billingCycle === 'monthly'
                        ? 'bg-[#FFE66D] text-[#1A1A1A]'
                        : 'bg-white text-stone-600 hover:bg-stone-50 hover:text-[#1A1A1A]'
                    )}
                  >
                    Tiap Tanggal Tetap
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('every30days')}
                    className={cn(
                      'h-9 px-1.5 sm:px-2 text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap cursor-pointer',
                      billingCycle === 'every30days'
                        ? 'bg-[#FFE66D] text-[#1A1A1A]'
                        : 'bg-white text-stone-600 hover:bg-stone-50 hover:text-[#1A1A1A]'
                    )}
                  >
                    Per Bulan (30 Hari)
                  </button>
                </div>
              </div>

              {/* Amount & Due Day / Anchor Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                <div className="space-y-1">
                  <label htmlFor="bill-amount" className="block text-xs font-bold text-[#1A1A1A]">
                    Nominal tagihan <span className="text-[#DC2626]">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500 font-bold text-sm select-none">
                      Rp
                    </span>
                    <input
                      ref={amountRef}
                      id="bill-amount"
                      type="text"
                      inputMode="numeric"
                      value={amount}
                      onChange={handleAmountChange}
                      placeholder="0"
                      aria-invalid={Boolean(errors.amount)}
                      className={cn(
                        'w-full h-10 bg-white border-2 border-[#1A1A1A] pl-9 pr-9 text-sm font-display font-bold text-[#1A1A1A] tabular-nums placeholder:font-normal placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FFE66D]',
                        errors.amount && 'border-[#DC2626] bg-[#FF6B6B]/5 focus:ring-[#FF6B6B]'
                      )}
                    />
                    {amount && (
                      <button
                        type="button"
                        onClick={() => setAmount('')}
                        aria-label="Bersihkan nominal"
                        className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center text-stone-500 hover:text-[#1A1A1A] cursor-pointer"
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
                </div>

                {billingCycle === 'monthly' ? (
                  <div className="space-y-1">
                    <label htmlFor="bill-due" className="block text-xs font-bold text-[#1A1A1A]">
                      Jatuh tempo tiap tanggal (1–31) <span className="text-[#DC2626]">*</span>
                    </label>
                    <div className="flex items-stretch h-10 border-2 border-[#1A1A1A] bg-white">
                      <button
                        type="button"
                        onClick={() => handleStepDueDate(-1)}
                        aria-label="Kurangi tanggal jatuh tempo"
                        className="w-10 flex items-center justify-center border-r-2 border-[#1A1A1A] hover:bg-stone-100 active:bg-stone-200 transition-colors shrink-0 cursor-pointer"
                      >
                        <Minus className="h-4 w-4 text-[#1A1A1A]" />
                      </button>
                      <input
                        id="bill-due"
                        type="number"
                        min="1"
                        max="31"
                        value={dueDate}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '') {
                            setDueDate('1');
                          } else {
                            const parsed = Math.min(31, Math.max(1, parseInt(val, 10) || 1));
                            setDueDate(String(parsed));
                          }
                        }}
                        className="w-full min-w-0 bg-white text-center text-sm font-display font-bold text-[#1A1A1A] tabular-nums focus:outline-none focus:bg-[#FFE66D]/20"
                      />
                      <button
                        type="button"
                        onClick={() => handleStepDueDate(1)}
                        aria-label="Tambah tanggal jatuh tempo"
                        className="w-10 flex items-center justify-center border-l-2 border-[#1A1A1A] hover:bg-stone-100 active:bg-stone-200 transition-colors shrink-0 cursor-pointer"
                      >
                        <Plus className="h-4 w-4 text-[#1A1A1A]" />
                      </button>
                    </div>
                    <p className="text-[11px] font-medium text-stone-500 flex items-center gap-1 tabular-nums">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Berikutnya <strong className="text-[#1A1A1A]">{duePreview.dateLabel}</strong> ({duePreview.daysLabel})
                      </span>
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="bill-anchor-date" className="block text-xs font-bold text-[#1A1A1A]">
                        Jatuh tempo berikutnya <span className="text-[#DC2626]">*</span>
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setAnchorDate(toLocalDateKey(new Date()))}
                          className="px-2 py-0.5 text-[10px] font-bold border border-[#1A1A1A] bg-stone-50 hover:bg-[#FFE66D] whitespace-nowrap cursor-pointer"
                        >
                          Hari ini
                        </button>
                        <button
                          type="button"
                          onClick={() => setAnchorDate(toLocalDateKey(addLocalDays(new Date(), 30)))}
                          className="px-2 py-0.5 text-[10px] font-bold border border-[#1A1A1A] bg-stone-50 hover:bg-[#FFE66D] whitespace-nowrap cursor-pointer"
                        >
                          +30 hari
                        </button>
                      </div>
                    </div>
                    <input
                      id="bill-anchor-date"
                      type="date"
                      value={anchorDate}
                      onChange={(e) => setAnchorDate(e.target.value || toLocalDateKey(new Date()))}
                      className="w-full h-10 bg-white border-2 border-[#1A1A1A] px-3 text-sm font-display font-bold text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#FFE66D]"
                    />
                    <p className="text-[11px] font-medium text-stone-500 flex items-center gap-1 tabular-nums">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Tiap 30 hari · <strong className="text-[#1A1A1A]">{duePreview.dateLabel}</strong> ({duePreview.daysLabel})
                      </span>
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2.5 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => {
                    setIsAdding(false);
                    setErrors({});
                  }}
                  className="h-10 px-5 bg-white text-[#1A1A1A] border-2 border-[#1A1A1A] text-xs font-bold hover:bg-stone-100 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-10 px-6 bg-[#FFE66D] text-[#1A1A1A] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold hover:bg-[#ffd93b] active:translate-y-px transition-colors cursor-pointer"
                >
                  Simpan Tagihan
                </button>
              </div>
            </div>
        </form>
      )}

      {/* Search, Filter & Select Toolbar */}
      {state.bills.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="h-4 w-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari tagihan..."
                aria-label="Cari nama tagihan"
                className="w-full h-9 bg-white border-2 border-[#1A1A1A] pl-9 pr-9 text-xs font-semibold text-[#1A1A1A] placeholder:font-normal placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FFE66D]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Bersihkan pencarian"
                  className="absolute right-0.5 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center text-stone-500 hover:text-[#1A1A1A] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleSelectMode}
              className={cn(
                'h-9 px-3 border-2 border-[#1A1A1A] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                selectMode
                  ? 'bg-[#1A1A1A] text-white'
                  : 'bg-white text-[#1A1A1A] hover:bg-stone-50'
              )}
            >
              <CheckSquare className="h-3.5 w-3.5 shrink-0" />
              <span>{selectMode ? 'Selesai' : 'Pilih'}</span>
            </button>
          </div>

          {/* Flush Neo-Brutalist Filter Tabs */}
          <div className="grid grid-cols-3 border-2 border-[#1A1A1A] divide-x-2 divide-[#1A1A1A] bg-white sm:w-fit">
            {[
              { key: 'all' as const, label: 'Semua', count: state.bills.length },
              { key: 'unpaid' as const, label: 'Belum Lunas', count: unpaidCount },
              { key: 'paid' as const, label: 'Lunas', count: paidCount },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={cn(
                  'min-h-[38px] px-1.5 sm:px-3.5 text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap tabular-nums cursor-pointer',
                  filter === tab.key
                    ? 'bg-[#FFE66D] text-[#1A1A1A]'
                    : 'bg-white text-stone-600 hover:bg-stone-50 hover:text-[#1A1A1A]'
                )}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Compact Single-Row Batch Action Bar */}
      {selectMode && (
        <div
          className="animate-fade-in bg-white border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] px-3 py-2 flex items-center justify-between gap-2"
        >
            <button
              type="button"
              onClick={handleSelectAllVisible}
              disabled={filteredBills.length === 0}
              className="inline-flex items-center gap-2 text-xs font-bold text-[#1A1A1A] disabled:opacity-50 cursor-pointer min-w-0"
            >
              {allVisibleSelected ? (
                <CheckSquare className="h-4 w-4 shrink-0 text-[#1A1A1A]" />
              ) : (
                <Square className="h-4 w-4 shrink-0 text-stone-500" />
              )}
              <span className="whitespace-nowrap">
                {allVisibleSelected ? 'Batal' : 'Semua'}
                <span className="font-medium text-stone-500 tabular-nums ml-1">
                  ({selectedIds.length})
                </span>
              </span>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleMarkSelectedPaid}
                disabled={!canMarkPaid}
                className={cn(
                  'min-h-[40px] px-3 border-2 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors',
                  canMarkPaid
                    ? 'bg-[#10B981] text-white border-[#1A1A1A] hover:bg-[#059669] cursor-pointer'
                    : 'bg-stone-100 text-stone-400 border-stone-300 cursor-not-allowed'
                )}
              >
                <Check className="h-4 w-4 shrink-0" />
                <span>Lunas</span>
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(selectedBills.map((x) => x.bill))}
                disabled={!hasSelected}
                aria-label="Hapus tagihan terpilih"
                title="Hapus tagihan terpilih"
                className={cn(
                  'h-10 w-10 border-2 inline-flex items-center justify-center transition-colors shrink-0',
                  hasSelected
                    ? 'bg-[#FF6B6B] text-white border-[#1A1A1A] hover:bg-[#e55353] cursor-pointer'
                    : 'bg-stone-100 text-stone-400 border-stone-300 cursor-not-allowed'
                )}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
        </div>
      )}

      {/* Bills List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {state.bills.length === 0 && !isAdding ? (
          <div className="col-span-full text-center py-10 px-4 bg-white border-2 border-dashed border-stone-400 space-y-2">
            <p className="font-display font-bold text-sm text-[#1A1A1A]">Belum ada tagihan rutin</p>
            <p className="text-xs font-medium text-stone-500 max-w-sm mx-auto">
              Tambahkan sewa kos, listrik, atau Wi-Fi supaya kamu mendapat pengingat sebelum jatuh tempo.
            </p>
          </div>
        ) : state.bills.length > 0 && filteredBills.length === 0 ? (
          <div className="col-span-full text-center py-8 px-4 bg-white border-2 border-dashed border-stone-400 space-y-2.5">
            <p className="font-display font-bold text-sm text-[#1A1A1A]">
              {searchQuery.trim()
                ? `Tidak ada tagihan bernama "${searchQuery.trim()}"`
                : filter === 'paid'
                ? 'Belum ada tagihan yang lunas bulan ini'
                : 'Semua tagihan bulan ini sudah lunas'}
            </p>
            {(searchQuery.trim() || filter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilter('all');
                }}
                className="min-h-[40px] px-4 bg-[#FFE66D] text-[#1A1A1A] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold hover:bg-[#ffd93b] transition-colors cursor-pointer"
              >
                Tampilkan Semua
              </button>
            )}
          </div>
        ) : null}

        {filteredBills.map(({ bill, info }) => {
          const style = statusStyles[info.status];
          const isSelected = selectedIds.includes(bill.id);
          const isHighlighted = highlightedBillId === bill.id;
          return (
            <div
              key={bill.id}
              id={`bill-card-${bill.id}`}
              className={cn(
                'bg-white brutal-border shadow-[2px_2px_0px_#1A1A1A] sm:shadow-[3px_3px_0px_#1A1A1A] overflow-hidden flex flex-col transition-all duration-300',
                info.isPaidThisMonth && !selectMode && !isHighlighted && 'opacity-75 shadow-none bg-stone-50',
                selectMode && isSelected && 'bg-[#FFE66D]/20 shadow-[2px_2px_0px_#1A1A1A]',
                isHighlighted && 'ring-4 ring-[#FFE66D] bg-[#FFE66D]/25 shadow-[4px_4px_0px_#1A1A1A]'
              )}
            >
              <div className={cn('h-1.5 w-full border-b-2 border-[#1A1A1A]', style.stripe)} />
              <div className="p-3 sm:p-4 flex items-start justify-between gap-3 flex-1">
                <button
                  type="button"
                  onClick={() =>
                    selectMode
                      ? toggleSelectBill(bill.id)
                      : handleTogglePaid(bill, info.isPaidThisMonth, info.cycleKey)
                  }
                  className="flex items-start gap-2.5 flex-1 min-w-0 text-left cursor-pointer group focus:outline-none"
                  aria-label={
                    selectMode
                      ? `${isSelected ? 'Batal pilih' : 'Pilih'} ${bill.name}`
                      : info.isPaidThisMonth
                      ? `Batalkan status lunas ${bill.name}`
                      : `Tandai lunas ${bill.name}`
                  }
                >
                  <span className="mt-0.5 shrink-0">
                    {selectMode ? (
                      isSelected ? (
                        <CheckSquare className="h-5 w-5 text-[#1A1A1A]" />
                      ) : (
                        <Square className="h-5 w-5 text-stone-400 group-hover:text-[#1A1A1A] transition-colors" />
                      )
                    ) : info.isPaidThisMonth ? (
                      <CheckCircle2 className="h-5 w-5 text-[#059669]" />
                    ) : (
                      <Circle className="h-5 w-5 text-[#1A1A1A] group-hover:text-[#059669] transition-colors" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                      <h3
                        className={cn(
                          'font-display font-bold text-sm sm:text-base text-[#1A1A1A] leading-snug break-words',
                          info.isPaidThisMonth && !selectMode && 'line-through text-stone-500'
                        )}
                      >
                        {bill.name}
                      </h3>
                      <span className="font-display font-bold text-sm sm:text-base text-[#1A1A1A] tabular-nums whitespace-nowrap shrink-0">
                        {formatIDR(bill.amount)}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-stone-500 mt-1 tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span>{info.nextDateLabel}</span>
                      {info.is30DayCycle && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-stone-600">Per 30 hari</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className={cn('font-bold', style.text)}>{info.statusLabel}</span>
                    </p>
                  </div>
                </button>

                {!selectMode && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget([bill])}
                    className="h-9 w-9 flex items-center justify-center bg-transparent text-[#DC2626] hover:bg-[#FF6B6B]/15 active:scale-90 active:bg-[#FF6B6B]/25 transition-all shrink-0 cursor-pointer"
                    aria-label={`Hapus tagihan ${bill.name}`}
                    title="Hapus tagihan"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Delete Confirmation Popup Card (Tidak = Hijau, Iya = Merah) */}
      {deleteTarget && deleteTarget.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-bill-title"
        >
          <div
            onClick={() => !isDeleting && setDeleteTarget(null)}
            className="animate-fade-in absolute inset-0 bg-black/50"
          />
          <div
            className="animate-pop-in relative z-10 w-full max-w-sm bg-white border-2 border-[#1A1A1A] shadow-[5px_5px_0px_#1A1A1A] p-5 space-y-4"
          >
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 bg-[#FF6B6B] border-2 border-[#1A1A1A] flex items-center justify-center shrink-0">
                  <Trash2 className="h-5 w-5 text-white" />
                </div>
                <div className="min-w-0">
                  <h2 id="delete-bill-title" className="font-display font-bold text-base text-[#1A1A1A]">
                    Hapus Tagihan?
                  </h2>
                  <p className="text-xs font-medium text-stone-600 mt-1 leading-relaxed">
                    {deleteTarget.length === 1 ? (
                      <>
                        Apakah kamu yakin ingin menghapus tagihan{' '}
                        <strong className="text-[#1A1A1A]">&ldquo;{deleteTarget[0].name}&rdquo;</strong> (
                        <span className="tabular-nums font-bold">{formatIDR(deleteTarget[0].amount)}</span>)?
                      </>
                    ) : (
                      <>
                        Apakah kamu yakin ingin menghapus{' '}
                        <strong className="text-[#1A1A1A]">{deleteTarget.length} tagihan</strong> yang dipilih? (
                        {deleteTarget.map((b) => b.name).join(', ')})
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  disabled={isDeleting}
                  className="min-h-[44px] bg-[#10B981] text-white border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold hover:bg-[#059669] active:translate-y-px transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Tidak
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="min-h-[44px] bg-[#FF6B6B] text-white border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold hover:bg-[#e55353] active:translate-y-px transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
                  <span>{isDeleting ? 'Menghapus...' : 'Iya, Hapus'}</span>
                </button>
              </div>
          </div>
        </div>
      )}

      {/* Non-delete Toast Feedback Notification (for add / paid toggle) */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          className={cn(
            'animate-pop-in fixed bottom-20 md:bottom-6 inset-x-3 sm:left-auto sm:right-6 sm:w-96 z-[65] border-2 border-[#1A1A1A] shadow-[4px_4px_0px_#1A1A1A] px-4 py-3 flex items-center justify-between gap-3 text-xs font-bold',
            toast.tone === 'success' ? 'bg-[#10B981] text-white' : 'bg-[#1A1A1A] text-white'
          )}
        >
            <span className="leading-snug min-w-0">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Tutup notifikasi"
              className="p-1 hover:opacity-75 cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
        </div>
      )}
    </div>
  );
}
