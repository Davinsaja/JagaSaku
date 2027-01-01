import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useStore } from '../store';
import {
  Save,
  LogOut,
  Trash2,
  User as UserIcon,
  AlertTriangle,
  CheckCircle2,
  X,
  RotateCcw,
  CalendarDays,
  HelpCircle,
  SlidersHorizontal,
  Check,
  Wallet,
  ShieldAlert,
  PieChart,
  Eraser,
  Minus,
  Plus,
  Calculator,
  ReceiptText,
  Loader2,
} from 'lucide-react';
import { formatIDR, formatNumberWithDots, parseNumberFromDots, cn } from '../lib/utils';
import { getCurrentCycle } from '../lib/cycleUtils';
import { calculateAllocationsFromAmounts, formatPct, getEffectiveAllocations } from '../lib/allocationUtils';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';
import { GlobalSearchTrigger } from '../components/GlobalSearchModal';

const ALLOWANCE_PRESETS = [
  { label: '+500 rb', delta: 500000 },
  { label: '+1 jt', delta: 1000000 },
  { label: '+1,5 jt', delta: 1500000 },
  { label: '+2 jt', delta: 2000000 },
];

const ALLOCATION_PRESETS = [
  { label: '50 / 30 / 20', desc: 'Seimbang', wajib: 50, fleksibel: 30, darurat: 20 },
  { label: '60 / 25 / 15', desc: 'Fokus Wajib', wajib: 60, fleksibel: 25, darurat: 15 },
  { label: '70 / 20 / 10', desc: 'Super Hemat', wajib: 70, fleksibel: 20, darurat: 10 },
];

function deriveCalculatorInputs(s: typeof defaultSettingsFallback | any) {
  if (s?.allocationDetail) {
    return {
      kos: s.allocationDetail.kos > 0 ? formatNumberWithDots(s.allocationDetail.kos) : '',
      util: s.allocationDetail.util > 0 ? formatNumberWithDots(s.allocationDetail.util) : '',
      food: s.allocationDetail.food > 0 ? formatNumberWithDots(s.allocationDetail.food) : '',
      emergency: s.allocationDetail.darurat > 0 ? formatNumberWithDots(s.allocationDetail.darurat) : '',
    };
  }
  if (s?.allocationAmounts) {
    return {
      kos: s.allocationAmounts.wajib > 0 ? formatNumberWithDots(s.allocationAmounts.wajib) : '',
      util: '',
      food: '',
      emergency: s.allocationAmounts.darurat > 0 ? formatNumberWithDots(s.allocationAmounts.darurat) : '',
    };
  }
  return { kos: '', util: '', food: '', emergency: '' };
}

const defaultSettingsFallback = {
  allowanceAmount: 0,
  cycleStartDate: 1,
  survivalThreshold: 0,
  allocations: { wajib: 50, fleksibel: 30, darurat: 20 },
};

