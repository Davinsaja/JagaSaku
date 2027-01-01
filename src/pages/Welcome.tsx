import React, { useState } from 'react';
import {
  Flame,
  PieChart,
  Users,
  Coins,
  ArrowRight,
  LogIn,
  ChevronDown,
  ReceiptText,
  FileSpreadsheet,
  Check,
  ShieldCheck,
  Calendar,
} from 'lucide-react';
import { cn } from '../lib/utils';

interface WelcomeProps {
  onGetStarted: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'Bagaimana cara masuk dan menyimpan data saya?',
    a: 'Kamu bisa masuk langsung dengan akun Google atau mendaftar memakai email aktif beserta verifikasi tautan email. Semua catatan tersimpan di akun pribadimu.',
  },
  {
    q: 'Kalau tanggal kiriman saya bukan tanggal 1, apakah bisa diatur?',
    a: 'Bisa. Di Setup Awal maupun menu Pengaturan, kamu dapat menentukan tanggal awal siklus bulanan sesuai jadwal kiriman atau gajianmu agar hitungan aman per hari tetap akurat.',
  },
  {
    q: 'Kapan Mode Survival aktif secara otomatis?',
    a: 'Saat sisa saldo siklusmu menyentuh atau berada di bawah batas minimum yang kamu tentukan sendiri, kartu saldo di Beranda memberi penanda merah dan batas belanja harian yang disarankan.',
  },
  {
    q: 'Apakah laporan bulanan bisa diunduh?',
    a: 'Ya, seluruh riwayat pemasukan, pengeluaran, dan ringkasan pos anggaran di halaman Laporan bisa diekspor langsung ke file CSV maupun PDF.',
  },
];

