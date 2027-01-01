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