export function Settings() {
  const location = useLocation();
  const { state, updateSettings, user, logout, deleteAccount, resetAllData } = useStore();
  const [settings, setSettings] = useState(state.settings);
  const [allowanceInput, setAllowanceInput] = useState(
    state.settings.allowanceAmount > 0 ? formatNumberWithDots(state.settings.allowanceAmount) : ''
  );
  const [survivalInput, setSurvivalInput] = useState(
    state.settings.survivalThreshold > 0 ? formatNumberWithDots(state.settings.survivalThreshold) : ''
  );

  const initialCalcInputs = deriveCalculatorInputs(state.settings);
  const [allocationMode, setAllocationMode] = useState<'calculator' | 'percent'>('calculator');
  const [kosInput, setKosInput] = useState(initialCalcInputs.kos);
  const [utilInput, setUtilInput] = useState(initialCalcInputs.util);
  const [foodInput, setFoodInput] = useState(initialCalcInputs.food);
  const [emergencyInput, setEmergencyInput] = useState(initialCalcInputs.emergency);

  const pembagianRef = useRef<HTMLElement>(null);
  const survivalRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setSettings(state.settings);
    setAllowanceInput(
      state.settings.allowanceAmount > 0 ? formatNumberWithDots(state.settings.allowanceAmount) : ''
    );
    setSurvivalInput(
      state.settings.survivalThreshold > 0 ? formatNumberWithDots(state.settings.survivalThreshold) : ''
    );
    const derived = deriveCalculatorInputs(state.settings);
    setKosInput(derived.kos);
    setUtilInput(derived.util);
    setFoodInput(derived.food);
    setEmergencyInput(derived.emergency);
  }, [state.settings]);

  // Smooth scroll directly to section when navigated via #pembagian or #survival
  useEffect(() => {
    if (location.hash === '#pembagian' && pembagianRef.current) {
      window.setTimeout(() => {
        pembagianRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    } else if (location.hash === '#survival' && survivalRef.current) {
      window.setTimeout(() => {
        survivalRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        const el = document.getElementById('survival-input') as HTMLInputElement | null;
        el?.focus({ preventScroll: true });
      }, 180);
    }
  }, [location.hash]);

  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Reset Data States
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetAcknowledged, setResetAcknowledged] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  // Deletion States
  const [confirmEmail, setConfirmEmail] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [needsPasswordReauth, setNeedsPasswordReauth] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const dataCounts = useMemo(
    () => ({
      transactions: state.transactions.length,
      bills: state.bills.length,
      splits: state.splitSessions.length,
      savings: state.savingsTargets.length,
      events: state.calendarEvents.length,
      total:
        state.transactions.length +
        state.bills.length +
        state.splitSessions.length +
        state.savingsTargets.length +
        state.calendarEvents.length,
    }),
    [state.transactions, state.bills, state.splitSessions, state.savingsTargets, state.calendarEvents]
  );

  const countItems = useMemo(
    () => [
      { label: 'Transaksi', value: dataCounts.transactions },
      { label: 'Tagihan', value: dataCounts.bills },
      { label: 'Patungan', value: dataCounts.splits },
      { label: 'Celengan', value: dataCounts.savings },
      { label: 'Agenda', value: dataCounts.events },
    ],
    [dataCounts]
  );

  const handleResetAllData = async () => {
    if (!resetAcknowledged || resetLoading) return;
    setResetError(null);
    setResetLoading(true);
    try {
      await resetAllData();
      setShowResetConfirm(false);
      setResetAcknowledged(false);
      setStatusBanner({
        type: 'success',
        message: 'Semua data berhasil dihapus dan pengaturan dikembalikan ke Rp 0. Kamu bisa mulai dari awal.',
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (_) {
      setResetError('Gagal mereset data. Periksa koneksi lalu coba lagi.');
    } finally {
      setResetLoading(false);
    }
  };

  // Auto-dismiss success banner
  useEffect(() => {
    if (!statusBanner || statusBanner.type !== 'success') return;
    const t = window.setTimeout(() => setStatusBanner(null), 4500);
    return () => window.clearTimeout(t);
  }, [statusBanner]);

  const hasCalculatorValues = useMemo(
    () =>
      parseNumberFromDots(kosInput) > 0 ||
      parseNumberFromDots(utilInput) > 0 ||
      parseNumberFromDots(foodInput) > 0 ||
      parseNumberFromDots(emergencyInput) > 0,
    [kosInput, utilInput, foodInput, emergencyInput]
  );

  const handleAllowanceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatNumberWithDots(e.target.value);
    const nextAllowance = parseNumberFromDots(formatted);
    setAllowanceInput(formatted);
    if (allocationMode === 'calculator' && hasCalculatorValues) {
      applyCalculatorValues(kosInput, utilInput, foodInput, emergencyInput, nextAllowance);
    } else {
      setSettings((s) => ({
        ...s,
        allowanceAmount: nextAllowance,
        allocationAmounts: undefined,
        allocationDetail: undefined,
      }));
    }
    if (statusBanner) setStatusBanner(null);
  };

  const handleAddAllowance = (delta: number) => {
    const next = Math.min(Number.MAX_SAFE_INTEGER, settings.allowanceAmount + delta);
    setAllowanceInput(next > 0 ? formatNumberWithDots(next) : '');
    if (allocationMode === 'calculator' && hasCalculatorValues) {
      applyCalculatorValues(kosInput, utilInput, foodInput, emergencyInput, next);
    } else {
      setSettings((s) => ({
        ...s,
        allowanceAmount: next,
        allocationAmounts: undefined,
        allocationDetail: undefined,
      }));
    }
    if (statusBanner) setStatusBanner(null);
  };

  const handleClearAllowance = () => {
    setAllowanceInput('');
    setSettings((s) => ({
      ...s,
      allowanceAmount: 0,
      allocationAmounts: undefined,
      allocationDetail: undefined,
    }));
    if (statusBanner) setStatusBanner(null);
  };

  const handleCycleDayStep = (delta: number) => {
    setSettings((s) => {
      const current = Math.min(31, Math.max(1, Math.floor(s.cycleStartDate || 1)));
      const next = Math.min(31, Math.max(1, current + delta));
      return { ...s, cycleStartDate: next };
    });
    if (statusBanner) setStatusBanner(null);
  };

  const handleSurvivalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatNumberWithDots(e.target.value);
    setSurvivalInput(formatted);
    setSettings((s) => ({ ...s, survivalThreshold: parseNumberFromDots(formatted) }));
    if (statusBanner) setStatusBanner(null);
  };

  const handleSetSurvival = (value: number) => {
    const rounded = Math.max(0, Math.round(value / 1000) * 1000);
    setSurvivalInput(rounded > 0 ? formatNumberWithDots(rounded) : '');
    setSettings((s) => ({ ...s, survivalThreshold: rounded }));
    if (statusBanner) setStatusBanner(null);
  };

  const handleAllocationChange = (key: 'wajib' | 'fleksibel' | 'darurat', raw: string) => {
    if (raw === '') {
      setSettings((s) => ({
        ...s,
        allocations: { ...s.allocations, [key]: 0 },
        allocationAmounts: undefined,
        allocationDetail: undefined,
      }));
      if (statusBanner) setStatusBanner(null);
      return;
    }
    const num = Math.max(0, Math.min(100, parseInt(raw, 10) || 0));
    setSettings((s) => ({
      ...s,
      allocations: { ...s.allocations, [key]: num },
      allocationAmounts: undefined,
      allocationDetail: undefined,
    }));
    if (statusBanner) setStatusBanner(null);
  };

  const handleApplyPreset = (preset: { wajib: number; fleksibel: number; darurat: number }) => {
    setSettings((s) => ({
      ...s,
      allocations: { wajib: preset.wajib, fleksibel: preset.fleksibel, darurat: preset.darurat },
      allocationAmounts: undefined,
      allocationDetail: undefined,
    }));
    setKosInput('');
    setUtilInput('');
    setFoodInput('');
    setEmergencyInput('');
    if (statusBanner) setStatusBanner(null);
  };

  const handleResetChanges = () => {
    setSettings(state.settings);
    setAllowanceInput(
      state.settings.allowanceAmount > 0 ? formatNumberWithDots(state.settings.allowanceAmount) : ''
    );
    setSurvivalInput(
      state.settings.survivalThreshold > 0 ? formatNumberWithDots(state.settings.survivalThreshold) : ''
    );
    const derived = deriveCalculatorInputs(state.settings);
    setKosInput(derived.kos);
    setUtilInput(derived.util);
    setFoodInput(derived.food);
    setEmergencyInput(derived.emergency);
    setStatusBanner(null);
  };

  const totalBillsAmount = useMemo(
    () => state.bills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0),
    [state.bills]
  );

  const calcWajibRp = useMemo(
    () => parseNumberFromDots(kosInput) + parseNumberFromDots(utilInput) + parseNumberFromDots(foodInput),
    [kosInput, utilInput, foodInput]
  );
  const calcEmergencyRp = useMemo(() => parseNumberFromDots(emergencyInput), [emergencyInput]);

  const calcBreakdown = useMemo(
    () => calculateAllocationsFromAmounts(settings.allowanceAmount, calcWajibRp, calcEmergencyRp),
    [settings.allowanceAmount, calcWajibRp, calcEmergencyRp]
  );

  const applyCalculatorValues = (
    nextKos: string,
    nextUtil: string,
    nextFood: string,
    nextEmergency: string,
    nextAllowance?: number
  ) => {
    const allowance = nextAllowance ?? settings.allowanceAmount;
    const kosVal = parseNumberFromDots(nextKos);
    const utilVal = parseNumberFromDots(nextUtil);
    const foodVal = parseNumberFromDots(nextFood);
    const emergencyVal = parseNumberFromDots(nextEmergency);
    const wajibTotal = kosVal + utilVal + foodVal;

    const result = calculateAllocationsFromAmounts(allowance, wajibTotal, emergencyVal);
    if (result.valid) {
      setSettings((s) => ({
        ...s,
        allowanceAmount: allowance,
        allocations: result.percentages,
        allocationAmounts: {
          wajib: result.wajibRp,
          fleksibel: result.fleksibelRp,
          darurat: result.daruratRp,
        },
        allocationDetail: {
          kos: kosVal,
          util: utilVal,
          food: foodVal,
          darurat: emergencyVal,
        },
      }));
    } else {
      setSettings((s) => ({ ...s, allowanceAmount: allowance }));
    }
    if (statusBanner) setStatusBanner(null);
  };

  const handleCalculatorFieldChange = (
    field: 'kos' | 'util' | 'food' | 'emergency',
    rawValue: string
  ) => {
    const formatted = formatNumberWithDots(rawValue);
    const nextKos = field === 'kos' ? formatted : kosInput;
    const nextUtil = field === 'util' ? formatted : utilInput;
    const nextFood = field === 'food' ? formatted : foodInput;
    const nextEmergency = field === 'emergency' ? formatted : emergencyInput;

    if (field === 'kos') setKosInput(formatted);
    if (field === 'util') setUtilInput(formatted);
    if (field === 'food') setFoodInput(formatted);
    if (field === 'emergency') setEmergencyInput(formatted);

    applyCalculatorValues(nextKos, nextUtil, nextFood, nextEmergency);
  };

  const handleFillFromBills = () => {
    if (totalBillsAmount <= 0) return;
    const formatted = formatNumberWithDots(totalBillsAmount);
    setUtilInput(formatted);
    applyCalculatorValues(kosInput, formatted, foodInput, emergencyInput);
  };

  const handleEmergencyPreset = (amount: number) => {
    const formatted = amount > 0 ? formatNumberWithDots(amount) : '';
    setEmergencyInput(formatted);
    applyCalculatorValues(kosInput, utilInput, foodInput, formatted);
  };

  const effective = useMemo(() => getEffectiveAllocations(settings), [settings]);

  const totalPct =
    Math.round((settings.allocations.wajib + settings.allocations.fleksibel + settings.allocations.darurat) * 10) / 10;
  const pctDiff = Math.round((100 - totalPct) * 10) / 10;
  const isCalcExceeded =
    allocationMode === 'calculator' && settings.allowanceAmount > 0 && hasCalculatorValues && !calcBreakdown.valid;

  const isDirty = useMemo(() => {
    const orig = state.settings;
    return (
      settings.allowanceAmount !== orig.allowanceAmount ||
      settings.cycleStartDate !== orig.cycleStartDate ||
      settings.survivalThreshold !== orig.survivalThreshold ||
      settings.allocations.wajib !== orig.allocations.wajib ||
      settings.allocations.fleksibel !== orig.allocations.fleksibel ||
      settings.allocations.darurat !== orig.allocations.darurat ||
      JSON.stringify(settings.allocationAmounts ?? null) !== JSON.stringify(orig.allocationAmounts ?? null)
    );
  }, [settings, state.settings]);

  const unsavedGuard = useUnsavedChangesGuard(isDirty && !isSaving);

  const previewCycle = useMemo(() => {
    const safeDay = Math.min(31, Math.max(1, Math.floor(settings.cycleStartDate || 1)));
    const c = getCurrentCycle(safeDay);
    const startStr = c.start.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    const endStr = c.end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    return { range: `${startStr} – ${endStr}`, daysRemaining: c.daysRemaining };
  }, [settings.cycleStartDate]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    if (isCalcExceeded && calcBreakdown.error) {
      setStatusBanner({
        type: 'error',
        message: calcBreakdown.error,
      });
      return;
    }
    if (totalPct !== 100) {
      setStatusBanner({
        type: 'error',
        message: `Total pembagian saat ini ${formatPct(totalPct)}. Pastikan jumlah ketiganya tepat 100%.`,
      });
      return;
    }

    const safeCycleDay = Math.min(31, Math.max(1, Math.floor(settings.cycleStartDate || 1)));
    setIsSaving(true);
    try {
      await updateSettings({ ...settings, cycleStartDate: safeCycleDay });
      setStatusBanner({
        type: 'success',
        message: 'Pengaturan tersimpan. Sisa saldo dan pembagian di Beranda langsung diperbarui.',
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (_) {
      setStatusBanner({
        type: 'error',
        message: 'Gagal menyimpan pengaturan. Periksa koneksi lalu coba lagi.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    if (!user) return;

    if (confirmEmail.trim().toLowerCase() !== user.email?.toLowerCase()) {
      setDeleteError('Email yang dimasukkan tidak cocok.');
      return;
    }

    if (needsPasswordReauth && !confirmPassword) {
      setDeleteError('Masukkan kata sandi akun kamu untuk verifikasi keamanan.');
      return;
    }

    setDeleteLoading(true);
    try {
      await deleteAccount(needsPasswordReauth ? { password: confirmPassword } : undefined);
      window.location.replace('/');
    } catch (err: any) {
      if (err?.code === 'requires-password-reauth') {
        setNeedsPasswordReauth(true);
        setDeleteError(err.message);
      } else {
        setDeleteError(err?.message || 'Gagal menghapus akun. Silakan coba lagi.');
      }
    } finally {
      setDeleteLoading(false);
    }
  };

  const loginProvider = user?.providerData[0]?.providerId === 'google.com' ? 'Google' : 'Email';

  const btnBase =
    'inline-flex items-center justify-center gap-2 brutal-border shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold transition-transform hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A]';

  const bucketItems = [
    {
      key: 'wajib' as const,
      label: 'Wajib',
      desc: 'Kos, listrik & makan pokok',
      stripeClass: 'bg-[#FFE66D]',
      pct: effective.percentages.wajib,
      rp: effective.amounts.wajib,
    },
    {
      key: 'fleksibel' as const,
      label: 'Fleksibel',
      desc: 'Jajan, kopi & hiburan',
      stripeClass: 'bg-[#4ECDC4]',
      pct: effective.percentages.fleksibel,
      rp: effective.amounts.fleksibel,
    },
    {
      key: 'darurat' as const,
      label: 'Darurat',
      desc: 'Sakit & kebutuhan mendadak',
      stripeClass: 'bg-[#FF6B6B]',
      pct: effective.percentages.darurat,
      rp: effective.amounts.darurat,
    },
  ];

  return (
    <div className="max-w-3xl mx-auto w-full space-y-6 pb-24 md:pb-12">
      {/* Clean Page Header (top-level nav destination — no redundant Back button per H4 & H8) */}
      <div className="flex items-center justify-between gap-4 border-b-2 border-[#1A1A1A] pb-3.5 sm:pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="hidden md:flex h-10 w-10 items-center justify-center bg-[#FFE66D] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] shrink-0">
            <SlidersHorizontal className="h-5 w-5 text-[#1A1A1A]" />
          </div>
          <div className="min-w-0">
            <h1 className="hidden md:block text-2xl font-display font-bold text-[#1A1A1A] tracking-tight leading-tight">
              Pengaturan
            </h1>
            <p className="text-xs font-medium text-stone-600 leading-snug md:mt-0.5">
              Atur uang bulanan, tanggal gajian/kiriman, pengingat hemat, dan kelola akunmu.
            </p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <Link
            to="/panduan"
            className={cn(btnBase, 'h-10 px-4 bg-white text-[#1A1A1A] hover:bg-stone-50')}
          >
            <HelpCircle className="h-4 w-4 shrink-0" />
            <span>Panduan</span>
          </Link>
          <GlobalSearchTrigger className="hidden md:inline-flex" />
        </div>
      </div>

      {/* Feedback Status Banner */}
      {statusBanner && (
        <div
          role="status"
          className={cn(
            'brutal-border shadow-[2px_2px_0px_#1A1A1A] px-4 py-3 flex items-center justify-between gap-3 text-xs font-bold',
            statusBanner.type === 'success' ? 'bg-[#10B981] text-white' : 'bg-[#FF6B6B] text-white'
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span className="leading-snug">{statusBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            aria-label="Tutup pesan"
            className="h-8 w-8 flex items-center justify-center hover:opacity-80 shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Unsaved reminder */}
      {isDirty && !statusBanner && (
        <div className="bg-[#FFE66D]/45 border-2 border-[#1A1A1A] px-4 py-3 flex items-center justify-between gap-3 text-xs font-bold text-[#1A1A1A]">
          <span>Ada perubahan yang belum disimpan.</span>
          <button
            type="button"
            onClick={handleResetChanges}
            className="inline-flex items-center gap-1.5 underline underline-offset-2 hover:opacity-75 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span>Batalkan</span>
          </button>
        </div>
      )}

      {/* Main Financial Settings Form */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: Uang Bulanan & Tanggal Masuk */}
        <section className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 sm:p-6 space-y-5">
          <div className="flex items-start gap-3 border-b border-stone-200 pb-4">
            <div className="h-9 w-9 bg-[#FFE66D] border-2 border-[#1A1A1A] flex items-center justify-center shrink-0">
              <Wallet className="h-4 w-4 text-[#1A1A1A]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base text-[#1A1A1A] leading-snug">
                1. Uang Bulanan & Tanggal Masuk
              </h2>
              <p className="text-xs font-medium text-stone-500 mt-0.5 leading-relaxed">
                Uang tetap yang kamu terima rutin setiap bulan (contoh: kiriman orang tua atau gaji).
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Nominal Input */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="allowance-input" className="text-xs font-bold text-[#1A1A1A]">
                  Nominal per bulan
                </label>
                {settings.allowanceAmount === 0 && (
                  <span className="text-[11px] font-bold text-[#B45309]">Belum diisi</span>
                )}
              </div>

              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 font-bold text-sm select-none">
                  Rp
                </span>
                <input
                  id="allowance-input"
                  type="text"
                  inputMode="numeric"
                  value={allowanceInput}
                  onChange={handleAllowanceChange}
                  placeholder="0"
                  className="w-full h-12 bg-white border-2 border-[#1A1A1A] pl-11 pr-11 text-lg font-display font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FFE66D]"
                />
                {settings.allowanceAmount > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllowance}
                    aria-label="Hapus nominal uang bulanan"
                    title="Set ke Rp 0"
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center text-stone-500 hover:text-[#1A1A1A] hover:bg-stone-100 transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Compact 4-col Quick Add Chips */}
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                {ALLOWANCE_PRESETS.map((p) => (
                  <button
                    key={p.delta}
                    type="button"
                    onClick={() => handleAddAllowance(p.delta)}
                    className="min-h-[42px] px-1 sm:px-2 bg-stone-50 border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-[11px] sm:text-xs font-bold text-[#1A1A1A] hover:bg-[#FFE66D] active:translate-y-0.5 active:shadow-none transition-colors tabular-nums whitespace-nowrap cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <p className="text-xs font-medium text-stone-500 leading-relaxed pt-0.5">
                Punya uang tambahan di luar kiriman rutin? Catat lewat{' '}
                <Link to="/catat?tipe=pemasukan" className="font-bold text-[#059669] underline underline-offset-2">
                  Isi Pemasukan
                </Link>{' '}
                agar tidak terhitung ganda.
              </p>
              <p className="text-[11px] font-medium text-stone-500 leading-relaxed">
                Saldo aktif = uang bulanan + pemasukan tambahan − pengeluaran (terpisah dari Celengan).
              </p>
            </div>

            {/* Cycle Date + Live Preview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-stone-200 items-stretch">
              <div className="space-y-1.5">
                <label htmlFor="cycle-date" className="block text-xs font-bold text-[#1A1A1A]">
                  Masuk setiap tanggal (1–31)
                </label>
                <div className="flex items-stretch h-12 border-2 border-[#1A1A1A] bg-white">
                  <button
                    type="button"
                    onClick={() => handleCycleDayStep(-1)}
                    aria-label="Kurangi tanggal"
                    className="w-12 flex items-center justify-center border-r-2 border-[#1A1A1A] hover:bg-stone-100 active:bg-stone-200 transition-colors cursor-pointer shrink-0"
                  >
                    <Minus className="h-4 w-4 text-[#1A1A1A]" />
                  </button>
                  <input
                    id="cycle-date"
                    type="number"
                    min="1"
                    max="31"
                    value={settings.cycleStartDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                        setSettings((s) => ({ ...s, cycleStartDate: 1 }));
                      } else {
                        const parsed = Math.min(31, Math.max(1, parseInt(val, 10) || 1));
                        setSettings((s) => ({ ...s, cycleStartDate: parsed }));
                      }
                      if (statusBanner) setStatusBanner(null);
                    }}
                    className="w-full min-w-0 bg-white text-center text-base font-display font-bold tabular-nums focus:outline-none focus:bg-[#FFE66D]/20"
                  />
                  <button
                    type="button"
                    onClick={() => handleCycleDayStep(1)}
                    aria-label="Tambah tanggal"
                    className="w-12 flex items-center justify-center border-l-2 border-[#1A1A1A] hover:bg-stone-100 active:bg-stone-200 transition-colors cursor-pointer shrink-0"
                  >
                    <Plus className="h-4 w-4 text-[#1A1A1A]" />
                  </button>
                </div>
              </div>

              <div className="bg-stone-50 border-2 border-[#1A1A1A] p-3.5 flex items-start gap-3 tabular-nums">
                <div className="h-8 w-8 bg-white border-2 border-[#1A1A1A] flex items-center justify-center shrink-0 mt-0.5">
                  <CalendarDays className="h-4 w-4 text-[#1A1A1A]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-stone-500">Periode hitung saat ini</p>
                  <p className="text-sm font-display font-bold text-[#1A1A1A]">{previewCycle.range}</p>
                  <p className="text-[11px] font-medium text-stone-500">
                    Sisa {previewCycle.daysRemaining} hari menuju kiriman
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Pengingat Uang Tipis (Modus Survival) */}
        <section
          id="survival"
          ref={survivalRef}
          className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 sm:p-6 space-y-4 scroll-mt-20"
        >
          <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="h-9 w-9 bg-[#FF6B6B]/15 border-2 border-[#1A1A1A] flex items-center justify-center shrink-0">
                <ShieldAlert className="h-4 w-4 text-[#DC2626]" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-bold text-base text-[#1A1A1A] leading-snug">
                  2. Pengingat Uang Tipis (Survival)
                </h2>
                <p className="text-xs font-medium text-stone-500 mt-0.5 leading-relaxed">
                  Jika sisa saldo turun ke angka ini, kartu saldo di Beranda berubah merah sebagai pengingat hemat.
                </p>
              </div>
            </div>
            <span
              className={cn(
                'text-xs font-bold whitespace-nowrap shrink-0 pt-1',
                settings.survivalThreshold > 0 ? 'text-[#DC2626]' : 'text-stone-400'
              )}
            >
              {settings.survivalThreshold > 0 ? 'Aktif' : 'Mati'}
            </span>
          </div>

          <div className="space-y-3">
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 font-bold text-sm select-none">
                Rp
              </span>
              <input
                id="survival-input"
                type="text"
                inputMode="numeric"
                value={survivalInput}
                onChange={handleSurvivalChange}
                placeholder="0 (pengingat dimatikan)"
                className="w-full h-12 bg-white border-2 border-[#1A1A1A] pl-11 pr-11 text-base font-display font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FF6B6B]"
              />
              {settings.survivalThreshold > 0 && (
                <button
                  type="button"
                  onClick={() => handleSetSurvival(0)}
                  aria-label="Matikan pengingat uang tipis"
                  title="Matikan pengingat"
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center text-stone-500 hover:text-[#1A1A1A] hover:bg-stone-100 transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {settings.allowanceAmount > 0 ? (
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {[10, 15, 20].map((pct) => {
                  const suggested = Math.round(((settings.allowanceAmount * pct) / 100) / 1000) * 1000;
                  const isActive = settings.survivalThreshold === suggested;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handleSetSurvival(suggested)}
                      className={cn(
                        'group min-h-[48px] px-1.5 sm:px-3 py-1.5 border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 text-center leading-tight tabular-nums active:translate-y-0.5 active:shadow-none transition-colors cursor-pointer',
                        isActive
                          ? 'bg-[#1A1A1A] text-white'
                          : 'bg-stone-50 text-[#1A1A1A] hover:bg-[#FF6B6B] hover:text-white'
                      )}
                    >
                      <span className="text-xs font-bold">{pct}%</span>
                      <span
                        className={cn(
                          'text-[10px] sm:text-xs font-semibold',
                          isActive ? 'text-stone-200' : 'text-stone-600 group-hover:text-white'
                        )}
                      >
                        {formatIDR(suggested)}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs font-medium text-stone-500">
                Isi nominal uang bulanan di atas terlebih dahulu untuk melihat saran angka otomatis.
              </p>
            )}

            {settings.allowanceAmount > 0 && settings.survivalThreshold >= settings.allowanceAmount && (
              <div
                role="alert"
                className="bg-[#FFF1F2] border-2 border-[#DC2626] p-3 flex items-start gap-2.5 text-xs font-bold text-[#991B1B]"
              >
                <AlertTriangle className="h-4 w-4 text-[#DC2626] shrink-0 mt-0.5" />
                <p className="leading-snug">
                  Ambang ini sama dengan atau melebihi uang bulanan, jadi Mode Survival akan aktif sejak awal siklus. Disarankan pilih 10%–20% (atau tetap simpan jika disengaja).
                </p>
              </div>
            )}

            {settings.allowanceAmount > 0 &&
              settings.survivalThreshold >= settings.allowanceAmount * 0.8 &&
              settings.survivalThreshold < settings.allowanceAmount && (
                <div
                  role="status"
                  className="bg-[#FFFBEB] border-2 border-[#1A1A1A] p-3 flex items-start gap-2.5 text-xs font-semibold text-[#92400E]"
                >
                  <AlertTriangle className="h-4 w-4 text-[#D97706] shrink-0 mt-0.5" />
                  <p className="leading-snug">
                    Catatan: ambang pengingat sudah ≥ 80% uang bulanan, sehingga Mode Survival akan cepat menyala.
                  </p>
                </div>
              )}
          </div>
        </section>

        {/* Section 3: Bagi Jatah Pengeluaran */}
        <section
          id="pembagian"
          ref={pembagianRef}
          className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 sm:p-6 space-y-4 scroll-mt-20"
        >
          <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="h-9 w-9 bg-[#4ECDC4]/25 border-2 border-[#1A1A1A] flex items-center justify-center shrink-0">
                <PieChart className="h-4 w-4 text-[#1A1A1A]" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-bold text-base text-[#1A1A1A] leading-snug">
                  3. Bagi Jatah Pengeluaran
                </h2>
                <p className="text-xs font-medium text-stone-500 mt-0.5 leading-relaxed">
                  Isi biaya rutinmu dalam Rupiah atau atur persennya langsung.
                </p>
              </div>
            </div>
            <span
              className={cn(
                'text-xs font-bold tabular-nums whitespace-nowrap shrink-0 pt-1',
                totalPct === 100 && !isCalcExceeded ? 'text-[#059669]' : 'text-[#DC2626]'
              )}
            >
              Total {formatPct(totalPct)}
            </span>
          </div>

          {/* Clean 2-Tab Mode Switch */}
          <div className="grid grid-cols-2 border-2 border-[#1A1A1A] divide-x-2 divide-[#1A1A1A] bg-white">
            <button
              type="button"
              onClick={() => setAllocationMode('calculator')}
              className={cn(
                'h-10 px-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer',
                allocationMode === 'calculator'
                  ? 'bg-[#FFE66D] text-[#1A1A1A]'
                  : 'bg-white text-stone-600 hover:bg-stone-50 hover:text-[#1A1A1A]'
              )}
            >
              <Calculator className="h-3.5 w-3.5 shrink-0" />
              <span>Pakai Rupiah</span>
            </button>
            <button
              type="button"
              onClick={() => setAllocationMode('percent')}
              className={cn(
                'h-10 px-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer',
                allocationMode === 'percent'
                  ? 'bg-[#FFE66D] text-[#1A1A1A]'
                  : 'bg-white text-stone-600 hover:bg-stone-50 hover:text-[#1A1A1A]'
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span>Pakai Persen</span>
            </button>
          </div>

          {allocationMode === 'calculator' ? (
            <div className="space-y-3.5">
              {settings.allowanceAmount <= 0 ? (
                <div className="bg-[#FFE66D]/30 border-2 border-[#1A1A1A] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs font-medium text-[#1A1A1A] leading-relaxed">
                    Isi dulu <strong>Uang Bulanan</strong> di bagian 1 agar sisa jatah harian bisa dihitung.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('allowance-input') as HTMLInputElement | null;
                      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      window.setTimeout(() => el?.focus(), 260);
                    }}
                    className="min-h-[42px] px-3.5 bg-[#1A1A1A] text-white border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Isi Uang Bulanan
                  </button>
                </div>
              ) : (
                <>
                  {/* Step A: Biaya Wajib Rutin */}
                  <div className="border-2 border-[#1A1A1A] bg-stone-50 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-display font-bold text-[#1A1A1A]">
                        1. Biaya Wajib per Bulan
                      </p>
                      {totalBillsAmount > 0 && (
                        <button
                          type="button"
                          onClick={handleFillFromBills}
                          className="min-h-[38px] px-3 bg-white border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-[11px] font-bold text-[#1A1A1A] hover:bg-[#FFE66D] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <ReceiptText className="h-3.5 w-3.5 shrink-0" />
                          <span>Pakai Tagihan ({formatIDR(totalBillsAmount)})</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {[
                        { id: 'calc-kos', field: 'kos' as const, label: 'Sewa kos / kamar', val: kosInput, ph: '0' },
                        { id: 'calc-util', field: 'util' as const, label: 'Listrik, air & Wi-Fi', val: utilInput, ph: '0' },
                        { id: 'calc-food', field: 'food' as const, label: 'Makan pokok / beras', val: foodInput, ph: '0' },
                      ].map((item) => (
                        <div key={item.id} className="space-y-1">
                          <label htmlFor={item.id} className="block text-[11px] font-bold text-[#1A1A1A]">
                            {item.label}
                          </label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-stone-500 select-none">
                              Rp
                            </span>
                            <input
                              id={item.id}
                              type="text"
                              inputMode="numeric"
                              value={item.val}
                              onChange={(e) => handleCalculatorFieldChange(item.field, e.target.value)}
                              placeholder={item.ph}
                              className="w-full h-10 bg-white border-2 border-[#1A1A1A] pl-8 pr-2.5 text-sm font-display font-bold text-[#1A1A1A] tabular-nums placeholder:font-normal placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FFE66D]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Step B: Dana Darurat */}
                  <div className="border-2 border-[#1A1A1A] bg-stone-50 p-3.5 space-y-2.5">
                    <p className="text-xs font-display font-bold text-[#1A1A1A]">
                      2. Dana Darurat per Bulan (Sakit / Mendadak)
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-500 select-none">
                          Rp
                        </span>
                        <input
                          id="calc-emergency"
                          type="text"
                          inputMode="numeric"
                          value={emergencyInput}
                          onChange={(e) => handleCalculatorFieldChange('emergency', e.target.value)}
                          placeholder="0"
                          className="w-full h-10 bg-white border-2 border-[#1A1A1A] pl-9 pr-9 text-sm font-display font-bold text-[#1A1A1A] tabular-nums placeholder:font-normal placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FF6B6B]"
                        />
                        {emergencyInput && (
                          <button
                            type="button"
                            onClick={() => handleEmergencyPreset(0)}
                            aria-label="Kosongkan uang darurat"
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 flex items-center justify-center text-stone-500 hover:text-[#1A1A1A] cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                        {[100000, 200000, 300000].map((presetAmt) => {
                          const isSelected = calcEmergencyRp === presetAmt;
                          return (
                            <button
                              key={presetAmt}
                              type="button"
                              onClick={() => handleEmergencyPreset(presetAmt)}
                              className={cn(
                                'min-h-[42px] px-1.5 sm:px-2 border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-[11px] sm:text-xs font-bold tabular-nums whitespace-nowrap active:translate-y-0.5 active:shadow-none transition-colors cursor-pointer',
                                isSelected
                                  ? 'bg-[#1A1A1A] text-white'
                                  : 'bg-white text-[#1A1A1A] hover:bg-[#FF6B6B]/15'
                              )}
                            >
                              {presetAmt / 1000} rb
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {isCalcExceeded && calcBreakdown.error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 text-xs font-bold text-white bg-[#FF6B6B] border-2 border-[#1A1A1A] p-3.5"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span className="leading-snug">{calcBreakdown.error}</span>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            /* Compact 3-col Preset Buttons for Percent Mode */
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              {ALLOCATION_PRESETS.map((preset) => {
                const isActive =
                  !settings.allocationAmounts &&
                  settings.allocations.wajib === preset.wajib &&
                  settings.allocations.fleksibel === preset.fleksibel &&
                  settings.allocations.darurat === preset.darurat;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className={cn(
                      'min-h-[50px] py-2 px-1.5 sm:px-3 border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-center flex flex-col items-center justify-center gap-0.5 leading-tight active:translate-y-0.5 active:shadow-none transition-colors cursor-pointer',
                      isActive ? 'bg-[#1A1A1A] text-white' : 'bg-stone-50 text-[#1A1A1A] hover:bg-[#FFE66D]'
                    )}
                  >
                    <span className="block text-[11px] sm:text-xs font-bold tabular-nums whitespace-nowrap">{preset.label}</span>
                    <span
                      className={cn(
                        'block text-[10px] font-medium',
                        isActive ? 'text-stone-300' : 'text-stone-600'
                      )}
                    >
                      {preset.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Visual Proportion Bar */}
          <div className="h-3 w-full border-2 border-[#1A1A1A] bg-stone-100 flex overflow-hidden">
            <div
              className="h-full bg-[#FFE66D] transition-all duration-200"
              style={{ width: `${Math.min(100, Math.max(0, effective.percentages.wajib))}%` }}
            />
            <div
              className="h-full bg-[#4ECDC4] transition-all duration-200"
              style={{ width: `${Math.min(100, Math.max(0, effective.percentages.fleksibel))}%` }}
            />
            <div
              className="h-full bg-[#FF6B6B] transition-all duration-200"
              style={{ width: `${Math.min(100, Math.max(0, effective.percentages.darurat))}%` }}
            />
          </div>

          {/* 3 Bucket Summary / Editable Cards (Single Source of Truth) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {bucketItems.map((b) => {
              const dailyFlex =
                b.key === 'fleksibel' && b.rp > 0 ? Math.floor(b.rp / 30) : 0;
              return (
                <div key={b.key} className="border-2 border-[#1A1A1A] bg-white flex flex-col">
                  <div className={cn('h-2 w-full border-b-2 border-[#1A1A1A]', b.stripeClass)} />
                  <div className="p-3.5 flex-1 flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-display font-bold text-sm text-[#1A1A1A]">{b.label}</h3>
                        <p className="text-[11px] font-medium text-stone-500 leading-snug mt-0.5">{b.desc}</p>
                      </div>
                      {allocationMode === 'calculator' && (
                        <span className="text-xs font-bold text-stone-600 tabular-nums shrink-0">
                          {formatPct(b.pct)}
                        </span>
                      )}
                    </div>

                    {allocationMode === 'percent' && (
                      <div className="relative mt-auto">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="any"
                          aria-label={`Persentase ${b.label}`}
                          value={settings.allocations[b.key]}
                          onChange={(e) => handleAllocationChange(b.key, e.target.value)}
                          className="w-full h-11 bg-stone-50 border-2 border-[#1A1A1A] pl-3 pr-8 font-display font-bold text-base text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-500 select-none">
                          %
                        </span>
                      </div>
                    )}

                    <div className={cn(allocationMode === 'calculator' ? 'mt-auto' : 'text-center')}>
                      <p
                        className={cn(
                          'font-display font-bold text-[#1A1A1A] tabular-nums',
                          allocationMode === 'calculator' ? 'text-base' : 'text-xs'
                        )}
                      >
                        {settings.allowanceAmount > 0 ? formatIDR(b.rp) : 'Rp 0'}
                      </p>
                      {allocationMode === 'calculator' && dailyFlex > 0 && (
                        <p className="text-[11px] font-bold text-[#0F766E] mt-0.5 tabular-nums">
                          ≈ {formatIDR(dailyFlex)}/hari untuk jajan
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPct !== 100 && (
            <div className="flex items-center gap-2 text-xs font-bold text-white bg-[#FF6B6B] border-2 border-[#1A1A1A] px-3.5 py-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {pctDiff > 0
                  ? `Kurang ${formatPct(pctDiff)} lagi agar total pas 100%.`
                  : `Kelebihan ${formatPct(Math.abs(pctDiff))} — kurangi salah satu pos agar total pas 100%.`}
              </span>
            </div>
          )}
        </section>

        {/* Primary Form Actions */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3 pt-1">
          {isDirty && (
            <button
              type="button"
              onClick={handleResetChanges}
              disabled={isSaving}
              className={cn(btnBase, 'w-full sm:w-auto min-h-[48px] px-5 py-3 bg-white text-[#1A1A1A] hover:bg-stone-100')}
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>Batal</span>
            </button>
          )}
          <button
            type="submit"
            disabled={isSaving || totalPct !== 100 || isCalcExceeded}
            className={cn(
              btnBase,
              'w-full sm:w-auto sm:flex-1 min-h-[48px] px-6 py-3 bg-[#1A1A1A] text-white disabled:opacity-50 disabled:cursor-not-allowed'
            )}
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            ) : (
              <Save className="h-4 w-4 shrink-0" />
            )}
            <span>{isSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </button>
        </div>
      </form>

      {/* Account & Data Management */}
      <div className="mt-4 pt-6 border-t-2 border-dashed border-stone-300 space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-0.5 flex-1 bg-[#1A1A1A]/20" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600 bg-[#FDFCF8] border-2 border-[#1A1A1A] px-3 py-1 whitespace-nowrap">
            Akun & Kelola Data
          </span>
          <div className="h-0.5 flex-1 bg-[#1A1A1A]/20" />
        </div>

        {/* Profile Card */}
        <section className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-12 w-12 shrink-0 rounded-full border-2 border-[#1A1A1A] bg-[#FFE66D] overflow-hidden flex items-center justify-center">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt="Foto profil"
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <UserIcon className="h-6 w-6 text-[#1A1A1A]" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-display font-bold text-[#1A1A1A] break-words leading-snug">
                {user?.displayName || 'Sobat Kos'}
              </h2>
              <p className="text-xs font-medium text-stone-500 break-all leading-snug">
                {user?.email} · Masuk via {loginProvider}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => logout()}
            className={cn(btnBase, 'min-h-[44px] px-4 bg-white text-[#1A1A1A] hover:bg-stone-50 w-full sm:w-auto')}
          >
            <LogOut className="h-4 w-4 text-[#DC2626] shrink-0" />
            <span>Keluar</span>
          </button>
        </section>

        {/* Reset Data & Delete Account Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start pt-1">
          {/* Reset All Data Card */}
          <section className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 sm:p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 bg-[#FFE66D] border-2 border-[#1A1A1A] flex items-center justify-center shrink-0">
                <Eraser className="h-4 w-4 text-[#1A1A1A]" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-bold text-sm text-[#1A1A1A] leading-snug">
                  Reset Semua Data
                </h2>
                <p className="text-xs font-medium text-stone-500 mt-0.5 leading-relaxed">
                  Hapus seluruh catatan dan kembalikan nominal ke Rp 0. Akun login tetap aman.
                </p>
              </div>
            </div>

            {/* Clean Count Grid instead of dense text */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 tabular-nums">
              {countItems.map((item) => (
                <div key={item.label} className="bg-stone-50 border border-stone-300 px-2.5 py-2 text-center">
                  <p className="font-display font-bold text-sm text-[#1A1A1A]">{item.value}</p>
                  <p className="text-[10px] font-medium text-stone-500 leading-tight">{item.label}</p>
                </div>
              ))}
              <div className="bg-[#FFE66D]/30 border border-[#1A1A1A] px-2.5 py-2 text-center">
                <p className="font-display font-bold text-sm text-[#1A1A1A]">{dataCounts.total}</p>
                <p className="text-[10px] font-bold text-[#1A1A1A]">Total</p>
              </div>
            </div>

            {!showResetConfirm ? (
              <button
                type="button"
                onClick={() => {
                  setResetError(null);
                  setResetAcknowledged(false);
                  setShowResetConfirm(true);
                }}
                className={cn(btnBase, 'w-full min-h-[44px] bg-[#FFE66D] text-[#1A1A1A]')}
              >
                <Eraser className="h-4 w-4 shrink-0" />
                <span>Reset Data ke Rp 0</span>
              </button>
            ) : (
              <div className="space-y-3 bg-[#FFE66D]/25 border-2 border-[#1A1A1A] p-3.5">
                <p className="text-xs font-bold text-[#1A1A1A] leading-snug">
                  Yakin ingin menghapus semua {dataCounts.total} catatan?
                </p>
                <label className="flex items-start gap-2.5 cursor-pointer text-xs font-medium text-stone-700 leading-snug select-none">
                  <input
                    type="checkbox"
                    checked={resetAcknowledged}
                    onChange={(e) => setResetAcknowledged(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#1A1A1A] shrink-0"
                  />
                  <span>Saya paham semua data akan dihapus permanen dan tidak bisa dikembalikan.</span>
                </label>
                {resetError && <p className="text-xs font-bold text-[#DC2626]">{resetError}</p>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleResetAllData}
                    disabled={!resetAcknowledged || resetLoading}
                    className={cn(
                      btnBase,
                      'flex-1 min-h-[44px] bg-[#1A1A1A] text-white disabled:opacity-45 disabled:cursor-not-allowed'
                    )}
                  >
                    {resetLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    ) : (
                      <Check className="h-4 w-4 shrink-0" />
                    )}
                    <span>{resetLoading ? 'Mereset...' : 'Ya, Reset'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowResetConfirm(false);
                      setResetAcknowledged(false);
                      setResetError(null);
                    }}
                    disabled={resetLoading}
                    className={cn(btnBase, 'min-h-[44px] px-4 bg-white text-[#1A1A1A]')}
                  >
                    <span>Batal</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Delete Account Card */}
          <section className="bg-white border-2 border-[#DC2626] shadow-[3px_3px_0px_#DC2626] p-4 sm:p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 bg-[#FF6B6B] border-2 border-[#1A1A1A] flex items-center justify-center shrink-0">
                <Trash2 className="h-4 w-4 text-white" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-bold text-sm text-[#DC2626] leading-snug">
                  Hapus Akun Permanen
                </h2>
                <p className="text-xs font-medium text-stone-500 mt-0.5 leading-relaxed">
                  Seluruh data dan akun login akan dihapus permanen dari aplikasi.
                </p>
              </div>
            </div>

            {!showDeleteModal ? (
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className={cn(btnBase, 'w-full min-h-[44px] bg-[#FF6B6B] text-white')}
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                <span>Hapus Akun Saya</span>
              </button>
            ) : (
              <form onSubmit={handleDeleteAccount} className="space-y-3 bg-stone-50 border-2 border-[#1A1A1A] p-3.5">
                <p className="text-xs font-medium text-[#1A1A1A] leading-snug">
                  Ketik email <span className="font-bold select-all break-all">{user?.email}</span> untuk konfirmasi:
                </p>
                <input
                  type="text"
                  required
                  value={confirmEmail}
                  onChange={(e) => setConfirmEmail(e.target.value)}
                  placeholder="Ketik email kamu"
                  className="w-full h-11 px-3 bg-white border-2 border-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#FF6B6B] text-xs font-bold"
                />
                {needsPasswordReauth && (
                  <div className="space-y-1">
                    <label htmlFor="delete-confirm-password" className="block text-xs font-bold text-[#1A1A1A]">
                      Kata sandi (verifikasi ulang)
                    </label>
                    <input
                      id="delete-confirm-password"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Masukkan kata sandi kamu"
                      className="w-full h-11 px-3 bg-white border-2 border-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#FF6B6B] text-xs font-bold"
                    />
                  </div>
                )}
                {deleteError && <p className="text-xs font-bold text-[#DC2626]">{deleteError}</p>}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={deleteLoading}
                    className={cn(btnBase, 'flex-1 min-h-[44px] bg-[#FF6B6B] text-white disabled:opacity-60')}
                  >
                    {deleteLoading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
                    <span>
                      {deleteLoading
                        ? 'Memproses...'
                        : needsPasswordReauth
                        ? 'Verifikasi & Hapus'
                        : 'Konfirmasi'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeleteModal(false);
                      setConfirmEmail('');
                      setConfirmPassword('');
                      setNeedsPasswordReauth(false);
                      setDeleteError(null);
                    }}
                    className={cn(btnBase, 'min-h-[44px] px-4 bg-white text-[#1A1A1A]')}
                  >
                    <span>Batal</span>
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>

      <UnsavedChangesDialog
        open={unsavedGuard.isBlocked}
        onStay={unsavedGuard.stay}
        onLeave={unsavedGuard.leave}
        message="Pengaturan yang baru kamu ubah belum disimpan. Kalau pindah ke halaman lain sekarang, perubahan tersebut tidak tersimpan."
      />
    </div>
  );
}
