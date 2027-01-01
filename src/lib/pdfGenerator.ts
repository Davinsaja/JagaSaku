import { jsPDF } from 'jspdf';
import { AppState, Transaction } from '../types';
import { formatIDR } from './utils';
import { isIncomeTransaction, toSafeAmount } from './cycleUtils';

const MARGIN = 44;
const PAGE_WIDTH = 595.28;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2; // 507.28pt
const MAX_Y = 785;
const ROW_H = 19;

function ensureSpace(doc: jsPDF, currentY: number, neededHeight: number): number {
  if (currentY + neededHeight > MAX_Y) {
    doc.addPage();
    return 48;
  }
  return currentY;
}

function fitText(doc: jsPDF, text: string, maxWidth: number): string {
  const clean = (text || '-').replace(/\s+/g, ' ').trim();
  if (!clean) return '-';
  if (doc.getTextWidth(clean) <= maxWidth) return clean;
  const ellipsis = '...';
  let cut = clean;
  while (cut.length > 1 && doc.getTextWidth(cut + ellipsis) > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return cut.trimEnd() + ellipsis;
}

function formatPosName(category: string, isIncome: boolean): string {
  if (isIncome) return 'Pemasukan';
  const c = (category || '').trim().toLowerCase();
  if (c === 'wajib') return 'Wajib';
  if (c === 'fleksibel') return 'Fleksibel';
  if (c === 'darurat') return 'Darurat';
  return c ? c.charAt(0).toUpperCase() + c.slice(1) : '-';
}

function drawKeyValueTableHeader(
  doc: jsPDF,
  y: number,
  leftTitle: string,
  rightTitle: string
): number {
  doc.setFillColor(244, 244, 240);
  doc.rect(MARGIN, y, CONTENT_WIDTH, ROW_H, 'F');
  doc.setDrawColor(26, 26, 26);
  doc.setLineWidth(0.8);
  doc.rect(MARGIN, y, CONTENT_WIDTH, ROW_H);

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(26, 26, 26);
  doc.text(leftTitle, MARGIN + 8, y + 12.5);
  doc.text(rightTitle, PAGE_WIDTH - MARGIN - 8, y + 12.5, { align: 'right' });
  return y + ROW_H;
}

function drawKeyValueRow(
  doc: jsPDF,
  y: number,
  leftText: string,
  rightText: string,
  options?: {
    bold?: boolean;
    fill?: [number, number, number];
    rightColor?: [number, number, number];
    isLast?: boolean;
  }
): number {
  const { bold = false, fill, rightColor, isLast = false } = options || {};
  if (fill) {
    doc.setFillColor(fill[0], fill[1], fill[2]);
    doc.rect(MARGIN, y, CONTENT_WIDTH, ROW_H, 'F');
  }

  // Left & right outer border
  doc.setDrawColor(26, 26, 26);
  doc.setLineWidth(0.8);
  doc.line(MARGIN, y, MARGIN, y + ROW_H);
  doc.line(PAGE_WIDTH - MARGIN, y, PAGE_WIDTH - MARGIN, y + ROW_H);

  // Bottom border
  if (isLast) {
    doc.setDrawColor(26, 26, 26);
    doc.setLineWidth(0.8);
  } else {
    doc.setDrawColor(220, 220, 220);
    doc.setLineWidth(0.5);
  }
  doc.line(MARGIN, y + ROW_H, PAGE_WIDTH - MARGIN, y + ROW_H);

  doc.setFont('Helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(9);
  doc.setTextColor(26, 26, 26);
  doc.text(leftText, MARGIN + 8, y + 12.5);

  if (rightColor) {
    doc.setTextColor(rightColor[0], rightColor[1], rightColor[2]);
  }
  doc.text(rightText, PAGE_WIDTH - MARGIN - 8, y + 12.5, { align: 'right' });

  return y + ROW_H;
}

export function generateSimpleReportPdf(
  state: AppState,
  currentTxs: Transaction[],
  userName: string,
  cycle: { start: Date; end: Date; daysTotal: number; daysRemaining?: number }
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const allowanceAmount = toSafeAmount(state.settings.allowanceAmount);
  const extraIncome = currentTxs
    .filter(isIncomeTransaction)
    .reduce((sum, t) => sum + toSafeAmount(t.amount), 0);
  const totalIn = allowanceAmount + extraIncome;
  const totalOut = currentTxs
    .filter((t) => !isIncomeTransaction(t))
    .reduce((sum, t) => sum + toSafeAmount(t.amount), 0);
  const remaining = totalIn - totalOut;
  const daysPassed = Math.max(1, cycle.daysTotal - (cycle.daysRemaining ?? 0));
  const avgDaily = totalOut / daysPassed;

  const dateFmt: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' };
  const periodText = `${cycle.start.toLocaleDateString('id-ID', dateFmt)} - ${cycle.end.toLocaleDateString('id-ID', dateFmt)}`;
  const printedAt = new Date().toLocaleDateString('id-ID', dateFmt);

  let y = 46;

  // Title Header
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(26, 26, 26);
  doc.text('LAPORAN KEUANGAN JAGASAKU', MARGIN, y);
  y += 16;

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(85, 85, 85);
  doc.text(`Nama: ${userName}   |   Periode: ${periodText}   |   Dicetak: ${printedAt}`, MARGIN, y);
  y += 10;

  doc.setDrawColor(26, 26, 26);
  doc.setLineWidth(1.2);
  doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);
  y += 18;

  // 1. Ringkasan Keuangan (Boxed Table)
  y = drawKeyValueTableHeader(doc, y, 'Ringkasan Keuangan', 'Nominal');
  y = drawKeyValueRow(doc, y, 'Kiriman Bulanan', formatIDR(allowanceAmount));
  y = drawKeyValueRow(doc, y, 'Pemasukan Tambahan', formatIDR(extraIncome), {
    fill: [250, 250, 249],
  });
  y = drawKeyValueRow(doc, y, 'Total Uang Masuk', formatIDR(totalIn), { bold: true });
  y = drawKeyValueRow(doc, y, 'Total Pengeluaran', formatIDR(totalOut), {
    fill: [250, 250, 249],
  });
  y = drawKeyValueRow(doc, y, 'Rata-rata Pengeluaran / Hari', formatIDR(avgDaily));
  y = drawKeyValueRow(doc, y, 'Sisa Saldo Periode Ini', formatIDR(remaining), {
    bold: true,
    fill: remaining < 0 ? [254, 242, 242] : [240, 253, 244],
    rightColor: remaining < 0 ? [185, 28, 28] : [4, 120, 87],
    isLast: true,
  });
  y += 18;

  // 2. Pengeluaran per Pos (3-Column Boxed Table)
  y = ensureSpace(doc, y, 120);
  const posCol1 = 270;
  const posCol2 = 90;

  // Pos Table Header
  doc.setFillColor(244, 244, 240);
  doc.rect(MARGIN, y, CONTENT_WIDTH, ROW_H, 'F');
  doc.setDrawColor(26, 26, 26);
  doc.setLineWidth(0.8);
  doc.rect(MARGIN, y, CONTENT_WIDTH, ROW_H);
  doc.setDrawColor(210, 210, 210);
  doc.setLineWidth(0.5);
  doc.line(MARGIN + posCol1, y, MARGIN + posCol1, y + ROW_H);
  doc.line(MARGIN + posCol1 + posCol2, y, MARGIN + posCol1 + posCol2, y + ROW_H);

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(26, 26, 26);
  doc.text('Pengeluaran per Pos', MARGIN + 8, y + 12.5);
  doc.text('Porsi', MARGIN + posCol1 + posCol2 - 8, y + 12.5, { align: 'right' });
  doc.text('Nominal', PAGE_WIDTH - MARGIN - 8, y + 12.5, { align: 'right' });
  y += ROW_H;

  const byPos: Record<'wajib' | 'fleksibel' | 'darurat', number> = {
    wajib: 0,
    fleksibel: 0,
    darurat: 0,
  };
  currentTxs
    .filter((t) => !isIncomeTransaction(t))
    .forEach((t) => {
      const cat = (t.category || '').toLowerCase();
      if (cat === 'wajib' || cat === 'fleksibel' || cat === 'darurat') {
        byPos[cat] += toSafeAmount(t.amount);
      } else {
        byPos.fleksibel += toSafeAmount(t.amount);
      }
    });

  const posLabels: { key: 'wajib' | 'fleksibel' | 'darurat'; label: string }[] = [
    { key: 'wajib', label: 'Pos Wajib' },
    { key: 'fleksibel', label: 'Pos Fleksibel' },
    { key: 'darurat', label: 'Pos Darurat' },
  ];

  posLabels.forEach(({ key, label }, idx) => {
    const val = byPos[key];
    const pct = totalOut > 0 ? Math.round((val / totalOut) * 100) : 0;

    if (idx % 2 === 1) {
      doc.setFillColor(250, 250, 249);
      doc.rect(MARGIN, y, CONTENT_WIDTH, ROW_H, 'F');
    }

    doc.setDrawColor(26, 26, 26);
    doc.setLineWidth(0.8);
    doc.line(MARGIN, y, MARGIN, y + ROW_H);
    doc.line(PAGE_WIDTH - MARGIN, y, PAGE_WIDTH - MARGIN, y + ROW_H);

    doc.setDrawColor(225, 225, 225);
    doc.setLineWidth(0.5);
    doc.line(MARGIN + posCol1, y, MARGIN + posCol1, y + ROW_H);
    doc.line(MARGIN + posCol1 + posCol2, y, MARGIN + posCol1 + posCol2, y + ROW_H);
    doc.line(MARGIN, y + ROW_H, PAGE_WIDTH - MARGIN, y + ROW_H);

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(26, 26, 26);
    doc.text(label, MARGIN + 8, y + 12.5);
    doc.text(`${pct}%`, MARGIN + posCol1 + posCol2 - 8, y + 12.5, { align: 'right' });
    doc.text(formatIDR(val), PAGE_WIDTH - MARGIN - 8, y + 12.5, { align: 'right' });
    y += ROW_H;
  });

  // Pos Table Total Footer
  doc.setFillColor(244, 244, 240);
  doc.rect(MARGIN, y, CONTENT_WIDTH, ROW_H, 'F');
  doc.setDrawColor(26, 26, 26);
  doc.setLineWidth(0.8);
  doc.rect(MARGIN, y, CONTENT_WIDTH, ROW_H);
  doc.setDrawColor(210, 210, 210);
  doc.setLineWidth(0.5);
  doc.line(MARGIN + posCol1, y, MARGIN + posCol1, y + ROW_H);
  doc.line(MARGIN + posCol1 + posCol2, y, MARGIN + posCol1 + posCol2, y + ROW_H);

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(26, 26, 26);
  doc.text('Total Pengeluaran', MARGIN + 8, y + 12.5);
  doc.text(totalOut > 0 ? '100%' : '0%', MARGIN + posCol1 + posCol2 - 8, y + 12.5, { align: 'right' });
  doc.text(formatIDR(totalOut), PAGE_WIDTH - MARGIN - 8, y + 12.5, { align: 'right' });
  y += ROW_H + 18;

  // 3. Daftar Transaksi (Clean 5-Column Boxed Table)
  y = ensureSpace(doc, y, 70);
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(26, 26, 26);
  doc.text(`Daftar Transaksi (${currentTxs.length})`, MARGIN, y);
  y += 8;

  if (currentTxs.length === 0) {
    doc.setDrawColor(26, 26, 26);
    doc.setLineWidth(0.8);
    doc.rect(MARGIN, y, CONTENT_WIDTH, 28);
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(110, 110, 110);
    doc.text('Belum ada transaksi pada periode ini.', PAGE_WIDTH / 2, y + 17, { align: 'center' });
  } else {
    const sortedTxs = [...currentTxs].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    // Column widths sum to CONTENT_WIDTH (507.28pt)
    const wNo = 28;
    const wDate = 64;
    const wDesc = 205;
    const wPos = 104;
    const xDate = MARGIN + wNo;
    const xDesc = xDate + wDate;
    const xPos = xDesc + wDesc;
    const xAmt = xPos + wPos;

    const drawTxHeader = (topY: number) => {
      doc.setFillColor(244, 244, 240);
      doc.rect(MARGIN, topY, CONTENT_WIDTH, ROW_H, 'F');
      doc.setDrawColor(26, 26, 26);
      doc.setLineWidth(0.8);
      doc.rect(MARGIN, topY, CONTENT_WIDTH, ROW_H);

      doc.setDrawColor(210, 210, 210);
      doc.setLineWidth(0.5);
      doc.line(xDate, topY, xDate, topY + ROW_H);
      doc.line(xDesc, topY, xDesc, topY + ROW_H);
      doc.line(xPos, topY, xPos, topY + ROW_H);
      doc.line(xAmt, topY, xAmt, topY + ROW_H);

      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(26, 26, 26);
      doc.text('No', MARGIN + wNo / 2, topY + 12.5, { align: 'center' });
      doc.text('Tanggal', xDate + 6, topY + 12.5);
      doc.text('Keterangan', xDesc + 6, topY + 12.5);
      doc.text('Pos / Kategori', xPos + 6, topY + 12.5);
      doc.text('Nominal', PAGE_WIDTH - MARGIN - 6, topY + 12.5, { align: 'right' });
      return topY + ROW_H;
    };

    y = drawTxHeader(y);

    sortedTxs.forEach((tx, idx) => {
      if (y + ROW_H > MAX_Y) {
        // Close table bottom border neatly before breaking page
        doc.setDrawColor(26, 26, 26);
        doc.setLineWidth(0.8);
        doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);

        doc.addPage();
        y = drawTxHeader(48);
      }

      const d = new Date(tx.date);
      const dateLabel = Number.isNaN(d.getTime())
        ? '-'
        : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
      const isIncome = isIncomeTransaction(tx);
      const posName = formatPosName(tx.category, isIncome);
      const tagPart = !isIncome && tx.tag ? ` • ${tx.tag}` : '';
      const posLabel = `${posName}${tagPart}`;
      const amountLabel = `${isIncome ? '+' : '-'} ${formatIDR(toSafeAmount(tx.amount))}`;

      if (idx % 2 === 1) {
        doc.setFillColor(250, 250, 249);
        doc.rect(MARGIN, y, CONTENT_WIDTH, ROW_H, 'F');
      }

      // Outer left/right borders
      doc.setDrawColor(26, 26, 26);
      doc.setLineWidth(0.8);
      doc.line(MARGIN, y, MARGIN, y + ROW_H);
      doc.line(PAGE_WIDTH - MARGIN, y, PAGE_WIDTH - MARGIN, y + ROW_H);

      // Column dividers & row separator
      doc.setDrawColor(225, 225, 225);
      doc.setLineWidth(0.5);
      doc.line(xDate, y, xDate, y + ROW_H);
      doc.line(xDesc, y, xDesc, y + ROW_H);
      doc.line(xPos, y, xPos, y + ROW_H);
      doc.line(xAmt, y, xAmt, y + ROW_H);
      doc.line(MARGIN, y + ROW_H, PAGE_WIDTH - MARGIN, y + ROW_H);

      // Set normal font BEFORE measuring text width for ellipsis
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(90, 90, 90);
      doc.text(String(idx + 1), MARGIN + wNo / 2, y + 12.5, { align: 'center' });

      doc.setTextColor(26, 26, 26);
      doc.text(dateLabel, xDate + 6, y + 12.5);
      doc.text(fitText(doc, tx.description || '-', wDesc - 12), xDesc + 6, y + 12.5);
      doc.text(fitText(doc, posLabel, wPos - 12), xPos + 6, y + 12.5);

      if (isIncome) {
        doc.setTextColor(4, 120, 87);
      } else {
        doc.setTextColor(185, 28, 28);
      }
      doc.setFont('Helvetica', 'bold');
      doc.text(amountLabel, PAGE_WIDTH - MARGIN - 6, y + 12.5, { align: 'right' });

      y += ROW_H;
    });

    // Total Footer Row
    if (y + ROW_H > MAX_Y) {
      doc.setDrawColor(26, 26, 26);
      doc.setLineWidth(0.8);
      doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);
      doc.addPage();
      y = 48;
    }
    doc.setFillColor(244, 244, 240);
    doc.rect(MARGIN, y, CONTENT_WIDTH, ROW_H, 'F');
    doc.setDrawColor(26, 26, 26);
    doc.setLineWidth(0.8);
    doc.rect(MARGIN, y, CONTENT_WIDTH, ROW_H);

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(26, 26, 26);
    doc.text('Total Keluar / Masuk Tercatat', MARGIN + 8, y + 12.5);
    doc.text(
      `+${formatIDR(extraIncome)}  |  -${formatIDR(totalOut)}`,
      PAGE_WIDTH - MARGIN - 6,
      y + 12.5,
      { align: 'right' }
    );
  }

  // Footer
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(210, 210, 210);
    doc.setLineWidth(0.5);
    doc.line(MARGIN, 804, PAGE_WIDTH - MARGIN, 804);
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(`Halaman ${i} dari ${totalPages}`, MARGIN, 818);
    doc.text('JagaSaku', PAGE_WIDTH - MARGIN, 818, { align: 'right' });
  }

  return doc;
}
