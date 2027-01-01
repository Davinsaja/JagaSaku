import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, AppSettings, Transaction, Bill, SplitSession, SavingsTarget, CalendarEvent } from './types';
import { auth, db, googleProvider, ensureWindowOpen, OperationType, handleFirestoreError } from './lib/firebase';
import {
  onAuthStateChanged,
  User,
  signOut,
  deleteUser,
  reauthenticateWithPopup,
  reauthenticateWithCredential,
  EmailAuthProvider,
  getIdTokenResult,
} from 'firebase/auth';
import {
  doc,
  setDoc,
  deleteDoc,
  updateDoc,
  collection,
  onSnapshot,
  query,
  where,
  limit,
  writeBatch
} from 'firebase/firestore';
import { calculateCycleSummary, toSafeAmount } from './lib/cycleUtils';

const defaultSettings: AppSettings = {
  allowanceAmount: 0,
  cycleStartDate: 1,
  survivalThreshold: 0,
  allocations: {
    wajib: 50,
    fleksibel: 30,
    darurat: 20,
  },
};

const defaultState: AppState = {
  settings: defaultSettings,
  transactions: [],
  bills: [],
  splitSessions: [],
  savingsTargets: [],
  calendarEvents: [],
  isConfigured: false,
};

interface StoreContextType {
  state: AppState;
  user: User | null;
  authLoading: boolean;
  isDeletingAccount: boolean;
  updateSettings: (settings: AppSettings, markAsConfigured?: boolean) => Promise<void>;
  addTransaction: (tx: Transaction) => Promise<void>;
  removeTransaction: (id: string) => Promise<void>;
  addBill: (bill: Bill) => Promise<void>;
  toggleBillPaid: (id: string, monthKey: string) => Promise<void>;
  removeBill: (id: string) => Promise<void>;
  addSplitSession: (session: SplitSession) => Promise<void>;
  toggleSplitMemberPaid: (sessionId: string, memberId: string) => Promise<void>;
  removeSplitSession: (id: string) => Promise<void>;
  addSplitMember: (sessionId: string, member: { id: string; name: string; hasPaid: boolean }) => Promise<void>;
  removeSplitMember: (sessionId: string, memberId: string) => Promise<void>;
  markConfigured: () => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: (options?: { password?: string }) => Promise<void>;
  resetAllData: () => Promise<void>;
  simulateLogin: () => void;
  addSavingsTarget: (target: SavingsTarget) => Promise<void>;
  updateSavingsTarget: (target: SavingsTarget) => Promise<void>;
  removeSavingsTarget: (id: string) => Promise<void>;
  addCalendarEvent: (event: CalendarEvent) => Promise<void>;
  updateCalendarEvent: (event: CalendarEvent) => Promise<void>;
  removeCalendarEvent: (id: string) => Promise<void>;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

const dummyTransactions: Transaction[] = [
  { id: 't1', amount: 15000, description: 'Nasi Goreng Malam', category: 'fleksibel', tag: 'makan', date: new Date().toISOString() },
  { id: 't2', amount: 100000, description: 'Bayar Token Listrik Kamar', category: 'wajib', tag: 'kos', date: new Date(Date.now() - 86400000).toISOString() },
  { id: 't3', amount: 52000, description: 'Kuota Internet XL 10GB', category: 'wajib', tag: 'pulsa & internet', date: new Date(Date.now() - 172800000).toISOString() },
  { id: 't4', amount: 18000, description: 'Gojek ke Kampus', category: 'fleksibel', tag: 'transportasi', date: new Date(Date.now() - 259200000).toISOString() },
  { id: 't5', amount: 75000, description: 'Top Up Steam Wallet', category: 'fleksibel', tag: 'top up game', date: new Date(Date.now() - 345600000).toISOString() },
  { id: 't6', amount: 35000, description: 'Belanja Bulanan Alfamart', category: 'wajib', tag: 'belanja', date: new Date(Date.now() - 432000000).toISOString() },
];

const dummyBills: Bill[] = [
  { id: 'b1', name: 'Sewa Kamar Kos', amount: 900000, dueDate: 5, isPaid: false },
  { id: 'b2', name: 'Wifi Penguat Sinyal', amount: 50000, dueDate: 10, isPaid: true, lastPaidMonth: new Date().toISOString().substring(0, 7) }
];

const dummySplits: SplitSession[] = [
  {
    id: 's1',
    title: 'Makan Bareng Hokben',
    totalAmount: 120000,
    date: new Date(Date.now() - 172800000).toISOString(),
    members: [
      { id: 'm1', name: 'Kamu (Demo)', hasPaid: true },
      { id: 'm2', name: 'Budi Santoso', hasPaid: true },
      { id: 'm3', name: 'Adi Wijaya', hasPaid: false },
      { id: 'm4', name: 'Cici Fitri', hasPaid: true }
    ]
  }
];

const dummySavingsTargets: SavingsTarget[] = [
  { id: 'st1', title: 'DP Motor Matic', targetAmount: 4000000, currentAmount: 1200000, dueDate: '2026-10-15' },
  { id: 'st2', title: 'Belanja Buku Kuliah', targetAmount: 600000, currentAmount: 450000, dueDate: '2026-06-30' },
  { id: 'st3', title: 'Beli Laptop Baru', targetAmount: 8500000, currentAmount: 2500000, dueDate: '2026-12-15' }
];

const dummyCalendarEvents: CalendarEvent[] = [
  { id: 'ce1', title: 'Bayar Wifi Penguat Sinyal', date: '2026-06-10', type: 'reminder', amount: 50000 },
  { id: 'ce2', title: 'Tabungan Motor Bulanan', date: '2026-06-15', type: 'target', amount: 200000 },
  { id: 'ce3', title: 'Tugas Kerja Kelompok', date: '2026-06-25', type: 'info' }
];

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [state, setState] = useState<AppState>(defaultState);

