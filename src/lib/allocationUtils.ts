import { AppSettings } from '../types';

export interface AllocationBreakdown {
  valid: boolean;
  error?: string;
  wajibRp: number;
  fleksibelRp: number;
  daruratRp: number;
  percentages: {
    wajib: number;
    fleksibel: number;
    darurat: number;
  };
}

export interface EffectiveAllocations {
  amounts: {
    wajib: number;
    fleksibel: number;
    darurat: number;
  };
  percentages: {
    wajib: number;
    fleksibel: number;
    darurat: number;
  };
  isExactRupiah: boolean;
}

/**
 * Formats percentage with clean Indonesian decimal separator (e.g. 20.5 -> "20,5%", 72 -> "72%").
 */
export function formatPct(pct: number): string {
  const safe = Math.round((Number(pct) || 0) * 10) / 10;
  if (Number.isInteger(safe)) {
    return `${safe}%`;
  }
  return `${safe.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

/**
 * Converts exact Rupiah amounts against total allowance into 0.1%-precision percentages
 * that ALWAYS sum to exactly 100.0%.
 */
export function computePercentagesFromAmounts(
  allowanceAmount: number,
  wajibRp: number,
  fleksibelRp: number,
  daruratRp: number
): { wajib: number; fleksibel: number; darurat: number } {
  const safeAllowance = Math.max(0, Math.floor(Number(allowanceAmount) || 0));
  if (safeAllowance <= 0) {
    return { wajib: 50, fleksibel: 30, darurat: 20 };
  }

  // Largest-remainder in tenths of a percent (total = 1000 tenths = 100.0%)
  const rawTenths = [
    (Math.max(0, wajibRp) / safeAllowance) * 1000,
    (Math.max(0, fleksibelRp) / safeAllowance) * 1000,
    (Math.max(0, daruratRp) / safeAllowance) * 1000,
  ];
  const floored = rawTenths.map((v) => Math.floor(v));
  const remainder = 1000 - (floored[0] + floored[1] + floored[2]);
  const rankedIndices = [0, 1, 2].sort(
    (a, b) => (rawTenths[b] - floored[b]) - (rawTenths[a] - floored[a])
  );
  for (let i = 0; i < remainder; i++) {
    floored[rankedIndices[i]] += 1;
  }

  return {
    wajib: floored[0] / 10,
    fleksibel: floored[1] / 10,
    darurat: floored[2] / 10,
  };
}

/**
 * Converts concrete monthly Rupiah amounts (Wajib & Darurat) against total monthly allowance.
 * Keeps Rupiah amounts 100% exact and computes 0.1%-precision percentages summing to 100%.
 */
export function calculateAllocationsFromAmounts(
  allowanceAmount: number,
  wajibRp: number,
  daruratRp: number
): AllocationBreakdown {
  const safeAllowance = Math.max(0, Math.floor(Number(allowanceAmount) || 0));
  const safeWajib = Math.max(0, Math.floor(Number(wajibRp) || 0));
  const safeDarurat = Math.max(0, Math.floor(Number(daruratRp) || 0));

  if (safeAllowance <= 0) {
    return {
      valid: false,
      error: 'Isi dulu nominal Uang Bulanan di atas agar sistem bisa menghitung pembagiannya.',
      wajibRp: safeWajib,
      fleksibelRp: 0,
      daruratRp: safeDarurat,
      percentages: { wajib: 50, fleksibel: 30, darurat: 20 },
    };
  }

  const totalCommitted = safeWajib + safeDarurat;
  if (totalCommitted > safeAllowance) {
    const excess = totalCommitted - safeAllowance;
    return {
      valid: false,
      error: `Total Wajib + Darurat melebihi uang bulanan sebesar Rp ${excess.toLocaleString('id-ID')}. Kurangi salah satu atau tambah nominal uang bulanan.`,
      wajibRp: safeWajib,
      fleksibelRp: 0,
      daruratRp: safeDarurat,
      percentages: { wajib: 50, fleksibel: 30, darurat: 20 },
    };
  }

  const flexRp = safeAllowance - totalCommitted;
  const percentages = computePercentagesFromAmounts(safeAllowance, safeWajib, flexRp, safeDarurat);

  return {
    valid: true,
    wajibRp: safeWajib,
    fleksibelRp: flexRp,
    daruratRp: safeDarurat,
    percentages,
  };
}

/**
 * Single source of truth for bucket Rupiah caps and display percentages across Settings, Dashboard, and Savings.
 * Guarantees exact Rupiah fidelity when allocationAmounts are saved, avoiding rounding drift.
 */
export function getEffectiveAllocations(settings: AppSettings): EffectiveAllocations {
  const allowance = Math.max(0, Math.floor(Number(settings.allowanceAmount) || 0));
  const savedAmounts = settings.allocationAmounts;

  if (
    allowance > 0 &&
    savedAmounts &&
    Number.isFinite(savedAmounts.wajib) &&
    Number.isFinite(savedAmounts.fleksibel) &&
    Number.isFinite(savedAmounts.darurat)
  ) {
    const w = Math.max(0, Math.round(savedAmounts.wajib));
    const f = Math.max(0, Math.round(savedAmounts.fleksibel));
    const d = Math.max(0, Math.round(savedAmounts.darurat));
    if (w + f + d === allowance) {
      return {
        amounts: { wajib: w, fleksibel: f, darurat: d },
        percentages: computePercentagesFromAmounts(allowance, w, f, d),
        isExactRupiah: true,
      };
    }
  }

  const pW = Math.max(0, Number(settings.allocations.wajib) || 0);
  const pF = Math.max(0, Number(settings.allocations.fleksibel) || 0);
  const pD = Math.max(0, Number(settings.allocations.darurat) || 0);
  const totalPct = Math.round((pW + pF + pD) * 10) / 10;

  if (allowance <= 0) {
    return {
      amounts: { wajib: 0, fleksibel: 0, darurat: 0 },
      percentages: { wajib: pW, fleksibel: pF, darurat: pD },
      isExactRupiah: false,
    };
  }

  if (totalPct === 100) {
    const w = Math.round((allowance * pW) / 100);
    const d = Math.round((allowance * pD) / 100);
    const f = Math.max(0, allowance - w - d);
    return {
      amounts: { wajib: w, fleksibel: f, darurat: d },
      percentages: { wajib: pW, fleksibel: pF, darurat: pD },
      isExactRupiah: false,
    };
  }

  return {
    amounts: {
      wajib: Math.round((allowance * pW) / 100),
      fleksibel: Math.round((allowance * pF) / 100),
      darurat: Math.round((allowance * pD) / 100),
    },
    percentages: { wajib: pW, fleksibel: pF, darurat: pD },
    isExactRupiah: false,
  };
}
