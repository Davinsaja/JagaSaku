import React, { useMemo, useState } from 'react';
import { useStore } from '../store';
import { formatIDR, cn } from '../lib/utils';
import { GlobalSearchTrigger } from '../components/GlobalSearchModal';
import {
  calculateCycleSummary,
  evaluateSurvivalStatus,
  getTransactionsInCycle,
  groupTransactionsByWeek,
  getPreviousCycle,
  isIncomeTransaction,
  toSafeAmount,
} from '../lib/cycleUtils';
import {
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  Loader2,
} from 'lucide-react';

export function Reports() {
  const { state, user } = useStore();
  const { transactions, settings, bills } = state;
  const [exportError, setExportError] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const {
    cycle,
    currentTxs,
    allowanceAmount,
    totalIncome,
    totalSpent,
    totalAvailable,
    remaining,
    dailySafeBudget,
  } = useMemo(
    () => calculateCycleSummary(settings.allowanceAmount, transactions, settings.cycleStartDate),
    [settings.allowanceAmount, transactions, settings.cycleStartDate]
  );

  const survival = useMemo(
    () =>
      evaluateSurvivalStatus({
        allowanceAmount,
        totalIncome,
        totalSpent,
        remaining,
        survivalThreshold: settings.survivalThreshold,
      }),
    [allowanceAmount, totalIncome, totalSpent, remaining, settings.survivalThreshold]
  );

  const prevCycle = useMemo(() => getPreviousCycle(settings.cycleStartDate), [settings.cycleStartDate]);
  const prevTxs = useMemo(
    () => getTransactionsInCycle(transactions, prevCycle.start, prevCycle.end),
    [transactions, prevCycle]
  );

  const prevTotalSpent = useMemo(
    () => prevTxs.filter((t) => !isIncomeTransaction(t)).reduce((acc, t) => acc + toSafeAmount(t.amount), 0),
    [prevTxs]
  );

  const daysPassed = Math.max(0, cycle.daysTotal - cycle.daysRemaining);
  const avgPerDay = daysPassed > 0 ? totalSpent / daysPassed : 0;
  const projectedDepletion =
    remaining <= 0 ? 0 : avgPerDay > 0 ? Math.floor(remaining / avgPerDay) : 999;

  const spendDiff = prevTotalSpent > 0 ? ((totalSpent - prevTotalSpent) / prevTotalSpent) * 100 : 0;

  const posBreakdown = useMemo(() => {
    const totals = currentTxs
      .filter((t) => !isIncomeTransaction(t))
      .reduce(
        (acc, t) => {
          const cat = (t.category || '').trim().toLowerCase();
          if (cat === 'wajib' || cat === 'fleksibel' || cat === 'darurat') {
            acc[cat] += toSafeAmount(t.amount);
          } else {
            acc.fleksibel += toSafeAmount(t.amount);
          }
          return acc;
        },
        { wajib: 0, fleksibel: 0, darurat: 0 }
      );

    return [
      { key: 'wajib', name: 'Wajib', value: totals.wajib, color: 'bg-[#FFE66D]' },
      { key: 'fleksibel', name: 'Fleksibel', value: totals.fleksibel, color: 'bg-[#4ECDC4]' },
      { key: 'darurat', name: 'Darurat', value: totals.darurat, color: 'bg-[#FF6B6B]' },
    ];
  }, [currentTxs]);

  const weeklyData = useMemo(
    () => groupTransactionsByWeek(currentTxs, cycle.start),
    [currentTxs, cycle.start]
  );
  const maxWeeklyAmount = useMemo(
    () => Math.max(0, ...weeklyData.map((w) => w.amount)),
    [weeklyData]
  );

  const tagData = useMemo(() => {
    const totals: Record<string, number> = {};
    currentTxs
      .filter((t) => !isIncomeTransaction(t))
      .forEach((t) => {
        const tag = t.tag || t.category;
        totals[tag] = (totals[tag] || 0) + toSafeAmount(t.amount);
      });

    return Object.entries(totals)
      .map(([name, value]) => ({ name, value: Number(value) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [currentTxs]);

  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const unpaidBillsCount = bills.filter((b) => !(b.isPaid && b.lastPaidMonth === currentMonthKey)).length;

  const statusNote = useMemo(() => {
    if (survival.isDeficit) {
      return {
        tone: 'danger' as const,
        text: 'Saldo sudah minus. Tahan dulu pengeluaran yang tidak mendesak.',
      };
    }
    if (survival.isCriticalSurvival) {
      return {
        tone: 'danger' as const,
        text: `Mode Survival aktif. Jaga pengeluaran maksimal ${formatIDR(dailySafeBudget)}/hari sampai kiriman berikutnya.`,
      };
    }
    if (survival.isConfigWarning) {
      return {
        tone: 'warning' as const,
        text: 'Ambang Mode Survival disetel ≥ uang bulanan sehingga pengingat langsung menyala. Sesuaikan di Pengaturan jika perlu.',
      };
    }
    if (totalSpent === 0) {
      return {
        tone: 'good' as const,
        text: 'Belum ada pengeluaran di periode ini. Saldo masih utuh.',
      };
    }
    if (projectedDepletion < cycle.daysRemaining) {
      return {
        tone: 'warning' as const,
        text: `Dengan rata-rata saat ini, saldo diperkirakan habis ${cycle.daysRemaining - projectedDepletion} hari lebih cepat.`,
      };
    }
    return {
      tone: 'good' as const,
      text: 'Pola pengeluaran aman. Saldo cukup sampai kiriman berikutnya.',
    };
  }, [survival.isDeficit, survival.isCriticalSurvival, survival.isConfigWarning, dailySafeBudget, totalSpent, projectedDepletion, cycle.daysRemaining]);

  const capitalizedUserName = useMemo(() => {
    const rawName = (user?.displayName || user?.email?.split('@')[0] || 'Pengguna').trim();
    return rawName
      .split(/\s+/)
      .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ''))
      .join(' ');
  }, [user]);

  const handleDownloadPdf = async () => {
    if (isExportingPdf) return;
    setExportError('');
    setIsExportingPdf(true);
    try {
      const { generateSimpleReportPdf } = await import('../lib/pdfGenerator');
      const pdf = generateSimpleReportPdf(state, currentTxs, capitalizedUserName, cycle);
      pdf.save(
        `Laporan_JagaSaku_${capitalizedUserName}_${new Date().toLocaleDateString('id-ID').replace(/\//g, '-')}.pdf`
      );
    } catch (err) {
      console.error('Failed to generate PDF', err);
      setExportError('Gagal mengunduh PDF. Silakan coba lagi.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadCSV = () => {
    setExportError('');
    try {
      const DELIMITER = ';';
      const escapeCSV = (val: string | number | undefined) => {
        if (val === undefined || val === null) return '';
        let str = String(val);
        if (typeof val === 'string' && /^[=+\-@\t\r]/.test(str)) {
          str = `'${str}`;
        }
        if (str.includes(DELIMITER) || str.includes('"') || str.includes('\n') || str.includes('\r')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const toRow = (cols: (string | number | undefined)[]) => cols.map(escapeCSV).join(DELIMITER);

      const dateFmt: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' };
      const periodText = `${cycle.start.toLocaleDateString('id-ID', dateFmt)} - ${cycle.end.toLocaleDateString('id-ID', dateFmt)}`;

      const sortedTxs = [...currentTxs].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
      );

      const formatPos = (cat: string, isIncome: boolean) => {
        if (isIncome) return 'Pemasukan';
        const c = (cat || '').trim().toLowerCase();
        if (c === 'wajib') return 'Wajib';
        if (c === 'fleksibel') return 'Fleksibel';
        if (c === 'darurat') return 'Darurat';
        return c ? c.charAt(0).toUpperCase() + c.slice(1) : '-';
      };

      const lines: string[] = [
        toRow(['Laporan Keuangan JagaSaku']),
        toRow(['Nama', capitalizedUserName]),
        toRow(['Periode', periodText]),
        '',
        toRow(['No', 'Tanggal', 'Keterangan', 'Pos', 'Kategori', 'Pemasukan (Rp)', 'Pengeluaran (Rp)']),
      ];

      sortedTxs.forEach((t, idx) => {
        const d = new Date(t.date);
        const formattedDate = Number.isNaN(d.getTime())
          ? t.date
          : d.toLocaleDateString('id-ID', dateFmt);
        const isIncome = isIncomeTransaction(t);
        const amt = toSafeAmount(t.amount);
        lines.push(
          toRow([
            idx + 1,
            formattedDate,
            t.description || '-',
            formatPos(t.category, isIncome),
            isIncome ? 'Uang Masuk' : t.tag || '-',
            isIncome ? amt : '',
            isIncome ? '' : amt,
          ])
        );
      });

      if (sortedTxs.length === 0) {
        lines.push(toRow(['-', '-', 'Belum ada transaksi pada periode ini', '-', '-', '', '']));
      }

      lines.push('');
      lines.push(toRow(['Ringkasan Periode', 'Nominal (Rp)']));
      lines.push(toRow(['Kiriman Bulanan', toSafeAmount(settings.allowanceAmount)]));
      lines.push(toRow(['Pemasukan Tambahan', totalIncome]));
      lines.push(toRow(['Total Uang Masuk', totalAvailable]));
      lines.push(toRow(['Total Pengeluaran', totalSpent]));
      lines.push(toRow(['Sisa Saldo Periode Ini', remaining]));

      const csvStr = lines.join('\r\n');
      const blob = new Blob(['\uFEFF' + csvStr], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeName = capitalizedUserName.replace(/\s+/g, '_');
      link.setAttribute('href', url);
      link.setAttribute(
        'download',
        `Laporan_JagaSaku_${safeName}_${new Date().toLocaleDateString('id-ID').replace(/\//g, '-')}.csv`
      );
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export CSV', err);
      setExportError('Gagal mengekspor data CSV.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-4 sm:space-y-5 pb-8">
      {/* Compact Header + Direct Download Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-[#1A1A1A] pb-3.5">
        <div className="min-w-0">
          <h1 className="hidden md:block text-2xl font-display font-bold text-[#1A1A1A] tracking-tight">
            Laporan Keuangan
          </h1>
          <div className="flex items-center gap-1.5 text-xs font-bold text-stone-600 md:mt-1">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#1A1A1A]" />
            <span>
              Periode:{' '}
              <strong className="text-[#1A1A1A]">
                {cycle.start.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} –{' '}
                {cycle.end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isExportingPdf}
            className="flex-1 sm:flex-none min-h-[44px] bg-[#1A1A1A] text-white border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] px-4 font-bold text-xs inline-flex items-center justify-center gap-2 hover:-translate-y-0.5 transition-transform whitespace-nowrap disabled:opacity-60 cursor-pointer"
          >
            {isExportingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            ) : (
              <Download className="h-4 w-4 shrink-0" />
            )}
            <span>{isExportingPdf ? 'Menyiapkan PDF...' : 'Unduh PDF'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCSV}
            title="Unduh tabel untuk Excel / Google Sheets (.csv)"
            className="min-h-[44px] bg-white text-[#1A1A1A] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] px-3.5 font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-stone-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" />
            <span>Excel (CSV)</span>
          </button>
          <GlobalSearchTrigger className="hidden md:inline-flex" />
        </div>
      </div>

      {exportError && (
        <div role="alert" className="bg-[#FF6B6B]/12 border-2 border-[#FF6B6B] px-3 py-2 text-xs font-bold text-[#B91C1C]">
          {exportError}
        </div>
      )}

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#4ECDC4] p-3 sm:p-4 brutal-border shadow-[2px_2px_0px_#1A1A1A] flex flex-col justify-between gap-2 min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wide bg-white px-2 py-0.5 border border-[#1A1A1A] self-start">
            Total Masuk
          </span>
          <div className="min-w-0">
            <p className="font-display font-bold text-[14px] min-[400px]:text-base sm:text-lg leading-tight tabular-nums break-words">
              {formatIDR(totalAvailable)}
            </p>
            {totalIncome > 0 && (
              <p className="text-[10px] font-bold mt-0.5 text-stone-800">+{formatIDR(totalIncome)} tambahan</p>
            )}
          </div>
        </div>

        <div className="bg-[#FFE66D] p-3 sm:p-4 brutal-border shadow-[2px_2px_0px_#1A1A1A] flex flex-col justify-between gap-2 min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wide bg-white px-2 py-0.5 border border-[#1A1A1A] self-start">
            Total Keluar
          </span>
          <div className="min-w-0">
            <p className="font-display font-bold text-[14px] min-[400px]:text-base sm:text-lg leading-tight tabular-nums break-words">
              {formatIDR(totalSpent)}
            </p>
            {spendDiff !== 0 && (
              <p className="text-[10px] font-bold mt-0.5 text-stone-800">
                {spendDiff > 0 ? '+' : ''}
                {spendDiff.toFixed(0)}% vs bln lalu
              </p>
            )}
          </div>
        </div>

        <div
          className={cn(
            'p-3 sm:p-4 brutal-border shadow-[2px_2px_0px_#1A1A1A] flex flex-col justify-between gap-2 min-w-0',
            survival.isDeficit
              ? 'bg-[#1A1A1A] text-white'
              : survival.isConfigWarning
                ? 'bg-[#FFE66D] text-[#1A1A1A]'
                : survival.isCriticalSurvival
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#10B981] text-white'
          )}
        >
          <span className="text-[10px] font-bold uppercase tracking-wide bg-white text-[#1A1A1A] px-2 py-0.5 border border-[#1A1A1A] self-start">
            Sisa Saldo
          </span>
          <div className="min-w-0">
            <p className="font-display font-bold text-[14px] min-[400px]:text-base sm:text-lg leading-tight tabular-nums break-words">
              {formatIDR(remaining)}
            </p>
            <p className="text-[10px] font-bold mt-0.5 opacity-95">{cycle.daysRemaining} hari lagi</p>
          </div>
        </div>

        <div className="bg-white p-3 sm:p-4 brutal-border shadow-[2px_2px_0px_#1A1A1A] flex flex-col justify-between gap-2 min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wide bg-[#1A1A1A] text-white px-2 py-0.5 border border-[#1A1A1A] self-start">
            Rata Harian
          </span>
          <div className="min-w-0">
            <p className="font-display font-bold text-[14px] min-[400px]:text-base sm:text-lg leading-tight tabular-nums break-words">
              {formatIDR(avgPerDay)}
            </p>
            <p className="text-[10px] font-bold mt-0.5 text-stone-500 break-words">
              Batas: {formatIDR(dailySafeBudget)}
            </p>
          </div>
        </div>
      </div>

      {/* Ringkasan Status (1 compact bar) */}
      <div
        className={cn(
          'p-3.5 border-2 border-[#1A1A1A] flex items-start gap-2.5',
          statusNote.tone === 'good'
            ? 'bg-emerald-50'
            : statusNote.tone === 'danger'
              ? 'bg-red-50'
              : 'bg-amber-50'
        )}
      >
        {statusNote.tone === 'good' ? (
          <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle
            className={cn('h-4 w-4 shrink-0 mt-0.5', statusNote.tone === 'danger' ? 'text-[#FF6B6B]' : 'text-[#F59E0B]')}
          />
        )}
        <div className="text-xs font-bold text-[#1A1A1A] leading-snug">
          <span>{statusNote.text}</span>
          {unpaidBillsCount > 0 && (
            <span className="block text-stone-600 font-medium mt-0.5">
              Catatan: masih ada {unpaidBillsCount} tagihan bulan ini yang belum lunas.
            </span>
          )}
        </div>
      </div>

      {/* Lightweight Breakdown: Pos & Mingguan (no heavy SVG charts) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Pengeluaran per Pos */}
        <div className="bg-white p-4 brutal-border shadow-[2px_2px_0px_#1A1A1A] space-y-3">
          <h2 className="font-display font-bold text-sm text-[#1A1A1A] border-b-2 border-[#1A1A1A] pb-1.5 inline-block">
            Pengeluaran per Pos
          </h2>
          {totalSpent === 0 ? (
            <p className="text-xs font-medium text-stone-400 py-4 text-center">Belum ada pengeluaran</p>
          ) : (
            <div className="space-y-3 tabular-nums">
              {posBreakdown.map((item) => {
                const pct = totalSpent > 0 ? Math.round((item.value / totalSpent) * 100) : 0;
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>
                        {item.name} <span className="text-stone-500 font-medium">({pct}%)</span>
                      </span>
                      <span className="font-display">{formatIDR(item.value)}</span>
                    </div>
                    <div className="w-full h-2.5 bg-stone-100 border border-[#1A1A1A] overflow-hidden">
                      <div className={cn('h-full', item.color)} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pengeluaran Mingguan */}
        <div className="bg-white p-4 brutal-border shadow-[2px_2px_0px_#1A1A1A] space-y-3">
          <h2 className="font-display font-bold text-sm text-[#1A1A1A] border-b-2 border-[#1A1A1A] pb-1.5 inline-block">
            Pengeluaran Mingguan
          </h2>
          {maxWeeklyAmount === 0 ? (
            <p className="text-xs font-medium text-stone-400 py-4 text-center">Belum ada pengeluaran</p>
          ) : (
            <div className="space-y-3 tabular-nums">
              {weeklyData.map((week) => {
                const widthPct = maxWeeklyAmount > 0 ? Math.round((week.amount / maxWeeklyAmount) * 100) : 0;
                return (
                  <div key={week.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{week.name}</span>
                      <span className="font-display">{formatIDR(week.amount)}</span>
                    </div>
                    <div className="w-full h-2.5 bg-stone-100 border border-[#1A1A1A] overflow-hidden">
                      <div className="h-full bg-[#1A1A1A]" style={{ width: `${widthPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Top Kategori / Tag */}
      <div className="bg-white p-4 brutal-border shadow-[2px_2px_0px_#1A1A1A] space-y-3">
        <h2 className="font-display font-bold text-sm text-[#1A1A1A] border-b-2 border-[#1A1A1A] pb-1.5 inline-block">
          Kategori Terbanyak
        </h2>
        {tagData.length === 0 ? (
          <p className="text-xs font-medium text-stone-400 py-3 text-center">Belum ada data pengeluaran</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 tabular-nums">
            {tagData.map((item) => {
              const pct = totalSpent > 0 ? Math.round((item.value / totalSpent) * 100) : 0;
              return (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-2 px-3 py-2 border-2 border-[#1A1A1A] bg-[#FDFCF8]"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-bold uppercase text-[#1A1A1A] break-words leading-snug block">
                      {item.name}
                    </span>
                    <span className="text-[10px] font-medium text-stone-500">{pct}% dari total keluar</span>
                  </div>
                  <span className="font-display font-bold text-xs sm:text-sm text-[#1A1A1A] shrink-0">
                    {formatIDR(item.value)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
