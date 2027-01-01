import { Bill } from '../types';

export type BillStatus = 'paid' | 'overdue' | 'today' | 'soon' | 'upcoming';

export interface BillDueInfo {
  isPaidThisMonth: boolean;
  status: BillStatus;
  daysDiff: number; // < 0 overdue, 0 today, > 0 days until next occurrence
  effectiveDay: number;
  cycleKey: string; // YYYY-MM for monthly, YYYY-MM-DD for 30-day cycle
  is30DayCycle: boolean;
  nextDateLabel: string; // e.g., "1 Jan"
  statusLabel: string; // e.g., "Besok", "Hari ini", "Terlambat 2 hari", "12 hari lagi", "Lunas"
  isUrgent: boolean; // unpaid & overdue / today / <= 3 days
}

export function getLocalMonthKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(dateStr?: string): Date | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function addLocalDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function diffDaysLocal(target: Date, base: Date): number {
  return Math.round((startOfLocalDay(target).getTime() - startOfLocalDay(base).getTime()) / (1000 * 60 * 60 * 24));
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

function getMonthDateClamped(year: number, monthIndex: number, rawDay: number): Date {
  const safeDay = Math.min(31, Math.max(1, Math.floor(rawDay || 1)));
  return new Date(year, monthIndex, Math.min(safeDay, getDaysInMonth(year, monthIndex)));
}

/**
 * Resolves due status for a 30-day cycle bill (`billingCycle === 'every30days'`).
 */
function get30DayBillDueInfo(bill: Bill, now: Date): BillDueInfo {
  const todayStart = startOfLocalDay(now);
  const parsedAnchor = parseLocalDateKey(bill.anchorDate);
  let cycleDue = parsedAnchor
    ? startOfLocalDay(parsedAnchor)
    : getMonthDateClamped(now.getFullYear(), now.getMonth(), bill.dueDate);

  // Advance forward in 30-day steps when an older unpaid cycle is well past (> 7 days)
  while (diffDaysLocal(cycleDue, todayStart) < -7) {
    cycleDue = addLocalDays(cycleDue, 30);
  }

  let currentCycleKey = toLocalDateKey(cycleDue);
  let isPaidCycle = Boolean(bill.isPaid && bill.lastPaidMonth === currentCycleKey);
  const nextCycleDue = addLocalDays(cycleDue, 30);
  const daysUntilNext = diffDaysLocal(nextCycleDue, todayStart);

  // Once a paid 30-day cycle ends and the next cycle is <= 7 days away, surface the upcoming cycle
  if (isPaidCycle && daysUntilNext <= 7) {
    cycleDue = nextCycleDue;
    currentCycleKey = toLocalDateKey(cycleDue);
    isPaidCycle = Boolean(bill.isPaid && bill.lastPaidMonth === currentCycleKey);
  }

  const daysFromCycle = diffDaysLocal(cycleDue, todayStart);

  if (isPaidCycle) {
    const nextDue = addLocalDays(cycleDue, 30);
    return {
      isPaidThisMonth: true,
      status: 'paid',
      daysDiff: diffDaysLocal(nextDue, todayStart),
      effectiveDay: cycleDue.getDate(),
      cycleKey: currentCycleKey,
      is30DayCycle: true,
      nextDateLabel: formatShortDate(nextDue),
      statusLabel: 'Lunas · siklus 30 hari',
      isUrgent: false,
    };
  }

  if (daysFromCycle === 0) {
    return {
      isPaidThisMonth: false,
      status: 'today',
      daysDiff: 0,
      effectiveDay: cycleDue.getDate(),
      cycleKey: currentCycleKey,
      is30DayCycle: true,
      nextDateLabel: formatShortDate(cycleDue),
      statusLabel: 'Hari ini',
      isUrgent: true,
    };
  }

  if (daysFromCycle > 0) {
    return {
      isPaidThisMonth: false,
      status: daysFromCycle <= 3 ? 'soon' : 'upcoming',
      daysDiff: daysFromCycle,
      effectiveDay: cycleDue.getDate(),
      cycleKey: currentCycleKey,
      is30DayCycle: true,
      nextDateLabel: formatShortDate(cycleDue),
      statusLabel: daysFromCycle === 1 ? 'Besok' : `${daysFromCycle} hari lagi`,
      isUrgent: daysFromCycle <= 3,
    };
  }

  return {
    isPaidThisMonth: false,
    status: 'overdue',
    daysDiff: daysFromCycle,
    effectiveDay: cycleDue.getDate(),
    cycleKey: currentCycleKey,
    is30DayCycle: true,
    nextDateLabel: formatShortDate(cycleDue),
    statusLabel: `Terlambat ${Math.abs(daysFromCycle)} hari`,
    isUrgent: true,
  };
}

/**
 * Computes smart real-time due status for recurring bills (fixed day of month OR every 30 days).
 */
export function getBillDueInfo(bill: Bill, now: Date = new Date()): BillDueInfo {
  if (bill.billingCycle === 'every30days') {
    return get30DayBillDueInfo(bill, now);
  }

  const monthKey = getLocalMonthKey(now);
  const isPaidThisMonth = Boolean(bill.isPaid && bill.lastPaidMonth === monthKey);

  const todayStart = startOfLocalDay(now);
  const thisMonthDate = getMonthDateClamped(now.getFullYear(), now.getMonth(), bill.dueDate);
  const nextMonthYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
  const nextMonthIndex = (now.getMonth() + 1) % 12;
  const nextMonthDate = getMonthDateClamped(nextMonthYear, nextMonthIndex, bill.dueDate);

  const daysFromThis = diffDaysLocal(thisMonthDate, todayStart);
  const daysFromNext = diffDaysLocal(nextMonthDate, todayStart);

  if (isPaidThisMonth) {
    return {
      isPaidThisMonth: true,
      status: 'paid',
      daysDiff: daysFromNext,
      effectiveDay: thisMonthDate.getDate(),
      cycleKey: monthKey,
      is30DayCycle: false,
      nextDateLabel: formatShortDate(nextMonthDate),
      statusLabel: 'Lunas bulan ini',
      isUrgent: false,
    };
  }

  if (daysFromThis === 0) {
    return {
      isPaidThisMonth: false,
      status: 'today',
      daysDiff: 0,
      effectiveDay: thisMonthDate.getDate(),
      cycleKey: monthKey,
      is30DayCycle: false,
      nextDateLabel: formatShortDate(thisMonthDate),
      statusLabel: 'Hari ini',
      isUrgent: true,
    };
  }

  if (daysFromThis > 0) {
    return {
      isPaidThisMonth: false,
      status: daysFromThis <= 3 ? 'soon' : 'upcoming',
      daysDiff: daysFromThis,
      effectiveDay: thisMonthDate.getDate(),
      cycleKey: monthKey,
      is30DayCycle: false,
      nextDateLabel: formatShortDate(thisMonthDate),
      statusLabel: daysFromThis === 1 ? 'Besok' : `${daysFromThis} hari lagi`,
      isUrgent: daysFromThis <= 3,
    };
  }

  if (daysFromThis >= -7 && daysFromNext > 7) {
    return {
      isPaidThisMonth: false,
      status: 'overdue',
      daysDiff: daysFromThis,
      effectiveDay: thisMonthDate.getDate(),
      cycleKey: monthKey,
      is30DayCycle: false,
      nextDateLabel: formatShortDate(thisMonthDate),
      statusLabel: `Terlambat ${Math.abs(daysFromThis)} hari`,
      isUrgent: true,
    };
  }

  return {
    isPaidThisMonth: false,
    status: daysFromNext <= 3 ? 'soon' : 'upcoming',
    daysDiff: daysFromNext,
    effectiveDay: nextMonthDate.getDate(),
    cycleKey: monthKey,
    is30DayCycle: false,
    nextDateLabel: formatShortDate(nextMonthDate),
    statusLabel: daysFromNext === 1 ? 'Besok' : `${daysFromNext} hari lagi`,
    isUrgent: daysFromNext <= 3,
  };
}

export function getUrgentBills(bills: Bill[], now: Date = new Date()): { bill: Bill; info: BillDueInfo }[] {
  return bills
    .map((bill) => ({ bill, info: getBillDueInfo(bill, now) }))
    .filter((item) => item.info.isUrgent)
    .sort((a, b) => a.info.daysDiff - b.info.daysDiff);
}

export function getUnpaidBills(bills: Bill[], now: Date = new Date()): { bill: Bill; info: BillDueInfo }[] {
  return bills
    .map((bill) => ({ bill, info: getBillDueInfo(bill, now) }))
    .filter((item) => !item.info.isPaidThisMonth)
    .sort((a, b) => a.info.daysDiff - b.info.daysDiff);
}

/**
 * Checks whether a bill falls due on a specific calendar date (YYYY-MM-DD).
 */
export function isBillDueOnDate(bill: Bill, dateStr: string): boolean {
  const cellDate = parseLocalDateKey(dateStr);
  if (!cellDate) return false;

  if (bill.billingCycle === 'every30days' && bill.anchorDate) {
    const anchor = parseLocalDateKey(bill.anchorDate);
    if (!anchor) return false;
    const diff = diffDaysLocal(cellDate, anchor);
    return diff >= 0 && diff % 30 === 0;
  }

  const clamped = getMonthDateClamped(cellDate.getFullYear(), cellDate.getMonth(), bill.dueDate);
  return clamped.getDate() === cellDate.getDate();
}

/**
 * Formats the next calendar occurrence for a monthly due day (1-31)
 * or a 30-day cycle anchor date.
 */
export function getNextDueDatePreview(rawDay: number, now: Date = new Date()): { dateLabel: string; daysLabel: string } {
  const todayStart = startOfLocalDay(now);
  const thisMonthDate = getMonthDateClamped(now.getFullYear(), now.getMonth(), rawDay);

  let target = thisMonthDate;
  if (thisMonthDate.getTime() < todayStart.getTime()) {
    const nextMonthYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    const nextMonthIndex = (now.getMonth() + 1) % 12;
    target = getMonthDateClamped(nextMonthYear, nextMonthIndex, rawDay);
  }

  const diffDays = diffDaysLocal(target, todayStart);
  const dateLabel = formatShortDate(target);
  const daysLabel = diffDays === 0 ? 'hari ini' : diffDays === 1 ? 'besok' : `${diffDays} hari lagi`;
  return { dateLabel, daysLabel };
}

export function getDatePreviewFromDateKey(dateStr: string, now: Date = new Date()): { dateLabel: string; daysLabel: string } {
  const parsed = parseLocalDateKey(dateStr);
  if (!parsed) return { dateLabel: '-', daysLabel: '-' };
  const diffDays = diffDaysLocal(parsed, startOfLocalDay(now));
  const dateLabel = formatShortDate(parsed);
  const daysLabel =
    diffDays === 0
      ? 'hari ini'
      : diffDays === 1
      ? 'besok'
      : diffDays > 1
      ? `${diffDays} hari lagi`
      : `${Math.abs(diffDays)} hari lalu`;
  return { dateLabel, daysLabel };
}
