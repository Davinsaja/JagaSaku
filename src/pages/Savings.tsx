import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { SavingsTarget } from '../types';
import { formatIDR, formatNumberWithDots, parseNumberFromDots, cn } from '../lib/utils';
import { formatPct, getEffectiveAllocations } from '../lib/allocationUtils';
import { GlobalSearchTrigger } from '../components/GlobalSearchModal';
import {
  Target,
  Calendar,
  Trash2,
  Plus,
  Coins,
  X,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  AlertTriangle,
  Loader2,
} from 'lucide-react';

export function Savings() {
  const { state, addSavingsTarget, updateSavingsTarget, removeSavingsTarget } = useStore();

  // Add Target Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [title, setTitle] = useState('');
  const [targetAmountInput, setTargetAmountInput] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  // Deposit / Withdrawal Modal State
  const [selectedTarget, setSelectedTarget] = useState<SavingsTarget | null>(null);
  const [adjustAmountInput, setAdjustAmountInput] = useState('');
  const [adjustType, setAdjustType] = useState<'deposit' | 'withdraw'>('deposit');
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [adjustError, setAdjustError] = useState('');

  // Delete Confirmation Modal State (Error Prevention H5)
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<SavingsTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [highlightedTargetId, setHighlightedTargetId] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  // Highlight and scroll to a specific savings target when opened from Global Search
  useEffect(() => {
    const targetId = searchParams.get('highlight');
    if (!targetId) return;
    if (!(state.savingsTargets || []).some((t) => t.id === targetId)) return;

    setHighlightedTargetId(targetId);

    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(`savings-card-${targetId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('highlight');
    setSearchParams(nextParams, { replace: true });

    const clearTimer = window.setTimeout(() => {
      setHighlightedTargetId((curr) => (curr === targetId ? null : curr));
    }, 3600);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [searchParams, setSearchParams, state.savingsTargets]);

  // Close open modals on Escape (User Control & Freedom H3)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteConfirmTarget && !isDeleting) {
        setDeleteConfirmTarget(null);
      } else if (selectedTarget && !isAdjusting) {
        setSelectedTarget(null);
        setAdjustAmountInput('');
        setAdjustError('');
      } else if (showAddModal && !isCreating) {
        setShowAddModal(false);
        setCreateError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAddModal, isCreating, selectedTarget, isAdjusting, deleteConfirmTarget, isDeleting]);

  const parsedTargetAmount = parseNumberFromDots(targetAmountInput);
  const parsedAdjustAmount = parseNumberFromDots(adjustAmountInput);

  const handleOpenAddModal = () => {
    setCreateError('');
    setShowAddModal(true);
  };

  const handleCloseAddModal = () => {
    if (isCreating) return;
    setShowAddModal(false);
    setTitle('');
    setTargetAmountInput('');
    setDueDate('');
    setCreateError('');
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreating) return;

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setCreateError('Isi nama barang atau target terlebih dahulu.');
      return;
    }
    if (parsedTargetAmount <= 0) {
      setCreateError('Target nominal harus lebih besar dari Rp 0.');
      return;
    }

    setIsCreating(true);
    setCreateError('');
    try {
      const newTarget: SavingsTarget = {
        id: 'st_' + Date.now().toString(),
        title: cleanTitle.slice(0, 100),
        targetAmount: parsedTargetAmount,
        currentAmount: 0,
        dueDate: dueDate ? dueDate.trim() : '',
      };

      await addSavingsTarget(newTarget);
      setTitle('');
      setTargetAmountInput('');
      setDueDate('');
      setShowAddModal(false);
    } catch {
      setCreateError('Gagal menyimpan target. Periksa koneksi lalu coba lagi.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleAdjustSavings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTarget || isAdjusting) return;

    if (parsedAdjustAmount <= 0) {
      setAdjustError('Masukkan nominal uang yang valid.');
      return;
    }

    setIsAdjusting(true);
    setAdjustError('');
    try {
      let newAmount = selectedTarget.currentAmount;
      if (adjustType === 'deposit') {
        newAmount += parsedAdjustAmount;
      } else {
        newAmount = Math.max(0, newAmount - parsedAdjustAmount);
      }

      const updated: SavingsTarget = {
        ...selectedTarget,
        currentAmount: newAmount,
        dueDate: selectedTarget.dueDate ?? '',
      };

      await updateSavingsTarget(updated);
      setAdjustAmountInput('');
      setSelectedTarget(null);
    } catch {
      setAdjustError('Gagal memperbarui saldo celengan. Coba lagi.');
    } finally {
      setIsAdjusting(false);
    }
  };

  const handleConfirmDeleteGoal = async () => {
    if (!deleteConfirmTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      await removeSavingsTarget(deleteConfirmTarget.id);
      setDeleteConfirmTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const formatDueDate = (dateStr?: string) => {
    if (!dateStr) return 'Tanpa batas waktu';
    const d = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(d.getTime())) return 'Tanpa batas waktu';
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const activeTargets = state.savingsTargets || [];
  const totalSavedSoFar = activeTargets.reduce((acc, t) => acc + t.currentAmount, 0);
  const totalGoalsAmount = activeTargets.reduce((acc, t) => acc + t.targetAmount, 0);

  const effectiveAllocations = useMemo(
    () => getEffectiveAllocations(state.settings),
    [state.settings]
  );
  const emergencyAmount = effectiveAllocations.amounts.darurat;
  const emergencyPct = effectiveAllocations.percentages.darurat;

  const overallProgress =
    totalGoalsAmount > 0 ? Math.min(100, Math.round((totalSavedSoFar / totalGoalsAmount) * 100)) : 0;

  const previewAdjustedAmount = selectedTarget
    ? adjustType === 'deposit'
      ? selectedTarget.currentAmount + parsedAdjustAmount
      : Math.max(0, selectedTarget.currentAmount - parsedAdjustAmount)
    : 0;

  const btnBase =
    'inline-flex items-center justify-center gap-2 border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold transition-transform hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A]';

  return (
    <div className="max-w-6xl mx-auto w-full space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-[#1A1A1A] pb-3.5 sm:pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="hidden md:flex h-10 w-10 items-center justify-center bg-[#FFE66D] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] shrink-0">
            <Coins className="h-5 w-5 text-[#1A1A1A]" />
          </div>
          <div className="min-w-0">
            <h1 className="hidden md:block text-2xl font-display font-bold text-[#1A1A1A] tracking-tight leading-tight">
              Celengan Target
            </h1>
            <p className="text-xs font-medium text-stone-600 leading-snug md:mt-0.5">
              Catat target barang atau dana tabunganmu lalu isi sedikit demi sedikit.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={handleOpenAddModal}
            className={cn(btnBase, 'h-11 px-4 bg-[#FFE66D] text-[#1A1A1A] hover:bg-[#ffdf4d] w-full sm:w-auto')}
          >
            <Plus className="h-4 w-4 text-[#1A1A1A] stroke-[2.5] shrink-0" />
            <span>Buat Target Baru</span>
          </button>
          <GlobalSearchTrigger className="hidden md:inline-flex" />
        </div>
      </div>

      {/* Ringkasan Celengan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 tabular-nums">
        <div className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 flex flex-col justify-between gap-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
            Total Uang di Celengan
          </span>
          <p className="font-display font-bold text-xl text-[#1A1A1A]">{formatIDR(totalSavedSoFar)}</p>
          <span className="text-[11px] font-medium text-stone-500">
            Dari {activeTargets.length} target aktif
          </span>
        </div>

        <div className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
              Progres Semua Target
            </span>
            <span className="font-display font-bold text-base text-[#1A1A1A]">{overallProgress}%</span>
          </div>
          <div className="w-full h-2.5 bg-stone-100 border-2 border-[#1A1A1A] overflow-hidden">
            <div
              className="h-full bg-[#4ECDC4] transition-all duration-300"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
          <span className="text-[11px] font-medium text-stone-600">
            Kurang <strong className="text-[#1A1A1A]">{formatIDR(Math.max(0, totalGoalsAmount - totalSavedSoFar))}</strong>
          </span>
        </div>

        <div className="bg-[#FDFCF8] brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 flex flex-col justify-between gap-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#047857]">
            Jatah Pos Darurat ({formatPct(emergencyPct)})
          </span>
          <p className="font-display font-bold text-lg text-[#1A1A1A]">{formatIDR(emergencyAmount)}/bln</p>
          <span className="text-[11px] font-medium text-stone-600 leading-snug">
            Bisa disisihkan ke target lewat tombol <strong>Isi Tabungan</strong>.
          </span>
        </div>
      </div>

      {/* Targets List */}
      {activeTargets.length === 0 ? (
        <div className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-7 sm:p-10 text-center space-y-3">
          <div className="h-12 w-12 mx-auto bg-[#FFE66D]/40 border-2 border-[#1A1A1A] flex items-center justify-center">
            <Target className="h-6 w-6 text-[#1A1A1A]" />
          </div>
          <div className="space-y-1">
            <p className="font-display font-bold text-sm text-[#1A1A1A]">Belum ada target menabung</p>
            <p className="text-xs text-stone-500 max-w-sm mx-auto leading-relaxed">
              Mulai dari target kecil seperti beli helm, servis laptop, atau dana mudik. Tekan tombol <strong>Buat Target Baru</strong> di atas.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {activeTargets.map((target) => {
            const percent =
              target.targetAmount > 0
                ? Math.min(100, Math.round((target.currentAmount / target.targetAmount) * 100))
                : 0;
            const isCompleted = target.targetAmount > 0 && target.currentAmount >= target.targetAmount;
            const isHighlighted = highlightedTargetId === target.id;

            return (
              <div
                key={target.id}
                id={`savings-card-${target.id}`}
                className={cn(
                  'bg-white border-2 border-[#1A1A1A] shadow-[3px_3px_0px_#1A1A1A] p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all duration-300',
                  isCompleted && !isHighlighted && 'bg-[#10B981]/5',
                  isHighlighted && 'ring-4 ring-[#FFE66D] bg-[#FFE66D]/20 shadow-[4px_4px_0px_#1A1A1A]'
                )}
              >
                <div className="flex justify-between items-start gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm sm:text-base font-bold text-[#1A1A1A] leading-snug break-words">
                      {target.title}
                    </h3>
                    <p className="text-[11px] font-medium text-stone-500 flex items-center gap-1.5 mt-1">
                      <Calendar className="h-3.5 w-3.5 shrink-0" />
                      <span>{formatDueDate(target.dueDate)}</span>
                    </p>
                  </div>

                  {isCompleted ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-white bg-[#10B981] px-2 py-0.5 border border-[#1A1A1A] whitespace-nowrap shrink-0">
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                      <span>Tercapai</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#1A1A1A] bg-[#FFE66D] px-2 py-0.5 border border-[#1A1A1A] whitespace-nowrap shrink-0">
                      <Target className="h-3 w-3 shrink-0" />
                      <span>Aktif</span>
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 tabular-nums">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-stone-500">Terkumpul</span>
                    <span className="font-display text-[#1A1A1A]">
                      {percent}% · {formatIDR(target.currentAmount)}
                    </span>
                  </div>

                  <div className="w-full h-3 border-2 border-[#1A1A1A] bg-stone-100 overflow-hidden">
                    <div
                      className={cn(
                        'h-full transition-all duration-300',
                        isCompleted ? 'bg-[#10B981]' : percent >= 60 ? 'bg-[#4ECDC4]' : 'bg-[#FFE66D]'
                      )}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-[11px] font-medium text-stone-500">
                    <span>Kurang {formatIDR(Math.max(0, target.targetAmount - target.currentAmount))}</span>
                    <span>Target {formatIDR(target.targetAmount)}</span>
                  </div>
                </div>

                <div className="border-t border-stone-200 pt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustType('deposit');
                      setAdjustAmountInput('');
                      setAdjustError('');
                      setSelectedTarget(target);
                    }}
                    className={cn(btnBase, 'flex-1 h-10 bg-[#1A1A1A] text-white hover:bg-neutral-800')}
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>Isi / Ambil Tabungan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmTarget(target)}
                    aria-label={`Hapus target ${target.title}`}
                    title="Hapus Target"
                    className="h-10 w-10 bg-transparent text-[#DC2626] rounded hover:bg-[#FF6B6B]/15 active:scale-90 active:bg-[#FF6B6B]/25 transition-all flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Create New Target (Always centered above mobile bottom nav) */}
      {showAddModal && (
        <div
          onClick={handleCloseAddModal}
          className="animate-fade-in fixed inset-0 bg-neutral-900/60 z-[60] flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateGoal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-target-modal-title"
            className="animate-pop-in bg-white border-2 border-[#1A1A1A] shadow-[4px_4px_0px_#1A1A1A] w-full max-w-md max-h-[90dvh] overflow-y-auto p-5 space-y-4"
          >
              <div className="flex items-center justify-between gap-3 border-b-2 border-[#1A1A1A] pb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-8 w-8 bg-[#FFE66D] border-2 border-[#1A1A1A] flex items-center justify-center shrink-0">
                    <Target className="h-4 w-4 text-[#1A1A1A]" />
                  </div>
                  <h2 id="add-target-modal-title" className="font-display font-bold text-sm text-[#1A1A1A] leading-snug">
                    Buat Target Celengan Baru
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleCloseAddModal}
                  aria-label="Tutup jendela buat target"
                  title="Tutup"
                  className="h-9 w-9 border-2 border-[#1A1A1A] bg-white text-[#1A1A1A] hover:bg-[#FF6B6B] hover:text-white transition-colors flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {createError && (
                <div role="alert" className="bg-[#FF6B6B]/12 border-2 border-[#FF6B6B] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                  {createError}
                </div>
              )}

              <div className="space-y-3.5">
                <div>
                  <label htmlFor="goal-title" className="block text-xs font-bold text-[#1A1A1A] mb-1">
                    Nama barang / impian
                  </label>
                  <input
                    id="goal-title"
                    required
                    autoFocus
                    maxLength={100}
                    type="text"
                    placeholder="Contoh: Beli Helm, Servis Laptop"
                    className="w-full h-11 bg-white border-2 border-[#1A1A1A] px-3 text-sm font-bold text-[#1A1A1A] placeholder:font-normal placeholder:text-stone-400 focus:ring-2 focus:ring-[#FFE66D] focus:outline-none"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (createError) setCreateError('');
                    }}
                  />
                </div>

                <div>
                  <label htmlFor="goal-amount" className="block text-xs font-bold text-[#1A1A1A] mb-1">
                    Target nominal
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-500 select-none">
                      Rp
                    </span>
                    <input
                      id="goal-amount"
                      required
                      type="text"
                      inputMode="numeric"
                      placeholder="1.500.000"
                      className="w-full h-11 bg-white border-2 border-[#1A1A1A] pl-9 pr-3 text-sm font-display font-bold text-[#1A1A1A] tabular-nums placeholder:font-normal placeholder:text-stone-400 focus:ring-2 focus:ring-[#FFE66D] focus:outline-none"
                      value={targetAmountInput}
                      onChange={(e) => {
                        setTargetAmountInput(formatNumberWithDots(e.target.value));
                        if (createError) setCreateError('');
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label htmlFor="goal-date" className="block text-xs font-bold text-[#1A1A1A]">
                      Target tanggal tercapai (opsional)
                    </label>
                    {dueDate && (
                      <button
                        type="button"
                        onClick={() => setDueDate('')}
                        className="text-[11px] font-bold text-stone-500 hover:text-[#1A1A1A] underline cursor-pointer"
                      >
                        Kosongkan
                      </button>
                    )}
                  </div>
                  <input
                    id="goal-date"
                    type="date"
                    className="w-full h-11 bg-white border-2 border-[#1A1A1A] px-3 text-sm font-bold text-[#1A1A1A] focus:ring-2 focus:ring-[#FFE66D] focus:outline-none"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-2 border-t border-stone-200">
                <button
                  type="button"
                  onClick={handleCloseAddModal}
                  disabled={isCreating}
                  className={cn(btnBase, 'h-11 px-4 bg-white text-[#1A1A1A] hover:bg-stone-100')}
                >
                  <span>Batal</span>
                </button>
                <button
                  type="submit"
                  disabled={isCreating || !title.trim() || parsedTargetAmount <= 0}
                  className={cn(
                    btnBase,
                    'flex-1 h-11 px-4 bg-[#1A1A1A] text-white hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed'
                  )}
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  {isCreating && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
                  <span>{isCreating ? 'Menyimpan...' : 'Simpan Target'}</span>
                </button>
              </div>
          </form>
        </div>
      )}

      {/* Modal: Deposit / Withdrawal */}
      {selectedTarget && (
        <div
          onClick={() => {
            if (!isAdjusting) {
              setSelectedTarget(null);
              setAdjustAmountInput('');
              setAdjustError('');
            }
          }}
          className="animate-fade-in fixed inset-0 bg-neutral-900/60 flex items-center justify-center p-4 z-[60]"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAdjustSavings}
            role="dialog"
            aria-modal="true"
            className="animate-pop-in bg-white border-2 border-[#1A1A1A] shadow-[4px_4px_0px_#1A1A1A] p-5 w-full max-w-sm max-h-[90dvh] overflow-y-auto space-y-4"
          >
              <div className="flex justify-between items-center gap-3 border-b-2 border-[#1A1A1A] pb-3">
                <span className="font-display font-bold text-sm text-[#1A1A1A] leading-snug">
                  Isi / Ambil Tabungan
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTarget(null);
                    setAdjustAmountInput('');
                    setAdjustError('');
                  }}
                  aria-label="Tutup jendela mutasi"
                  className="h-9 w-9 border-2 border-[#1A1A1A] bg-white text-[#1A1A1A] hover:bg-[#FF6B6B] hover:text-white transition-colors flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {adjustError && (
                <div role="alert" className="bg-[#FF6B6B]/12 border-2 border-[#FF6B6B] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                  {adjustError}
                </div>
              )}

              <div>
                <h4 className="font-display font-bold text-sm text-[#1A1A1A] break-words leading-snug">
                  {selectedTarget.title}
                </h4>
                <p className="text-xs font-medium text-stone-500 mt-0.5 tabular-nums">
                  Terkumpul {formatIDR(selectedTarget.currentAmount)} dari {formatIDR(selectedTarget.targetAmount)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustType('deposit')}
                  className={cn(
                    'h-10 text-xs font-bold border-2 border-[#1A1A1A] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer',
                    adjustType === 'deposit' ? 'bg-[#10B981] text-white' : 'bg-white text-stone-700 hover:bg-stone-50'
                  )}
                >
                  <ArrowDownToLine className="h-3.5 w-3.5 shrink-0" />
                  <span>Nabungkan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustType('withdraw')}
                  className={cn(
                    'h-10 text-xs font-bold border-2 border-[#1A1A1A] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer',
                    adjustType === 'withdraw' ? 'bg-[#FF6B6B] text-white' : 'bg-white text-stone-700 hover:bg-stone-50'
                  )}
                >
                  <ArrowUpFromLine className="h-3.5 w-3.5 shrink-0" />
                  <span>Ambil</span>
                </button>
              </div>

              <div>
                <label htmlFor="adjust-amount" className="block text-xs font-bold text-[#1A1A1A] mb-1">
                  Nominal uang
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-500 select-none">
                    Rp
                  </span>
                  <input
                    id="adjust-amount"
                    required
                    autoFocus
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    className="w-full h-11 bg-white border-2 border-[#1A1A1A] pl-9 pr-3 font-display font-bold text-base tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FFE66D]"
                    value={adjustAmountInput}
                    onChange={(e) => {
                      setAdjustAmountInput(formatNumberWithDots(e.target.value));
                      if (adjustError) setAdjustError('');
                    }}
                  />
                </div>
                {parsedAdjustAmount > 0 && (
                  <p className="text-[11px] font-medium text-stone-600 mt-1.5 tabular-nums">
                    Saldo setelah disimpan: <strong className="text-[#1A1A1A]">{formatIDR(previewAdjustedAmount)}</strong>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2.5 pt-1 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTarget(null);
                    setAdjustAmountInput('');
                    setAdjustError('');
                  }}
                  disabled={isAdjusting}
                  className={cn(btnBase, 'h-11 px-4 bg-white text-[#1A1A1A] hover:bg-stone-100')}
                >
                  <span>Batal</span>
                </button>
                <button
                  type="submit"
                  disabled={isAdjusting || parsedAdjustAmount <= 0}
                  className={cn(
                    btnBase,
                    'flex-1 h-11 px-4 bg-[#1A1A1A] text-white disabled:opacity-50 disabled:cursor-not-allowed'
                  )}
                >
                  {isAdjusting && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
                  <span>{isAdjusting ? 'Menyimpan...' : adjustType === 'deposit' ? 'Simpan Dana' : 'Ambil Dana'}</span>
                </button>
              </div>
          </form>
        </div>
      )}

      {/* Modal: Delete Confirmation (H5: Error Prevention) */}
      {deleteConfirmTarget && (
        <div
          onClick={() => !isDeleting && setDeleteConfirmTarget(null)}
          className="animate-fade-in fixed inset-0 bg-neutral-900/60 flex items-center justify-center p-4 z-[60]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="animate-pop-in bg-white border-2 border-[#1A1A1A] shadow-[4px_4px_0px_#1A1A1A] p-5 max-w-sm w-full space-y-4"
          >
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 bg-[#FF6B6B] border-2 border-[#1A1A1A] flex items-center justify-center shrink-0">
                  <AlertTriangle className="h-4 w-4 text-white" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-sm text-[#1A1A1A]">Hapus target ini?</h3>
                  <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                    Target <strong>"{deleteConfirmTarget.title}"</strong> akan dihapus permanen.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmTarget(null)}
                  disabled={isDeleting}
                  className={cn(btnBase, 'min-h-[44px] bg-[#10B981] text-white hover:bg-[#059669]')}
                >
                  <span>Tidak</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteGoal}
                  disabled={isDeleting}
                  className={cn(btnBase, 'min-h-[44px] bg-[#FF6B6B] text-white hover:bg-[#ef4444] disabled:opacity-60')}
                >
                  {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
                  <span>{isDeleting ? 'Menghapus...' : 'Iya, Hapus'}</span>
                </button>
              </div>
          </div>
        </div>
      )}
    </div>
  );
}
