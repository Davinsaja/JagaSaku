import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatIDR(amount: number) {
  const safeAmount = Number.isFinite(amount) && Math.abs(amount) > 0 ? amount : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safeAmount);
}

export function formatNumberWithDots(val: string | number): string {
  if (val === undefined || val === null || val === '') return '';
  const clean = String(val).replace(/\D/g, '');
  if (!clean) return '';
  const parsed = Number(clean);
  if (!Number.isFinite(parsed)) return '';
  return new Intl.NumberFormat('id-ID').format(parsed);
}

export function parseNumberFromDots(val: string): number {
  if (!val) return 0;
  // Remove currency prefix, dots, whitespaces, and any other non-digit characters
  const clean = String(val).replace(/Rp/gi, '').replace(/\./g, '').replace(/\s/g, '').replace(/\D/g, '');
  if (!clean) return 0;
  const parsed = Number(clean);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(parsed, Number.MAX_SAFE_INTEGER);
}

export function formatTxTime(dateValue: string): string {
  if (!dateValue || !dateValue.includes('T')) return '';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatTxDateShort(dateValue: string, includeYear = false): string {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
  });
}

export function toLocalDateInputValue(d: Date = new Date()): string {
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const y = safe.getFullYear();
  const m = String(safe.getMonth() + 1).padStart(2, '0');
  const day = String(safe.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function toLocalTimeInputValue(d: Date = new Date()): string {
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const hh = String(safe.getHours()).padStart(2, '0');
  const mm = String(safe.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function combineLocalDateAndTimeToISO(dateStr: string, timeStr: string): string {
  const fallback = new Date();
  const parts = (dateStr || '').split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return fallback.toISOString();
  }
  const [year, month, day] = parts;
  const timeParts = (timeStr || '').split(':').map((n) => parseInt(n, 10));
  const hour = Number.isFinite(timeParts[0]) ? Math.min(23, Math.max(0, timeParts[0])) : fallback.getHours();
  const minute = Number.isFinite(timeParts[1]) ? Math.min(59, Math.max(0, timeParts[1])) : fallback.getMinutes();
  const combined = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (Number.isNaN(combined.getTime())) {
    return fallback.toISOString();
  }
  return combined.toISOString();
}
