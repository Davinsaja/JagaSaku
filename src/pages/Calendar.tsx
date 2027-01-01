import React, { useState, useMemo } from 'react';
import { useStore } from '../store';
import { CalendarEvent } from '../types';
import {
  ChevronLeft,
  ChevronRight,
  PlusCircle,
  Trash2,
  Edit2,
  Calendar as CalendarIcon,
  Info,
  Bell,
  Target,
  CalendarOff,
  X,
} from 'lucide-react';
import { cn, formatIDR } from '../lib/utils';
import { getHolidaysInMonth, getNationalHoliday, isSundayDateStr } from '../lib/holidayUtils';
import { getBillDueInfo, isBillDueOnDate, toLocalDateKey } from '../lib/billUtils';
import { GlobalSearchTrigger } from '../components/GlobalSearchModal';

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const PRESETS = [
  { label: 'Bayar Kos', title: 'Bayar uang kos bulanan', type: 'reminder' as const, amount: '1200000' },
  { label: 'Paket Internet', title: 'Beli paket data/wifi', type: 'reminder' as const, amount: '150000' },
  { label: 'Token Listrik', title: 'Isi ulang token listrik kamar', type: 'reminder' as const, amount: '100000' },
  { label: 'Belanja Mingguan', title: 'Belanja mingguan pasar', type: 'info' as const, amount: '200000' },
];

