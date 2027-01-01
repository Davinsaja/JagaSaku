import { Transaction } from '../types';

const MS_PER_DAY = 86_400_000;

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function differenceInDays(later: Date, earlier: Date): number {
  const utcLater = Date.UTC(later.getFullYear(), later.getMonth(), later.getDate());
  const utcEarlier = Date.UTC(earlier.getFullYear(), earlier.getMonth(), earlier.getDate());
  return Math.round((utcLater - utcEarlier) / MS_PER_DAY);
}

function getClampedCycleStart(year: number, month: number, cycleStartDate: number): Date {
  const safeDay = Number.isFinite(cycleStartDate) ? Math.min(31, Math.max(1, Math.floor(cycleStartDate))) : 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return startOfDay(new Date(year, month, Math.min(safeDay, daysInMonth)));
}

export function getCurrentCycle(cycleStartDate: number) {
  const today = startOfDay(new Date());
  const thisMonthStart = getClampedCycleStart(today.getFullYear(), today.getMonth(), cycleStartDate);

  let currentCycleStart = thisMonthStart;
  if (today < thisMonthStart) {
    // If today is before this month's cycle start date, we're in the cycle that started last month
    currentCycleStart = getClampedCycleStart(today.getFullYear(), today.getMonth() - 1, cycleStartDate);
  }

  const currentCycleEnd = getClampedCycleStart(
    currentCycleStart.getFullYear(),
    currentCycleStart.getMonth() + 1,
    cycleStartDate
  );

  const daysTotal = Math.max(1, differenceInDays(currentCycleEnd, currentCycleStart));
  const daysRemaining = Math.max(0, differenceInDays(currentCycleEnd, today));

  return {
    start: currentCycleStart,
    end: currentCycleEnd,
    daysTotal,
    daysRemaining,
  };
}

export function getPreviousCycle(cycleStartDate: number) {
  const current = getCurrentCycle(cycleStartDate);
  const start = getClampedCycleStart(
    current.start.getFullYear(),
    current.start.getMonth() - 1,
    cycleStartDate
  );
  const end = current.start;
  return {
    start,
    end,
    daysTotal: Math.max(1, differenceInDays(end, start)),
  };
}

export function getTransactionsInCycle(transactions: Transaction[], start: Date, end: Date) {
  const startMs = start.getTime();
  const endMs = end.getTime();
  return transactions.filter((t) => {
    const ms = Date.parse(t.date);
    return !Number.isNaN(ms) && ms >= startMs && ms < endMs;
  });
}

export function isIncomeTransaction(t: Pick<Transaction, 'category'>): boolean {
  return (t.category || '').trim().toLowerCase() === 'pemasukan';
}

export function toSafeAmount(amount: unknown): number {
  const num = Number(amount);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

export interface SurvivalStatus {
  isNeedsSetup: boolean;
  isDeficit: boolean;
  isSurvivalMode: boolean;
  isCriticalSurvival: boolean;
  isConfigWarning: boolean;
  isAlertMode: boolean;
  isThresholdExtreme: boolean;
  isThresholdHigh: boolean;
  badgeLabel: string;
  shortLabel: string;
}

export function evaluateSurvivalStatus(params: {
  allowanceAmount: number;
  totalIncome: number;
  totalSpent: number;
  remaining: number;
  survivalThreshold: number;
}): SurvivalStatus {
  const safeAllowance = toSafeAmount(params.allowanceAmount);
  const safeIncome = toSafeAmount(params.totalIncome);
  const safeSpent = toSafeAmount(params.totalSpent);
  const safeThreshold = toSafeAmount(params.survivalThreshold);
  const remaining = Number.isFinite(params.remaining) ? params.remaining : 0;

  const isNeedsSetup = safeAllowance === 0 && safeIncome === 0 && safeSpent === 0;
  const isDeficit = remaining < 0;
  const isThresholdExtreme = safeAllowance > 0 && safeThreshold >= safeAllowance;
  const isThresholdHigh =
    safeAllowance > 0 && safeThreshold >= safeAllowance * 0.8 && !isThresholdExtreme;

  const isSurvivalMode =
    !isNeedsSetup && !isDeficit && safeThreshold > 0 && remaining <= safeThreshold;
  const isConfigWarning =
    isSurvivalMode && isThresholdExtreme && remaining >= safeAllowance * 0.8;
  const isCriticalSurvival = isSurvivalMode && !isConfigWarning;
  const isAlertMode = isDeficit || isCriticalSurvival;

  let badgeLabel = 'Sisa Saldo';
  let shortLabel = 'Aman';
  if (isNeedsSetup) {
    badgeLabel = 'Kiriman Belum Diatur';
    shortLabel = 'Atur';
  } else if (isDeficit) {
    badgeLabel = 'Saldo Minus';
    shortLabel = 'Minus';
  } else if (isConfigWarning) {
    badgeLabel = 'Cek Ambang';
    shortLabel = 'Cek Ambang';
  } else if (isCriticalSurvival) {
    badgeLabel = 'Mode Survival';
    shortLabel = 'Survival';
  }

  return {
    isNeedsSetup,
    isDeficit,
    isSurvivalMode,
    isCriticalSurvival,
    isConfigWarning,
    isAlertMode,
    isThresholdExtreme,
    isThresholdHigh,
    badgeLabel,
    shortLabel,
  };
}

export function calculateCycleSummary(allowanceAmount: number, transactions: Transaction[], cycleStartDate: number) {
  const cycle = getCurrentCycle(cycleStartDate);
  const currentTxs = getTransactionsInCycle(transactions, cycle.start, cycle.end);
  const safeAllowance = toSafeAmount(allowanceAmount);
  let totalIncome = 0;
  let totalSpent = 0;
  for (let i = 0; i < currentTxs.length; i++) {
    const t = currentTxs[i];
    const amt = toSafeAmount(t.amount);
    if (isIncomeTransaction(t)) {
      totalIncome += amt;
    } else {
      totalSpent += amt;
    }
  }
  const totalAvailable = safeAllowance + totalIncome;
  const remaining = totalAvailable - totalSpent;
  const effectiveDaysRemaining = Math.max(1, cycle.daysRemaining);
  const dailySafeBudget = Math.floor(Math.max(0, remaining) / effectiveDaysRemaining);

  return {
    cycle,
    currentTxs,
    allowanceAmount: safeAllowance,
    totalIncome,
    totalSpent,
    totalAvailable,
    remaining,
    effectiveDaysRemaining,
    dailySafeBudget,
  };
}

export function groupTransactionsByWeek(transactions: Transaction[], cycleStart: Date) {
  const weeks: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const normalizedStart = startOfDay(cycleStart);

  for (let i = 0; i < transactions.length; i++) {
    const t = transactions[i];
    if (isIncomeTransaction(t)) continue;
    const ms = Date.parse(t.date);
    if (Number.isNaN(ms)) continue;
    const daysDiff = differenceInDays(startOfDay(new Date(ms)), normalizedStart);
    const weekNum = Math.floor(daysDiff / 7) + 1;
    if (weeks[weekNum] !== undefined) {
      weeks[weekNum] += toSafeAmount(t.amount);
    }
  }

  return Object.keys(weeks).map((w) => ({
    week: parseInt(w, 10),
    name: `Minggu ${w}`,
    amount: weeks[parseInt(w, 10)] || 0,
  })).filter((w) => w.week <= 4 || w.amount > 0);
}

