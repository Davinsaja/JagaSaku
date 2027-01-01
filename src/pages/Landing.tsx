import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { formatIDR, formatNumberWithDots, parseNumberFromDots, cn } from '../lib/utils';
import { getCurrentCycle } from '../lib/cycleUtils';
import {
  calculateAllocationsFromAmounts,
  computePercentagesFromAmounts,
  formatPct,
} from '../lib/allocationUtils';
import {
  Calendar,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Loader2,
  Check,
  AlertCircle,
} from 'lucide-react';

const DEFAULT_ALLOCATIONS = { wajib: 50, fleksibel: 30, darurat: 20 };

const SETUP_STEPS = [
  { id: 1, label: 'Kiriman bulanan (opsional)' },
  { id: 2, label: 'Tanggal kiriman masuk' },
  { id: 3, label: 'Batas Mode Survival' },
  { id: 4, label: 'Isi pos wajib, jajan & darurat' },
] as const;

export function Landing() {
  const navigate = useNavigate();
  const { state, updateSettings } = useStore();
  const [step, setStep] = useState(1);
  const [allowance, setAllowance] = useState(
    state.settings.allowanceAmount > 0 ? formatNumberWithDots(state.settings.allowanceAmount) : ''
  );
  const [cycleDate, setCycleDate] = useState(state.settings.cycleStartDate.toString());
  const [survival, setSurvival] = useState(
    state.settings.survivalThreshold > 0 ? formatNumberWithDots(state.settings.survivalThreshold) : ''
  );

  // Step 4: Manual Rupiah inputs (Wajib/Bayar Kos, Jajan/Harian, Darurat)
  const [wajibRpInput, setWajibRpInput] = useState('');
  const [jajanRpInput, setJajanRpInput] = useState('');
  const [daruratRpInput, setDaruratRpInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const parsedAllowancePreview = useMemo(() => parseNumberFromDots(allowance), [allowance]);
  const parsedSurvivalPreview = useMemo(() => parseNumberFromDots(survival), [survival]);

  const safeCycleDay = useMemo(() => {
    const raw = Math.floor(Number(cycleDate) || 1);
    return Math.min(31, Math.max(1, raw));
  }, [cycleDate]);

  const previewCycle = useMemo(() => {
    const cycle = getCurrentCycle(safeCycleDay);
    const startStr = cycle.start.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    const endStr = cycle.end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    return {
      label: `${startStr} – ${endStr}`,
      daysRemaining: Math.max(1, cycle.daysRemaining),
    };
  }, [safeCycleDay]);

  const survivalExceedsAllowance =
    parsedAllowancePreview > 0 && parsedSurvivalPreview >= parsedAllowancePreview;

  const guidedBreakdown = useMemo(() => {
    const wajibNum = parseNumberFromDots(wajibRpInput);
    const jajanNum = parseNumberFromDots(jajanRpInput);
    const daruratNum = parseNumberFromDots(daruratRpInput);

    if (parsedAllowancePreview > 0) {
      const hasCustomInput = wajibNum > 0 || daruratNum > 0;
      const calc = calculateAllocationsFromAmounts(parsedAllowancePreview, wajibNum, daruratNum);
      return {
        mode: 'from_allowance' as const,
        hasCustomInput,
        wajibNum,
        jajanNum: calc.fleksibelRp,
        daruratNum,
        manualTotal: parsedAllowancePreview,
        calc,
      };
    }

    const manualTotal = wajibNum + jajanNum + daruratNum;
    const hasCustomInput = manualTotal > 0;
    const percentages = hasCustomInput
      ? computePercentagesFromAmounts(manualTotal, wajibNum, jajanNum, daruratNum)
      : DEFAULT_ALLOCATIONS;

    return {
      mode: 'manual_total' as const,
      hasCustomInput,
      wajibNum,
      jajanNum,
      daruratNum,
      manualTotal,
      calc: {
        valid: true,
        wajibRp: wajibNum,
        fleksibelRp: jajanNum,
        daruratRp: daruratNum,
        percentages,
      },
    };
  }, [parsedAllowancePreview, wajibRpInput, jajanRpInput, daruratRpInput]);

  const activePercentages = useMemo(() => {
    if (guidedBreakdown.hasCustomInput && guidedBreakdown.calc.valid) {
      return guidedBreakdown.calc.percentages;
    }
    return DEFAULT_ALLOCATIONS;
  }, [guidedBreakdown]);

  const isStep4Blocked =
    step === 4 && parsedAllowancePreview > 0 && guidedBreakdown.hasCustomInput && !guidedBreakdown.calc.valid;

  const finishSetup = async (skipValues = false) => {
    if (isSaving) return;
    setSaveError(null);
    setIsSaving(true);
    try {
      const parsedAllowance = skipValues ? 0 : parseNumberFromDots(allowance);
      const parsedSurvival = skipValues ? 0 : parseNumberFromDots(survival);

      let finalAllowance = parsedAllowance > 0 ? parsedAllowance : 0;
      let nextAllocations = DEFAULT_ALLOCATIONS;
      let nextAllocationAmounts: { wajib: number; fleksibel: number; darurat: number } | undefined;
      let nextAllocationDetail: { kos: number; util: number; food: number; darurat: number } | undefined;

      if (!skipValues && guidedBreakdown.hasCustomInput && guidedBreakdown.calc.valid) {
        if (guidedBreakdown.mode === 'manual_total' && guidedBreakdown.manualTotal > 0) {
          finalAllowance = guidedBreakdown.manualTotal;
        }
        nextAllocations = guidedBreakdown.calc.percentages;
        nextAllocationAmounts = {
          wajib: guidedBreakdown.calc.wajibRp,
          fleksibel: guidedBreakdown.calc.fleksibelRp,
          darurat: guidedBreakdown.calc.daruratRp,
        };
        nextAllocationDetail = {
          kos: guidedBreakdown.wajibNum,
          util: 0,
          food: 0,
          darurat: guidedBreakdown.daruratNum,
        };
      }

      await updateSettings(
        {
          ...state.settings,
          allowanceAmount: finalAllowance,
          cycleStartDate: safeCycleDay,
          survivalThreshold: parsedSurvival >= 0 ? parsedSurvival : 0,
          allocations: skipValues ? state.settings.allocations : nextAllocations,
          allocationAmounts: skipValues ? undefined : nextAllocationAmounts,
          allocationDetail: skipValues ? undefined : nextAllocationDetail,
        },
        true
      );
      navigate('/dashboard');
    } catch {
      setSaveError('Gagal menyimpan pengaturan awal. Periksa koneksi lalu coba lagi.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 4) {
      setStep(step + 1);
      return;
    }
    if (isStep4Blocked) return;
    await finishSetup(false);
  };

  return (
    <div className="min-h-dvh bg-[#FDFCF8] flex items-center justify-center p-4 sm:p-6 md:p-8">
      <div className="max-w-4xl w-full bg-white brutal-border brutal-shadow overflow-hidden flex flex-col md:flex-row md:min-h-[520px] animate-pop-in">
        {/* Left Side: Minimalist Branding + Static Progress List (md+) */}
        <div className="hidden md:flex md:w-5/12 bg-[#FFE66D] border-r-2 border-[#1A1A1A] p-8 lg:p-10 flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2.5 mb-7">
              <img
                src="/favicon.svg?v=2"
                alt="Logo JagaSaku"
                className="h-10 w-10 brutal-border bg-white shadow-[2px_2px_0px_#1A1A1A]"
              />
              <div>
                <span className="font-display font-bold text-lg tracking-tight text-[#1A1A1A] block leading-none">
                  JagaSaku
                </span>
                <span className="text-[11px] font-bold text-[#1A1A1A]/70 uppercase tracking-wider">
                  Setup Awal
                </span>
              </div>
            </div>

            <h2 className="text-3xl font-display font-bold text-[#1A1A1A] leading-tight tracking-tight text-balance">
              Atur Dulu,<br />Baru Tenang.
            </h2>
            <p className="text-[#1A1A1A]/80 font-medium text-sm mt-3 leading-relaxed">
              Isi pakai nominal Rupiah biasa — tidak perlu hitung persen. Semua tetap bisa diubah kapan saja.
            </p>
          </div>

          <div className="bg-white brutal-border p-4 shadow-[3px_3px_0px_#1A1A1A] space-y-2.5 mt-6">
            <p className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">
              Yang kita atur
            </p>
            <ul className="space-y-2">
              {SETUP_STEPS.map((item) => {
                const isActive = step === item.id;
                const isDone = step > item.id;
                return (
                  <li key={item.id} className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        'h-5 w-5 text-[10px] font-bold border border-[#1A1A1A] flex items-center justify-center shrink-0',
                        isActive
                          ? 'bg-[#1A1A1A] text-white'
                          : isDone
                          ? 'bg-[#4ECDC4] text-[#1A1A1A]'
                          : 'bg-stone-100 text-stone-500'
                      )}
                    >
                      {isDone ? <Check className="h-3 w-3" /> : item.id}
                    </span>
                    <span
                      className={cn(
                        'text-xs',
                        isActive ? 'font-bold text-[#1A1A1A]' : 'font-medium text-stone-500'
                      )}
                    >
                      {item.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Right Side: Clean 1-Step-at-a-Time Form */}
        <div className="w-full md:w-7/12 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
          <div>
            {/* Mobile Compact Brand Row */}
            <div className="flex items-center justify-between mb-5 md:hidden">
              <div className="flex items-center gap-2.5">
                <img
                  src="/favicon.svg?v=2"
                  alt="Logo JagaSaku"
                  className="h-9 w-9 brutal-border bg-white shadow-[2px_2px_0px_#1A1A1A]"
                />
                <span className="font-display font-bold text-base text-[#1A1A1A]">
                  JagaSaku
                </span>
              </div>
              <span className="text-xs font-bold bg-[#FFE66D] border-2 border-[#1A1A1A] px-2.5 py-0.5 tabular-nums">
                {step} / 4
              </span>
            </div>

            {/* Clean Header + Thin Progress Bar */}
            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#1A1A1A] tracking-tight">
                Halo Anak Kos!
              </h1>
              <p className="text-stone-500 mt-1 text-xs sm:text-sm font-medium">
                Langkah {step} dari 4 — semua bisa diubah lagi nanti di Pengaturan.
              </p>
              <div className="mt-3 h-1.5 w-full bg-stone-200 border border-[#1A1A1A] overflow-hidden">
                <div
                  className="h-full bg-[#FFE66D] border-r border-[#1A1A1A] transition-all duration-300"
                  style={{ width: `${(step / 4) * 100}%` }}
                />
              </div>
            </div>

            {saveError && (
              <div
                role="alert"
                className="bg-[#FFE4E6] text-[#991B1B] border-2 border-[#DC2626] p-3 mb-4 flex items-start gap-2 text-xs font-semibold animate-fade-in"
              >
                <AlertCircle className="h-4 w-4 text-[#DC2626] shrink-0 mt-0.5" />
                <span>{saveError}</span>
              </div>
            )}

            <form id="onboarding-step-form" onSubmit={handleFormSubmit}>
              <div key={step} className="animate-step-enter space-y-4">
                {step === 1 && (
                  <div className="space-y-3">
                    <label
                      htmlFor="setup-allowance"
                      className="block text-xs font-bold text-[#1A1A1A] uppercase tracking-wider"
                    >
                      Berapa kiriman rutin bulananmu? (Opsional)
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-500 font-bold">
                        Rp
                      </span>
                      <input
                        id="setup-allowance"
                        type="text"
                        inputMode="numeric"
                        autoFocus
                        value={allowance}
                        onChange={(e) => setAllowance(formatNumberWithDots(e.target.value))}
                        className="w-full bg-white brutal-border py-3.5 pl-12 pr-4 text-xl font-display font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FFE66D]"
                        placeholder="0"
                      />
                    </div>
                    <p className="text-xs text-stone-500 font-medium leading-relaxed">
                      Boleh dikosongkan dulu — nanti di langkah terakhir kamu tetap bisa isi langsung nominal bayar kos, jajan, dan darurat.
                    </p>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-3">
                    <label
                      htmlFor="setup-cycle-date"
                      className="text-xs font-bold text-[#1A1A1A] uppercase tracking-wider flex items-center gap-2"
                    >
                      <Calendar className="h-4 w-4 text-[#1A1A1A] shrink-0" />
                      <span>Tanggal berapa kiriman biasanya masuk?</span>
                    </label>
                    <input
                      id="setup-cycle-date"
                      type="number"
                      min="1"
                      max="31"
                      autoFocus
                      value={cycleDate}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '');
                        if (!digits) {
                          setCycleDate('');
                          return;
                        }
                        const clamped = Math.min(31, Math.max(1, parseInt(digits, 10)));
                        setCycleDate(String(clamped));
                      }}
                      className="w-full bg-white brutal-border py-3.5 px-4 text-xl font-display font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4ECDC4]"
                      placeholder="1"
                    />
                    <div className="bg-[#4ECDC4]/15 brutal-border px-3.5 py-2.5 text-xs text-[#1A1A1A] font-medium flex items-center justify-between gap-2">
                      <span>Siklus aktif sekarang</span>
                      <strong className="tabular-nums">{previewCycle.label}</strong>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-3">
                    <label
                      htmlFor="setup-survival"
                      className="text-xs font-bold text-[#1A1A1A] uppercase tracking-wider flex items-center gap-2"
                    >
                      <AlertTriangle className="h-4 w-4 text-[#DC2626] shrink-0" />
                      <span>Batas Mode Survival (Opsional)</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-500 font-bold">
                        Rp
                      </span>
                      <input
                        id="setup-survival"
                        type="text"
                        inputMode="numeric"
                        autoFocus
                        value={survival}
                        onChange={(e) => setSurvival(formatNumberWithDots(e.target.value))}
                        className={cn(
                          'w-full bg-white brutal-border py-3.5 pl-12 pr-4 text-xl font-display font-bold tabular-nums focus:outline-none focus:ring-2',
                          survivalExceedsAllowance ? 'focus:ring-[#F59E0B] border-[#B45309]' : 'focus:ring-[#FF6B6B]'
                        )}
                        placeholder="0"
                      />
                    </div>
                    {survivalExceedsAllowance ? (
                      <div
                        role="alert"
                        className="bg-[#FEF3C7] border-2 border-[#D97706] p-3 text-xs font-semibold text-[#92400E] leading-relaxed"
                      >
                        Batas ini sama atau lebih besar dari kirimanmu ({formatIDR(parsedAllowancePreview)}), sehingga Mode Survival akan langsung menyala terus sejak awal.
                      </div>
                    ) : (
                      <p className="text-xs text-stone-500 font-medium leading-relaxed">
                        Kartu saldo akan menyala merah jika sisa uang menyentuh angka ini sebagai pengingat hemat. Kosongkan jika belum perlu.
                      </p>
                    )}
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-3.5">
                    <label className="text-xs font-bold text-[#1A1A1A] uppercase tracking-wider flex items-center gap-2">
                      <Calculator className="h-4 w-4 text-[#1A1A1A] shrink-0" />
                      <span>Atur Pengeluaran Bulanan (Opsional)</span>
                    </label>

                    {/* Visual 3-Pos Bar (proportional preview without asking user for %) */}
                    <div className="space-y-1.5">
                      <div className="h-2.5 w-full brutal-border flex overflow-hidden bg-stone-100">
                        <div
                          className="h-full bg-[#FFE66D] border-r border-[#1A1A1A] transition-all duration-300"
                          style={{ width: `${Math.max(0, activePercentages.wajib)}%` }}
                        />
                        <div
                          className="h-full bg-[#4ECDC4] border-r border-[#1A1A1A] transition-all duration-300"
                          style={{ width: `${Math.max(0, activePercentages.fleksibel)}%` }}
                        />
                        <div
                          className="h-full bg-[#FF6B6B] transition-all duration-300"
                          style={{ width: `${Math.max(0, activePercentages.darurat)}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-stone-700 tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 bg-[#FFE66D] border border-[#1A1A1A]" />
                          Wajib {guidedBreakdown.hasCustomInput ? formatIDR(guidedBreakdown.calc.wajibRp) : formatPct(activePercentages.wajib)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 bg-[#4ECDC4] border border-[#1A1A1A]" />
                          Jajan {guidedBreakdown.hasCustomInput && guidedBreakdown.calc.valid ? formatIDR(guidedBreakdown.calc.fleksibelRp) : formatPct(activePercentages.fleksibel)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 bg-[#FF6B6B] border border-[#1A1A1A]" />
                          Darurat {guidedBreakdown.hasCustomInput ? formatIDR(guidedBreakdown.calc.daruratRp) : formatPct(activePercentages.darurat)}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-stone-600 font-medium leading-relaxed">
                      {parsedAllowancePreview > 0 ? (
                        <>
                          Dari kiriman <strong className="text-[#1A1A1A] tabular-nums">{formatIDR(parsedAllowancePreview)}</strong>, isi kira-kira biaya wajib & darurat dalam Rupiah. Sisa jajan dihitung otomatis.
                        </>
                      ) : (
                        <>
                          Tidak perlu hitung persen — langsung tulis rencana Rupiah per pos (atau kosongkan dulu kalau ingin isi nanti):
                        </>
                      )}
                    </p>

                    <div className="space-y-2.5">
                      <div>
                        <label
                          htmlFor="setup-wajib"
                          className="block text-[11px] font-bold text-[#1A1A1A] mb-1"
                        >
                          Wajib / bulan (Bayar kos, listrik, Wi-Fi, makan pokok)
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 font-bold text-sm">
                            Rp
                          </span>
                          <input
                            id="setup-wajib"
                            type="text"
                            inputMode="numeric"
                            value={wajibRpInput}
                            onChange={(e) => setWajibRpInput(formatNumberWithDots(e.target.value))}
                            className="w-full bg-white brutal-border py-2.5 pl-10 pr-3 text-base font-display font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FFE66D]"
                            placeholder="0"
                          />
                        </div>
                      </div>

                      {parsedAllowancePreview <= 0 && (
                        <div>
                          <label
                            htmlFor="setup-jajan"
                            className="block text-[11px] font-bold text-[#1A1A1A] mb-1"
                          >
                            Jajan & Harian / bulan (Kopi, nongkrong, transport, dll)
                          </label>
                          <div className="relative">
                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 font-bold text-sm">
                              Rp
                            </span>
                            <input
                              id="setup-jajan"
                              type="text"
                              inputMode="numeric"
                              value={jajanRpInput}
                              onChange={(e) => setJajanRpInput(formatNumberWithDots(e.target.value))}
                              className="w-full bg-white brutal-border py-2.5 pl-10 pr-3 text-base font-display font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4ECDC4]"
                              placeholder="0"
                            />
                          </div>
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="setup-darurat"
                          className="block text-[11px] font-bold text-[#1A1A1A] mb-1"
                        >
                          Uang Jaga-jaga / Darurat per bulan
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 font-bold text-sm">
                            Rp
                          </span>
                          <input
                            id="setup-darurat"
                            type="text"
                            inputMode="numeric"
                            value={daruratRpInput}
                            onChange={(e) => setDaruratRpInput(formatNumberWithDots(e.target.value))}
                            className="w-full bg-white brutal-border py-2.5 pl-10 pr-3 text-base font-display font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FF6B6B]"
                            placeholder="0"
                          />
                        </div>
                      </div>
                    </div>

                    {guidedBreakdown.hasCustomInput ? (
                      guidedBreakdown.calc.valid ? (
                        <div className="bg-[#4ECDC4]/15 brutal-border p-3 space-y-0.5">
                          <p className="text-xs font-bold text-[#1A1A1A] tabular-nums">
                            {guidedBreakdown.mode === 'manual_total'
                              ? `Total anggaran bulanan: ${formatIDR(guidedBreakdown.manualTotal)}`
                              : `Jatah Jajan & Harian: ${formatIDR(guidedBreakdown.calc.fleksibelRp)} / bulan`}
                          </p>
                          <p className="text-[11px] font-semibold text-stone-700 tabular-nums">
                            Sekitar {formatIDR(Math.floor(guidedBreakdown.calc.fleksibelRp / previewCycle.daysRemaining))}/hari untuk jajan & harian
                          </p>
                        </div>
                      ) : (
                        <div
                          role="alert"
                          className="bg-[#FFE4E6] border-2 border-[#DC2626] p-3 text-xs font-bold text-[#991B1B]"
                        >
                          {guidedBreakdown.calc.error}
                        </div>
                      )
                    ) : (
                      <p className="text-[11px] text-stone-500 font-medium">
                        Boleh dikosongkan dulu — bisa diatur kapan saja di menu Pengaturan.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </form>
          </div>

          {/* Clean Footer Actions */}
          <div className="pt-6 space-y-3">
            <div className="flex items-center gap-2.5">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep(step - 1)}
                  disabled={isSaving}
                  className="min-h-[46px] px-4 bg-white text-[#1A1A1A] brutal-border shadow-[2px_2px_0px_#1A1A1A] font-bold text-xs uppercase tracking-wider hover:bg-stone-100 transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                  <span>Kembali</span>
                </button>
              )}
              <button
                type="submit"
                form="onboarding-step-form"
                disabled={isSaving || isStep4Blocked}
                className="flex-1 min-h-[46px] px-4 py-2.5 bg-[#1A1A1A] text-white brutal-border shadow-[3px_3px_0px_#4ECDC4] font-bold text-sm uppercase tracking-wider hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none transition-all duration-150 disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
                <span>{isSaving ? 'Menyimpan...' : step < 4 ? 'Lanjut' : 'Masuk ke Beranda'}</span>
                {!isSaving && step < 4 && <ArrowRight className="h-4 w-4 shrink-0" />}
              </button>
            </div>

            <div className="text-center">
              <button
                type="button"
                onClick={() => finishSetup(true)}
                disabled={isSaving}
                className="text-xs font-bold text-stone-500 hover:text-[#1A1A1A] underline underline-offset-2 disabled:opacity-50 cursor-pointer"
              >
                Lewati dulu, mulai dari Rp 0
              </button>
            </div>

            <div className="flex justify-center pt-1 gap-2" aria-hidden="true">
              {[1, 2, 3, 4].map((s) => (
                <span
                  key={s}
                  className={cn(
                    'h-2 transition-all border border-[#1A1A1A]',
                    step === s ? 'w-6 bg-[#1A1A1A]' : step > s ? 'w-2 bg-[#4ECDC4]' : 'w-2 bg-white'
                  )}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