export function Calendar() {
  const { state, addCalendarEvent, updateCalendarEvent, removeCalendarEvent } = useStore();
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => toLocalDateKey(new Date()));

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState<'reminder' | 'target' | 'info'>('reminder');
  const [amount, setAmount] = useState('');

  const todayStr = useMemo(() => toLocalDateKey(new Date()), []);
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndex = new Date(year, month, 1).getDay();

  const monthHolidays = useMemo(() => getHolidaysInMonth(year, month), [year, month]);

  const monthPrefix = useMemo(
    () => `${year}-${String(month + 1).padStart(2, '0')}-`,
    [year, month]
  );

  const isViewingTodayMonth = useMemo(() => {
    const now = new Date();
    return now.getFullYear() === year && now.getMonth() === month;
  }, [year, month]);

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleJumpToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDateStr(toLocalDateKey(now));
  };

  const formatDateStr = (dayNum: number) =>
    `${monthPrefix}${String(dayNum).padStart(2, '0')}`;

  const txsByDate = useMemo(() => {
    const map = new Map<string, typeof state.transactions>();
    for (let i = 0; i < state.transactions.length; i++) {
      const t = state.transactions[i];
      const txDate = t.date.includes('T') ? toLocalDateKey(new Date(t.date)) : t.date.slice(0, 10);
      if (!txDate.startsWith(monthPrefix) && txDate !== selectedDateStr) continue;
      const list = map.get(txDate);
      if (list) list.push(t);
      else map.set(txDate, [t]);
    }
    return map;
  }, [state.transactions, monthPrefix, selectedDateStr]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    const evs = state.calendarEvents || [];
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      if (!e.date.startsWith(monthPrefix) && e.date !== selectedDateStr) continue;
      const list = map.get(e.date);
      if (list) list.push(e);
      else map.set(e.date, [e]);
    }
    return map;
  }, [state.calendarEvents, monthPrefix, selectedDateStr]);

  const billsByDate = useMemo(() => {
    const map = new Map<string, typeof state.bills>();
    if (state.bills.length === 0) return map;
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${monthPrefix}${String(d).padStart(2, '0')}`;
      const due = state.bills.filter((b) => isBillDueOnDate(b, dateStr));
      if (due.length > 0) map.set(dateStr, due);
    }
    if (!selectedDateStr.startsWith(monthPrefix)) {
      const due = state.bills.filter((b) => isBillDueOnDate(b, selectedDateStr));
      if (due.length > 0) map.set(selectedDateStr, due);
    }
    return map;
  }, [state.bills, daysInMonth, monthPrefix, selectedDateStr]);

  const activeDailyData = useMemo(
    () => ({
      txs: txsByDate.get(selectedDateStr) || [],
      evs: eventsByDate.get(selectedDateStr) || [],
      dueBills: billsByDate.get(selectedDateStr) || [],
      holiday: getNationalHoliday(selectedDateStr),
      isSunday: isSundayDateStr(selectedDateStr),
    }),
    [txsByDate, eventsByDate, billsByDate, selectedDateStr]
  );

  const handleSubmitEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (editingEvent) {
      const updated: CalendarEvent = {
        ...editingEvent,
        title: title.trim(),
        type: eventType,
        amount: amount ? Number(amount) : undefined,
      };
      await updateCalendarEvent(updated);
      setEditingEvent(null);
    } else {
      const newEvent: CalendarEvent = {
        id: 'ce_' + Date.now().toString(),
        title: title.trim(),
        date: selectedDateStr,
        type: eventType,
        amount: amount ? Number(amount) : undefined,
      };
      await addCalendarEvent(newEvent);
    }

    setTitle('');
    setAmount('');
    setShowForm(false);
  };

  const handleDeleteEvent = async (id: string) => {
    await removeCalendarEvent(id);
  };

  const totalGridCells = useMemo(() => {
    const emptyPreCells = Array.from({ length: firstDayIndex }, () => null);
    const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    return [...emptyPreCells, ...daysArray];
  }, [firstDayIndex, daysInMonth]);

  const formatDateHeading = (dateStr: string) => {
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    return d.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const formatShortHolidayDate = (dateStr: string) => {
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  };

  const isSelectedToday = selectedDateStr === todayStr;

  return (
    <div className="max-w-6xl mx-auto w-full space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-[#1A1A1A] pb-3.5 sm:pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="hidden md:flex h-10 w-10 items-center justify-center bg-[#FFE66D] brutal-border shadow-[2px_2px_0px_#1A1A1A] shrink-0">
            <CalendarIcon className="h-5 w-5 text-[#1A1A1A]" />
          </div>
          <div className="min-w-0">
            <h1 className="hidden md:block text-2xl font-display font-bold text-[#1A1A1A] tracking-tight leading-tight">
              Kalender Kos
            </h1>
            <p className="text-xs font-medium text-stone-600 leading-snug md:mt-0.5">
              Pantau tanggal merah, tagihan jatuh tempo, transaksi, dan jadwal kegiatanmu.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
          {!isViewingTodayMonth || !isSelectedToday ? (
            <button
              type="button"
              onClick={handleJumpToday}
              className="min-h-[40px] px-3 brutal-border shadow-[2px_2px_0px_#1A1A1A] bg-white hover:bg-stone-100 active:translate-y-0.5 active:shadow-none text-xs font-bold text-[#1A1A1A] whitespace-nowrap cursor-pointer transition-transform"
            >
              Hari Ini
            </button>
          ) : null}
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Bulan sebelumnya"
            className="h-10 w-10 flex items-center justify-center brutal-border shadow-[2px_2px_0px_#1A1A1A] bg-white hover:bg-stone-100 active:translate-y-0.5 active:shadow-none text-[#1A1A1A] cursor-pointer shrink-0 transition-transform"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-h-[40px] flex items-center justify-center font-display font-bold text-xs sm:text-sm uppercase tracking-wide px-3.5 bg-[#FFE66D] text-[#1A1A1A] brutal-border whitespace-nowrap">
            {MONTH_NAMES[month]} {year}
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Bulan berikutnya"
            className="h-10 w-10 flex items-center justify-center brutal-border shadow-[2px_2px_0px_#1A1A1A] bg-white hover:bg-stone-100 active:translate-y-0.5 active:shadow-none text-[#1A1A1A] cursor-pointer shrink-0 transition-transform"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <GlobalSearchTrigger className="hidden md:inline-flex" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Left Column: Calendar Grid + Holidays */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-3 sm:p-4 space-y-3">
            {/* Days of Week header */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center font-bold text-[11px] uppercase tracking-wider text-stone-600 pb-1 border-b border-stone-200">
              {WEEKDAYS.map((day, idx) => (
                <span key={day} className={idx === 0 ? 'text-[#DC2626]' : undefined}>
                  {day}
                </span>
              ))}
            </div>

            {/* Calendar Cells */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {totalGridCells.map((dayNum, idx) => {
                if (dayNum === null) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[42px] sm:min-h-[52px] aspect-square bg-[#FDFCF8] border border-stone-200"
                    />
                  );
                }

                const thisCellDateStr = formatDateStr(dayNum);
                const isSelected = selectedDateStr === thisCellDateStr;
                const isToday = todayStr === thisCellDateStr;

                const hasTx = (txsByDate.get(thisCellDateStr)?.length || 0) > 0;
                const hasEv = (eventsByDate.get(thisCellDateStr)?.length || 0) > 0;
                const hasBill = (billsByDate.get(thisCellDateStr)?.length || 0) > 0;
                const holiday = getNationalHoliday(thisCellDateStr);
                const isSunday = isSundayDateStr(thisCellDateStr);
                const isRedDay = Boolean(holiday) || isSunday;
                const hasMarkers = Boolean(holiday) || hasBill || hasTx || hasEv;

                return (
                  <button
                    type="button"
                    onClick={() => setSelectedDateStr(thisCellDateStr)}
                    key={`day-${dayNum}`}
                    aria-label={`${dayNum} ${MONTH_NAMES[month]} ${year}${holiday ? `, ${holiday.name}` : ''}`}
                    className={cn(
                      'min-h-[42px] sm:min-h-[52px] aspect-square p-1 sm:p-1.5 relative flex flex-col justify-between text-left border-2 cursor-pointer active:translate-y-0.5 transition-colors',
                      isSelected
                        ? 'bg-[#FFE66D] border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] z-10'
                        : isToday
                        ? 'bg-stone-100 border-[#1A1A1A]'
                        : 'bg-white border-stone-200 hover:border-[#1A1A1A]'
                    )}
                  >
                    <span
                      className={cn(
                        'text-xs sm:text-sm font-bold leading-none tabular-nums',
                        isRedDay ? 'text-[#DC2626]' : 'text-[#1A1A1A]',
                        isToday && !isSelected && 'underline decoration-2 underline-offset-2'
                      )}
                    >
                      {dayNum}
                    </span>

                    {hasMarkers && (
                      <div className="flex flex-wrap gap-0.5 justify-end">
                        {holiday && (
                          <span className="h-2 w-2 bg-[#DC2626] border border-[#1A1A1A]" />
                        )}
                        {hasBill && (
                          <span className="h-2 w-2 bg-[#4ECDC4] border border-[#1A1A1A]" />
                        )}
                        {hasTx && (
                          <span className="h-2 w-2 bg-[#1A1A1A] border border-[#1A1A1A]" />
                        )}
                        {hasEv && (
                          <span className="h-2 w-2 bg-white border-2 border-[#1A1A1A]" />
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Clear, Unambiguous Legend */}
            <div className="pt-2.5 border-t-2 border-stone-200 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-bold text-[#1A1A1A]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-[#FFE66D] border border-[#1A1A1A] shrink-0" />
                <span>Dipilih</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-stone-100 border-2 border-[#1A1A1A] shrink-0" />
                <span>Hari ini</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-[#DC2626] border border-[#1A1A1A] shrink-0" />
                <span>Libur</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-[#4ECDC4] border border-[#1A1A1A] shrink-0" />
                <span>Tagihan</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-[#1A1A1A] border border-[#1A1A1A] shrink-0" />
                <span>Transaksi</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-white border-2 border-[#1A1A1A] shrink-0" />
                <span>Agenda</span>
              </span>
            </div>
          </div>

          {/* Keterangan Hari Libur Bulan Ini */}
          <div className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 border-b-2 border-stone-200 pb-2">
              <h2 className="font-display font-bold text-xs uppercase tracking-wider text-[#1A1A1A] flex items-center gap-1.5">
                <CalendarOff className="h-3.5 w-3.5 text-[#DC2626] shrink-0" />
                <span>Hari Libur · {MONTH_NAMES[month]} {year}</span>
              </h2>
              <span className="text-[11px] font-bold text-stone-600 tabular-nums shrink-0">
                {monthHolidays.length} hari
              </span>
            </div>

            {monthHolidays.length === 0 ? (
              <p className="text-xs font-medium text-stone-600">
                Tidak ada hari libur nasional pada bulan {MONTH_NAMES[month]} {year}.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {monthHolidays.map((h) => {
                  const isActive = selectedDateStr === h.date;
                  return (
                    <button
                      key={h.date}
                      type="button"
                      onClick={() => setSelectedDateStr(h.date)}
                      className={cn(
                        'min-h-[42px] text-left px-3 py-2 border-2 border-[#1A1A1A] border-l-4 border-l-[#DC2626] flex items-center gap-2.5 cursor-pointer transition-colors',
                        isActive ? 'bg-[#FFE66D]' : 'bg-white hover:bg-stone-50'
                      )}
                    >
                      <span className="px-1.5 py-0.5 bg-[#DC2626] text-white text-[10px] font-bold tabular-nums whitespace-nowrap shrink-0">
                        {formatShortHolidayDate(h.date)}
                      </span>
                      <span className="text-xs font-bold text-[#1A1A1A] leading-snug">{h.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Selected Date Detail */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b-2 border-[#1A1A1A] pb-2 mb-3">
              <h3 className="font-display font-bold text-[#1A1A1A] uppercase tracking-wider text-xs">
                Detail Tanggal
              </h3>
              {isSelectedToday && (
                <span className="text-[10px] font-bold uppercase bg-[#FFE66D] text-[#1A1A1A] border border-[#1A1A1A] px-1.5 py-0.5">
                  Hari Ini
                </span>
              )}
            </div>

            <p className="text-xs font-bold text-[#1A1A1A] mb-3 bg-[#FDFCF8] px-3 py-2 border-2 border-[#1A1A1A]">
              {formatDateHeading(selectedDateStr)}
            </p>

            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-0.5">
              {/* Holiday Notice Card */}
              {activeDailyData.holiday && (
                <div className="bg-white border-2 border-[#1A1A1A] border-l-4 border-l-[#DC2626] p-3 space-y-1">
                  <span className="inline-block text-[10px] font-bold uppercase text-white bg-[#DC2626] px-1.5 py-0.5">
                    Libur Nasional
                  </span>
                  <p className="font-display font-bold text-xs text-[#1A1A1A]">
                    {activeDailyData.holiday.name}
                  </p>
                </div>
              )}

              {!activeDailyData.holiday && activeDailyData.isSunday && (
                <div className="bg-[#FDFCF8] border-2 border-[#1A1A1A] border-l-4 border-l-[#DC2626] px-3 py-2 text-xs font-bold text-[#DC2626]">
                  Akhir Pekan · Hari Minggu
                </div>
              )}

              {activeDailyData.txs.length === 0 &&
              activeDailyData.dueBills.length === 0 &&
              activeDailyData.evs.length === 0 &&
              !activeDailyData.holiday ? (
                <div className="text-stone-500 py-6 text-center">
                  <Info className="h-6 w-6 mx-auto mb-1.5" />
                  <p className="text-xs font-bold">Belum ada jadwal atau transaksi.</p>
                </div>
              ) : (
                <>
                  {/* Due Bills Section */}
                  {activeDailyData.dueBills.map((b) => {
                    const info = getBillDueInfo(b);
                    return (
                      <div
                        key={b.id}
                        className="bg-white border-2 border-[#1A1A1A] border-l-4 border-l-[#4ECDC4] p-3 flex flex-col gap-1"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <span className="text-[10px] font-bold uppercase text-[#1A1A1A] bg-[#4ECDC4] border border-[#1A1A1A] px-1.5 py-0.5">
                            Tagihan
                          </span>
                          <span className="text-xs font-bold text-[#1A1A1A] tabular-nums">
                            {formatIDR(b.amount)}
                          </span>
                        </div>
                        <h4 className="font-bold text-xs text-[#1A1A1A] mt-0.5 leading-snug break-words">
                          {b.name}
                        </h4>
                        <p className="text-[11px] font-medium text-stone-600">{info.statusLabel}</p>
                      </div>
                    );
                  })}

                  {/* Transactions Section */}
                  {activeDailyData.txs.map((tx) => {
                    const isIncome = tx.category === 'pemasukan';
                    return (
                      <div
                        key={tx.id}
                        className={cn(
                          'bg-white border-2 border-[#1A1A1A] border-l-4 p-3 flex flex-col gap-1',
                          isIncome ? 'border-l-[#10B981]' : 'border-l-[#FF6B6B]'
                        )}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <span
                            className={cn(
                              'text-[10px] font-bold uppercase text-[#1A1A1A] border border-[#1A1A1A] px-1.5 py-0.5',
                              isIncome ? 'bg-[#10B981]' : 'bg-[#FF6B6B]'
                            )}
                          >
                            {isIncome ? 'Masuk' : 'Keluar'}
                          </span>
                          <span
                            className={cn(
                              'text-xs font-bold tabular-nums',
                              isIncome ? 'text-[#047857]' : 'text-[#DC2626]'
                            )}
                          >
                            {isIncome ? '+' : '-'}
                            {formatIDR(tx.amount)}
                          </span>
                        </div>
                        <h4 className="font-bold text-xs text-[#1A1A1A] mt-0.5 leading-snug break-words">
                          {tx.description}
                        </h4>
                        <div className="flex flex-wrap gap-1 items-center mt-0.5">
                          <span className="text-[10px] font-bold px-1.5 py-0.5 bg-stone-100 border border-stone-300 text-stone-700 uppercase">
                            {isIncome ? 'Uang Masuk' : tx.category}
                          </span>
                          {tx.tag && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 bg-[#1A1A1A] text-white uppercase">
                              {tx.tag}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* User Agenda Section */}
                  {activeDailyData.evs.map((ev) => (
                    <div
                      key={ev.id}
                      className="bg-white border-2 border-[#1A1A1A] border-l-4 border-l-[#FFE66D] p-3 flex justify-between items-center gap-2"
                    >
                      <div className="flex gap-2.5 items-start min-w-0">
                        <div className="p-1.5 bg-[#FFE66D] border border-[#1A1A1A] shrink-0 text-[#1A1A1A] mt-0.5">
                          {ev.type === 'reminder' ? (
                            <Bell className="h-3.5 w-3.5" />
                          ) : ev.type === 'target' ? (
                            <Target className="h-3.5 w-3.5" />
                          ) : (
                            <Info className="h-3.5 w-3.5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-xs text-[#1A1A1A] leading-snug break-words">
                            {ev.title}
                          </h4>
                          {ev.amount ? (
                            <p className="text-[11px] font-semibold text-stone-600 mt-0.5 tabular-nums">
                              Estimasi: {formatIDR(ev.amount)}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEvent(ev);
                            setTitle(ev.title);
                            setEventType(ev.type);
                            setAmount(ev.amount ? String(ev.amount) : '');
                            setShowForm(true);
                          }}
                          title="Edit Agenda"
                          aria-label="Edit Agenda"
                          className="h-9 w-9 flex items-center justify-center text-[#1A1A1A] bg-white hover:bg-[#FFE66D] border-2 border-[#1A1A1A] cursor-pointer transition-colors"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEvent(ev.id)}
                          title="Hapus Agenda"
                          aria-label="Hapus Agenda"
                          className="h-9 w-9 flex items-center justify-center text-[#DC2626] bg-white hover:bg-[#FF6B6B] hover:text-white border-2 border-[#1A1A1A] cursor-pointer transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>

            {/* Quick Add Toggle */}
            <div className="mt-4 border-t-2 border-stone-200 pt-4">
              {!showForm ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingEvent(null);
                    setTitle('');
                    setEventType('reminder');
                    setAmount('');
                    setShowForm(true);
                  }}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 bg-[#FFE66D] hover:bg-[#ffdf4d] brutal-border shadow-[2px_2px_0px_#1A1A1A] active:translate-y-0.5 active:shadow-none font-bold text-xs uppercase tracking-wider text-[#1A1A1A] cursor-pointer transition-transform"
                >
                  <PlusCircle className="h-4 w-4 shrink-0" />
                  <span>Tambah Agenda</span>
                </button>
              ) : (
                <form
                  onSubmit={handleSubmitEvent}
                  className="space-y-3 bg-[#FDFCF8] brutal-border shadow-[2px_2px_0px_#1A1A1A] p-3.5"
                >
                  <div className="flex justify-between items-center border-b border-stone-200 pb-2">
                    <span className="text-xs font-display font-bold text-[#1A1A1A]">
                      {editingEvent ? 'Ubah Agenda' : 'Agenda Baru'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowForm(false);
                        setEditingEvent(null);
                        setTitle('');
                        setAmount('');
                      }}
                      aria-label="Tutup form agenda"
                      className="h-9 w-9 border-2 border-[#1A1A1A] bg-white hover:bg-[#FF6B6B] hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {!editingEvent && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-stone-600">Isian Cepat:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {PRESETS.map((p) => (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() => {
                              setTitle(p.title);
                              setEventType(p.type);
                              setAmount(p.amount);
                            }}
                            className="min-h-[34px] text-[11px] font-bold bg-white text-[#1A1A1A] hover:bg-[#FFE66D] border-2 border-[#1A1A1A] px-2.5 cursor-pointer transition-colors"
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-bold mb-1 text-[#1A1A1A]">
                      Nama Agenda
                    </label>
                    <input
                      required
                      type="text"
                      className="w-full min-h-[42px] bg-white px-2.5 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A] font-semibold text-xs border-2 border-[#1A1A1A]"
                      placeholder="Contoh: Belanja kuota bulanan"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold mb-1 text-[#1A1A1A]">
                        Jenis
                      </label>
                      <select
                        className="w-full min-h-[42px] bg-white px-2.5 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A] font-semibold text-xs border-2 border-[#1A1A1A]"
                        value={eventType}
                        onChange={(e) => setEventType(e.target.value as CalendarEvent['type'])}
                      >
                        <option value="reminder">Pengingat / Sewa</option>
                        <option value="target">Rencana Tabung</option>
                        <option value="info">Kegiatan Lain</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold mb-1 text-[#1A1A1A]">
                        Estimasi (Rp)
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        className="w-full min-h-[42px] bg-white px-2.5 focus:outline-none focus:ring-2 focus:ring-[#1A1A1A] font-semibold text-xs border-2 border-[#1A1A1A] tabular-nums"
                        placeholder="0"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[44px] bg-[#1A1A1A] hover:bg-black text-white font-bold text-xs uppercase tracking-wider border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#FFE66D] active:translate-y-0.5 active:shadow-none cursor-pointer transition-transform"
                  >
                    {editingEvent ? 'Simpan Perubahan' : 'Simpan Agenda'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
