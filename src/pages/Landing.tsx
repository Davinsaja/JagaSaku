import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { formatIDR, formatNumberWithDots, parseNumberFromDots, cn } from '../lib/utils';
import { getCurrentCycle } from '../lib/cycleUtils';
import { calculateAllocationsFromAmounts, formatPct } from '../lib/allocationUtils';
import { Wallet, Calendar, AlertTriangle, ArrowLeft, Calculator, Loader2 } from 'lucide-react';

type PresetStyle = 'balanced' | 'hemat' | 'ketat';

const PRESET_ALLOCATIONS: Record<PresetStyle, { label: string; desc: string; values: { wajib: number; fleksibel: number; darurat: number } }> = {
  balanced: {
    label: 'Seimbang (50 / 30 / 20)',
    desc: 'Cocok kalau biaya kos standar dan masih ingin jajan santai.',
    values: { wajib: 50, fleksibel: 30, darurat: 20 },
  },
  hemat: {
    label: 'Anak Kos Hemat (60 / 25 / 15)',
    desc: 'Prioritas bayar kos & makan dulu, sisanya tetap cukup buat harian.',
    values: { wajib: 60, fleksibel: 25, darurat: 15 },
  },
  ketat: {
    label: 'Mode Ketat (70 / 20 / 10)',
    desc: 'Pas kalau biaya kos & makan pokok memakan sebagian besar kiriman.',
    values: { wajib: 70, fleksibel: 20, darurat: 10 },
  },
};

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

  // Step 4: Guided Rupiah allocation OR preset style
  const [wajibRpInput, setWajibRpInput] = useState('');
  const [daruratRpInput, setDaruratRpInput] = useState('');
  const [presetStyle, setPresetStyle] = useState<PresetStyle>('balanced');
  const [isSaving, setIsSaving] = useState(false);

  const parsedAllowancePreview = useMemo(() => parseNumberFromDots(allowance), [allowance]);

  const previewCycle = useMemo(() => {
    const safeDay = Math.min(31, Math.max(1, Math.floor(Number(cycleDate) || 1)));
    const cycle = getCurrentCycle(safeDay);
    const startStr = cycle.start.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    const endStr = cycle.end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    return {
      label: `${startStr} – ${endStr}`,
      daysRemaining: Math.max(1, cycle.daysRemaining),
    };
  }, [cycleDate]);

  const guidedBreakdown = useMemo(() => {
    const wajibNum = parseNumberFromDots(wajibRpInput);
    const daruratNum = parseNumberFromDots(daruratRpInput);
    const hasCustomInput = wajibNum > 0 || daruratNum > 0;
    const calc = calculateAllocationsFromAmounts(parsedAllowancePreview, wajibNum, daruratNum);
    return {
      hasCustomInput,
      wajibNum,
      daruratNum,
      calc,
    };
  }, [parsedAllowancePreview, wajibRpInput, daruratRpInput]);

  const finishSetup = async (skipValues = false) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const parsedAllowance = skipValues ? 0 : parseNumberFromDots(allowance);
      const parsedCycleDate = Math.min(31, Math.max(1, Math.floor(Number(cycleDate) || 1)));
      const parsedSurvival = skipValues ? 0 : parseNumberFromDots(survival);

      let nextAllocations = PRESET_ALLOCATIONS[presetStyle].values;
      let nextAllocationAmounts: { wajib: number; fleksibel: number; darurat: number } | undefined;
      let nextAllocationDetail: { kos: number; util: number; food: number; darurat: number } | undefined;

      if (!skipValues && parsedAllowance > 0 && guidedBreakdown.hasCustomInput && guidedBreakdown.calc.valid) {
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
          allowanceAmount: parsedAllowance > 0 ? parsedAllowance : 0,
          cycleStartDate: parsedCycleDate,
          survivalThreshold: parsedSurvival >= 0 ? parsedSurvival : 0,
          allocations: skipValues ? state.settings.allocations : nextAllocations,
          allocationAmounts: skipValues ? undefined : nextAllocationAmounts,
          allocationDetail: skipValues ? undefined : nextAllocationDetail,
        },
        true
      );
      navigate('/dashboard');
    } finally {
      setIsSaving(false);
    }
  };

  const handleNext = async () => {
    if (step < 4) {
      setStep(step + 1);
      return;
    }
    if (parsedAllowancePreview > 0 && guidedBreakdown.hasCustomInput && !guidedBreakdown.calc.valid) {
      return;
    }
    await finishSetup(false);
  };

  const isStep4Blocked =
    step === 4 && parsedAllowancePreview > 0 && guidedBreakdown.hasCustomInput && !guidedBreakdown.calc.valid;

  return (
    <div className="min-h-dvh bg-[#FDFCF8] flex items-center justify-center p-3 sm:p-6 md:p-8">
      <div className="max-w-4xl w-full bg-white brutal-border brutal-shadow overflow-hidden flex flex-col md:flex-row min-h-[480px] sm:min-h-[520px] animate-pop-in">
        {/* Left Side: Setup Branding Visual Side (only on md+) */}
        <div className="hidden md:flex md:w-1/2 bg-[#FFE66D] border-r-4 border-[#1A1A1A] p-10 flex-col justify-between relative overflow-hidden">
          <div className="relative z-10">
            <div className="inline-block bg-[#1A1A1A] text-white font-display font-bold uppercase text-[10px] tracking-widest px-3 py-1.5 mb-6 brutal-border">
              Setup Awal
            </div>
            <h2 className="text-4xl font-display font-bold text-[#1A1A1A] leading-tight tracking-tight uppercase">
              Atur Dulu,<br />Baru Tenang.
            </h2>
            <p className="text-[#1A1A1A]/85 font-medium text-sm mt-4 leading-relaxed max-w-xs">
              Isi seperlunya saja. Tidak perlu jago hitung persen—cukup pakai angka Rupiah atau pilih gaya hemat yang pas buatmu.
            </p>
          </div>

          <div className="relative z-10 space-y-2">
            <div className="bg-white brutal-border p-4 shadow-[3px_3px_0px_#1A1A1A] max-w-xs space-y-1.5">
              <p className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">Yang kita atur</p>
              <p className={cn('text-xs font-bold', step === 1 ? 'text-[#1A1A1A]' : 'text-stone-500')}>
                1. Kiriman bulanan (opsional)
              </p>
              <p className={cn('text-xs font-bold', step === 2 ? 'text-[#1A1A1A]' : 'text-stone-500')}>
                2. Tanggal kiriman masuk
              </p>
              <p className={cn('text-xs font-bold', step === 3 ? 'text-[#1A1A1A]' : 'text-stone-500')}>
                3. Batas peringatan hemat
              </p>
              <p className={cn('text-xs font-bold', step === 4 ? 'text-[#1A1A1A]' : 'text-stone-500')}>
                4. Pembagian jatah pengeluaran
              </p>
            </div>
          </div>
        </div>

        {/* Right Side: Setup Steps Form */}
        <div className="w-full md:w-1/2 p-6 sm:p-10 flex flex-col justify-center">
          <div className="flex justify-center mb-5 md:hidden">
            <div className="h-14 w-14 bg-[#FFE66D] brutal-border flex items-center justify-center">
              <Wallet className="h-7 w-7 text-[#1A1A1A]" />
            </div>
          </div>

          <h1 className="text-2xl sm:text-3xl font-display font-bold text-center md:text-left text-[#1A1A1A] mb-1.5 tracking-tight">
            Halo Anak Kos!
          </h1>
          <p className="text-center md:text-left text-stone-500 mb-6 text-sm font-medium">
            Langkah {step} dari 4 — semua bisa diubah lagi nanti di Pengaturan.
          </p>

          <div className="space-y-5">
            {step === 1 && (
              <div className="space-y-3 animate-fade-in">
                <label className="block text-xs font-bold text-[#1A1A1A] uppercase tracking-widest">
                  Berapa kiriman rutin bulananmu? (Opsional)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-500 font-bold">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={allowance}
                    onChange={(e) => setAllowance(formatNumberWithDots(e.target.value))}
                    className="w-full bg-white brutal-border py-3.5 pl-12 pr-4 text-xl font-display font-bold tabular-nums focus:outline-none focus:ring-4 focus:ring-[#FFE66D]"
                    placeholder="0"
                  />
                </div>
                <p className="text-xs text-stone-500 font-medium leading-relaxed">
                  Boleh dikosongkan dulu — saldo akan mulai dari Rp 0 supaya tidak membingungkan sampai kamu isi di <strong>Atur Kiriman</strong>.
                </p>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-3 animate-fade-in">
                <label className="block text-xs font-bold text-[#1A1A1A] uppercase tracking-widest flex items-center">
                  <Calendar className="h-4 w-4 mr-2 text-[#1A1A1A]" />
                  Tanggal berapa kiriman biasanya masuk?
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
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
                  className="w-full bg-white brutal-border py-3.5 px-4 text-xl font-display font-bold tabular-nums focus:outline-none focus:ring-4 focus:ring-[#4ECDC4]"
                  placeholder="1"
                />
                <p className="text-xs text-stone-600 font-medium bg-stone-50 border border-stone-300 px-3 py-2">
                  Siklus aktif dihitung: <strong>{previewCycle.label}</strong>
                </p>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3 animate-fade-in">
                <label className="block text-xs font-bold text-[#1A1A1A] uppercase tracking-widest flex items-center">
                  <AlertTriangle className="h-4 w-4 mr-2 text-[#FF6B6B]" />
                  Batas Mode Survival (Opsional)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-500 font-bold">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={survival}
                    onChange={(e) => setSurvival(formatNumberWithDots(e.target.value))}
                    className="w-full bg-white brutal-border py-3.5 pl-12 pr-4 text-xl font-display font-bold tabular-nums focus:outline-none focus:ring-4 focus:ring-[#FF6B6B]"
                    placeholder="0"
                  />
                </div>
                <p className="text-xs text-stone-500 font-medium leading-relaxed">
                  Kartu saldo akan berubah merah jika sisa uang menyentuh angka ini. Kosongkan jika ingin menonaktifkan dulu.
                </p>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-3.5 animate-fade-in">
                <label className="block text-xs font-bold text-[#1A1A1A] uppercase tracking-widest flex items-center">
                  <Calculator className="h-4 w-4 mr-2 text-[#1A1A1A]" />
                  Pembagian Jatah Pengeluaran (Opsional)
                </label>

                {parsedAllowancePreview > 0 ? (
                  <>
                    <p className="text-xs text-stone-600 font-medium leading-relaxed">
                      Dari kiriman <strong className="text-[#1A1A1A] tabular-nums">{formatIDR(parsedAllowancePreview)}</strong>, masukkan perkiraan biaya wajib & daruratmu dalam Rupiah (atau kosongkan untuk pakai standar seimbang 50/30/20):
                    </p>

                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-[#1A1A1A] mb-1">
                          Total Wajib / bulan (Kos, listrik, Wi-Fi, makan pokok)
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 font-bold text-sm">Rp</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={wajibRpInput}
                            onChange={(e) => setWajibRpInput(formatNumberWithDots(e.target.value))}
                            className="w-full bg-white brutal-border py-2.5 pl-10 pr-3 text-base font-display font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FFE66D]"
                            placeholder="0"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label className="block text-[11px] font-bold text-[#1A1A1A]">
                            Uang Jaga-jaga / Darurat per bulan
                          </label>
                          <div className="flex items-center gap-1">
                            {[100000, 200000].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setDaruratRpInput(formatNumberWithDots(preset))}
                                className="min-h-[36px] px-2.5 text-[11px] font-bold border-2 border-[#1A1A1A] bg-stone-50 hover:bg-[#FFE66D] whitespace-nowrap cursor-pointer"
                              >
                                {preset / 1000} rb
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 font-bold text-sm">Rp</span>
                          <input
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
                        <div className="bg-[#4ECDC4]/15 brutal-border p-3 space-y-1">
                          <p className="text-xs font-bold text-[#1A1A1A] tabular-nums">
                            Sisa buat Jajan & Harian: {formatIDR(guidedBreakdown.calc.fleksibelRp)} / bulan
                          </p>
                          <p className="text-[11px] font-semibold text-stone-700 tabular-nums">
                            Sekitar {formatIDR(Math.floor(guidedBreakdown.calc.fleksibelRp / previewCycle.daysRemaining))}/hari · {formatPct(guidedBreakdown.calc.percentages.wajib)} Wajib · {formatPct(guidedBreakdown.calc.percentages.fleksibel)} Fleksibel · {formatPct(guidedBreakdown.calc.percentages.darurat)} Darurat
                          </p>
                        </div>
                      ) : (
                        <div className="bg-[#FF6B6B]/15 border-2 border-[#FF6B6B] p-3 text-xs font-bold text-[#B91C1C]">
                          {guidedBreakdown.calc.error}
                        </div>
                      )
                    ) : (
                      <div className="bg-stone-50 border border-stone-300 p-3 text-[11px] font-medium text-stone-600">
                        Kalau dikosongkan, sistem pakai standar <strong>Seimbang (50% Wajib · 30% Fleksibel · 20% Darurat)</strong> dan bisa dihitung ulang nanti di Pengaturan.
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-stone-600 font-medium leading-relaxed">
                      Karena nominal kiriman belum diisi, pilih dulu gaya pembagian jatah yang paling mendekati kebiasaanmu (nanti bisa dihitung persis pakai Rupiah di Pengaturan):
                    </p>
                    {(Object.keys(PRESET_ALLOCATIONS) as PresetStyle[]).map((key) => {
                      const item = PRESET_ALLOCATIONS[key];
                      const active = presetStyle === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setPresetStyle(key)}
                          className={cn(
                            'w-full text-left p-3 border-2 border-[#1A1A1A] transition-colors',
                            active ? 'bg-[#FFE66D]' : 'bg-white hover:bg-stone-50'
                          )}
                        >
                          <p className="text-xs font-bold text-[#1A1A1A]">{item.label}</p>
                          <p className="text-[11px] text-stone-600 font-medium mt-0.5">{item.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep(step - 1)}
                  disabled={isSaving}
                  className="min-h-[48px] px-4 bg-white text-[#1A1A1A] brutal-border shadow-[2px_2px_0px_#1A1A1A] font-bold text-xs uppercase tracking-wider hover:bg-stone-100 transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                  <span>Kembali</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                disabled={isSaving || isStep4Blocked}
                className="flex-1 min-h-[48px] px-4 py-3 bg-[#1A1A1A] text-white brutal-border shadow-[2px_2px_0px_#1A1A1A] font-bold text-sm uppercase tracking-wider hover:-translate-y-0.5 transition-transform disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
                <span>{isSaving ? 'Menyimpan...' : step < 4 ? 'Lanjut' : 'Masuk ke Beranda'}</span>
              </button>
            </div>

            <div className="text-center">
              <button
                type="button"
                onClick={() => finishSetup(true)}
                disabled={isSaving}
                className="text-xs font-bold text-stone-500 hover:text-[#1A1A1A] underline disabled:opacity-50"
              >
                Lewati dulu, mulai dari Rp 0
              </button>
            </div>
          </div>

          <div className="flex justify-center mt-6 space-x-2">
            {[1, 2, 3, 4].map((s) => (
              <div
                key={s}
                className={`h-2 transition-all border border-[#1A1A1A] ${
                  step === s ? 'w-6 bg-[#1A1A1A]' : 'w-2 bg-white'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