export function Welcome({ onGetStarted }: WelcomeProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [previewMode, setPreviewMode] = useState<'normal' | 'survival'>('normal');
  const currentYear = new Date().getFullYear();
  const isSurvivalPreview = previewMode === 'survival';

  return (
    <div className="min-h-dvh bg-[#FDFCF8] text-[#1A1A1A] font-sans overflow-x-clip selection:bg-[#FFE66D]">
      {/* 1. Header Navigation Bar — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-30 bg-[#FDFCF8]/95 backdrop-blur-sm border-b-2 border-[#1A1A1A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single Brand Wordmark with Original JagaSaku Icon */}
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A]"
          >
            <img
              src="/favicon.svg?v=2"
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 sm:h-10 sm:w-10 shrink-0"
            />
            <span className="font-display font-bold text-lg sm:text-xl tracking-tight text-[#1A1A1A]">
              JagaSaku
            </span>
          </a>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav
            aria-label="Navigasi landing"
            className="hidden md:flex items-center gap-7 text-sm font-bold text-stone-700"
          >
            <a
              href="#fitur"
              className="hover:text-[#1A1A1A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Fitur
            </a>
            <a
              href="#cara-kerja"
              className="hover:text-[#1A1A1A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Cara Kerja
            </a>
            <a
              href="#bantuan"
              className="hover:text-[#1A1A1A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Bantuan
            </a>
          </nav>

          {/* Zone 3: Single Distinct Tactile Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onGetStarted}
              className="min-h-[42px] px-4 sm:px-5 bg-[#FFE66D] hover:bg-[#ffdf4d] text-[#1A1A1A] brutal-border shadow-[3px_3px_0px_#1A1A1A] hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_#1A1A1A] active:translate-y-0.5 active:shadow-none inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-bold transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="h-4 w-4 shrink-0" />
              <span>Masuk</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Hero Section */}
      <section
        id="top"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 lg:py-20 flex flex-col lg:flex-row items-center gap-9 lg:gap-12 border-b-2 border-[#1A1A1A]"
      >
        {/* Left Hero Copy */}
        <div className="w-full lg:w-1/2 space-y-4 sm:space-y-6">
          <p className="text-xs font-bold text-[#0F766E] tracking-wide">
            Pengatur Uang Harian Mahasiswa &amp; Anak Kos
          </p>

          <h1 className="text-[2.25rem] sm:text-5xl lg:text-[3.4rem] font-display font-bold text-[#1A1A1A] leading-[1.08] tracking-tight text-balance">
            Atur uang kos{' '}
            <span className="bg-[#FFE66D] px-2.5 py-0.5 brutal-border shadow-[4px_4px_0px_#1A1A1A] inline-block my-1">
              tanpa drama
            </span>{' '}
            akhir bulan.
          </h1>

          <p className="text-stone-700 text-[15px] sm:text-lg font-medium leading-relaxed max-w-xl">
            Catat kiriman bulanan sesuai tanggal masuk, pantau batas aman belanja harian, bagi pos wajib hingga dana darurat, kelola tagihan kos, dan hitung patungan teman dalam satu tempat.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onGetStarted}
              className="group min-h-[48px] px-6 sm:px-7 bg-[#4ECDC4] hover:bg-[#3dc2b9] text-[#1A1A1A] brutal-border shadow-[4px_4px_0px_#1A1A1A] hover:-translate-y-0.5 hover:shadow-[6px_6px_0px_#1A1A1A] active:translate-y-0.5 active:shadow-none text-sm font-bold inline-flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap cursor-pointer"
            >
              <span>Mulai Sekarang Gratis</span>
              <ArrowRight className="h-4 w-4 shrink-0 group-hover:translate-x-1 transition-transform duration-200" />
            </button>
            <a
              href="#fitur"
              className="min-h-[48px] px-6 sm:px-7 bg-white hover:bg-stone-100 text-[#1A1A1A] brutal-border shadow-[4px_4px_0px_#1A1A1A] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none text-sm font-bold inline-flex items-center justify-center transition-all duration-200 whitespace-nowrap"
            >
              Lihat Fitur
            </a>
          </div>

          <ul className="grid grid-cols-1 sm:flex sm:flex-wrap items-start sm:items-center gap-y-2 sm:gap-x-5 pt-1 text-xs font-semibold text-stone-700">
            <li className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#0F766E] shrink-0" />
              <span>Masuk cepat dengan Google atau Email</span>
            </li>
            <li className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#0F766E] shrink-0" />
              <span>Ekspor laporan CSV &amp; PDF</span>
            </li>
            <li className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#0F766E] shrink-0" />
              <span>Nyaman di HP &amp; Laptop</span>
            </li>
          </ul>
        </div>

        {/* Right Hero Interactive Preview Stack (Matches Real App Neo-Brutalist Cards) */}
        <div className="w-full lg:w-1/2 flex justify-center">
          <div className="w-full max-w-md space-y-4">
            {/* Interactive Mode Switcher to preview Normal vs Mode Survival */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-stone-600">
                Simulasi tampilan Beranda
              </span>
              <div
                role="tablist"
                aria-label="Simulasi tampilan kartu saldo"
                className="inline-flex p-1 bg-stone-100 brutal-border gap-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isSurvivalPreview}
                  onClick={() => setPreviewMode('normal')}
                  className={cn(
                    'px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer',
                    !isSurvivalPreview
                      ? 'bg-[#FFE66D] text-[#1A1A1A] border border-[#1A1A1A]'
                      : 'text-stone-600 hover:text-[#1A1A1A]'
                  )}
                >
                  Siklus Normal
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isSurvivalPreview}
                  onClick={() => setPreviewMode('survival')}
                  className={cn(
                    'px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer',
                    isSurvivalPreview
                      ? 'bg-[#DC2626] text-white border border-[#1A1A1A]'
                      : 'text-stone-600 hover:text-[#1A1A1A]'
                  )}
                >
                  Mode Survival
                </button>
              </div>
            </div>

            {/* Real-style Hero Balance Card Preview */}
            <div
              key={previewMode}
              className={cn(
                'brutal-border brutal-shadow overflow-hidden animate-step-enter transition-colors duration-200',
                isSurvivalPreview ? 'bg-white' : 'bg-[#FFE66D]'
              )}
            >
              {isSurvivalPreview && (
                <div className="bg-[#DC2626] text-white px-4 py-2 border-b-2 border-[#1A1A1A] flex items-center justify-between gap-2">
                  <span className="bg-[#FFE66D] text-[#1A1A1A] border border-[#1A1A1A] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                    <Flame className="h-3 w-3 text-[#DC2626]" />
                    Mode Survival
                  </span>
                  <span className="bg-white text-[#1A1A1A] border border-[#1A1A1A] px-2 py-0.5 text-[10px] font-bold tabular-nums">
                    5 hr lagi
                  </span>
                </div>
              )}

              <div className="p-4 sm:p-5 space-y-3">
                {!isSurvivalPreview && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="bg-[#1A1A1A] text-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                      Aman Terkendali
                    </span>
                    <span className="bg-white text-[#1A1A1A] border border-[#1A1A1A] px-2 py-0.5 text-[10px] font-bold inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="h-3 w-3" />
                      14 hr lagi
                    </span>
                  </div>
                )}

                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold text-stone-600">Sisa saldo siklus</p>
                    <p className="text-2xl sm:text-3xl font-display font-bold tabular-nums leading-tight text-[#1A1A1A]">
                      {isSurvivalPreview ? 'Rp 145.000' : 'Rp 840.000'}
                    </p>
                    <p
                      className={cn(
                        'text-[11px] font-bold mt-1 tabular-nums',
                        isSurvivalPreview ? 'text-[#DC2626]' : 'text-[#0F766E]'
                      )}
                    >
                      {isSurvivalPreview
                        ? 'Maks Rp 29.000/hari sampai kiriman tiba'
                        : 'Masih aman sampai tanggal kiriman berikutnya'}
                    </p>
                  </div>
                  <div
                    className={cn(
                      'border-2 px-2.5 py-1.5 text-right tabular-nums shrink-0',
                      isSurvivalPreview
                        ? 'bg-[#FFF1F2] border-[#DC2626] text-[#1A1A1A]'
                        : 'bg-white border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-[#1A1A1A]'
                    )}
                  >
                    <p
                      className={cn(
                        'text-[9px] font-bold uppercase',
                        isSurvivalPreview ? 'text-[#DC2626]' : 'text-stone-600'
                      )}
                    >
                      {isSurvivalPreview ? 'Batas/Hari' : 'Aman/Hari'}
                    </p>
                    <p className="text-xs font-display font-bold">
                      {isSurvivalPreview ? 'Rp 29.000' : 'Rp 60.000'}
                    </p>
                  </div>
                </div>

                {/* Progress Bar Preview */}
                <div className="space-y-1">
                  <div className="h-2.5 w-full bg-white border-2 border-[#1A1A1A] overflow-hidden">
                    <div
                      className={cn(
                        'h-full transition-all duration-300',
                        isSurvivalPreview ? 'bg-[#DC2626] w-[88%]' : 'bg-[#1A1A1A] w-[44%]'
                      )}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-bold text-stone-700 tabular-nums">
                    <span>Anggaran terpakai</span>
                    <span>{isSurvivalPreview ? '88%' : '44%'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom 2-card preview row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 space-y-2 transition-transform duration-200 hover:-translate-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1A1A1A]">
                    <Coins className="h-4 w-4 text-[#D97706] shrink-0" />
                    Celengan Target
                  </span>
                  <span className="text-xs font-bold tabular-nums text-[#0F766E]">78%</span>
                </div>
                <p className="text-xs font-semibold text-stone-700">Dana Cadangan Semester</p>
                <div className="w-full h-2.5 bg-stone-100 border border-[#1A1A1A] overflow-hidden">
                  <div className="h-full bg-[#10B981] w-[78%]" />
                </div>
                <p className="text-[11px] font-medium text-stone-500 tabular-nums">
                  Rp 390.000 / Rp 500.000
                </p>
              </div>

              <div className="bg-[#4ECDC4] brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 space-y-2 transition-transform duration-200 hover:-translate-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1A1A1A]">
                    <Users className="h-4 w-4 text-[#1A1A1A] shrink-0" />
                    Patungan WiFi
                  </span>
                  <span className="bg-white border border-[#1A1A1A] px-1.5 py-0.5 text-[10px] font-bold inline-flex items-center gap-0.5">
                    <Check className="h-3 w-3 text-[#0F766E]" />
                    Lunas
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#1A1A1A]">4 dari 4 teman sudah bayar</p>
                <p className="text-[11px] font-bold text-[#1A1A1A]/80 tabular-nums">
                  Rp 75.000 / orang
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Features Section (Asymmetric Bento Grid) */}
      <section
        id="fitur"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 border-b-2 border-[#1A1A1A]"
      >
        <div className="max-w-2xl mb-10 sm:mb-12">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0F766E]">
            Fitur Utama
          </p>
          <h2 className="text-2xl sm:text-4xl font-display font-bold text-[#1A1A1A] mt-1.5 tracking-tight text-balance">
            Semua alat harian agar dompet kos tetap terkendali
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Featured Wide Card */}
          <div className="md:col-span-2 bg-white brutal-border shadow-[4px_4px_0px_#1A1A1A] p-6 sm:p-8 flex flex-col justify-between gap-6 transition-transform duration-200 hover:-translate-y-0.5">
            <div className="space-y-3">
              <div className="h-11 w-11 bg-[#FFE66D] brutal-border shadow-[2px_2px_0px_#1A1A1A] flex items-center justify-center">
                <PieChart className="h-5 w-5 text-[#1A1A1A]" />
              </div>
              <h3 className="text-xl font-display font-bold text-[#1A1A1A]">
                Siklus Kiriman Kustom &amp; Pembagian 3 Pos
              </h3>
              <p className="text-stone-600 text-sm leading-relaxed max-w-xl">
                Tanggal kiriman tidak selalu tanggal 1. Atur tanggal mulai siklusmu sendiri, lalu bagi kiriman otomatis ke pos Wajib, Fleksibel, dan Darurat—bahkan bisa dihitung langsung dari nominal Rupiah tanpa pusing persen.
              </p>
            </div>
            <div className="pt-4 border-t-2 border-stone-200 flex flex-wrap gap-x-5 gap-y-2 text-xs font-bold text-[#1A1A1A]">
              <span>Hitungan Aman/Hari otomatis</span>
              <span aria-hidden="true">·</span>
              <span>Batas Mode Survival bisa disesuaikan</span>
            </div>
          </div>

          {/* Survival Card */}
          <div className="bg-[#FFF1F2] border-2 border-[#DC2626] shadow-[4px_4px_0px_#DC2626] p-6 sm:p-8 flex flex-col justify-between gap-6 transition-transform duration-200 hover:-translate-y-0.5">
            <div className="space-y-3">
              <div className="h-11 w-11 bg-[#DC2626] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] flex items-center justify-center">
                <Flame className="h-5 w-5 text-[#FFE66D]" />
              </div>
              <h3 className="text-xl font-display font-bold text-[#1A1A1A]">
                Mode Survival Otomatis
              </h3>
              <p className="text-stone-700 text-sm leading-relaxed">
                Saat saldo turun melewati batas aman, kartu Beranda dan pembagian pos memberi penanda merah tegas lengkap dengan batas belanja harian agar tetap aman sampai kiriman tiba.
              </p>
            </div>
            <p className="text-xs font-bold text-[#B91C1C]">
              Aktif otomatis sesuai batas saldo
            </p>
          </div>

          {/* Bills & Calendar */}
          <div className="bg-white brutal-border shadow-[4px_4px_0px_#1A1A1A] p-6 sm:p-7 space-y-3 transition-transform duration-200 hover:-translate-y-0.5">
            <div className="h-10 w-10 bg-[#4ECDC4] brutal-border shadow-[2px_2px_0px_#1A1A1A] flex items-center justify-center">
              <ReceiptText className="h-5 w-5 text-[#1A1A1A]" />
            </div>
            <h3 className="text-lg font-display font-bold text-[#1A1A1A]">
              Tagihan &amp; Kalender Kos
            </h3>
            <p className="text-stone-600 text-sm leading-relaxed">
              Pantau jatuh tempo sewa kos, listrik, dan air lengkap dengan notifikasi tagihan belum lunas agar tidak terlewat.
            </p>
          </div>

          {/* Split Bill & Savings */}
          <div className="bg-white brutal-border shadow-[4px_4px_0px_#1A1A1A] p-6 sm:p-7 space-y-3 transition-transform duration-200 hover:-translate-y-0.5">
            <div className="h-10 w-10 bg-[#FFE66D] brutal-border shadow-[2px_2px_0px_#1A1A1A] flex items-center justify-center">
              <Users className="h-5 w-5 text-[#1A1A1A]" />
            </div>
            <h3 className="text-lg font-display font-bold text-[#1A1A1A]">
              Patungan &amp; Celengan
            </h3>
            <p className="text-stone-600 text-sm leading-relaxed">
              Catat patungan makan atau WiFi kos beserta status lunas tiap orang, sambil menabung di target celenganmu.
            </p>
          </div>

          {/* Reports */}
          <div className="bg-white brutal-border shadow-[4px_4px_0px_#1A1A1A] p-6 sm:p-7 space-y-3 transition-transform duration-200 hover:-translate-y-0.5">
            <div className="h-10 w-10 bg-[#1A1A1A] text-white brutal-border shadow-[2px_2px_0px_#FFE66D] flex items-center justify-center">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-display font-bold text-[#1A1A1A]">
              Laporan CSV &amp; PDF Ringan
            </h3>
            <p className="text-stone-600 text-sm leading-relaxed">
              Rekap arus kas per siklus atau rentang tanggal siap diunduh dalam tabel CSV dan PDF yang rapi.
            </p>
          </div>
        </div>
      </section>

      {/* 4. 3-Step Flow Section */}
      <section
        id="cara-kerja"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 border-b-2 border-[#1A1A1A]"
      >
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0F766E]">
            Cara Kerja
          </p>
          <h2 className="text-2xl sm:text-4xl font-display font-bold text-[#1A1A1A] mt-1.5 tracking-tight text-balance">
            Mulai dalam tiga langkah singkat
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              step: '01',
              title: 'Masuk atau buat akun',
              desc: 'Gunakan akun Google untuk masuk instan, atau daftar dengan email dan verifikasi tautan keamanan.',
              accent: 'bg-[#1A1A1A] text-white',
            },
            {
              step: '02',
              title: 'Atur kiriman dalam 4 langkah',
              desc: 'Isi kiriman bulanan, tanggal mulai siklus, batas Mode Survival, dan pembagian 3 pos anggaran.',
              accent: 'bg-[#FFE66D] text-[#1A1A1A]',
            },
            {
              step: '03',
              title: 'Catat keluar & pantau harian',
              desc: 'Setiap pemasukan atau pengeluaran langsung memperbarui sisa saldo dan jatah aman per hari.',
              accent: 'bg-[#4ECDC4] text-[#1A1A1A]',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-6 space-y-3 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <span
                className={cn(
                  'inline-flex h-8 w-8 items-center justify-center brutal-border font-display font-bold text-xs tabular-nums',
                  item.accent
                )}
              >
                {item.step}
              </span>
              <h3 className="font-display font-bold text-base text-[#1A1A1A]">{item.title}</h3>
              <p className="text-sm text-stone-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Help & FAQ Accordion (H10 Help & Documentation) */}
      <section
        id="bantuan"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 border-b-2 border-[#1A1A1A]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-[#0F766E]">
              Bantuan
            </p>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#1A1A1A] tracking-tight text-balance">
              Pertanyaan yang sering ditanyakan
            </h2>
            <p className="text-sm text-stone-600 leading-relaxed">
              Setelah masuk, panduan lengkap tiap menu juga tersedia kapan saja di halaman Panduan.
            </p>
            <p className="text-xs font-semibold text-stone-700 inline-flex items-center gap-1.5 pt-1">
              <ShieldCheck className="h-4 w-4 text-[#0F766E] shrink-0" />
              <span>Data terpisah aman di akun masing-masing</span>
            </p>
          </div>

          <div className="lg:col-span-2 space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full min-h-[48px] px-4 sm:px-5 py-3.5 text-left flex items-center justify-between gap-3 font-bold text-sm text-[#1A1A1A] hover:bg-stone-50 transition-colors cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 shrink-0 transition-transform duration-200',
                        isOpen && 'rotate-180'
                      )}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 sm:px-5 pb-4 pt-2 text-sm text-stone-600 leading-relaxed border-t border-stone-200 animate-fade-in">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. CTA & Quiet Footer */}
      <section className="bg-[#FFE66D] border-b-2 border-[#1A1A1A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#1A1A1A] tracking-tight text-balance">
              Siap jaga uang bulanan tetap aman sampai kiriman berikutnya?
            </h2>
            <p className="text-sm font-medium text-stone-800">
              Mulai catat transaksi dan atur pos anggaranmu dalam hitungan menit.
            </p>
          </div>
          <button
            type="button"
            onClick={onGetStarted}
            className="min-h-[48px] px-6 bg-[#1A1A1A] hover:bg-black text-white brutal-border shadow-[4px_4px_0px_#FFFFFF] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none inline-flex items-center justify-center gap-2 text-sm font-bold transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Masuk ke JagaSaku</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
        </div>
      </section>

      <footer className="bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-600 font-medium">
          <div className="inline-flex items-center gap-2">
            <img src="/favicon.svg?v=2" alt="" width={20} height={20} className="h-5 w-5 shrink-0" />
            <p className="font-bold text-[#1A1A1A]">
              © {currentYear} JagaSaku. Hak cipta dilindungi.
            </p>
          </div>
          <p>Aplikasi pengatur keuangan harian mahasiswa &amp; anak kos</p>
        </div>
      </footer>
    </div>
  );
}
