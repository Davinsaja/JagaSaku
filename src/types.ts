export type ExpenseCategory = 'wajib' | 'fleksibel' | 'darurat' | 'pemasukan';

export interface Transaction {
  id: string;
  amount: number;
  description: string;
  category: ExpenseCategory;
  tag?: string;
  date: string; // ISO date string
}

export type BillCycleType = 'monthly' | 'every30days';

export interface Bill {
  id: string;
  name: string;
  amount: number;
  dueDate: number; // Day of the month (1-31)
  billingCycle?: BillCycleType; // 'monthly' (tanggal tetap) | 'every30days' (tiap 30 hari)
  anchorDate?: string; // YYYY-MM-DD reference due date for 30-day cycle
  isPaid: boolean;
  lastPaidMonth?: string; // YYYY-MM for monthly, YYYY-MM-DD cycle key for every30days
}

export interface SplitMember {
  id: string;
  name: string;
  hasPaid: boolean;
}

export interface SplitSession {
  id: string;
  title: string;
  totalAmount: number;
  date: string; // ISO date
  members: SplitMember[];
}

export interface AppSettings {
  allowanceAmount: number;
  cycleStartDate: number; // Day of the month
  survivalThreshold: number; // Amount below which survival mode activates
  allocations: {
    wajib: number; // percentage (0-100)
    fleksibel: number; // percentage (0-100)
    darurat: number; // percentage (0-100)
  };
  allocationAmounts?: {
    wajib: number;
    fleksibel: number;
    darurat: number;
  };
  allocationDetail?: {
    kos: number;
    util: number;
    food: number;
    darurat: number;
  };
}

export interface SavingsTarget {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  dueDate?: string; // YYYY-MM-DD
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  type: 'reminder' | 'target' | 'info';
  amount?: number;
}

export interface AppState {
  settings: AppSettings;
  transactions: Transaction[];
  bills: Bill[];
  splitSessions: SplitSession[];
  savingsTargets: SavingsTarget[];
  calendarEvents: CalendarEvent[];
  isConfigured: boolean;
  current_balance?: number;
}