  const stateRef = useRef(state);
  stateRef.current = state;
  const userRef = useRef(user);
  userRef.current = user;
  const isDeletingRef = useRef(false);
  const unsubsRef = useRef({
    tx: () => {},
    bills: () => {},
    splits: () => {},
    savings: () => {},
    calendar: () => {},
    userDoc: () => {},
  });

  const unsubscribeAllDataListeners = useCallback(() => {
    unsubsRef.current.tx();
    unsubsRef.current.bills();
    unsubsRef.current.splits();
    unsubsRef.current.savings();
    unsubsRef.current.calendar();
    unsubsRef.current.userDoc();
    unsubsRef.current = {
      tx: () => {},
      bills: () => {},
      splits: () => {},
      savings: () => {},
      calendar: () => {},
      userDoc: () => {},
    };
  }, []);

  const saveDemoState = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const newState = updater(prev);
      localStorage.setItem('jagasaku_demo_state', JSON.stringify(newState));
      return newState;
    });
  }, []);

  const computeBalance = (settings: AppSettings, transactions: Transaction[]) =>
    calculateCycleSummary(settings.allowanceAmount, transactions, settings.cycleStartDate).remaining;

  const normalizeTx = (id: string, d: any): Transaction => ({
    id: String(id || `tx_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
    amount: toSafeAmount(d.amount),
    description: typeof d.description === 'string' ? d.description.trim().slice(0, 200) : '',
    category: (['wajib', 'fleksibel', 'darurat', 'pemasukan'].includes(
      typeof d.category === 'string' ? d.category.trim().toLowerCase() : ''
    )
      ? d.category.trim().toLowerCase()
      : 'fleksibel') as Transaction['category'],
    tag: typeof d.tag === 'string' ? d.tag.trim().slice(0, 60) : '',
    date: typeof d.date === 'string' && d.date.trim() ? d.date.trim().slice(0, 40) : new Date().toISOString(),
  });

  const simulateLogin = () => {
    localStorage.setItem('jagasaku_demo_mode', 'true');
    const storedState = localStorage.getItem('jagasaku_demo_state');
    if (storedState) {
      try {
        const parsed = JSON.parse(storedState);
        const safeSettings: AppSettings = {
          ...defaultSettings,
          ...(parsed.settings || {}),
          allowanceAmount: toSafeAmount(parsed.settings?.allowanceAmount ?? defaultSettings.allowanceAmount),
          allocations: parsed.settings?.allocations ?? defaultSettings.allocations,
        };
        const safeTxs: Transaction[] = (parsed.transactions || []).map((t: any) => normalizeTx(t.id, t));
        setState({
          ...defaultState,
          ...parsed,
          settings: safeSettings,
          transactions: safeTxs,
          current_balance: computeBalance(safeSettings, safeTxs),
        });
      } catch (e) {
        setState({
          ...defaultState,
          transactions: dummyTransactions,
          bills: dummyBills,
          splitSessions: dummySplits,
          savingsTargets: dummySavingsTargets,
          calendarEvents: dummyCalendarEvents,
          isConfigured: true,
          current_balance: computeBalance(defaultSettings, dummyTransactions),
        });
      }
    } else {
      const demoInitState = {
        ...defaultState,
        transactions: dummyTransactions,
        bills: dummyBills,
        splitSessions: dummySplits,
        savingsTargets: dummySavingsTargets,
        calendarEvents: dummyCalendarEvents,
        isConfigured: true,
        current_balance: computeBalance(defaultSettings, dummyTransactions),
      };
      setState(demoInitState);
      localStorage.setItem('jagasaku_demo_state', JSON.stringify(demoInitState));
    }

    setUser({
      uid: 'demo_user',
      email: 'demo@jagasaku.local',
      displayName: 'Pengguna Demo',
      providerData: [{ providerId: 'demo-simulated' }]
    } as any);
    setAuthLoading(false);
  };

  useEffect(() => {
    // check if we have simulated flag in localStorage
    const savedDemo = localStorage.getItem('jagasaku_demo_mode');
    if (savedDemo === 'true') {
      const storedState = localStorage.getItem('jagasaku_demo_state');
      if (storedState) {
        try {
          const parsed = JSON.parse(storedState);
          const safeSettings: AppSettings = {
            ...defaultSettings,
            ...(parsed.settings || {}),
            allowanceAmount: toSafeAmount(parsed.settings?.allowanceAmount ?? defaultSettings.allowanceAmount),
            allocations: parsed.settings?.allocations ?? defaultSettings.allocations,
          };
          const safeTxs: Transaction[] = (parsed.transactions || []).map((t: any) => normalizeTx(t.id, t));
          setState({
            ...defaultState,
            ...parsed,
            settings: safeSettings,
            transactions: safeTxs,
            current_balance: computeBalance(safeSettings, safeTxs),
          });
        } catch (e) {
          setState({
            ...defaultState,
            transactions: dummyTransactions,
            bills: dummyBills,
            splitSessions: dummySplits,
            savingsTargets: dummySavingsTargets,
            calendarEvents: dummyCalendarEvents,
            isConfigured: true,
            current_balance: computeBalance(defaultSettings, dummyTransactions),
          });
        }
      } else {
        setState({
          ...defaultState,
          transactions: dummyTransactions,
          bills: dummyBills,
          splitSessions: dummySplits,
          savingsTargets: dummySavingsTargets,
          calendarEvents: dummyCalendarEvents,
          isConfigured: true,
          current_balance: computeBalance(defaultSettings, dummyTransactions),
        });
      }
      setUser({
        uid: 'demo_user',
        email: 'demo@jagasaku.local',
        displayName: 'Pengguna Demo',
        providerData: [{ providerId: 'demo-simulated' }]
      } as any);
      setAuthLoading(false);
      return;
    }

    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        // Clear state & listeners immediately
        unsubscribeAllDataListeners();
        setState(defaultState);
        setAuthLoading(false);
      } else {
        if (isDeletingRef.current) return;
        const userId = currentUser.uid;
        const userDocRef = doc(db, 'users', userId);
        
        unsubsRef.current.userDoc = onSnapshot(userDocRef, (userDocSnap) => {
          if (isDeletingRef.current) return;
          if (userDocSnap.exists()) {
            const data = userDocSnap.data();
            setState((prev) => {
              const nextSettings: AppSettings = {
                allowanceAmount: toSafeAmount(data.allowanceAmount ?? defaultSettings.allowanceAmount),
                cycleStartDate: Math.min(31, Math.max(1, Number(data.cycleStartDate ?? defaultSettings.cycleStartDate) || 1)),
                survivalThreshold: toSafeAmount(data.survivalThreshold ?? defaultSettings.survivalThreshold),
                allocations: data.allocations ?? defaultSettings.allocations,
                ...(data.allocationAmounts ? { allocationAmounts: data.allocationAmounts } : {}),
                ...(data.allocationDetail ? { allocationDetail: data.allocationDetail } : {}),
              };
              return {
                ...prev,
                settings: nextSettings,
                isConfigured: data.isConfigured ?? false,
                current_balance: computeBalance(nextSettings, prev.transactions),
              };
            });
          } else {
            // New user registered or signed in!
            // Do NOT automatically skip onboarding! The user must complete the setup process.
            setState((prev) => ({
              ...prev,
              settings: defaultSettings,
              isConfigured: false,
              current_balance: computeBalance(defaultSettings, prev.transactions),
            }));
          }
          setAuthLoading(false);
        }, (error) => {
          console.error("Gagal membaca profil pengaturan:", error);
          setAuthLoading(false);
        });

        // Set up real-time subcollection sync bounded with limit(500) for quota & mobile memory efficiency
        unsubsRef.current.tx = onSnapshot(
          query(collection(db, 'users', userId, 'transactions'), where('userId', '==', userId), limit(500)),
          (snapshot) => {
            if (isDeletingRef.current) return;
            const items: { tx: Transaction; ts: number }[] = [];
            snapshot.forEach((docSnap) => {
              const tx = normalizeTx(docSnap.id, docSnap.data());
              items.push({ tx, ts: Date.parse(tx.date) || 0 });
            });
            items.sort((a, b) => b.ts - a.ts);
            const txs = items.map((entry) => entry.tx);
            setState((prev) => ({
              ...prev,
              transactions: txs,
              current_balance: computeBalance(prev.settings, txs),
            }));
          },
          (error) => {
            if (isDeletingRef.current) return;
            handleFirestoreError(error, OperationType.LIST, `users/${userId}/transactions`);
          }
        );

        unsubsRef.current.bills = onSnapshot(
          query(collection(db, 'users', userId, 'bills'), where('userId', '==', userId), limit(200)),
          (snapshot) => {
            if (isDeletingRef.current) return;
            const billsList: Bill[] = [];
            snapshot.forEach((docSnap) => {
              const d = docSnap.data();
              billsList.push({
                id: docSnap.id,
                name: d.name,
                amount: d.amount,
                dueDate: d.dueDate,
                ...(d.billingCycle ? { billingCycle: d.billingCycle } : {}),
                ...(d.anchorDate ? { anchorDate: d.anchorDate } : {}),
                isPaid: d.isPaid,
                lastPaidMonth: d.lastPaidMonth || undefined,
              });
            });
            setState((prev) => ({ ...prev, bills: billsList }));
          },
          (error) => {
            if (isDeletingRef.current) return;
            handleFirestoreError(error, OperationType.LIST, `users/${userId}/bills`);
          }
        );

        unsubsRef.current.splits = onSnapshot(
          query(collection(db, 'users', userId, 'splitSessions'), where('userId', '==', userId), limit(200)),
          (snapshot) => {
            if (isDeletingRef.current) return;
            const items: { split: SplitSession; ts: number }[] = [];
            snapshot.forEach((docSnap) => {
              const d = docSnap.data();
              const split: SplitSession = {
                id: docSnap.id,
                title: d.title,
                totalAmount: d.totalAmount,
                date: d.date,
                members: d.members || [],
              };
              items.push({ split, ts: Date.parse(d.date) || 0 });
            });
            items.sort((a, b) => b.ts - a.ts);
            const splits = items.map((entry) => entry.split);
            setState((prev) => ({ ...prev, splitSessions: splits }));
          },
          (error) => {
            if (isDeletingRef.current) return;
            handleFirestoreError(error, OperationType.LIST, `users/${userId}/splitSessions`);
          }
        );

        unsubsRef.current.savings = onSnapshot(
          query(collection(db, 'users', userId, 'savingsTargets'), where('userId', '==', userId), limit(100)),
          (snapshot) => {
            if (isDeletingRef.current) return;
            const targets: SavingsTarget[] = [];
            snapshot.forEach((docSnap) => {
              const d = docSnap.data();
              targets.push({
                id: docSnap.id,
                title: d.title,
                targetAmount: Number(d.targetAmount || 0),
                currentAmount: Number(d.currentAmount || 0),
                dueDate: d.dueDate || '',
              });
            });
            setState((prev) => ({ ...prev, savingsTargets: targets }));
          },
          (error) => {
            if (isDeletingRef.current) return;
            handleFirestoreError(error, OperationType.LIST, `users/${userId}/savingsTargets`);
          }
        );

        unsubsRef.current.calendar = onSnapshot(
          query(collection(db, 'users', userId, 'calendarEvents'), where('userId', '==', userId), limit(300)),
          (snapshot) => {
            if (isDeletingRef.current) return;
            const events: CalendarEvent[] = [];
            snapshot.forEach((docSnap) => {
              const d = docSnap.data();
              events.push({
                id: docSnap.id,
                title: d.title,
                date: d.date,
                type: d.type || 'info',
                amount: d.amount ? Number(d.amount) : undefined,
              });
            });
            setState((prev) => ({ ...prev, calendarEvents: events }));
          },
          (error) => {
            if (isDeletingRef.current) return;
            handleFirestoreError(error, OperationType.LIST, `users/${userId}/calendarEvents`);
          }
        );
      }
    });

    return () => {
      unsubscribeAuth();
      unsubscribeAllDataListeners();
    };
  }, [unsubscribeAllDataListeners]);

  const updateSettings = async (settings: AppSettings, markAsConfigured?: boolean) => {
    const safeSettings: AppSettings = {
      allowanceAmount: toSafeAmount(settings.allowanceAmount),
      cycleStartDate: Math.min(31, Math.max(1, Math.floor(Number(settings.cycleStartDate) || 1))),
      survivalThreshold: toSafeAmount(settings.survivalThreshold),
      allocations: {
        wajib: Math.max(0, Number(settings.allocations.wajib) || 0),
        fleksibel: Math.max(0, Number(settings.allocations.fleksibel) || 0),
        darurat: Math.max(0, Number(settings.allocations.darurat) || 0),
      },
      ...(settings.allocationAmounts
        ? {
            allocationAmounts: {
              wajib: Math.max(0, Math.round(Number(settings.allocationAmounts.wajib) || 0)),
              fleksibel: Math.max(0, Math.round(Number(settings.allocationAmounts.fleksibel) || 0)),
              darurat: Math.max(0, Math.round(Number(settings.allocationAmounts.darurat) || 0)),
            },
          }
        : {}),
      ...(settings.allocationDetail
        ? {
            allocationDetail: {
              kos: Math.max(0, Math.round(Number(settings.allocationDetail.kos) || 0)),
              util: Math.max(0, Math.round(Number(settings.allocationDetail.util) || 0)),
              food: Math.max(0, Math.round(Number(settings.allocationDetail.food) || 0)),
              darurat: Math.max(0, Math.round(Number(settings.allocationDetail.darurat) || 0)),
            },
          }
        : {}),
    };
    const nextIsConfigured = markAsConfigured !== undefined ? markAsConfigured : state.isConfigured;

    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => ({
        ...prev,
        settings: safeSettings,
        isConfigured: markAsConfigured !== undefined ? markAsConfigured : prev.isConfigured,
        current_balance: computeBalance(safeSettings, prev.transactions),
      }));
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const path = `users/${userId}`;
    try {
      const newBalance = computeBalance(safeSettings, state.transactions);

      await setDoc(doc(db, 'users', userId), {
        allowanceAmount: safeSettings.allowanceAmount,
        cycleStartDate: safeSettings.cycleStartDate,
        survivalThreshold: safeSettings.survivalThreshold,
        allocations: safeSettings.allocations,
        allocationAmounts: safeSettings.allocationAmounts ?? null,
        allocationDetail: safeSettings.allocationDetail ?? null,
        isConfigured: nextIsConfigured,
        userId: userId,
        current_balance: newBalance
      }, { merge: true });
      setState((prev) => ({
        ...prev,
        settings: safeSettings,
        isConfigured: nextIsConfigured,
        current_balance: newBalance,
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const addTransaction = useCallback(async (tx: Transaction) => {
    const safeTx: Transaction = normalizeTx(tx.id, tx);
    if (safeTx.amount <= 0) return;

    if (userRef.current?.uid === 'demo_user') {
      saveDemoState((prev) => {
        const nextTxs = [safeTx, ...prev.transactions.filter((t) => t.id !== safeTx.id)];
        return {
          ...prev,
          transactions: nextTxs,
          current_balance: computeBalance(prev.settings, nextTxs),
        };
      });
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const path = `users/${userId}/transactions/${safeTx.id}`;
    const currState = stateRef.current;
    try {
      const nextTxs = [safeTx, ...currState.transactions.filter((t) => t.id !== safeTx.id)];
      const newBalance = computeBalance(currState.settings, nextTxs);

      const batch = writeBatch(db);
      batch.set(doc(db, 'users', userId, 'transactions', safeTx.id), {
        ...safeTx,
        userId,
      });
      batch.set(
        doc(db, 'users', userId),
        {
          allowanceAmount: toSafeAmount(currState.settings.allowanceAmount),
          cycleStartDate: Math.min(31, Math.max(1, Math.floor(Number(currState.settings.cycleStartDate) || 1))),
          survivalThreshold: toSafeAmount(currState.settings.survivalThreshold),
          allocations: currState.settings.allocations,
          isConfigured: currState.isConfigured,
          userId,
          current_balance: newBalance,
        },
        { merge: true }
      );
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }, [saveDemoState]);

  const removeTransaction = useCallback(async (id: string) => {
    if (userRef.current?.uid === 'demo_user') {
      saveDemoState((prev) => {
        const nextTxs = prev.transactions.filter((t) => t.id !== id);
        return {
          ...prev,
          transactions: nextTxs,
          current_balance: computeBalance(prev.settings, nextTxs),
        };
      });
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const path = `users/${userId}/transactions/${id}`;
    const currState = stateRef.current;
    try {
      const nextTxs = currState.transactions.filter((t) => t.id !== id);
      const newBalance = computeBalance(currState.settings, nextTxs);

      const batch = writeBatch(db);
      batch.delete(doc(db, 'users', userId, 'transactions', id));
      batch.set(
        doc(db, 'users', userId),
        {
          allowanceAmount: toSafeAmount(currState.settings.allowanceAmount),
          cycleStartDate: Math.min(31, Math.max(1, Math.floor(Number(currState.settings.cycleStartDate) || 1))),
          survivalThreshold: toSafeAmount(currState.settings.survivalThreshold),
          allocations: currState.settings.allocations,
          isConfigured: currState.isConfigured,
          userId,
          current_balance: newBalance,
        },
        { merge: true }
      );
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }, [saveDemoState]);

  const addBill = async (bill: Bill) => {
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => ({
        ...prev,
        bills: [...prev.bills, bill]
      }));
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const cleanId = String(bill.id || `bill_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const path = `users/${userId}/bills/${cleanId}`;
    try {
      const payload: Record<string, any> = {
        id: cleanId,
        name: String(bill.name || '').trim().slice(0, 100),
        amount: toSafeAmount(bill.amount),
        dueDate: Math.min(31, Math.max(1, Math.floor(Number(bill.dueDate) || 1))),
        isPaid: Boolean(bill.isPaid),
        userId: userId,
      };
      if (bill.billingCycle === 'monthly' || bill.billingCycle === 'every30days') {
        payload.billingCycle = bill.billingCycle;
      }
      if (bill.anchorDate) payload.anchorDate = String(bill.anchorDate).trim().slice(0, 20);
      if (bill.lastPaidMonth) payload.lastPaidMonth = String(bill.lastPaidMonth).trim().slice(0, 20);

      await setDoc(doc(db, 'users', userId, 'bills', cleanId), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const toggleBillPaid = async (id: string, monthKey: string) => {
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => {
        const updatedBills = prev.bills.map((b) => {
          if (b.id !== id) return b;
          const isCurrentlyPaid = b.isPaid && b.lastPaidMonth === monthKey;
          return {
            ...b,
            isPaid: !isCurrentlyPaid,
            lastPaidMonth: !isCurrentlyPaid ? monthKey : undefined
          };
        });
        return { ...prev, bills: updatedBills };
      });
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const bill = state.bills.find((b) => b.id === id);
    if (!bill) return;
    const isCurrentlyPaid = bill.isPaid && bill.lastPaidMonth === monthKey;
    const path = `users/${userId}/bills/${id}`;
    try {
      await updateDoc(doc(db, 'users', userId, 'bills', id), {
        isPaid: !isCurrentlyPaid,
        lastPaidMonth: !isCurrentlyPaid ? monthKey : null
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const removeBill = async (id: string) => {
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => ({
        ...prev,
        bills: prev.bills.filter((b) => b.id !== id)
      }));
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const path = `users/${userId}/bills/${id}`;
    try {
      await deleteDoc(doc(db, 'users', userId, 'bills', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const addSplitSession = async (session: SplitSession) => {
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => ({
        ...prev,
        splitSessions: [session, ...prev.splitSessions]
      }));
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const cleanId = String(session.id || `sp_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const cleanSession: SplitSession = {
      id: cleanId,
      title: String(session.title || '').trim().slice(0, 100),
      totalAmount: toSafeAmount(session.totalAmount),
      date: String(session.date || new Date().toISOString()).trim().slice(0, 40),
      members: (session.members || []).slice(0, 100),
    };
    const path = `users/${userId}/splitSessions/${cleanId}`;
    try {
      await setDoc(doc(db, 'users', userId, 'splitSessions', cleanId), {
        ...cleanSession,
        userId: userId
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const toggleSplitMemberPaid = async (sessionId: string, memberId: string) => {
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => {
        const updatedSplits = prev.splitSessions.map((s) => {
          if (s.id !== sessionId) return s;
          const updatedMembers = s.members.map((m) =>
            m.id === memberId ? { ...m, hasPaid: !m.hasPaid } : m
          );
          return { ...s, members: updatedMembers };
        });
        return { ...prev, splitSessions: updatedSplits };
      });
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const session = state.splitSessions.find((s) => s.id === sessionId);
    if (!session) return;
    const updatedMembers = session.members.map((m) =>
      m.id === memberId ? { ...m, hasPaid: !m.hasPaid } : m
    );
    const path = `users/${userId}/splitSessions/${sessionId}`;
    try {
      await updateDoc(doc(db, 'users', userId, 'splitSessions', sessionId), {
        members: updatedMembers
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const removeSplitSession = async (id: string) => {
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => ({
        ...prev,
        splitSessions: prev.splitSessions.filter((s) => s.id !== id)
      }));
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const path = `users/${userId}/splitSessions/${id}`;
    try {
      await deleteDoc(doc(db, 'users', userId, 'splitSessions', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const addSplitMember = async (sessionId: string, member: { id: string; name: string; hasPaid: boolean }) => {
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => {
        const updatedSplits = prev.splitSessions.map((s) => {
          if (s.id !== sessionId) return s;
          return { ...s, members: [...s.members, member] };
        });
        return { ...prev, splitSessions: updatedSplits };
      });
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const session = state.splitSessions.find((s) => s.id === sessionId);
    if (!session) return;
    const updatedMembers = [...session.members, member];
    const path = `users/${userId}/splitSessions/${sessionId}`;
    try {
      await updateDoc(doc(db, 'users', userId, 'splitSessions', sessionId), {
        members: updatedMembers
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const removeSplitMember = async (sessionId: string, memberId: string) => {
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => {
        const updatedSplits = prev.splitSessions.map((s) => {
          if (s.id !== sessionId) return s;
          return { ...s, members: s.members.filter((m) => m.id !== memberId) };
        });
        return { ...prev, splitSessions: updatedSplits };
      });
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const session = state.splitSessions.find((s) => s.id === sessionId);
    if (!session) return;
    const updatedMembers = session.members.filter((m) => m.id !== memberId);
    const path = `users/${userId}/splitSessions/${sessionId}`;
    try {
      await updateDoc(doc(db, 'users', userId, 'splitSessions', sessionId), {
        members: updatedMembers
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const markConfigured = async () => {
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => ({ ...prev, isConfigured: true }));
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const path = `users/${userId}`;
    const currState = stateRef.current;
    try {
      await setDoc(doc(db, 'users', userId), {
        allowanceAmount: toSafeAmount(currState.settings.allowanceAmount),
        cycleStartDate: Math.min(31, Math.max(1, Math.floor(Number(currState.settings.cycleStartDate) || 1))),
        survivalThreshold: toSafeAmount(currState.settings.survivalThreshold),
        allocations: currState.settings.allocations,
        isConfigured: true,
        userId: userId
      }, { merge: true });
      setState((prev) => ({ ...prev, isConfigured: true }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const logout = async () => {
    if (user?.uid === 'demo_user') {
      localStorage.removeItem('jagasaku_demo_mode');
      setUser(null);
      setState(defaultState);
      return;
    }
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logoout error", error);
    }
  };

  const deleteAccount = async (options?: { password?: string }) => {
    if (userRef.current?.uid === 'demo_user') {
      localStorage.removeItem('jagasaku_demo_mode');
      localStorage.removeItem('jagasaku_demo_state');
      setUser(null);
      setState(defaultState);
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const u = auth.currentUser;
    const currState = stateRef.current;

    const isGoogleUser = u.providerData.some((p) => p.providerId === 'google.com');
    const isPasswordUser = u.providerData.some((p) => p.providerId === 'password');

    // Step 1: Verify recent login BEFORE deleting any Firestore data so user data is never wiped if re-auth fails.
    try {
      const tokenResult = await getIdTokenResult(u);
      const authTimeMs = Date.parse(tokenResult.authTime);
      const isStaleSession = Number.isNaN(authTimeMs) || Date.now() - authTimeMs > 3 * 60 * 1000;

      if (isStaleSession || options?.password) {
        if (isGoogleUser) {
          if (!ensureWindowOpen()) {
            throw new Error(
              'Jendela verifikasi Google diblokir oleh ekstensi browser. Nonaktifkan sementara pemblokir popup/iklan atau gunakan Mode Samaran.'
            );
          }
          await reauthenticateWithPopup(u, googleProvider);
        } else if (isPasswordUser && u.email) {
          if (!options?.password) {
            const reauthErr = new Error('Masukkan kata sandi kamu untuk verifikasi keamanan sebelum menghapus akun.') as Error & { code?: string };
            reauthErr.code = 'requires-password-reauth';
            throw reauthErr;
          }
          const cred = EmailAuthProvider.credential(u.email, options.password);
          await reauthenticateWithCredential(u, cred);
        } else {
          const reauthErr = new Error('Sesi login sudah lama. Silakan keluar lalu masuk kembali sebelum menghapus akun.') as Error & { code?: string };
          reauthErr.code = 'auth/requires-recent-login';
          throw reauthErr;
        }
      }
    } catch (error: any) {
      if (error?.code === 'requires-password-reauth') {
        throw error;
      }
      if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') {
        throw new Error('Verifikasi Google dibatalkan. Akun dan data kamu tetap aman.');
      }
      if (typeof error?.message === 'string' && error.message.toLowerCase().includes('window.open')) {
        throw new Error(
          'Jendela verifikasi Google diblokir oleh ekstensi browser. Nonaktifkan sementara pemblokir popup/iklan atau gunakan Mode Samaran.'
        );
      }
      if (error?.code === 'auth/wrong-password' || error?.code === 'auth/invalid-credential') {
        throw new Error('Kata sandi tidak cocok. Akun dan data kamu tetap aman.');
      }
      if (error?.code === 'auth/too-many-requests') {
        throw new Error('Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.');
      }
      throw new Error(error?.message || 'Gagal memverifikasi ulang akun. Akun dan data kamu tetap aman.');
    }

    // Step 2: Stop active listeners BEFORE deleting Firestore docs so UI never flashes setup/onboarding screen.
    isDeletingRef.current = true;
    setIsDeletingAccount(true);
    unsubscribeAllDataListeners();

    // Step 3: Delete Firestore documents in batches only after session is verified fresh.
    try {
      const refs = [
        ...currState.transactions.map((t) => doc(db, 'users', userId, 'transactions', t.id)),
        ...currState.bills.map((b) => doc(db, 'users', userId, 'bills', b.id)),
        ...currState.splitSessions.map((s) => doc(db, 'users', userId, 'splitSessions', s.id)),
        ...currState.savingsTargets.map((s) => doc(db, 'users', userId, 'savingsTargets', s.id)),
        ...currState.calendarEvents.map((e) => doc(db, 'users', userId, 'calendarEvents', e.id)),
        doc(db, 'users', userId),
      ];
      for (let i = 0; i < refs.length; i += 450) {
        const batch = writeBatch(db);
        refs.slice(i, i + 450).forEach((ref) => batch.delete(ref));
        await batch.commit();
      }
      await deleteUser(u);
      try {
        localStorage.removeItem('jagasaku_hide_onboarding');
      } catch (_) {}
      setUser(null);
      setState(defaultState);
    } catch (error: any) {
      if (error?.code === 'auth/requires-recent-login') {
        throw new Error('Sesi login sudah lama. Silakan keluar (logout) terlebih dahulu, masuk kembali, lalu coba hapus akun.');
      }
      throw error;
    } finally {
      isDeletingRef.current = false;
      setIsDeletingAccount(false);
    }
  };

  const resetAllData = async () => {
    try {
      localStorage.removeItem('jagasaku_hide_onboarding');
    } catch (_) {}

    if (user?.uid === 'demo_user') {
      const freshState: AppState = {
        ...defaultState,
        settings: defaultSettings,
        isConfigured: true,
        current_balance: 0,
      };
      setState(freshState);
      localStorage.setItem('jagasaku_demo_state', JSON.stringify(freshState));
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    try {
      const refs = [
        ...state.transactions.map((t) => doc(db, 'users', userId, 'transactions', t.id)),
        ...state.bills.map((b) => doc(db, 'users', userId, 'bills', b.id)),
        ...state.splitSessions.map((s) => doc(db, 'users', userId, 'splitSessions', s.id)),
        ...state.savingsTargets.map((s) => doc(db, 'users', userId, 'savingsTargets', s.id)),
        ...state.calendarEvents.map((e) => doc(db, 'users', userId, 'calendarEvents', e.id)),
      ];
      for (let i = 0; i < refs.length; i += 450) {
        const batch = writeBatch(db);
        refs.slice(i, i + 450).forEach((ref) => batch.delete(ref));
        await batch.commit();
      }

      await setDoc(
        doc(db, 'users', userId),
        {
          allowanceAmount: defaultSettings.allowanceAmount,
          cycleStartDate: defaultSettings.cycleStartDate,
          survivalThreshold: defaultSettings.survivalThreshold,
          allocations: defaultSettings.allocations,
          allocationAmounts: null,
          allocationDetail: null,
          isConfigured: true,
          userId,
          current_balance: 0,
        },
        { merge: true }
      );

      setState({
        ...defaultState,
        settings: defaultSettings,
        isConfigured: true,
        current_balance: 0,
      });
    } catch (error) {
      console.error('Gagal mereset seluruh data:', error);
      throw error;
    }
  };

  const sanitizeSavingsTarget = (target: SavingsTarget): SavingsTarget => ({
    id: String(target.id || `st_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
    title: String(target.title || '').trim().slice(0, 100),
    targetAmount: Math.max(0, Math.round(Number(target.targetAmount) || 0)),
    currentAmount: Math.max(0, Math.round(Number(target.currentAmount) || 0)),
    dueDate: typeof target.dueDate === 'string' ? target.dueDate.trim() : '',
  });

  const addSavingsTarget = async (target: SavingsTarget) => {
    const cleanTarget = sanitizeSavingsTarget(target);
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => ({
        ...prev,
        savingsTargets: [cleanTarget, ...(prev.savingsTargets || [])]
      }));
      return;
    }
    if (!auth.currentUser) {
      throw new Error('Sesi login tidak ditemukan. Silakan masuk ulang.');
    }
    const userId = auth.currentUser.uid;
    const path = `users/${userId}/savingsTargets/${cleanTarget.id}`;
    try {
      await setDoc(doc(db, 'users', userId, 'savingsTargets', cleanTarget.id), {
        ...cleanTarget,
        userId: userId
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const updateSavingsTarget = async (target: SavingsTarget) => {
    const cleanTarget = sanitizeSavingsTarget(target);
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => ({
        ...prev,
        savingsTargets: (prev.savingsTargets || []).map((t) => t.id === cleanTarget.id ? cleanTarget : t)
      }));
      return;
    }
    if (!auth.currentUser) {
      throw new Error('Sesi login tidak ditemukan. Silakan masuk ulang.');
    }
    const userId = auth.currentUser.uid;
    const path = `users/${userId}/savingsTargets/${cleanTarget.id}`;
    try {
      await setDoc(doc(db, 'users', userId, 'savingsTargets', cleanTarget.id), {
        ...cleanTarget,
        userId: userId
      }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const removeSavingsTarget = async (id: string) => {
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => ({
        ...prev,
        savingsTargets: (prev.savingsTargets || []).filter((t) => t.id !== id)
      }));
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const path = `users/${userId}/savingsTargets/${id}`;
    try {
      await deleteDoc(doc(db, 'users', userId, 'savingsTargets', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const addCalendarEvent = async (event: CalendarEvent) => {
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => ({
        ...prev,
        calendarEvents: [event, ...(prev.calendarEvents || [])]
      }));
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const cleanId = String(event.id || `ce_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const path = `users/${userId}/calendarEvents/${cleanId}`;
    try {
      const payload: Record<string, any> = {
        id: cleanId,
        title: String(event.title || '').trim().slice(0, 200),
        date: String(event.date || '').trim().slice(0, 40),
        type: event.type === 'reminder' || event.type === 'target' || event.type === 'info' ? event.type : 'info',
        userId: userId,
      };
      if (typeof event.amount === 'number' && Number.isFinite(event.amount) && event.amount >= 0) {
        payload.amount = Math.round(event.amount);
      }
      await setDoc(doc(db, 'users', userId, 'calendarEvents', cleanId), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const updateCalendarEvent = async (event: CalendarEvent) => {
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => ({
        ...prev,
        calendarEvents: (prev.calendarEvents || []).map((e) => e.id === event.id ? event : e)
      }));
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const cleanId = String(event.id || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const path = `users/${userId}/calendarEvents/${cleanId}`;
    try {
      const payload: Record<string, any> = {
        id: cleanId,
        title: String(event.title || '').trim().slice(0, 200),
        date: String(event.date || '').trim().slice(0, 40),
        type: event.type === 'reminder' || event.type === 'target' || event.type === 'info' ? event.type : 'info',
        amount: typeof event.amount === 'number' && Number.isFinite(event.amount) && event.amount >= 0 ? Math.round(event.amount) : null,
        userId: userId,
      };
      await setDoc(doc(db, 'users', userId, 'calendarEvents', cleanId), payload, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const removeCalendarEvent = async (id: string) => {
    if (user?.uid === 'demo_user') {
      saveDemoState((prev) => ({
        ...prev,
        calendarEvents: (prev.calendarEvents || []).filter((e) => e.id !== id)
      }));
      return;
    }
    if (!auth.currentUser) return;
    const userId = auth.currentUser.uid;
    const path = `users/${userId}/calendarEvents/${id}`;
    try {
      await deleteDoc(doc(db, 'users', userId, 'calendarEvents', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const contextValue = useMemo(
    () => ({
      state,
      user,
      authLoading,
      isDeletingAccount,
      updateSettings,
      addTransaction,
      removeTransaction,
      addBill,
      toggleBillPaid,
      removeBill,
      addSplitSession,
      toggleSplitMemberPaid,
      removeSplitSession,
      addSplitMember,
      removeSplitMember,
      markConfigured,
      logout,
      deleteAccount,
      resetAllData,
      simulateLogin,
      addSavingsTarget,
      updateSavingsTarget,
      removeSavingsTarget,
      addCalendarEvent,
      updateCalendarEvent,
      removeCalendarEvent,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, user, authLoading, isDeletingAccount, addTransaction, removeTransaction]
  );

  return (
    <StoreContext.Provider value={contextValue}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);
  if (context === undefined) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
}
